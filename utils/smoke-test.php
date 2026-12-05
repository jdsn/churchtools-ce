<?php
/**
 * HTTP smoke test for the ChurchTools frontend migration.
 *
 * The test logs in with the configured test account and verifies that the
 * critical routes render, that the new preview uses the Bootstrap 5 stack and
 * that the wiki still uses the legacy stack.
 *
 * Configuration (environment variables):
 *   CT_SMOKE_BASE_URL   Base URL, default http://127.0.0.1:8080
 *   CT_SMOKE_USER       Login e-mail/username
 *   CT_SMOKE_PASSWORD   Login password
 *
 * If CT_SMOKE_USER or CT_SMOKE_PASSWORD is missing, the script prints a skip
 * message and exits with status 0 so it can be used in CI without secrets.
 *
 * Usage:
 *   CT_SMOKE_USER=admin@example.com CT_SMOKE_PASSWORD=... \
 *     php utils/smoke-test.php
 */

declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
  fwrite(STDERR, "This smoke test may only be run from the command line.\n");
  exit(2);
}

$baseUrl = rtrim((string) (getenv('CT_SMOKE_BASE_URL') ?: 'http://127.0.0.1:8080'), '/');
$user = (string) (getenv('CT_SMOKE_USER') ?: '');
$password = (string) (getenv('CT_SMOKE_PASSWORD') ?: '');

if ($user === '' || $password === '') {
  fwrite(STDOUT, "Skipping HTTP smoke test: CT_SMOKE_USER / CT_SMOKE_PASSWORD are not set.\n");
  exit(0);
}

$cookieJar = tempnam(sys_get_temp_dir(), 'ct-smoke-cookies-');
if ($cookieJar === false) {
  fwrite(STDERR, "Could not create a temporary cookie jar.\n");
  exit(1);
}

$failures = 0;

/**
 * Report a smoke test result.
 *
 * @param string $label Check description.
 * @param bool $ok Whether the check passed.
 * @return void
 */
function smoke_check(string $label, bool $ok): void {
  global $failures;
  if ($ok) {
    fwrite(STDOUT, "[ok]   " . $label . "\n");
    return;
  }
  fwrite(STDERR, "[fail] " . $label . "\n");
  $failures++;
}

/**
 * Execute an HTTP request with a shared cookie jar.
 *
 * @param string $url Absolute URL.
 * @param array<string, string>|null $post POST fields, or null for GET.
 * @param string $cookieJar Cookie jar path.
 * @return array{status: int, body: string}
 */
function smoke_request(string $url, ?array $post, string $cookieJar): array {
  $curl = curl_init($url);
  if ($curl === false) {
    return array('status' => 0, 'body' => '');
  }
  $options = array(
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_FOLLOWLOCATION => true,
    CURLOPT_MAXREDIRS => 5,
    CURLOPT_CONNECTTIMEOUT => 10,
    CURLOPT_TIMEOUT => 60,
    CURLOPT_COOKIEJAR => $cookieJar,
    CURLOPT_COOKIEFILE => $cookieJar,
    CURLOPT_USERAGENT => 'ChurchTools-frontend-smoke/1.0',
  );
  if (is_array($post)) {
    $options[CURLOPT_POST] = true;
    $options[CURLOPT_POSTFIELDS] = http_build_query($post, '', '&');
  }
  curl_setopt_array($curl, $options);
  $body = curl_exec($curl);
  $status = (int) curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
  curl_close($curl);
  return array('status' => $status, 'body' => is_string($body) ? $body : '');
}

/**
 * Return true when the response body contains a PHP error marker.
 *
 * @param string $body Response body.
 * @return bool
 */
function smoke_has_php_error(string $body): bool {
  return preg_match('/(Fatal error|Parse error|Uncaught (Error|Exception)|Warning: |Notice: )/', $body) === 1;
}

