<?php
/**
 * Static checks for the frontend renewal foundation.
 *
 * This script does not need a database or a running web server. It verifies
 * the layout boundary, the asset manifest and the stability of the legacy
 * island rules.
 *
 * Usage: php utils/frontend-check.php
 */

declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
  fwrite(STDERR, "This check may only be run from the command line.\n");
  exit(2);
}

$root = dirname(__DIR__);
$failures = 0;

/**
 * Report one check result.
 *
 * @param string $label Human readable check name.
 * @param bool $ok Whether the check passed.
 * @return void
 */
function ct_check(string $label, bool $ok): void {
  global $failures;
  if ($ok) {
    fwrite(STDOUT, "[ok]   " . $label . "\n");
    return;
  }
  fwrite(STDERR, "[fail] " . $label . "\n");
  $failures++;
}

require $root . '/system/includes/frontend.php';

ct_check(
  'admin/frontend uses the new layout',
  ct_frontend_layout_for('admin/frontend') === 'frontend'
);
ct_check(
  'admin uses the new layout',
  ct_frontend_layout_for('admin') === 'frontend'
);
ct_check(
  'churchwiki keeps the legacy layout',
  ct_frontend_layout_for('churchwiki') === 'legacy'
);
ct_check(
  'home uses the new layout',
  ct_frontend_layout_for('home') === 'frontend'
);
ct_check(
  'login uses the new layout',
  ct_frontend_layout_for('login') === 'frontend'
);
ct_check(
  'password reset uses the new layout',
  ct_frontend_layout_for('login/newpwd') === 'frontend'
);
ct_check(
  'profile uses the new layout',
  ct_frontend_layout_for('profile') === 'frontend'
);
ct_check(
  'churchdb uses the hybrid layout',
  ct_frontend_layout_for('churchdb') === 'hybrid'
);
ct_check(
  'churchreport uses the hybrid layout',
  ct_frontend_layout_for('churchreport') === 'hybrid'
);
ct_check(
  'churchcal uses the hybrid layout',
  ct_frontend_layout_for('churchcal') === 'hybrid'
);
ct_check(
  'unknown routes keep the legacy layout',
  ct_frontend_layout_for('does/not/exist') === 'legacy'
);
ct_check(
  'hybrid legacy asset partial exists',
  is_file($root . '/system/includes/frontend_hybrid_assets.php')
);
ct_check(
  'churchdb hybrid stylesheet exists',
  is_file($root . '/system/assets/cdb_hybrid.css')
);
ct_check(
  'churchdb Bootstrap 5 list renderer exists',
  is_file($root . '/system/assets/cdb_bootstrap5_list.js')
);
ct_check(
  'churchdb native dialog renderer exists',
  is_file($root . '/system/assets/cdb_native_dialog.js')
);
ct_check(
  'churchdb person detail stylesheet exists',
  is_file($root . '/system/assets/cdb_person_detail.css')
);
$churchreportMapping = (string) file_get_contents($root . '/system/churchreport/churchreport.mapping');
ct_check(
  'ChurchReport typed API route is mapped',
  strpos($churchreportMapping, 'churchreport/api = churchreport/api.php') !== false
);
ct_check(
  'ChurchReport typed API file exists',
  is_file($root . '/system/churchreport/api.php')
);
ct_check(
  'ChurchReport API client exists',
  is_file($root . '/system/assets/churchreport_api.js')
);
ct_check(
  'ChurchReport hybrid stylesheet exists',
  is_file($root . '/system/assets/churchreport.css')
);
$churchcalPage = (string) file_get_contents($root . '/system/churchcal/churchcal.php');
ct_check(
  'ChurchCal hybrid stylesheet exists',
  is_file($root . '/system/assets/churchcal_hybrid.css')
);
ct_check(
  'ChurchCal renders the hybrid layout wrapper',
  strpos($churchcalPage, 'ct-cal-layout') !== false
    && strpos($churchcalPage, 'ct-cal-main') !== false
);
$churchcalMapping = (string) file_get_contents($root . '/system/churchcal/churchcal.mapping');
ct_check(
  'ChurchCal typed API route is mapped',
  strpos($churchcalMapping, 'churchcal/api = churchcal/api.php') !== false
);
ct_check(
  'ChurchCal typed API file exists',
  is_file($root . '/system/churchcal/api.php')
);
ct_check(
  'ChurchCal API client exists',
  is_file($root . '/system/assets/churchcal_api.js')
);
$churchcalApiPhp = (string) file_get_contents($root . '/system/churchcal/api.php');
$churchcalApiJs = (string) file_get_contents($root . '/system/assets/churchcal_api.js');
ct_check(
  'ChurchCal typed event writes are wired',
  strpos($churchcalApiPhp, "case 'event-create'") !== false
    && strpos($churchcalApiPhp, "case 'event-update'") !== false
    && strpos($churchcalApiPhp, "case 'event-delete'") !== false
    && strpos($churchcalApiJs, "createEvent: 'event-create'") !== false
    && strpos($churchcalApiJs, "updateEvent: 'event-update'") !== false
    && strpos($churchcalApiJs, "deleteEvent: 'event-delete'") !== false
);
ct_check(
  'ChurchCal vanilla widgets exist',
  is_file($root . '/system/assets/churchcal_widgets.js')
);
$churchcalWidgets = (string) file_get_contents($root . '/system/assets/churchcal_widgets.js');
ct_check(
  'ChurchCal replaces the jQuery UI widgets',
  strpos($churchcalWidgets, '$.fn.datepicker') !== false
    && strpos($churchcalWidgets, 'form_autocompletePersonSelect') !== false
);
$churchcalCalendar = (string) file_get_contents($root . '/system/churchcal/calendar.js');
ct_check(
  'ChurchCal uses the calendar adapter facade',
  strpos($churchcalCalendar, 'ChurchCalCalendar.init') !== false
    && strpos($churchcalCalendar, 'ChurchCalCalendar.call') !== false
);
ct_check(
  'FullCalendar 7 and Temporal assets exist',
  is_file($root . '/system/assets/fullcalendar-7.1.5/global.js')
    && is_file($root . '/system/assets/fullcalendar-7.1.5/themes/classic/global.js')
    && is_file($root . '/system/assets/fullcalendar-7.1.5/locales/de/global.js')
    && is_file($root . '/system/assets/temporal-polyfill-1.0.7/global.js')
);
$churchcalFc7 = is_file($root . '/system/assets/churchcal_fc7.js')
  ? (string) file_get_contents($root . '/system/assets/churchcal_fc7.js') : '';
