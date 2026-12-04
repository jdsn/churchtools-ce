<?php
/**
 * ChurchTools 2.0
 * http://www.churchtools.de
 *
 * Copyright (c) 2013 Jens Martin Rauen
 * Licensed under the MIT license, located in LICENSE.txt
 */

// start output buffering (with compression)
//ob_start('ob_gzhandler');

/* Important global vars */
$q = ""; // which module to use
$config = array (); // all config from config file and amended with table cc_config
$mapping = array (); // all mappings
$files_dir = null; // dir for page specific files

$add_header = ""; // http headers?
$content = ""; // page content
$user = null; // user
$embedded = false; // is calling is with embedding=true (without menu etc.)
$i18n = null; // translation object
$ajax = false; // to find out if its an ajax call

/**
 * Return a validated request host (including optional port).
 * HTTP_HOST and SERVER_NAME can both be influenced by the client in common
 * server configurations. Only accept a syntactically valid host name so that
 * the value cannot be used for path traversal, header injection or to poison
 * links that are sent by e-mail.
 */
function ct_request_host() {
  $pattern = '/^(?:\[[0-9A-Fa-f:.]+\]|[a-z0-9](?:[a-z0-9.\-]{0,251}[a-z0-9])?)(?::[0-9]{1,5})?$/';
  $host = isset($_SERVER['HTTP_HOST']) ? strtolower(trim((string) $_SERVER['HTTP_HOST'])) : '';
  if (!preg_match($pattern, $host)) {
    $host = isset($_SERVER['SERVER_NAME']) ? strtolower(trim((string) $_SERVER['SERVER_NAME'])) : '';
  }
  if ($host === '' || !preg_match($pattern, $host)) return 'unknown';
  return $host;
}

/**
 * Return a validated server name without port (used for config file lookup).
 */
function ct_server_name() {
  $name = isset($_SERVER['SERVER_NAME']) ? strtolower(trim((string) $_SERVER['SERVER_NAME'])) : '';
  if (!preg_match('/^[a-z0-9](?:[a-z0-9.\-]{0,251}[a-z0-9])?$/', $name)) {
    $name = preg_replace('/:[0-9]+$/', '', ct_request_host());
    if ($name === 'unknown') $name = '';
  }
  if (!preg_match('/^[a-z0-9](?:[a-z0-9.\-]{0,251}[a-z0-9])?$/', $name)) return '';
  return $name;
}

/**
 * Validate a language/locale identifier before it is used in a file path.
 */
function ct_valid_language($language) {
  return is_string($language) && preg_match('/^[A-Za-z]{2}(?:_[A-Za-z]{2})?$/', $language) === 1;
}

/**
 * Check the optional allowed_hosts configuration against the request host.
 * Supports exact names and wildcard entries such as *.example.org.
 */
function ct_config_host_allowed($config) {
  if (!is_array($config) || empty($config['allowed_hosts'])) return true;
  $allowed = $config['allowed_hosts'];
  if (!is_array($allowed)) {
    $allowed = array_filter(array_map('trim', explode(',', (string) $allowed)));
  }
  $host = preg_replace('/:[0-9]+$/', '', ct_request_host());
  $host = strtolower((string) $host);
  if ($host === '' || $host === 'unknown') return false;
  foreach ($allowed as $entry) {
    $entry = strtolower(trim((string) $entry));
    if ($entry === '') continue;
    if ($entry === $host) return true;
    if (strpos($entry, '*.') === 0) {
      $suffix = substr($entry, 1);
      if ($suffix !== '' && substr($host, -strlen($suffix)) === $suffix) return true;
    }
  }
  return false;
}

/**
 * Escape a value for HTML output.
 */
