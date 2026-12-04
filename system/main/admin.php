<?php

/**
 * main function for admin
 *
 * @return string
 */
function admin_main() {
  global $config;

  $form = new CTForm('AdminForm', 'admin_saveSettings');

  $form->addField('site_name', '', 'INPUT_REQUIRED', t('site.name'))
    ->setValue($config['site_name']);

  $form->addField('site_logo', '', 'FILEUPLOAD', t('site.logo'))
    ->setValue(getConf('site_logo'));

  $form->addField('site_organisation', '', 'INPUT_REQUIRED', t('site.organisation'))
    ->setValue($config['site_organisation']);

  $form->addField('site_website', '', 'INPUT_REQUIRED', t('site.website'))
    ->setValue($config['site_website']);

  $form->addField('welcome', '', 'INPUT_REQUIRED', t('welcome.message'))
    ->setValue($config['welcome']);

  $form->addField('welcome_subtext', '', 'INPUT_REQUIRED', t('subtitle.welcome.message'))
    ->setValue($config['welcome_subtext']);

  $form->addField('button_churchstructure_name', '', 'INPUT_OPTIONAL', t('button.churchstructure.name'))
    ->setValue($config['button_churchstructure_name']);

  $form->addField('button_churchstructure_link', '', 'INPUT_OPTIONAL', t('button.churchstructure.link'))
    ->setValue($config['button_churchstructure_link']);

  $form->addField('login_message', '', 'INPUT_REQUIRED', t('welcome.message.before.login'))
    ->setValue($config['login_message']);
	
  $form->addField('invite_email_text', '', 'TEXTAREA', t('text.of.invitation.email'))
    ->setValue($config['invite_email_text']);

  $form->addField('admin_message', '', 'INPUT_OPTIONAL', t('admin.message.on.home.and.login.pages.for.planned.downtimes'))
    ->setValue(getConf('admin_message', ''));

  if (!isset($config['site_startpage'])) $config['site_startpage'] = 'home';
  $form->addField('site_startpage', '', 'INPUT_REQUIRED', t('startpage.for.siteX.standard.is.y', getConf('site_name'), '<i>home</i>'))
    ->setValue($config['site_startpage']);

  $form->addField('site_mail', '', 'EMAIL', t('emailaddress.for.site.as.sender.for.emails'))
    ->setValue($config['site_mail']);

  $form->addField('admin_mail', '', 'EMAIL', t('admin.emails.for.user.requests'))
    ->setValue(isset($config['admin_mail']) ? $config['admin_mail'] : $config['site_mail']);

  // iterate through modules for naming them
  $modules = churchcore_getModulesSorted(false, true);
  foreach ($modules as $module) {
    $form->addField($module . '_name', '', 'INPUT_OPTIONAL', t('name.for.moduleX.keep.empty.to.deactivate', "<i>$module</i>"))
      ->setValue(getConf($module . '_name', ''));
  }

  $form->addField('max_uploadfile_size_kb', '', 'INPUT_REQUIRED', t('max.upload.size.in.kb'))
    ->setValue($config['max_uploadfile_size_kb']);

  $form->addField('cronjob_delay', '', 'INPUT_REQUIRED', t('time.in.seconds.beetwen.cronjobs.with.explanation'))
    ->setValue($config['cronjob_delay']);

  $form->addField('timezone', '', 'INPUT_REQUIRED', t('standard.timezone.like.europe.berlin'))
    ->setValue($config['timezone']);
	
  $form->addField('accept_datasecurity', '', 'CHECKBOX', t('datasecurity.activation', '<i>'. t('accept_datasecurity') . '</i>'))
    ->setValue($config['accept_datasecurity']);

  $form->addField('show_remember_me', '', 'CHECKBOX', t('show.remember.me.on.login.page', '<i>'. t('remember.me') . '</i>'))
    ->setValue($config['show_remember_me']);

  $form->addField('mail_enabled', '', 'CHECKBOX', t('enable.sending.emails'))
    ->setValue($config['mail_enabled']);

  $form->addField('site_offline', '', 'CHECKBOX', t('disable.site'))
    ->setValue($config['site_offline']);

  $form->addButton(t('save'), 'ok');

  $txtCommonForm = $form->renderBootstrap5(false);

  // iterate through modules getting the admin forms
  $m = array ();
  foreach ($modules as $module) {
    include_once (constant(strtoupper($module)) . "/$module.php");
    if (function_exists($module . "_getAdminForm")) {
      $form = call_user_func($module . "_getAdminForm");
      if ($form) $m[$module] = $form->renderBootstrap5();
    }
  }

  $txt = '<div class="ct-page-header"><div>';
  $txt .= '<h1>' . t("settings.for", getConf("site_name")) . '</h1>';
  $txt .= '<p class="ct-muted mb-0">' . t('admin.settings.info.text') . '</p>';
  $txt .= '</div></div>';

  $txt .= '<div class="ct-card ct-admin-card">';
  $txt .= '<div class="card-header p-0"><ul class="nav nav-tabs card-header-tabs px-2 pt-1" role="tablist">';
  $txt .= '<li class="nav-item" role="presentation">'
        . '<button class="nav-link active" id="tab-general-link" data-bs-toggle="tab"'
        . ' data-bs-target="#tab-general" type="button" role="tab"'
        . ' aria-controls="tab-general" aria-selected="true">' . t("general") . '</button></li>';
  foreach ($modules as $module) {
    if (isset($m[$module]) && getConf($module . "_name")) {
      $tabId = 'tab-' . preg_replace('/[^A-Za-z0-9_-]/', '', (string) $module);
      $txt .= '<li class="nav-item" role="presentation">'
            . '<button class="nav-link" id="' . ct_html($tabId) . '-link" data-bs-toggle="tab"'
            . ' data-bs-target="#' . ct_html($tabId) . '" type="button" role="tab"'
            . ' aria-controls="' . ct_html($tabId) . '" aria-selected="false">'
            . ct_html(getConf($module . "_name")) . '</button></li>';
    }
  }
  $txt .= '</ul></div>';
  $txt .= '<div class="card-body p-4 p-md-5"><div class="tab-content">';
  $txt .= '<div class="tab-pane fade show active" id="tab-general" role="tabpanel"'
        . ' aria-labelledby="tab-general-link">' . $txtCommonForm . '</div>';

  foreach ($modules as $module) if (isset($m[$module])) {
    $tabId = 'tab-' . preg_replace('/[^A-Za-z0-9_-]/', '', (string) $module);
    $txt .= '<div class="tab-pane fade" id="' . ct_html($tabId) . '" role="tabpanel">'
          . $m[$module] . '</div>';
  }

  $txt .= '</div></div></div>';

  return $txt;
}

