<?php
/**
 * New Bootstrap 5 page shell.
 *
 * This file is only included for routes explicitly listed in
 * system/includes/frontend.php. Legacy pages keep using header.php.
 */

if (!function_exists('ct_html')) {
  function ct_html($value) {
    return htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
  }
}

$frontend_module = isset($currentModule) ? (string) $currentModule : '';
$frontend_title = '';
if ($frontend_module !== '' && ($configured = getConf($frontend_module . "_name"))) {
  $frontend_title = (string) $configured;
}
if ($frontend_title === '') {
  if ($q === 'home') $frontend_title = t('home');
  elseif ($q === 'admin') $frontend_title = t('admin.settings');
  elseif ($q === 'admin/frontend') $frontend_title = t('frontend.preview');
  elseif ($q === 'login' || $q === 'login/newpwd') $frontend_title = t('login');
  elseif ($q === 'profile') $frontend_title = t('profile');
  else $frontend_title = (string) $q;
}

$frontend_noauth_pages = (isset($mapping["page_with_noauth"]) && is_array($mapping["page_with_noauth"]))
  ? $mapping["page_with_noauth"] : array();

$frontend_user_name = '';
if (isset($user) && is_object($user)) {
  $frontend_user_name = trim((string) ($user->vorname ?? '') . ' ' . (string) ($user->name ?? ''));
}