function ct_html($value) {
  return htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

// TODO: most functions should be moved to churchcore/functions.php
// then the remaining code may be put into index.php
// or we could put the content of churchtools_main direct in this file

/**
 * Shutdown function, if an error happened, an error message is return as custom PHP header.
 *
 * global $ajax currently will be set to true in CTAjaxHandler! (there are errors caused by debugging which was hindering)
 * if error on ajax is needed, add something like $json['error'] = $info;
 *
 * error_get_last() dont respects error_reporting() - f.e. deprecated options in php.ini which are not shown
 * and maybe can not be changed by admins and dont influence scripting causes an error here!
 *
 * I think heavy core errors shouldnt be shown on the page and all others should be catched by an exception handler.
 */
/*
function handleShutdown_alt() {
  $error = error_get_last();
  if (isset($error) && $error['type'] !== E_DEPRECATED) {
    header('X-CT-Error: ' . $error['file'] . ' (line ' . $error['line'] . '): ' . preg_replace('/\\s+/', ' ', $error['message']));
  }
}
*/
function handleShutdown() {
    $error = error_get_last();

    if (!isset($error) || $error['type'] === E_DEPRECATED) {
        return;
    }

    $message = $error['file']
        . ' (line ' . $error['line'] . '): '
        . preg_replace('/\\s+/', ' ', $error['message']);

    // Do not disclose local file paths and internal error details to clients.
    // The old X-CT-Error header was readable by every visitor.
    if (!empty($GLOBALS['config']['debug']) && !headers_sent()) {
        header('X-CT-Error: ' . str_replace(array("\r", "\n"), ' ', $message));
    } else {
        error_log('ChurchTools fatal error: ' . $message);
    }
}

/**
 * Load config from file while checking for multisite installation.
 *
 *
 * For multisite use you have to add a folder for each subdomain in sites,
 * eg sites/mghh for mghh.churchtools.de.
 * Don't works for more then one subdomain like intern.mghh.churchtools.de
 */
function loadConfig() {
  global $files_dir;
  // Unix default. Should have ".conf" extension as per standards.
  $config = null;
  $server_name = ct_server_name();
  // read config, based on subdomain.
  // WARNING: This code dont works for per IP address access and supports only last subdomain.
  if (strpos($server_name, ".") > 0) {
    $subdomain = substr($server_name, 0, strpos($server_name, "."));
    $cnf_location = SITES . "/$subdomain/churchtools.config";
    if (file_exists($cnf_location)) {
      $config = parse_ini_file($cnf_location);
	  $config["_current_config_file"] = $cnf_location;
      $files_dir = SITES . "/$subdomain";
    }
  }
  // if no config, read default config
  $cnf_location = DEFAULT_SITE . "/churchtools.config";
  if ($config == null && file_exists($cnf_location)) {
    $config = parse_ini_file($cnf_location);
	$config["_current_config_file"] = $cnf_location;
  }
  // if still no config, look in default linux etc location
  $cnf_location = "/etc/churchtools/default.conf";
  if ($config == null && @file_exists($cnf_location)) {
    $config = parse_ini_file($cnf_location);
	$config["_current_config_file"] = $cnf_location;
  }
  // still no config? Look fo r host specific config in etc
  // Package installed, per domain.
  // All possible virt-hosts in HTTP server has to be symlinked to it.
  $cnf_location = "/etc/churchtools/hosts/" . $server_name . ".conf";
  if ($config == null && $server_name !== '' && @file_exists($cnf_location)) {
    $config = parse_ini_file($cnf_location);
	$config["_current_config_file"] = $cnf_location;
  }

  //
  if ($config == null) { // TODO: maybe use template
    $server_name_html = ct_html($server_name);
    $error_message = "<h3>" . t('error.config.file.not.found') . "</h3>
        <p>Expected locations are:
        <ul>
          <li>Default appliance: <code>/etc/churchtools/default.conf</code></li>
          <li>Per-domain appliance: <code>/etc/churchtools/hosts/" . $server_name_html . ".conf</code></li>
          <li>Shared hosting per domain: <code><i>YOUR_INSTALLATION</i>/sites/" . $server_name_html . "/churchtools.config</code></li>
          <li>Hosting per sub-domain: <code><i>YOUR_INSTALLATION</i>/sites/<b>&lt;subdomain&gt;.&lt;domain&gt;</b>/churchtools.config</code></li>
          <li>Shared hosting default (single installation):
              <code><i>YOUR_INSTALLATION</i>/" . DEFAULT_SITE . "/churchtools.config</code>
          </li>
        </ul>
        <div class=\"alert alert-info\">You can also use <strong>example</strong> file in
          <code><i>INSTALLATION</i>/" . DEFAULT_SITE . "/churchtools.example.config</code>
          by renaming it to either location that suits your setup and edit it to meet your needs.</div>";

    addErrorMessage($error_message);
  }
//  else $config["_current_config_file"] = $cnf_location;
  if (is_array($config)) {
    if (!ct_config_host_allowed($config)) {
      addErrorMessage('This host is not allowed for this installation.');
      return null;
    }
    if (isset($config['db_name']) && !preg_match('/^[A-Za-z0-9_]+$/', (string) $config['db_name'])) {
      addErrorMessage('Invalid database name in configuration.');
      return null;
    }
    if (isset($config['prefix']) && !preg_match('/^[A-Za-z0-9_]*$/', (string) $config['prefix'])) {
      addErrorMessage('Invalid database prefix in configuration.');
      return null;
    }
    if (isset($config['language']) && !ct_valid_language($config['language'])) {
      unset($config['language']);
    }
    if (isset($config['timezone']) && !in_array((string) $config['timezone'], timezone_identifiers_list(), true)) {
      unset($config['timezone']);
    }
  }
  return $config;
}

function tableExists(PDO $pdo, string $table): bool {
  $stmt = $pdo->query("SHOW TABLES LIKE " . $pdo->quote($table));
  return (bool) $stmt->fetchColumn();
}

/**
 * Loads all config data from the db
 */
function loadDBConfig() {
  global $config, $db_pdo;
  $table = "cc_config";
  if (tableExists($db_pdo, $table)) {
    $res = db_query("SELECT * FROM {cc_config}", null, false);
    foreach ($res as $val) $config[$val->name] = $val->value;
  }
}

/**
 * Load url mappings for each module and merge them together
 * module map path like like system/churchdb/churchdb.mapping
 *
 * @return array
 */
function loadMapping() {
  $map = parse_ini_file(SYSTEM . "/churchtools.mapping");

  foreach (churchcore_getModulesSorted(true) as $module) {
    if (file_exists(SYSTEM . "/$module/$module.mapping")) {
      $modMap = parse_ini_file(SYSTEM . "/$module/$module.mapping");
      if (isset($modMap["page_with_noauth"]) && isset($map["page_with_noauth"])) {
        $modMap["page_with_noauth"] = array_merge($modMap["page_with_noauth"], $map["page_with_noauth"]);
      }
      $map = array_merge($map, $modMap);
    }
  }
  return $map;
}

/**
 * Loads the user object in the session.
 *
 * If there is no user, it will create an anymous user
 */
function loadUserObjectInSession() {
  global $q;
  $session_cookie = (isset($_COOKIE['CC_SessionId']) && is_string($_COOKIE['CC_SessionId'])
                     && preg_match('/^[A-Za-z0-9]{16,128}$/', $_COOKIE['CC_SessionId']))
                    ? $_COOKIE['CC_SessionId'] : null;

  if (!isset($_SESSION['user'])) {
    // Wenn nicht ausgeloggt wird und RememberMe bei der letzten Anmeldung aktiviert wurde
    if ($q != "logout" && isset($_COOKIE['RememberMe']) && (string) $_COOKIE['RememberMe'] === '1') {
      if ($session_cookie !== null) {

        // Only accept sessions that are still within the documented 7 day
        // lifetime. The cleanup query in login_user() is not a security check.
        $session_hash = ct_session_token_hash($session_cookie);
        $session_row = db_query("SELECT * FROM {cc_session}
                         WHERE session=:session AND hostname=:hostname
                           AND datum >= DATE_SUB(NOW(), INTERVAL 7 DAY)",
                         array(":session" => $session_hash,
                               ":hostname" => ct_request_host()
               ))->fetch();
        // Migrate legacy plaintext tokens on first successful use.
        if (!isset($session_row->person_id)) {
          $legacy_row = db_query("SELECT * FROM {cc_session}
                           WHERE session=:session AND hostname=:hostname
                             AND datum >= DATE_SUB(NOW(), INTERVAL 7 DAY)",
                           array(":session" => $session_cookie,
                                 ":hostname" => ct_request_host()
                 ))->fetch();
          if (isset($legacy_row->person_id)) {
            db_query("UPDATE {cc_session} SET session=:hash
                      WHERE session=:plain AND hostname=:hostname",
                      array(":hash" => $session_hash,
                            ":plain" => $session_cookie,
                            ":hostname" => ct_request_host()));
            $session_row = $legacy_row;
          }
        }
        // if session exists, read user data
        if (isset($session_row->person_id)) {

            $user_row = db_query("SELECT * FROM {cdb_person}
                             WHERE id=:id",
                             array (":id" => $session_row->person_id))
                             ->fetch();
            $user_row->auth = getUserAuthorization($user_row->id);
            if (session_status() === PHP_SESSION_ACTIVE) session_regenerate_id(true);
            $_SESSION['user'] = $user_row;
            addInfoMessage(t('welcome.back.x', ct_html($user_row->vorname)), true);
        }
      }
    }
    if (!isset($_SESSION['user']))  createAnonymousUser();
  }
  else {
    $_SESSION["user"]->auth = getUserAuthorization($_SESSION["user"]->id);
    if ($session_cookie !== null) {
      $dt = new DateTime();

      db_query("UPDATE {cc_session} SET datum=:datum
                WHERE person_id=:p_id AND session=:session AND hostname=:hostname",
                array (":datum" => $dt->format('Y-m-d H:i:s'),
                       ":session" => ct_session_token_hash($session_cookie),
                       ":p_id" => $_SESSION["user"]->id,
                       ":hostname" => ct_request_host(),
                ));
    }
  }
}

/**
 * For accept data security
 */
function pleaseAcceptDatasecurity() {
  global $user, $q;
  include_once (CHURCHWIKI . "/churchwiki.php");
  if (getVarBool("acceptsecurity")) {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST' || !ct_csrf_validate()) {
      addErrorMessage(t("error.occured"));
      return "";
    }
    // Parameterized query: never interpolate session/user values into SQL.
    db_query("UPDATE {cdb_person}
              SET acceptedsecurity=CURDATE()
              WHERE id=:id",
              array(':id' => (int) $user->id));
    $user->acceptedsecurity = date('Y-m-d H:i:s');
    addInfoMessage(t("datasecurity.accept.thanks"));

    return churchtools_processRequest($q);
  }

  $data = churchwiki_load("Sicherheitsbestimmungen", 1);
  $wiki_text = isset($data->text) ? $data->text : '';
  $text = str_replace("[Vorname]", ct_html((string) $user->vorname), $wiki_text);
  $text = str_replace("[Nachname]", ct_html((string) $user->name), $text);
  $nickname = (isset($user->spitzname) && $user->spitzname != "") ? $user->spitzname : (string) $user->vorname;
  $text = str_replace("[Spitzname]", ct_html($nickname), $text);

  $text = '<div class="container-fluid"><div class="well">' . $text;
  $accept_url = '?q=' . rawurlencode((string) $q);
  $text .= '<form method="post" action="' . ct_html($accept_url) . '">'
         . ct_csrf_field()
         . '<button type="submit" name="acceptsecurity" value="true" class="btn btn-important">'
         . t("datasecurity.accept") . '</button></form>';
  $text .= '</div></div>';

  return $text;
}