function churchadmin_validateAdminForm($key, $val) {
  if ($key=="max_uploadfile_size_kb") {
    try {
      new qqFileUploader(array(), $val*1000);
    }
    catch (Exception $e) {
      return $e->getMessage();
    }
  }
  return true;
}


/**
 * save admin settings and reload config
 *
 * TODO: feature: automatically downsize logo file
 *
 * @param CTForm $form
 */
function admin_saveSettings($form) {

  $modules = churchcore_getModulesSorted(false, true);
  $modules[] = "churchadmin";
  foreach ($modules as $module) {
    foreach ($form->fields as $key => $value) {
      if (function_exists($module . "_validateAdminForm")) {
        $res = call_user_func($module . "_validateAdminForm", $key, $value->getValue());
        if ($res !== true) {
          $form->fields[$key]->setError($res);
          addErrorMessage(t("error.occured") . ": " . $res);
          return;
        }
      }
    }
  }

  foreach ($form->fields as $key => $value) {
    db_query("INSERT INTO {cc_config} (name, value)
              VALUES (:name,:value)
              ON DUPLICATE KEY UPDATE value=:value_upd", array (":name" => $key, ":value" => $value, ":value_upd" => $value));
  }
  // TODO: test if max_uploadfile_size_kb is bigger then allowed in php.ini
  loadDBConfig();
}


function admin__uploadfile() {
  global $files_dir, $config;

  include_once (CHURCHCORE . "/uploadFile.php");
  churchcore__uploadFile();
}

/**
 * Upload a site logo for the new admin form.
 *
 * This replaces the jQuery uploader for the Bootstrap 5 page. The file is
 * stored below sites/<site>/files/logo and its filename is written to the
 * hidden form field. The configuration value is only changed when the form is
 * saved.
 *
 * @return void
 */
function admin__uploadlogo() {
  global $files_dir;

  if (!user_access("administer settings", "churchcore")) {
    drupal_json_output(jsend()->error(t('no.permission.for', t('admin.settings'))), 403);
  }
  if (!ct_csrf_validate()) {
    drupal_json_output(jsend()->error(t('error.occured')), 403);
  }
  if (!isset($_FILES['logo']) || !is_array($_FILES['logo'])) {
    drupal_json_output(jsend()->fail(t('no.uploaded.files')));
  }

  $file = $_FILES['logo'];
  if (!isset($file['error']) || $file['error'] !== UPLOAD_ERR_OK) {
    drupal_json_output(jsend()->fail(t('could.not.save.file.upload.canceled.or.server.error')));
  }
  if (!isset($file['tmp_name']) || !is_uploaded_file($file['tmp_name'])) {
    drupal_json_output(jsend()->fail(t('no.uploaded.files')));
  }

  $sizeLimit = ($s = (int) getConf('max_uploadfile_size_kb')) > 0 ? $s * 1024 : 10 * 1024 * 1024;
  if ((int) $file['size'] > $sizeLimit) {
    drupal_json_output(jsend()->fail(t('file.is.to.large')));
  }

  $extension = strtolower(pathinfo((string) $file['name'], PATHINFO_EXTENSION));
  $allowed = array(
    'png'  => 'image/png',
    'jpg'  => 'image/jpeg',
    'jpeg' => 'image/jpeg',
    'gif'  => 'image/gif',
    'webp' => 'image/webp',
  );
  if (!isset($allowed[$extension])) {
    drupal_json_output(jsend()->fail(t('invalid.fileextension.should.be.one.of.this', 'png, jpg, jpeg, gif, webp')));
  }

  $image = @getimagesize($file['tmp_name']);
  if (!$image || !isset($image['mime']) || $image['mime'] !== $allowed[$extension]
      || (int) $image[0] <= 0 || (int) $image[1] <= 0) {
    drupal_json_output(jsend()->fail(t('invalid.fileextension.should.be.one.of.this', 'png, jpg, jpeg, gif, webp')));
  }

  $dir = rtrim((string) $files_dir, '/\\') . '/files/logo';
  if (!is_dir($dir) && !@mkdir($dir, 0750, true)) {
    drupal_json_output(jsend()->error(t('error.occured')));
  }
  if (!is_writable($dir)) {
    drupal_json_output(jsend()->error(t('permission.denied.write.dir', $dir)));
  }

  $filename = 'logo_' . bin2hex(random_bytes(8)) . '.' . $extension;
  $target = $dir . '/' . $filename;
  if (!move_uploaded_file($file['tmp_name'], $target)) {
    drupal_json_output(jsend()->error(t('could.not.save.file.upload.canceled.or.server.error')));
  }
  @chmod($target, 0640);

  drupal_json_output(jsend()->success(array('filename' => $filename)));
}

function admin__ajax() {
  $module = new CTAdminModule("admin");
  $ajax = new CTAjaxHandler($module);

  drupal_json_output($ajax->call());
}