ct_check(
  'ChurchCal FC7 adapter refuses the legacy FullCalendar 3 namespace',
  strpos($churchcalFc7, 'Fc.globalLocales') !== false
    && strpos($churchcalFc7, 'new window.FullCalendar.Calendar') === false
    && strpos($churchcalFc7, 'new Fc.Calendar') !== false
);
ct_check(
  'ChurchCal API client does not mask callback exceptions as network errors',
  substr_count($churchcalApiJs, 'window.setTimeout(function () { throw error; }, 0);') === 2
);
$churchcalFc7Css = is_file($root . '/system/assets/churchcal_fc7.css')
  ? (string) file_get_contents($root . '/system/assets/churchcal_fc7.css') : '';
ct_check(
  'ChurchCal FC7 maps category colours to FullCalendar 7 event colours',
  strpos($churchcalFc7, 'color: legacyEvent.color') !== false
    && strpos($churchcalFc7, 'contrastColor: legacyEvent.textColor') !== false
    && strpos($churchcalFc7, 'backgroundColor:') === false
    && strpos($churchcalFc7Css, '.ct-cal .ct-cal-event') !== false
    && strpos($churchcalFc7Css, 'background-color: var(--fc-event-color)') !== false
);
$churchcalCalendarJs = (string) file_get_contents($root . '/system/churchcal/calendar.js');
ct_check(
  'ChurchCal filter toggle lives next to the view buttons',
  strpos($churchcalFc7Css, '.ct-cal-toolbar-hamburger') !== false
    && strpos($churchcalCalendarJs, 'fc7ViewTabs.parentNode.insertBefore(filterToggle, fc7ViewTabs)') !== false
    && strpos($churchcalCalendarJs, 'id="eventView" class="ct-cal-text-button">Event View') !== false
);
$churchcalHybridCss = (string) file_get_contents($root . '/system/assets/churchcal_hybrid.css');
ct_check(
  'ChurchCal calendar uses the full width when the filter drawer is closed',
  strpos($churchcalHybridCss, '.ct-cal .ct-cal-layout > .ct-cal-sidebar') !== false
    && strpos($churchcalHybridCss, 'flex: 0 0 0') !== false
    && strpos($churchcalHybridCss, 'flex: 1 1 100%') !== false
);
$hybridAssets = (string) file_get_contents($root . '/system/includes/frontend_hybrid_assets.php');
ct_check(
  'ChurchCal loads the FullCalendar 7 backend on hybrid pages',
  strpos($hybridAssets, 'fullcalendar-7.1.5/global.js') !== false
    && strpos($hybridAssets, 'churchcal_fc7.js') !== false
    && strpos($hybridAssets, "getVar('fc7') !== '0'") !== false
);
ct_check(
  'ChurchCal has no dead Vue reference',
  strpos($churchcalCalendar, 'Vue.createApp') === false
    && strpos($churchcalCalendar, 'renderViewX') === false
);