/**
 * calls churchservice => churchservice_main or churchservice/ajax => churchservice_ajax
 *
 * @param $q - Complete request URL inkl. suburl e.g. churchservice/ajax
 *
 *          TODO: should completely rewritten, using some classes
 */
function churchtools_processRequest($_q) {
  global $mapping, $config, $q;

  $content = "";
  if (!is_string($_q)) $_q = '';
  $noauth_pages = array();
  if (isset($mapping["page_with_noauth"])) {
    if (is_array($mapping["page_with_noauth"])) $noauth_pages = $mapping["page_with_noauth"];
    elseif (is_string($mapping["page_with_noauth"])) $noauth_pages = array_filter(array_map('trim', explode(',', $mapping["page_with_noauth"])));
  }
  $config_noauth_pages = array();
  if (isset($config["page_with_noauth"])) {
    if (is_array($config["page_with_noauth"])) $config_noauth_pages = $config["page_with_noauth"];
    elseif (is_string($config["page_with_noauth"])) $config_noauth_pages = array_filter(array_map('trim', explode(',', $config["page_with_noauth"])));
  }

  // include mapped file
  if ($_q !== '' && isset($mapping[$_q])) {
    // Protect every AJAX endpoint, including handlers that do not use
    // CTAjaxHandler. The JS layer sends the token via X-CSRF-Token.
    if (strpos($_q, 'ajax') !== false && !ct_csrf_validate()) {
      drupal_json_output(jsend()->error("Invalid CSRF token"), 403);
      die();
    }
    include_once (SYSTEM . "/" . $mapping[$_q]);

    $param = "main";
    if (strpos($_q, "/") > 0) {
      $param = "_" . substr($_q, strpos($_q, "/") + 1, 99);
      $_q = substr($_q, 0, strpos($_q, "/"));
    }

    if ((!user_access("view", $_q)) && (!in_array($_q, $noauth_pages, true)) && ($_q != "login")
         && (!in_array($_q, $config_noauth_pages, true))) {
      if (!userLoggedIn()) {
      // only show login
        if (strrpos($q, "ajax") === false) {
          $q = "login";

          return churchtools_processRequest("login");
        }
        else {
          drupal_json_output(jsend()->error("Session expired!"));

          die();
        }
      }
      else {
        $name = $_q;
        if (isset($config[$_q . "_name"])) $name = $config[$_q . "_name"];
        addInfoMessage(t("no.permission.for", ct_html($name)));

        return "";
      }
    }
    // does the main work?
    $result = call_user_func($_q . "_" . $param);
    if ($result === null) {
      // Raw handlers (uploads, downloads, exports, JSON endpoints) write
      // directly. Never append the normal page header/HTML after them.
      if (strpos((string) $q, "ajax") !== false
          || headers_sent()
          || (function_exists('ob_get_length') && ob_get_length() > 0)) {
        die();
      }
      // A normal page handler returned no content; render the page shell.
    }
    else {
      $content .= $result;
    }
  }
  else
    addErrorMessage(t("mapping.not.found", "<i>" . ct_html($_q) . "</i>"));
  return $content;
}


