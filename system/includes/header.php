<?php
// Local safety net if header.php is ever included without start.php.
if (!function_exists('ct_html')) {
  function ct_html($value) {
    return htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
  }
}
$header_noauth_pages = (isset($mapping["page_with_noauth"]) && is_array($mapping["page_with_noauth"]))
                       ? $mapping["page_with_noauth"] : array();
$header_module_title = ($n = getConf($q . "_name")) ? $n : $q;
$header_family = isset($_SESSION["family"]) && is_array($_SESSION["family"]) ? $_SESSION["family"] : array();
?>
<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="utf-8">
  <title><?= ct_html($sitename) ?> - <?= ct_html($header_module_title) ?></title>
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="description" content="ChurchTools">
  <meta name="author" content="">

  <link rel="preload" href="<?= ASSETS ?>/fonts/inter/InterVariable.woff2" as="font" type="font/woff2" crossorigin>
  <link href="<?= ASSETS ?>/jquery-ui-<?= UI_CUSTOM_VERSION ?>/custom-theme/jquery-ui.custom.css" rel="stylesheet">  
  <link href="<?= ASSETS ?>/bootstrap-<?= BOOTSTRAP_VERSION ?>/css/bootstrap.min.css" rel="stylesheet">
  <link href="<?= INCLUDES ?>/churchtools.css?<?= JS_VERSION ?>" rel="stylesheet">
  <link href="<?= ASSETS ?>/theme.css?<?= JS_VERSION ?>" rel="stylesheet">
  <link href="<?= ASSETS ?>/legacy-bridge.css?<?= JS_VERSION ?>" rel="stylesheet">

<?php if (!$embedded): ?>
  <style> body {padding-top: 60px; padding-bottom: 5px; } </style>