$frontend_config = array(
  'baseUrl' => (string) $base_url,
  'filesUrl' => rtrim((string) $base_url, '/') . '/' . ltrim((string) $files_dir, '/'),
  'route' => (string) $q,
  'csrfToken' => ct_csrf_token(),
  'assets' => array(
    'bootstrap' => ct_frontend_asset_version('bootstrap5'),
  ),
);
?>
<!DOCTYPE html>
<html lang="<?= ct_html(getConf('language', 'de')) ?>">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="csrf-token" content="<?= ct_html(ct_csrf_token()) ?>">
  <title><?= ct_html($sitename) ?> - <?= ct_html($frontend_title) ?></title>

  <link rel="preload" href="<?= ct_html(ct_frontend_asset_url('fonts/inter/InterVariable.woff2')) ?>" as="font" type="font/woff2" crossorigin>
  <?= ct_frontend_css('bootstrap-5.3.9/css/bootstrap.min.css', ct_frontend_asset_version('bootstrap5')) ?>
  <?= ct_frontend_css('theme.css') ?>

  <link href="<?= ct_html(rtrim((string) $base_url, '/') . '/' . ASSETS . '/frontend.css?v=' . rawurlencode((string) JS_VERSION)) ?>" rel="stylesheet">
  <?php if ($q === 'home'): ?><?= ct_frontend_css('home.css') ?><?php endif; ?>

  <script>
  window.CT = <?= json_encode($frontend_config, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>;
  </script>
  <?= ct_frontend_js('bootstrap-5.3.9/js/bootstrap.bundle.min.js', 'defer', ct_frontend_asset_version('bootstrap5')) ?>
  <script defer src="<?= ct_html(rtrim((string) $base_url, '/') . '/' . ASSETS . '/frontend.js?v=' . rawurlencode((string) JS_VERSION)) ?>"></script>
  <?php if ($q === 'home'): ?><?= ct_frontend_js('home.js', 'defer') ?><?php endif; ?>
  <?php if ($q === 'admin'): ?><?= ct_frontend_js('admin.js', 'defer') ?><?php endif; ?>
  <?php if (!empty($ct_frontend_hybrid)): ?><?php include __DIR__ . '/frontend_hybrid_assets.php'; ?><?php endif; ?>
</head>
<body class="ct-frontend<?= !empty($ct_frontend_hybrid) ? ' ct-hybrid' . ($q === 'churchdb' ? ' ct-cdb' : '') . ($q === 'churchcal' ? ' ct-cal' : '') : '' ?>">
  <a class="visually-hidden-focusable" href="#ct-main"><?= t('to.the.content') ?></a>

<?php if (!$embedded): ?>
  <nav class="navbar navbar-expand-lg ct-navbar sticky-top" aria-label="<?= t('main.navigation') ?>">
    <div class="container-fluid">
      <a class="navbar-brand d-flex align-items-center gap-2" href="?q=home">
        <?php if ($logo): ?><img src="<?= ct_html($logo) ?>" alt="" height="28"><?php endif; ?>
        <span><?= ct_html($sitename) ?></span>
      </a>
      <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#ct-navbar"
              aria-controls="ct-navbar" aria-expanded="false" aria-label="<?= t('toggle.navigation') ?>">
        <span class="navbar-toggler-icon"></span>
      </button>

      <div class="collapse navbar-collapse" id="ct-navbar">
        <ul class="navbar-nav me-auto mb-2 mb-lg-0">
          <?php foreach (churchcore_getModulesSorted() as $module_key): ?>
            <?php
              if (!getConf($module_key . "_name") || getConf($module_key . "_inmenu") != "1") continue;
              if (!user_access("view", $module_key) && !in_array($module_key, $frontend_noauth_pages, true)) continue;
              $is_active = ($frontend_module === $module_key);
            ?>
            <li class="nav-item">
              <a class="nav-link<?= $is_active ? ' active' : '' ?>" href="?q=<?= ct_html(rawurlencode((string) $module_key)) ?>"
                 <?= $is_active ? 'aria-current="page"' : '' ?>><?= ct_html(getConf($module_key . "_name")) ?></a>
            </li>
          <?php endforeach; ?>
        </ul>

        <?php if (userLoggedIn()): ?>
          <div class="dropdown">
            <button class="btn ct-user-button dropdown-toggle" type="button" data-bs-toggle="dropdown"
                    aria-expanded="false"><?= ct_html($frontend_user_name) ?></button>
            <ul class="dropdown-menu dropdown-menu-end">
              <?php if (user_access("view", "churchdb") && !empty($user->id)): ?>
                <li><a class="dropdown-item" href="?q=profile"><?= t('change.own.profil') ?></a></li>
              <?php endif; ?>
              <li><a class="dropdown-item" href="?q=profile"><?= isset($user->password) ? t('change.password') : t('set.password') ?></a></li>
              <?php if (user_access("administer settings", "churchcore")): ?>
                <li><a class="dropdown-item" href="?q=admin"><?= t('admin.settings') ?></a></li>
                <li><a class="dropdown-item" href="?q=admin/frontend"><?= t('frontend.preview') ?></a></li>
              <?php endif; ?>
              <li><hr class="dropdown-divider"></li>
              <li><a class="dropdown-item" href="?q=logout&amp;csrf_token=<?= ct_html(ct_csrf_token()) ?>"><?= t('logout') ?></a></li>
            </ul>
          </div>
        <?php elseif ($q !== 'login' && $q !== 'login/newpwd'): ?>
          <a class="btn btn-primary" href="?q=login"><?= t('login') ?></a>
        <?php endif; ?>
      </div>
    </div>
  </nav>
<?php endif; ?>

<?php if ($simulate): ?>
  <div class="alert alert-warning rounded-0 mb-0 d-flex flex-wrap align-items-center gap-2">
    <strong><?= t('simulation') ?>:</strong>
    <span><?= ct_html($frontend_user_name) ?></span>
    <a class="btn btn-sm btn-outline-dark" href="?q=simulate&amp;link=<?= ct_html(rawurlencode((string) $q)) ?>&amp;csrf_token=<?= ct_html(ct_csrf_token()) ?>"><?= t('exit.simulation') ?></a>
  </div>
<?php endif; ?>

<?php if (!empty($ct_frontend_hybrid)): ?>
  <div id="page" class="ct-legacy-page"></div>
  <div id="cdb_status" class="visually-hidden" aria-live="polite"></div>
<?php endif; ?>

  <main class="container-fluid ct-main" id="ct-main">
    <?php if (getConf("site_offline") == 1): ?>
      <div class="alert alert-info"><?= t("offline.mode.is.active") ?></div>
    <?php endif; ?>