try {
  $loginPage = smoke_request($baseUrl . '/?q=login', null, $cookieJar);
  smoke_check('login page responds with HTTP 200', $loginPage['status'] === 200);
  smoke_check('login page has no PHP error output', !smoke_has_php_error($loginPage['body']));
  smoke_check(
    'login uses the new Bootstrap 5 shell',
    strpos($loginPage['body'], 'bootstrap-5.3.9') !== false
      && strpos($loginPage['body'], 'ct-auth-card') !== false
      && strpos($loginPage['body'], 'jquery-') === false
  );

  $token = '';
  if (preg_match('/name="csrf_token" value="([a-f0-9]+)"/', $loginPage['body'], $matches) === 1) {
    $token = $matches[1];
  }
  smoke_check('login page contains a CSRF token', $token !== '');

  $loginResult = smoke_request($baseUrl . '/?q=login', array(
    'csrf_token' => $token,
    'LoginForm[email]' => $user,
    'LoginForm[password]' => $password,
  ), $cookieJar);
  smoke_check('login POST responds with HTTP 200 after redirects', $loginResult['status'] === 200);
  smoke_check('login POST has no PHP error output', !smoke_has_php_error($loginResult['body']));
  smoke_check(
    'login succeeded',
    strpos($loginResult['body'], '?q=logout') !== false
      || strpos($loginResult['body'], 'Abmelden') !== false
      || strpos($loginResult['body'], 'Logout') !== false
  );

  $apiUrl = $baseUrl . '/index.php?' . http_build_query(array(
    'q' => 'churchdb/api',
    'v' => '1',
    'resource' => 'persons',
    'per_page' => 2,
    'sort' => 'last_name',
    'filter' => json_encode(array('has_email' => array('eq' => true))),
  ), '', '&', PHP_QUERY_RFC3986);
  $apiResponse = smoke_request($apiUrl, null, $cookieJar);
  $apiJson = json_decode($apiResponse['body'], true);
  smoke_check('churchdb API responds with HTTP 200', $apiResponse['status'] === 200);
  smoke_check(
    'churchdb API returns the typed envelope',
    is_array($apiJson)
      && isset($apiJson['data'], $apiJson['meta'], $apiJson['links'])
      && count($apiJson['data']) <= 2
      && isset($apiJson['meta']['page'], $apiJson['meta']['per_page'], $apiJson['meta']['total'])
  );
  $apiFilterOk = is_array($apiJson) && isset($apiJson['data']);
  if ($apiFilterOk) {
    foreach ($apiJson['data'] as $apiRow) {
      if (!isset($apiRow['has_email']) || $apiRow['has_email'] !== true) $apiFilterOk = false;
    }
  }
  smoke_check('churchdb API applies server-side filters', $apiFilterOk);

  $detailId = is_array($apiJson) && isset($apiJson['data'][0]['id']) ? (int) $apiJson['data'][0]['id'] : 0;
  $detailUrl = $baseUrl . '/index.php?' . http_build_query(array(
    'q' => 'churchdb/api',
    'v' => '1',
    'resource' => 'person-details',
    'id' => $detailId,
  ), '', '&', PHP_QUERY_RFC3986);
  $detailResponse = smoke_request($detailUrl, null, $cookieJar);
  $detailJson = json_decode($detailResponse['body'], true);
  smoke_check(
    'churchdb person-details API returns a typed person record',
    $detailResponse['status'] === 200
      && is_array($detailJson)
      && isset($detailJson['data']['id'])
      && (int) $detailJson['data']['id'] === $detailId
  );

  $reportApiUrl = $baseUrl . '/index.php?' . http_build_query(array(
    'q' => 'churchreport/api',
    'v' => '1',
    'resource' => 'master',
  ), '', '&', PHP_QUERY_RFC3986);
  $reportApiResponse = smoke_request($reportApiUrl, null, $cookieJar);
  $reportApiJson = json_decode($reportApiResponse['body'], true);
  smoke_check(
    'churchreport API returns typed master data',
    $reportApiResponse['status'] === 200
      && is_array($reportApiJson)
      && isset($reportApiJson['data']['query'], $reportApiJson['data']['report'])
  );

  $routes = array(
    'home' => '/?q=home',
    'profile' => '/?q=profile',
    'admin' => '/?q=admin',
    'churchdb' => '/?q=churchdb',
    'churchcal' => '/?q=churchcal',
    'churchservice' => '/?q=churchservice',
    'churchreport' => '/?q=churchreport',
    'churchwiki' => '/?q=churchwiki',
    'kiosk' => '/?q=kiosk',
    'frontend preview' => '/?q=admin/frontend',
  );
  $responses = array();
  foreach ($routes as $label => $path) {
    $response = smoke_request($baseUrl . $path, null, $cookieJar);
    $responses[$label] = $response;
    smoke_check($label . ' responds with HTTP 200', $response['status'] === 200);
    smoke_check($label . ' has no PHP error output', !smoke_has_php_error($response['body']));
  }

  $churchdb = $responses['churchdb']['body'];
  smoke_check(
    'churchdb uses the Bootstrap 5 shell',
    strpos($churchdb, 'bootstrap-5.3.9') !== false
      && strpos($churchdb, 'ct-cdb-layout') !== false
  );
  smoke_check(
    'churchdb does not load Bootstrap 2 CSS',
    strpos($churchdb, 'bootstrap-2.3.2/css/bootstrap.min.css') === false
  );
  smoke_check(
    'churchdb loads the hybrid legacy scripts',
    strpos($churchdb, 'jquery-3.7.1') !== false
      && strpos($churchdb, 'cdb_hybrid.css') !== false
  );
  smoke_check(
    'churchdb loads the pinned Chart.js asset',
    strpos($churchdb, 'chart.js-4.4.0/chart.umd.min.js') !== false
  );
  smoke_check(
    'churchdb loads the Bootstrap 5 list and native dialog helpers',
    strpos($churchdb, 'cdb_bootstrap5_list.js') !== false
      && strpos($churchdb, 'cdb_native_dialog.js') !== false
  );
  smoke_check(
    'churchdb loads the person detail stylesheet',
    strpos($churchdb, 'cdb_person_detail.css') !== false
  );
  smoke_check(
    'churchdb loads the filter bar assets',
    strpos($churchdb, 'cdb_filterbar.js') !== false
      && strpos($churchdb, 'cdb_filterbar.css') !== false
  );
  smoke_check(
    'churchdb filter bar is above the list',
    strpos($churchdb, 'id="cdb_filter"') !== false
      && strpos($churchdb, 'id="cdb_content"') !== false
      && strpos($churchdb, 'id="cdb_filter"') < strpos($churchdb, 'id="cdb_content"')
  );

  $preview = $responses['frontend preview']['body'];
  smoke_check(
    'preview uses Bootstrap 5',
    strpos($preview, 'bootstrap-5.3.9') !== false
  );
  smoke_check(
    'preview does not use jQuery or Bootstrap 2',
    strpos($preview, 'jquery-') === false && strpos($preview, 'bootstrap-2.3.2') === false
  );

  $home = $responses['home']['body'];
  smoke_check(
    'home uses Bootstrap 5',
    strpos($home, 'bootstrap-5.3.9') !== false
  );
  smoke_check(
    'home does not use jQuery or Bootstrap 2',
    strpos($home, 'jquery-') === false && strpos($home, 'bootstrap-2.3.2') === false
  );
  smoke_check(
    'home renders the dashboard shell',
    strpos($home, 'ct-home') !== false
  );

  $profile = $responses['profile']['body'];
  smoke_check(
    'profile uses the new Bootstrap 5 shell',
    strpos($profile, 'bootstrap-5.3.9') !== false
      && strpos($profile, 'ct-form-body') !== false
      && strpos($profile, 'jquery-') === false
  );

  $report = $responses['churchreport']['body'];
  smoke_check(
    'churchreport uses the Bootstrap 5 shell',
    strpos($report, 'bootstrap-5.3.9') !== false
      && strpos($report, 'ct-report-layout') !== false
      && strpos($report, 'churchreport_api.js') !== false
  );

  $calApiUrl = $baseUrl . '/index.php?' . http_build_query(array(
    'q' => 'churchcal/api',
    'v' => '1',
    'resource' => 'master',
  ), '', '&', PHP_QUERY_RFC3986);
  $calApiResponse = smoke_request($calApiUrl, null, $cookieJar);
  $calApiJson = json_decode($calApiResponse['body'], true);
  smoke_check(
    'churchcal API returns typed master data',
    $calApiResponse['status'] === 200
      && is_array($calApiJson)
      && isset($calApiJson['data']['category'], $calApiJson['data']['settings'], $calApiJson['data']['auth'])
  );

  $calCategoryId = 0;
  if (is_array($calApiJson) && isset($calApiJson['data']['category']) && is_array($calApiJson['data']['category'])) {
    $calCategoryIds = array_keys($calApiJson['data']['category']);
    if (count($calCategoryIds)) $calCategoryId = (int) $calCategoryIds[0];
  }
  $calEventsUrl = $baseUrl . '/index.php?' . http_build_query(array(
    'q' => 'churchcal/api',
    'v' => '1',
    'resource' => 'events',
    'category_ids' => (string) $calCategoryId,
  ), '', '&', PHP_QUERY_RFC3986);
  $calEventsResponse = smoke_request($calEventsUrl, null, $cookieJar);
  $calEventsJson = json_decode($calEventsResponse['body'], true);
  smoke_check(
    'churchcal events API returns typed event data',
    $calEventsResponse['status'] === 200
      && is_array($calEventsJson)
      && array_key_exists('data', $calEventsJson)
  );

  $calReadUrls = array(
    'shares' => array('resource' => 'shares', 'cat_id' => (string) $calCategoryId),
    'event templates' => array('resource' => 'event-templates'),
    'allowed groups' => array('resource' => 'allowed-groups'),
  );
  foreach ($calReadUrls as $calLabel => $calParams) {
    $calReadUrl = $baseUrl . '/index.php?' . http_build_query(array_merge(array(
      'q' => 'churchcal/api',
      'v' => '1',
    ), $calParams), '', '&', PHP_QUERY_RFC3986);
    $calReadResponse = smoke_request($calReadUrl, null, $cookieJar);
    $calReadJson = json_decode($calReadResponse['body'], true);
    smoke_check(
      'churchcal ' . $calLabel . ' API returns typed data',
      $calReadResponse['status'] === 200
        && is_array($calReadJson)
        && array_key_exists('data', $calReadJson)
    );
  }

  $cal = $responses['churchcal']['body'];
  smoke_check(
    'churchcal uses the Bootstrap 5 shell',
    strpos($cal, 'bootstrap-5.3.9') !== false
      && strpos($cal, 'ct-cal') !== false
      && strpos($cal, 'ct-cal-layout') !== false
      && strpos($cal, 'churchcal_hybrid.css') !== false
      && strpos($cal, 'churchcal_api.js') !== false
      && strpos($cal, 'churchcal_widgets.js') !== false
      && strpos($cal, 'cdb_native_dialog.js') !== false
      && strpos($cal, 'fullcalendar-7.1.5/global.js') !== false
      && strpos($cal, 'churchcal_fc7.js') !== false
  );
  smoke_check(
    'churchcal uses FullCalendar 7 instead of the legacy FullCalendar 3 build',
    strpos($cal, 'fullcalendar-3.10.5/fullcalendar.min.js') === false
  );
  $calFallback = smoke_request($baseUrl . '/?q=churchcal&fc7=0', null, $cookieJar);
  smoke_check(
    'churchcal fc7=0 fallback loads the legacy build',
    $calFallback['status'] === 200
      && strpos($calFallback['body'], 'fullcalendar-3.10.5/fullcalendar.min.js') !== false
      && strpos($calFallback['body'], 'churchcal_fc7.js') === false
  );

  $calCsrf = '';
  if (preg_match('/settings\.csrf_token = "([a-f0-9]+)"/', $cal, $calMatches) === 1) {
    $calCsrf = $calMatches[1];
  }
  $calSetting = '1';
  if (is_array($calApiJson) && isset($calApiJson['data']['settings']['showTooltip'])) {
    $calSetting = (string) $calApiJson['data']['settings']['showTooltip'];
  }
  $calWriteUrl = $baseUrl . '/index.php?' . http_build_query(array(
    'q' => 'churchcal/api',
    'v' => '1',
    'resource' => 'settings',
  ), '', '&', PHP_QUERY_RFC3986);
  $calWriteResponse = smoke_request($calWriteUrl, array(
    'csrf_token' => $calCsrf,
    'sub' => 'showTooltip',
    'val' => $calSetting,
  ), $cookieJar);
  $calWriteJson = json_decode($calWriteResponse['body'], true);
  smoke_check(
    'churchcal settings write returns the typed envelope',
    $calWriteResponse['status'] === 200
      && is_array($calWriteJson)
      && array_key_exists('data', $calWriteJson)
  );
  $calWriteNoCsrf = smoke_request($calWriteUrl, array(
    'sub' => 'showTooltip',
    'val' => $calSetting,
  ), $cookieJar);
  smoke_check(
    'churchcal writes reject a missing CSRF token',
    $calWriteNoCsrf['status'] === 403
  );
  smoke_check(
    'churchcal does not load Bootstrap 2 CSS',
    strpos($cal, 'bootstrap-2.3.2/css/bootstrap.min.css') === false
  );
  smoke_check(
    'churchcal loads FullCalendar and the legacy hybrid scripts',
    strpos($cal, 'fullcalendar-3.10.5') !== false
      && strpos($cal, 'jquery-3.7.1') !== false
  );

  $admin = $responses['admin']['body'];
  smoke_check(
    'admin uses the new Bootstrap 5 shell',
    strpos($admin, 'bootstrap-5.3.9') !== false
      && strpos($admin, 'ct-admin-card') !== false
      && strpos($admin, 'admin.js') !== false
      && strpos($admin, 'data-ct-upload-url') !== false
      && strpos($admin, 'jquery-') === false
  );

  $wiki = $responses['churchwiki']['body'];
  smoke_check(
    'wiki keeps the legacy Bootstrap 2 stack',
    strpos($wiki, 'bootstrap-2.3.2') !== false
  );
  smoke_check(
    'wiki does not use Bootstrap 5',
    strpos($wiki, 'bootstrap-5.3.9') === false
  );
}
finally {
  @unlink($cookieJar);
}

if ($failures > 0) {
  fwrite(STDERR, $failures . " smoke check(s) failed.\n");
  exit(1);
}
fwrite(STDOUT, "All HTTP smoke checks passed.\n");