/**
 * Main entry point for churchtools.
 * This will be called from /index.php
 * Function load constants and simple functions and have a try and catch for the whole application
 * It calls churchtools_app().
 */
function churchtools_main() {
  if (!headers_sent()) {
    header_remove('X-Powered-By');
    header('X-Content-Type-Options: nosniff');
    header('Referrer-Policy: same-origin');
  }
  // Do not let index.php's display_errors=1 leak errors during bootstrap.
  if (getenv('CHURCHTOOLS_DEBUG') !== '1') @ini_set('display_errors', '0');
  try {
    require ("system/includes/constants.php");
    include_once (INCLUDES."/functions.php");
    include_once (INCLUDES."/assets.php");
    include_once (INCLUDES."/frontend.php");
    includePlugins();
    churchtools_app();
  }
  catch ( SQLException $e ) {
    // Never print raw SQL, parameters or PDO messages to visitors.
    error_log('ChurchTools SQL error: ' . $e->getMessage());
    if (!empty($GLOBALS['config']['debug'])) {
      echo '<div class="alert alert-error"><h3>Database error</h3><p>'
           . ct_html($e->getMessage()) . '</p></div>';
    }
    else {
      echo '<div class="alert alert-error"><h3>Sorry, but there is an error.</h3></div>';
    }
  }
  catch ( CTException $e ) {
    error_log('ChurchTools error: ' . $e->getMessage());
    if (!empty($GLOBALS['config']['debug'])) {
      echo '<div class="alert alert-error"><h3>Sorry, but there is an Error:</h3><p>'
           . ct_html($e->getMessage()) . '</p></div>';
    }
    else {
      echo '<div class="alert alert-error"><h3>Sorry, but there is an error.</h3></div>';
    }
  }
  catch ( Exception $e ) {
    error_log('ChurchTools exception: ' . $e->getMessage());
    if (!headers_sent()) http_response_code(500);
    if (!empty($GLOBALS['config']['debug'])) {
      echo '<div class="alert alert-error"><h3>Sorry, but there is an Error:</h3><p>'
           . ct_html($e->getMessage()) . '</p></div>';
    }
    else {
      echo '<div class="alert alert-error"><h3>Sorry, but there is an error.</h3></div>';
    }
  }
  catch ( Throwable $e ) {
    // Errors (TypeError, Error, ValueError, ...) must not leave a blank page.
    error_log('ChurchTools throwable: ' . $e->getMessage()
      . ' in ' . $e->getFile() . ':' . $e->getLine());
    if (!headers_sent()) http_response_code(500);
    if (!empty($GLOBALS['config']['debug'])) {
      echo '<div class="alert alert-error"><h3>Sorry, but there is an Error:</h3><p>'
           . ct_html($e->getMessage()) . '</p></div>';
    }
    else {
      echo '<div class="alert alert-error"><h3>Sorry, but there is an error.</h3></div>';
    }
  }
}