$headerNew = (string) file_get_contents($root . '/system/includes/header_frontend.php');
$headerOld = (string) file_get_contents($root . '/system/includes/header.php');
ct_check('new header loads Bootstrap 5', strpos($headerNew, 'bootstrap-5.3.9') !== false);
ct_check('new header does not load jQuery', strpos($headerNew, 'jquery') === false);
ct_check('new header does not load Bootstrap 2', strpos($headerNew, 'bootstrap-2.3.2') === false);
ct_check('new header does not load old core JS', strpos($headerNew, 'churchcore.js') === false);
ct_check(
  'legacy header loads the versioned Bootstrap 2 asset',
  strpos($headerOld, 'bootstrap-<?= BOOTSTRAP_VERSION') !== false
);
ct_check('legacy header does not load Bootstrap 5', strpos($headerOld, 'bootstrap-5.3.9') === false);

$mapping = (string) file_get_contents($root . '/system/churchtools.mapping');
ct_check(
  'admin/frontend route is mapped',
  strpos($mapping, 'admin/frontend = main/frontendPreview.php') !== false
);
ct_check(
  'admin logo upload route is mapped',
  strpos($mapping, 'admin/uploadLogo = main/admin.php') !== false
);
$churchdbMapping = (string) file_get_contents($root . '/system/churchdb/churchdb.mapping');
ct_check(
  'ChurchDB typed API route is mapped',
  strpos($churchdbMapping, 'churchdb/api = churchdb/api.php') !== false
);
ct_check(
  'ChurchDB typed API file exists',
  is_file($root . '/system/churchdb/api.php')
);
ct_check(
  'admin script exists',
  is_file($root . '/system/assets/admin.js')
);
ct_check(
  'preview page exists',
  is_file($root . '/system/main/frontendPreview.php')
);
ct_check(
  'new footer exists',
  is_file($root . '/system/includes/footer_frontend.php')
);

$kiosk = (string) file_get_contents($root . '/system/main/kiosk.php');
ct_check(
  'kiosk stays a standalone full-screen view',
  strpos($kiosk, 'jquery') === false && strpos($kiosk, 'bootstrap-') === false
);
ct_check(
  'home stylesheet exists',
  is_file($root . '/system/assets/home.css')
);
ct_check(
  'home script exists',
  is_file($root . '/system/assets/home.js')
);

$manifestFile = $root . '/system/assets/frontend-manifest.json';
$manifestRaw = is_file($manifestFile) ? file_get_contents($manifestFile) : false;
$manifest = is_string($manifestRaw) ? json_decode($manifestRaw, true) : null;
ct_check('frontend manifest is valid JSON', is_array($manifest));

if (is_array($manifest) && isset($manifest['assets']) && is_array($manifest['assets'])) {
  foreach ($manifest['assets'] as $key => $group) {
    ct_check('asset group ' . $key . ' has a version', isset($group['version']) && is_string($group['version']));
    ct_check('asset group ' . $key . ' has a license', isset($group['license']) && is_string($group['license']));
    $files = isset($group['files']) && is_array($group['files']) ? $group['files'] : array();
    ct_check('asset group ' . $key . ' has files', count($files) > 0);
    foreach ($files as $file) {
      if (!is_array($file)
          || !isset($file['path'], $file['sha256'])
          || !is_string($file['path'])
          || !is_string($file['sha256'])) {
        ct_check('asset entry in ' . $key . ' is valid', false);
        continue;
      }
      $path = $root . '/system/assets/' . $file['path'];
      $ok = is_file($path) && hash_equals(strtolower($file['sha256']), (string) hash_file('sha256', $path));
      ct_check('asset ' . $file['path'] . ' exists and matches its checksum', $ok);
    }
  }
}

if ($failures > 0) {
  fwrite(STDERR, $failures . " frontend check(s) failed.\n");
  exit(1);
}
fwrite(STDOUT, "All frontend checks passed.\n");