<?php endif; ?>

  <link href="<?= ASSETS ?>/alert-plugin/jquery.alert.css" rel="stylesheet"> <!221218_JT>
  <link href="<?= ASSETS ?>/bootstrap-<?= BOOTSTRAP_VERSION ?>/css/bootstrap-responsive.css" rel="stylesheet">
  <!-- <link href="<?= ASSETS ?>/bootstrap-<?= BOOTSTRAP_VERSION ?>/css/bootstrap-responsive.min.css" rel="stylesheet">-->

  <script src="<?= ASSETS ?>/jquery-<?= JQUERY_VERSION ?>/jquery-<?= JQUERY_VERSION ?>.min.js"></script>
  <script src="<?= ASSETS ?>/jquery-<?= JQUERY_VERSION ?>/jquery-migrate-<?= JQUERY_MIGRATE_VERSION ?>.min.js"></script>

  <script src="<?= ASSETS ?>/jquery-ui-<?= UI_CUSTOM_VERSION ?>/jquery-ui.min.js"></script>
  <!--<script src="<?= ASSETS ?>/jquery-ui-<?= UI_CUSTOM_VERSION ?>/jquery-ui.min.js"></script>-->
  <script src="<?= ASSETS ?>/alert-plugin/jquery.alert.js"></script> <!--221218_JT -->

  <script src="<?= ASSETS ?>/bootstrap-<?= BOOTSTRAP_VERSION ?>/js/bootstrap.js"></script>

  <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js"
          integrity="sha384-e6nUZLBkQ86NJ6TVVKAeSaK8jWa3NhkYWZFomE39AvDbQWeie9PlQqM3pmYW5d1g"
          crossorigin="anonymous"></script>

  <script>
  window.ASSET_SETTINGS = <?php echo json_encode([
    'jquery'               => JQUERY_VERSION,
    'jqueryMigrate'        => JQUERY_MIGRATE_VERSION,
    'uiCustom'             => UI_CUSTOM_VERSION,
    'bootstrap'            => BOOTSTRAP_VERSION,
    'bootstrapMultiselect' => BOOTSTRAP_MULTISELECT_VERSION,
    'fullcalendar'         => FULLCALENDAR_VERSION,
  ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT); ?>;
  </script>

  <script src="<?= CHURCHCORE ?>/shortcut.js"></script>
  <script src="<?= CHURCHCORE ?>/churchcore.js?<?= JS_VERSION ?>"></script>
  <script src="<?= CHURCHCORE ?>/churchforms.js?<?= JS_VERSION ?>"></script>
  <script src="<?= CHURCHCORE ?>/cc_interface.js?<?= JS_VERSION ?>"></script>
  <script src="<?= createI18nFile("churchcore") . "?" . JS_VERSION ?>"></script>
  <script>
      var settings=new Object();
      settings.files_url=<?= json_encode($base_url . $files_dir, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE) ?>;
      settings.base_url=<?= json_encode($base_url, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE) ?>;
      settings.q=<?= json_encode((string) $q, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE) ?>;
      settings.user=new Object();
<?php if (isset($user)): ?>
      settings.user.id=<?= json_encode((int) $user->id) ?>;
      settings.user.vorname=<?= json_encode((string) $user->vorname, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_INVALID_UTF8_SUBSTITUTE) ?>;
      settings.user.name=<?= json_encode((string) $user->name, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_INVALID_UTF8_SUBSTITUTE) ?>;
<?php endif; ?>
      settings.csrf_token=<?= json_encode(ct_csrf_token(), JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>;
      jQuery.ajaxSetup({headers: {"X-CSRF-Token": settings.csrf_token}});
      version=<?= json_encode((string) getConf("version"), JSON_INVALID_UTF8_SUBSTITUTE) ?>;
      jsversion=<?= json_encode(JS_VERSION, JSON_INVALID_UTF8_SUBSTITUTE) ?>;
    </script>

  <!-- TODO: shouldnt this come from sites (if available) to allow customisation of site icon? -->
  <link rel="shortcut icon" href="<?= ASSETS ?>/ico/favicon.ico">
  <link rel="apple-touch-icon-precomposed" sizes="144x144" href="<?= ASSETS ?>/ico/apple-touch-icon-144-precomposed.png">
  <link rel="apple-touch-icon-precomposed" sizes="114x114" href="<?= ASSETS ?>/ico/apple-touch-icon-114-precomposed.png">
  <link rel="apple-touch-icon-precomposed" sizes="72x72" href="<?= ASSETS ?>/ico/apple-touch-icon-72-precomposed.png">
  <link rel="apple-touch-icon-precomposed" href="<?= ASSETS ?>/ico/apple-touch-icon-57-precomposed.png">
  <?= $add_header; ?>

</head>

<?php if (!$embedded): ?>

  <body>
    <div class="navbar navbar-fixed-top <?= $simulate ?  '' : 'navbar-inverse' ?>">
      <div class="navbar-inner">
        <div class="container-fluid">
          <a class="btn btn-navbar" data-toggle="collapse" data-target=".nav-collapse">
            <span class="icon-bar"></span>
            <span class="icon-bar"></span>
            <span class="icon-bar"></span>
          </a>
          <a class="brand" href=".">
            <?php if ($logo): ?><img src="<?= ct_html($logo) ?>" style="max-width:100px;max-height:32px;margin:-10px 4px -8px 0px"/><?php endif; ?>
            <?= ct_html($sitename) ?>
          </a>
          
  <?php if (userLoggedIn()): ?>
    <div class="btn-group pull-right">

      <?php if (user_access("administer persons", "churchcore")): ?>
        <a href="#" id="simulate_person" title="<?=t("simulate.user")?>"><img src="<?=CHURCHCORE?>/images/person_simulate.png" style="max-width:16px;margin-right: 10px;"/></a>
      <?php endif; ?>

      <a href="#" id="email_admin" title="<?=t("write.email.to.admin")?>"><img src="<?=CHURCHCORE?>/images/email.png" style="max-width:16px;margin-right: 10px;"/></a>
      <a href="#" id="language_selector" title="<?=t("please.select.your.language")?>"><img src="<?=CHURCHCORE?>/images/flag_<?= ct_html($lang) ?>.png" style="max-width:16px;margin-right: 10px;"/></a>

      <?php if ($simulate) :?><a class="btn" href="?q=simulate&amp;link=<?= ct_html(rawurlencode((string) $q)) ?>&amp;csrf_token=<?= ct_html(ct_csrf_token()) ?>"><?= t('exit.simulation') ?></a><?php endif; ?>

      <a class="btn dropdown-toggle" data-toggle="dropdown" href="#">
        <i class="icon-user"></i>&nbsp;<span class="hidden-phone"><?= ct_html($user->vorname) ?> <?= ct_html($user->name) ?></span>
        <span class="caret"></span>
      </a>

      <ul class="dropdown-menu">

      <?php if (count($header_family)): ?>
        <?php // TODO: in bootstrap 3.2.0 this looks nice, in CT dropdown-header is missed - manually added to bootstrap for now ?>
                <li class="dropdown-header"> <?= t('change.to') ?></li>
        <?php foreach ($header_family as $family): ?>
                <li><a href="?q=login&amp;family_id=<?= (int) $family->id ?>"><?= ct_html($family->vorname) ?> <?= ct_html($family->name) ?></a></li>
        <?php endforeach; ?>
                <li class="divider"></li>
      <?php endif; ?>

      <! 210706-JT: Der Sprung zu den eigenen Daten >
      <?php if (user_access("view", "churchdb") && !empty($user->id)): ?>
              <li><a href="?q=churchdb#PersonView/searchEntry:#<?= (int) $user->id ?>"><?= t('change.own.profil')?></a></li>
      <?php endif; ?>

              <li><a href="?q=profile"><?= isset($user->password) ? t("change.password"): t("set.password") ?></a></li>
      <?php if (user_access("view", "churchdb") && !empty($user->email)): ?>
              <li><a href="?q=churchdb/mailviewer"><?= t('sent.messages')?></a></li>
      <?php endif; ?>
              <li class="divider"></li>

      <?php if (user_access("administer settings", "churchcore")): ?>
              <li><a href="?q=admin"><?= t('admin.settings')?></a></li>
      <?php endif; ?>
      <?php if (user_access("administer persons",  "churchcore")): ?>
              <li><a href="?q=churchauth"><?= t('admin.permissions')?></a></li>
      <?php endif; ?>
      <?php if (user_access("administer settings", "churchcore")): ?>
              <li><a href="?q=cron&amp;manual=true&amp;csrf_token=<?= ct_html(ct_csrf_token()) ?>"><?= t('start.cronjob')?></a></li>
      <?php endif; ?>
      <?php if (user_access("view logfile",        "churchcore")): ?>
              <li><a href="?q=churchcore/logviewer"><?= t('logviewer')?></a></li>
      <?php endif; ?>
      <?php if (user_access("administer settings", "churchcore")): ?>
              <li class="divider"></li>
      <?php endif; ?>

             <li><a href="https://<?= ct_html($sitewebsite) ?>/" target="_blank"><?= ct_html($sitewebsite) ?> / v<?= ct_html(isset($config["version"]) ? $config["version"] : "") ?></a></li>
             <li><a href="?q=about"><?= t('about')?> <?= ct_html($sitename) ?></a></li>
             <li class="divider"></li>

             <li><a href="?q=logout&amp;csrf_token=<?= ct_html(ct_csrf_token()) ?>"><?= t('logout') ?></a></li>
           </ul>
         </div>
         <div class="pull-right">
           <ul class="nav">
             <li class="active"><p><div id="cdb_status" style="color:#999"></div></li>
           </ul>
         </div>
    <?php else: ?>

    <div class="pull-right">
      <ul class="nav">
        <li<?= ($q == "login") ? ' class="active"' : '' ?>>
          <a href="?q=login"><i class="icon-user icon-white"></i>&nbsp;<?= t("login") ?></a>
        </li>
      </ul>
    </div>
  <?php endif; ?>

  <div class="nav-collapse">
    <ul class="nav">
      <?php foreach (churchcore_getModulesSorted() as $key): ?>
        <?php if (getConf($key."_name") && getConf($key."_inmenu") == "1"
              && (user_access("view", $key) || in_array($key, $header_noauth_pages, true))):?>
                    <li <?= ($q == $key) ? 'class="active"' : "" ?>>
                    <a href="?q=<?= ct_html(rawurlencode((string) $key)) ?>"><?= ct_html(getConf($key."_name")) ?></a></li>
        <?php endif; ?>
      <?php endforeach; ?>
      </ul>
              <!--form class="navbar-search pull-right">
                <input type="text" class="search-query" placeholder="Search">
              </form-->
          </div><!--/.nav-collapse -->
        </div>
      </div>
    </div>

    <div class="container-fluid" id="page">
    <?php if (getConf("cronjob_delay") > 0): ?>
      <img alt="" width="0" height="0" src="?q=cron&amp;standby=true" />
    <?php endif; ?>
  <?php else: ?>
      <body style="background:none">
      <div id="page">
<?php endif; ?>

<?php if (getConf("site_offline") == 1): ?>
     <div class="alert alert-info"><?= t("offline.mode.is.active") ?></div>
<?php endif; ?>