/**
 * Log all input params to files
 */
function logParams() {
  global $files_dir;

  $log_dir = getConf('log_dir', false);
  if (!is_string($log_dir) || $log_dir === '') {
    $site_key = hash('sha256', dirname(__DIR__, 2) . '|' . (string) $files_dir);
    $log_dir = rtrim(sys_get_temp_dir(), '/\\') . '/churchtools-log-' . substr($site_key, 0, 16);
  }
  if (!is_dir($log_dir)) @mkdir($log_dir, 0700, true);
  if (!is_dir($log_dir) || !is_writable($log_dir)) return;
  @chmod($log_dir, 0700);

  $date = new DateTime();
  $myVar = $date->format('Y-m-d H:i:s'). " : " . ct_request_host() . " ";
  if (isset($_SESSION) && isset($_SESSION["user"])) {
    $cmsuserid = preg_replace('/[\r\n]+/', ' ', (string) $_SESSION["user"]->cmsuserid);
    $myVar .= $cmsuserid . "[" . (int) $_SESSION["user"]->id . "] ";
  }
  $user_agent = isset($_SERVER['HTTP_USER_AGENT'])
                ? preg_replace('/[\r\n]+/', ' ', (string) $_SERVER['HTTP_USER_AGENT']) : '';
  $myVar .= "- " . $user_agent . NL;

  // Do not write passwords, tokens or session identifiers to a log file.
  $request = $_REQUEST;
  array_walk_recursive($request, function (&$value, $key) {
    if (preg_match('/(pass|pwd|secret|token|session|loginstr)/i', (string) $key)) {
      $value = '***';
    }
  });
  $myVar .= print_r($request, true);
  $myVar .= NL;

  $logfile = rtrim($log_dir, '/\\') . '/churchtools.log';
  if (file_put_contents($logfile, $myVar, FILE_APPEND | LOCK_EX) !== false) {
    @chmod($logfile, 0600);
  }
}

