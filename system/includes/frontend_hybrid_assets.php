<?php
/**
 * Legacy module assets for hybrid routes.
 *
 * These routes use the new Bootstrap 5 shell but still need the legacy jQuery
 * stack for JSON interfaces, dialogs and the not-yet-rewritten module views.
 * Bootstrap 2 CSS and Bootstrap 2's layout markup are deliberately excluded.
 *
 * Included only when $ct_frontend_hybrid is true.
 */
?>
  <link href="<?= ASSETS ?>/jquery-ui-<?= UI_CUSTOM_VERSION ?>/custom-theme/jquery-ui.custom.css" rel="stylesheet">
  <link href="<?= INCLUDES ?>/churchtools.css?<?= JS_VERSION ?>" rel="stylesheet">
  <link href="<?= ASSETS ?>/alert-plugin/jquery.alert.css" rel="stylesheet">

  <script>
  window.ctBootstrap5Chrome = true;
  </script>
  <script src="<?= ASSETS ?>/jquery-<?= JQUERY_VERSION ?>/jquery-<?= JQUERY_VERSION ?>.min.js"></script>
  <script src="<?= ASSETS ?>/jquery-<?= JQUERY_VERSION ?>/jquery-migrate-<?= JQUERY_MIGRATE_VERSION ?>.min.js"></script>
  <script src="<?= ASSETS ?>/jquery-ui-<?= UI_CUSTOM_VERSION ?>/jquery-ui.min.js"></script>
  <script src="<?= ASSETS ?>/alert-plugin/jquery.alert.js"></script>
  <script src="<?= ASSETS ?>/bootstrap-<?= BOOTSTRAP_VERSION ?>/js/bootstrap.js"></script>

  <?php if ($q === 'churchdb'): ?>
  <?= ct_frontend_js('chart.js-4.4.0/chart.umd.min.js', 'defer', ct_frontend_asset_version('chartjs')) ?>
  <?php endif; ?>

  <script>
  window.ASSET_SETTINGS = <?php echo json_encode(array(
    'jquery'               => JQUERY_VERSION,
    'jqueryMigrate'        => JQUERY_MIGRATE_VERSION,
    'uiCustom'             => UI_CUSTOM_VERSION,
    'bootstrap'            => BOOTSTRAP_VERSION,
    'bootstrapMultiselect' => BOOTSTRAP_MULTISELECT_VERSION,
    'fullcalendar'         => FULLCALENDAR_VERSION,
  ), JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT); ?>;
  </script>

  <script src="<?= CHURCHCORE ?>/shortcut.js"></script>
  <script src="<?= CHURCHCORE ?>/churchcore.js?<?= JS_VERSION ?>"></script>
  <script src="<?= CHURCHCORE ?>/churchforms.js?<?= JS_VERSION ?>"></script>
  <script src="<?= CHURCHCORE ?>/cc_interface.js?<?= JS_VERSION ?>"></script>
  <script src="<?= createI18nFile("churchcore") . "?" . JS_VERSION ?>"></script>
  <script>
      var settings = new Object();
      settings.files_url = <?= json_encode($base_url . $files_dir, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE) ?>;
      settings.base_url = <?= json_encode($base_url, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE) ?>;
      settings.q = <?= json_encode((string) $q, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE) ?>;
      settings.user = new Object();
<?php if (isset($user)): ?>
      settings.user.id = <?= json_encode((int) $user->id) ?>;
      settings.user.vorname = <?= json_encode((string) $user->vorname, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_INVALID_UTF8_SUBSTITUTE) ?>;
      settings.user.name = <?= json_encode((string) $user->name, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_INVALID_UTF8_SUBSTITUTE) ?>;
<?php endif; ?>
      settings.csrf_token = <?= json_encode(ct_csrf_token(), JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>;
      jQuery.ajaxSetup({headers: {"X-CSRF-Token": settings.csrf_token}});
      version = <?= json_encode((string) getConf("version"), JSON_INVALID_UTF8_SUBSTITUTE) ?>;
      jsversion = <?= json_encode(JS_VERSION, JSON_INVALID_UTF8_SUBSTITUTE) ?>;
  </script>

  <?php if ($q === 'churchcal' && getVar('fc7') !== '0'): ?>
  <link rel="stylesheet" href="<?= ASSETS ?>/fullcalendar-7.1.5/skeleton.css">
  <link rel="stylesheet" href="<?= ASSETS ?>/fullcalendar-7.1.5/themes/classic/theme.css">
  <link rel="stylesheet" href="<?= ASSETS ?>/fullcalendar-7.1.5/themes/classic/palette.css">
  <?= ct_frontend_css('churchcal_fc7.css') ?>
  <script src="<?= ASSETS ?>/temporal-polyfill-1.0.7/global.js"></script>
  <script src="<?= ASSETS ?>/fullcalendar-7.1.5/global.js"></script>
  <script src="<?= ASSETS ?>/fullcalendar-7.1.5/locales/de/global.js"></script>
  <script src="<?= ASSETS ?>/fullcalendar-7.1.5/themes/classic/global.js"></script>
  <script src="<?= ASSETS ?>/churchcal_api.js?<?= JS_VERSION ?>"></script>
  <script src="<?= ASSETS ?>/churchcal_widgets.js?<?= JS_VERSION ?>"></script>
  <script src="<?= ASSETS ?>/churchcal_fc7.js?<?= JS_VERSION ?>"></script>
  <?php endif; ?>
  <?= $add_header; ?>
  <script src="<?= ASSETS ?>/cdb_native_dialog.js?<?= JS_VERSION ?>"></script>
  <?= ct_frontend_css('cdb_hybrid.css') ?>
  <?php if ($q === 'churchdb'): ?>
  <script src="<?= ASSETS ?>/cdb_api.js?<?= JS_VERSION ?>"></script>
  <script src="<?= ASSETS ?>/cdb_bootstrap5_list.js?<?= JS_VERSION ?>"></script>
  <?= ct_frontend_css('cdb_person_detail.css') ?>
  <?php endif; ?>
  <?php if ($q === 'churchreport'): ?>
  <script src="<?= ASSETS ?>/churchreport_api.js?<?= JS_VERSION ?>"></script>
  <?= ct_frontend_css('churchreport.css') ?>
  <?php endif; ?>
  <?php if ($q === 'churchcal'): ?>
  <?= ct_frontend_css('churchcal_hybrid.css') ?>
  <?php endif; ?>