/**
 * TODO: put this into churchtools_main, no need for two functions
 *
 * Main entry point for churchtools.
 * This will be called from /index.php
 * Function loads i18n, configuration, check data security.
 * If everything is ok, it calls churchtools_processRequest()
 */
function churchtools_app() {
  global $q, $q_orig, $currentModule, $add_header, $config, $mapping, $content, $base_url, $files_dir, $user, $embedded, $i18n;
  include_once (CHURCHCORE . "/churchcore_db.php");

  if (!isset($_SESSION) || !is_array($_SESSION)) $_SESSION = array();
  $files_dir = DEFAULT_SITE;

  // Load the configuration first: it is needed by getBaseUrl() to build
  // trustworthy links and by the session/i18n setup below.
  $config = loadConfig();
  // index.php enables display_errors unconditionally. Keep PHP error details
  // out of HTTP responses unless the administrator explicitly enabled debug.
  @ini_set('display_errors', empty($config['debug']) ? '0' : '1');

  // which module is requested? Never trust the raw request value: it is used
  // in HTML/JS output, include paths and class autoloading.
  $default_q = getConf("site_startpage", "home");
  if (!is_string($default_q) || !preg_match('#^[A-Za-z0-9_/-]{1,100}$#', $default_q)) $default_q = "home";
  $q = getVarString("q", $default_q);
  if (!preg_match('#^[A-Za-z0-9_/-]{1,100}$#', $q)) $q = $default_q;
  $q_orig = $q;
  // $currentModule is needed for class autoloading and maybe other include paths
  list ($currentModule) = explode('/', $q); // get first part of $q or churchcore
  $embedded = getVarBool("embedded", false);

  $base_url = getBaseUrl();
  if ($config) {
    if (db_connect()) {
      // DBConfig overwrites the config files
      loadDBConfig();
      // Recompute after DB config was merged: site_url may live in cc_config.
      $base_url = getBaseUrl();
      @ini_set('display_errors', empty($config['debug']) ? '0' : '1');

      $is_https = (!empty($_SERVER['HTTPS']) && strtolower((string) $_SERVER['HTTPS']) !== 'off');
      if (!empty($config['force_https']) && !$is_https) {
        $redirect_host = preg_replace('/:80$/', '', ct_request_host());
        $redirect_uri = isset($_SERVER['REQUEST_URI']) ? (string) $_SERVER['REQUEST_URI'] : '/';
        $redirect_uri = preg_replace('/[\r\n].*/s', '', $redirect_uri);
        if ($redirect_uri === '' || $redirect_uri[0] !== '/') $redirect_uri = '/';
        header('Location: https://' . $redirect_host . $redirect_uri, true, 301);
        exit;
      }
      if ($is_https) {
        header('Strict-Transport-Security: max-age=31536000; includeSubDomains');
      }
      header('Permissions-Policy: camera=(), microphone=(), geolocation=()');
      if (!empty($config['content_security_policy']) && is_string($config['content_security_policy'])) {
        header('Content-Security-Policy: ' . str_replace(array("\r", "\n"), '', $config['content_security_policy']));
      }
      if (!empty($config['frame_ancestors']) && is_string($config['frame_ancestors'])) {
        $frame_ancestors = preg_replace('/[^A-Za-z0-9 *.:\/\-]/', '', $config['frame_ancestors']);
        if ($frame_ancestors !== '') header("Content-Security-Policy: frame-ancestors $frame_ancestors", false);
      }
	  
      if (empty($config['site_name'])) $config['site_name'] = 'ChurchTools'; //dont allow site_name to be empty

      date_default_timezone_set(getConf("timezone", "Europe/Berlin"));

      // The language is used in file names (i18n bundles, templates) and in
      // HTML output. Only accept a plain locale such as "de" or "de_DE".
      $language = null;
      if (isset($_COOKIE["language"]) && ct_valid_language($_COOKIE["language"])) {
        $language = $_COOKIE["language"];
      }
      elseif (isset($config["language"]) && ct_valid_language($config["language"])) {
        $language = $config["language"];
      }
      if ($language === null) {
        $language = DEFAULT_LANGUAGE;
        if (!empty($_SERVER['HTTP_ACCEPT_LANGUAGE'])
            && preg_match('/^\s*([A-Za-z]{2})/', (string) $_SERVER['HTTP_ACCEPT_LANGUAGE'], $m)) {
          $language = strtolower($m[1]);
        }
      }
      $config["language"] = $language;

      // Load i18n churchcore-bundle
      $i18n = new TextBundle(CHURCHCORE . "/resources/messages");
      $i18n->load("churchcore", ($config["language"] != null ? $config["language"] : null));

      // Session Init
      $tmp_dir = $files_dir . "/tmp";
      if (!is_dir($tmp_dir)) @mkdir($tmp_dir, 0700, true);
      if (!is_dir($tmp_dir)) {
        // Admin should act accordingly, default suggestion is 0755.
        addErrorMessage(t("permission.denied.write.dir", $files_dir));
      }
      else {
        @chmod($tmp_dir, 0700);
        $tmp_htaccess = $tmp_dir . '/.htaccess';
        if (!file_exists($tmp_htaccess)) {
          @file_put_contents($tmp_htaccess,
            "Options -Indexes\n"
            . "<IfModule mod_authz_core.c>\n  Require all denied\n</IfModule>\n"
            . "<IfModule !mod_authz_core.c>\n  Order allow,deny\n  Deny from all\n</IfModule>\n");
          @chmod($tmp_htaccess, 0644);
        }
        session_save_path($tmp_dir);
        $session_name = "ChurchTools_" . preg_replace('/[^A-Za-z0-9_]/', '_', (string) $config["db_name"]);
        session_name($session_name);

        if (session_status() === PHP_SESSION_NONE) {
          $secure_cookie = (!empty($_SERVER['HTTPS']) && strtolower((string) $_SERVER['HTTPS']) !== 'off');
          ini_set('session.use_strict_mode', '1');
          ini_set('session.use_only_cookies', '1');
          ini_set('session.cookie_httponly', '1');
          ini_set('session.cookie_samesite', 'Lax');
          if ($secure_cookie) ini_set('session.cookie_secure', '1');
          session_set_cookie_params(array(
            'lifetime' => 0,
            'path'     => '/',
            'domain'   => '',
            'secure'   => $secure_cookie,
            'httponly' => true,
            'samesite' => 'Lax',
          ));
          session_start();
        }
      }
      register_shutdown_function('handleShutdown');

      // Check for offline mode. If it's activated display message and return false;
      if (getConf("site_offline") == 1) {
        $admin_ids = getConf("admin_ids");
        if (!is_array($admin_ids)) {
          $admin_ids = array_filter(array_map('trim', explode(',', (string) $admin_ids)));
        }
        $admin_ids = array_map('intval', $admin_ids);
        if (!isset($_SESSION["user"]) || !in_array((int) $_SESSION["user"]->id, $admin_ids, true)) {
          echo t("site.is.down");
          return false;
        }
      }
      $mapping = loadMapping();
      $success = true;
      // Check for DB-Updates and loginstr only if this is not an ajax call.
      if (strrpos($q, "ajax") === false) {
        $success = checkForDBUpdates();
      }

      // Log only if debug is actually enabled (isset() was true for debug=0 too).
      if (!empty($config["debug"])) logParams();

      if ($success) {
        // Is there a loginstr which does not fit to the current logged in user?
        $loginstr = getVarString("loginstr");
        $login_id = getVarInt("id");
        $has_loginstr = $loginstr !== '' && $login_id > 0;
        if ($has_loginstr && userLoggedIn() && (string) $_SESSION["user"]->id !== (string) $login_id) {
          logout_current_user();
          if (session_status() !== PHP_SESSION_ACTIVE) session_start();
        }
        else
          loadUserObjectInSession();
      }

      if ($success) {
        if (isset($_SESSION['user'])) $user = $_SESSION['user'];

        // Accept data security?
        if ((userLoggedIn()) && (!isset($_SESSION["simulate"])) && ($q != "logout") &&
             (isset($config["accept_datasecurity"])) && ($config["accept_datasecurity"] == 1) &&
             (!isset($user->acceptedsecurity))) $content .= pleaseAcceptDatasecurity();
        else $content .= churchtools_processRequest($q);
      }
    }
  }

  // TODO: i changed header/footer to a sort of template
  // probably some more logic could be removed from them by setting some more variables here
  // put header/footer into new file layout.php and add a variable $content
  $lang     = getConf("language");
  $simulate = getVarBool("simulate", false, $_SESSION);
  $sitename = getConf("site_name");
  $sitewebsite = getConf("site_website");
  if (getConf("test")) $sitename .= " TEST ";
  $logo = ($logo = getConf("site_logo")) ? "$files_dir/files/logo/$logo" : '';

  // Use the effective route: an unauthorized request is redirected to the
  // login handler, and that page should render in the new login shell too.
  $frontend_layout = ct_frontend_layout_for((string) $q);
  $ct_frontend_hybrid = ($frontend_layout === 'hybrid');
  if ($frontend_layout === 'frontend' || $ct_frontend_hybrid) {
    include (INCLUDES . "/header_frontend.php");
    echo $content;
    include (INCLUDES . "/footer_frontend.php");
  }
  else {
    include (INCLUDES . "/header.php");
    echo $content;
    //include (INCLUDES . "/footer.php"); //240615-JT: Footer in den Header umgestellt
  }
}
