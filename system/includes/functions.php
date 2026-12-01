<?php
/**
 *  core functions used in churchtools
 */

/**
 * @ignore
 */
//if (!defined('IN_CT')) exit; //TODO: should this be added to each php file to prevent using it from outside CT?

/**
 * autoloads needed classes
 * TODO: need module home to be handled separate?
 * can we identify core classes without file_exists?
 * look at http://php.net/manual/en/function.spl-autoload.php if we should use this instead
 *
 * @param string $class_name
 * @return nothing
 *
 **/
function my_autoload($class_name)
{
  // Class names must be plain PHP identifiers. Never build include paths from
  // arbitrary request data (currentModule is derived from ?q=).
  if (!is_string($class_name) || !preg_match('/^[A-Za-z_][A-Za-z0-9_]*$/', $class_name)) {
    return;
  }

  $core_file = CHURCHCORE . CLASSES . "/" . $class_name . '.class.php';
  if (is_file($core_file)) {
    include $core_file;
    return;
  }

  $module = isset($GLOBALS['currentModule']) ? strtoupper((string) $GLOBALS['currentModule']) : '';
  $allowed_modules = array('CHURCHCORE', 'CHURCHCAL', 'CHURCHDB', 'CHURCHSERVICE',
                           'CHURCHRESOURCE', 'CHURCHWIKI', 'CHURCHREPORT');
  if ($module !== '' && in_array($module, $allowed_modules, true) && defined($module)) {
    $module_file = constant($module) . CLASSES . "/" . $class_name . '.class.php';
    if (is_file($module_file)) {
      include $module_file;
    }
  }
}
spl_autoload_register('my_autoload');

function includePlugins() {
  $res = glob("system/main/plugins/*.php");
  if ($res!==false) {
    foreach ($res as $filename) {
      if (is_file($filename) && !is_link($filename)) include $filename;
    }
  }
}


/**
 * Read var from $_REQUEST or from any other array and return the value or default.
 * $_REQUEST as default array doesnt work.
 *
 * @param array $var
 * @param bool $default; default false
 * @param array $array as reference; default false ==> $_REQUEST is used, or any array
 * @return mixed value
 */
function getVar($var, $default = false, &$array = false) {
  // Use an explicit, deterministic source: query string plus POST body
  // (POST wins). Cookies and server variables must never silently override
  // application parameters.
  if ($array === false) $array = array_merge($_GET, $_POST);
  $var = isset($array[$var]) ? $array[$var] : $default;
  return $var;
}

/**
 * Typed request helpers. Use these for values that are not arrays.
 */
function getVarString($var, $default = '', $array = false) {
  $value = ($array === false) ? getVar($var, $default) : getVar($var, $default, $array);
  return is_string($value) ? $value : $default;
}

function getVarInt($var, $default = 0, $array = false) {
  $value = ($array === false) ? getVar($var, $default) : getVar($var, $default, $array);
  if (is_int($value)) return $value;
  if (is_string($value) && preg_match('/^-?[0-9]{1,20}$/', $value)) return (int) $value;
  return $default;
}

function getVarBool($var, $default = false, $array = false) {
  $value = ($array === false) ? getVar($var, $default) : getVar($var, $default, $array);
  if (is_bool($value)) return $value;
  if (is_int($value)) return $value !== 0;
  if (is_string($value)) {
    if (in_array(strtolower($value), array('1', 'true', 'yes', 'on'), true)) return true;
    if (in_array(strtolower($value), array('0', 'false', 'no', 'off', ''), true)) return false;
  }
  return $default;
}

function get_get($var, $default = false) {
  return getVar($var, $default, $_GET);
}

function get_post($var, $default = false) {
  return getVar($var, $default, $_POST);
}

/**
 * Short HTML-escaping helper for templates and output code.
 */
function ct_h($value) {
  return htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

/**
 * Per-session CSRF token.
 */
function ct_csrf_token() {
  if (session_status() !== PHP_SESSION_ACTIVE) {
    return '';
  }
  if (empty($_SESSION['csrf_token']) || !is_string($_SESSION['csrf_token'])) {
    $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
  }
  return $_SESSION['csrf_token'];
}

/**
 * Validate a CSRF token from POST, query string or the X-CSRF-Token header.
 */
function ct_csrf_validate($token = null) {
  if ($token === null) {
    if (isset($_POST['csrf_token'])) $token = $_POST['csrf_token'];
    elseif (isset($_GET['csrf_token'])) $token = $_GET['csrf_token'];
    elseif (isset($_SERVER['HTTP_X_CSRF_TOKEN'])) $token = $_SERVER['HTTP_X_CSRF_TOKEN'];
    else $token = '';
  }
  if (!is_string($token) || $token === '') return false;
  $expected = (session_status() === PHP_SESSION_ACTIVE && isset($_SESSION['csrf_token']))
              ? (string) $_SESSION['csrf_token'] : '';
  return $expected !== '' && hash_equals($expected, $token);
}

/**
 * Hidden input for HTML forms.
 */
function ct_csrf_field() {
  return '<input type="hidden" name="csrf_token" value="'
       . htmlspecialchars(ct_csrf_token(), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8') . '">';
}

/**
 * Read var from $config or $mapping and return the value or default.
 *
 * @param array $var
 * @param mixed $default; default false
 * @return mixed value
 */
function getConf($var, $default = false) {
  global $config, $mapping;

  $var = isset($config[$var]) ? $config[$var] : (isset($mapping[$var]) ? $mapping[$var] : $default);
  return $var;
}

/**
 * Delete all files in folder $dir
 *
 * @param string $dir; directory name
 */
function cleanDir($dir) {
  if (!is_string($dir) || strpos($dir, '..') !== false || !is_dir($dir)) return;
  $objects = scandir($dir);
  foreach ($objects as $object) {
    if ($object != "." && $object != "..") {
      if (!is_dir($dir."/".$object)) {
        unlink($dir."/".$object);
      }
    }
  }
}

/**
 * Recursively delete all files and directories in folder $dir
 * TODO: not used
 *
 * @param string $dir; directory name
 */
function rrmDir($dir) {
  if (!is_string($dir) || strpos($dir, '..') !== false || !is_dir($dir)) return;
  $objects = scandir($dir);
  foreach ($objects as $object) {
    if ($object != "." && $object != "..") {
      $path = $dir."/".$object;
      if (is_link($path) || !is_dir($path)) unlink($path);
      else rrmDir($path);
    }
  }
  reset($objects);
  rmdir($dir);
}

/**
 * Get the base url in form of http(s)://subdomain.churchtools.de/ or http(s)://server.de/churchtools/
 *
 * @return string
 */
// TODO: please explain where/whats the problem with the urls
// function getBaseUrl() {
//   // get path part from requested url and remove index.php
//   $baseUrl = str_replace('index.php', '', parse_url($_SERVER['HTTP_HOST']. $_SERVER['REQUEST_URI'], PHP_URL_PATH));
//   // add http(s):// and assure a single trailing /
//   $baseUrl = (!empty($_SERVER['HTTPS']) ? "https://" : "http://"). trim($baseUrl, '/') . '/';
//   // echo " ::: URL: $baseUrl ::: ";
//
//   return $baseUrl;
// }

/**
 * Get the base url in form of http(s)://subdomain.churchtools.de/ or http(s)://server.de/churchtools/
 *
 * @return string
 */
function getBaseUrl() {
  // Prefer an explicitly configured canonical URL. This is the only reliable
  // protection against Host-header poisoning in links that are sent by mail
  // (password reset, one-time login keys, invitations, ...).
  $configured = getConf('site_url', false);
  if (!$configured) $configured = getConf('base_url', false);
  if (is_string($configured) && $configured !== '') {
    $parts = parse_url($configured);
    if (is_array($parts) && !empty($parts['host'])
        && preg_match('/^[A-Za-z0-9](?:[A-Za-z0-9.\-]{0,251}[A-Za-z0-9])?$/', $parts['host'])
        && in_array(strtolower(isset($parts['scheme']) ? $parts['scheme'] : 'https'), array('http', 'https'), true)) {
      return rtrim($configured, '/') . '/';
    }
  }

  $host_pattern = '/^(?:\[[0-9A-Fa-f:.]+\]|[A-Za-z0-9](?:[A-Za-z0-9.\-]{0,251}[A-Za-z0-9])?)(?::[0-9]{1,5})?$/';

  // HTTP_HOST is client controlled. Only accept a syntactically valid host
  // name (optionally with port); otherwise fall back to SERVER_NAME.
  $host = isset($_SERVER['HTTP_HOST']) ? trim((string) $_SERVER['HTTP_HOST']) : '';
  if (!preg_match($host_pattern, $host)) {
    $host = isset($_SERVER['SERVER_NAME']) ? trim((string) $_SERVER['SERVER_NAME']) : '';
    if (!preg_match('/^(?:\[[0-9A-Fa-f:.]+\]|[A-Za-z0-9](?:[A-Za-z0-9.\-]{0,251}[A-Za-z0-9])?)$/', $host)) {
      $host = 'localhost';
    }
  }

  $b = isset($_SERVER['REQUEST_URI']) ? (string) $_SERVER['REQUEST_URI'] : '/';
  $b = preg_replace('/[\r\n].*/s', '', $b); // never allow header/response splitting
  if (strpos($b, "/index.php") !== false)
    $b = substr($b, 0, strpos($b, "/index.php"));
  if (strpos($b, "?") !== false)
    $b = substr($b, 0, strpos($b, "?"));
  // Only allow characters that may legitimately occur in a URL path.
  if (!preg_match('#^[A-Za-z0-9_./~%\-]*$#', $b)) $b = '/';

  $baseUrl = $host . $b;
  if ($baseUrl === '' || substr($baseUrl, -1) != "/")
    $baseUrl .= "/";
  $https = (!empty($_SERVER['HTTPS']) && strtolower((string) $_SERVER['HTTPS']) !== 'off');
  if ($https)
    $baseUrl = "https://" . $baseUrl;
  else $baseUrl = "http://" . $baseUrl;

  return $baseUrl;
}

function getCurrentUser() {
  global $user;
  return $user;
}

/**
 * Get html or txt template. If no data is specified, return content (to eval later).
 * Otherwise replace variables with data and return eval'ed content
 *
 * Always available variables are:
 *  $user from globals and $name, $surename, $nickname of $user
 *  $sitename
 *  $modulename
 * They will be overwritten by variables of $data.
 *
 * @param string $template, may include an folder like email/filename
 * @param string $module
 * @param array  $data; default: false
 * @param string $type; default: html, txt or any other file extension
 */
function getTemplateContent($template, $module, $data = false, $type = 'html', $language = null) {
  if (!$language) $language = getConf("language");
  if (!$type) $type = 'html';

  // Everything below is used in a filesystem path. The language in particular
  // can originate from a user setting/cookie, so it must never contain path
  // separators or "..". The same applies to the template and module names.
  if (!is_string($template) || !preg_match('#^[A-Za-z0-9_\-/]+$#', $template)) {
    throw new CTFail(t('template.x.not.found', (string) $template));
  }
  if (!is_string($module) || !preg_match('/^[A-Za-z][A-Za-z0-9_]*$/', $module)) {
    throw new CTFail(t('template.x.not.found', "$template.$type"));
  }
  if (!is_string($type) || !preg_match('/^[A-Za-z0-9]{1,10}$/', $type)) $type = 'html';
  if (!is_string($language) || !preg_match('/^[A-Za-z]{2}(?:_[A-Za-z]{2})?$/', $language)) {
    $language = DEFAULT_LANGUAGE;
  }

  $module_const = strtoupper($module);
  $allowed_modules = array('CHURCHCORE', 'CHURCHCAL', 'CHURCHDB', 'CHURCHSERVICE',
                           'CHURCHRESOURCE', 'CHURCHWIKI', 'CHURCHREPORT');
  if (!in_array($module_const, $allowed_modules, true) || !defined($module_const)) {
    throw new CTFail(t('template.x.not.found', "$template.$type"));
  }
  $template_dir = realpath(constant($module_const) . TEMPLATES);
  if ($template_dir === false) throw new CTFail(t('template.x.not.found', "$template.$type"));

  $lang = '_'. $language;
  $defaultLang = '_en';
  $template = constant($module_const) . TEMPLATES . "/$template";
  $filename = "$template$lang.$type";

  // try to find template file for current or default lang or lang independently or as plain text with or without lang
  if (file_exists("$template$lang.$type"))             $filename = "$template$lang.$type";
  elseif (file_exists("$template$defaultLang.$type"))  $filename = "$template$defaultLang.$type";
  elseif (file_exists("$template.$type"))              $filename = "$template.$type";
  elseif (file_exists("$template$lang.txt"))           $filename = "$template$lang.txt";
  elseif (file_exists("$template$defaultLang.txt"))    $filename = "$template$defaultLang.txt";
  elseif (file_exists("$template.txt"))                $filename = "$template.txt";

  $real_filename = realpath($filename);
  if ($real_filename === false
      || strpos($real_filename, rtrim($template_dir, DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR) !== 0) {
    throw new CTFail(t('template.x.not.found', "$template.$type"));
  }
  $filename = $real_filename;

  //get template content; templates are trusted files below the module folder
  if (empty($data)) return '?>' . file_get_contents($filename);

  // else extract data into the current symbol table and include the template
  $user = getCurrentUser(); // Get $user not through globals, otherwise it could overloaded through extract()!!
  $nickname = isset($user->spitzname) ? $user->spitzname : (isset($user->vorname) ? $user->vorname : '');
  $surname  = isset($user->vorname) ? $user->vorname : '';
  $name     = isset($user->name) ? $user->name : '';
  $sitename = getConf('site_name');
  $siteorganisation = getConf('site_organisation');
  $sitewebsite = getConf('site_website');
  $modulename = getConf($module . '_name', $module);

  $default_vars = array(
    'user'             => $user,
    'nickname'         => $nickname,
    'surname'          => $surname,
    'name'             => $name,
    'sitename'         => $sitename,
    'siteorganisation' => $siteorganisation,
    'sitewebsite'      => $sitewebsite,
    'modulename'       => $modulename,
  );
  if (!is_array($data)) $data = array();

  // EXTR_SKIP protects the two closure parameters (especially the template
  // path) from being overwritten by keys in $data. All other variables,
  // including the documented defaults above, may be overridden by $data.
  $render = function ($__ct_file, array $__ct_vars) {
    extract($__ct_vars, EXTR_SKIP);
    include $__ct_file;
  };
  ob_start();
  $render($filename, array_merge($default_vars, $data));
  $content = ob_get_contents();
  ob_end_clean();
  if (!$content) throw new CTFail(t('error.occured'));  //TODO: refine error message

  return $content;
}

/**
 * TODO: not finished function, maybe not needed
 *
 * @param string $template
 * @param string $module
 */
function getTemplateContentTemp($template, $module, $params) {
  if (!is_string($template) || !preg_match('#^[A-Za-z0-9_\-/]+$#', $template)) return '';
  if (!is_string($module) || !preg_match('/^[A-Za-z][A-Za-z0-9_]*$/', $module)) return '';
  $module_const = strtoupper($module);
  $allowed_modules = array('CHURCHCORE', 'CHURCHCAL', 'CHURCHDB', 'CHURCHSERVICE',
                           'CHURCHRESOURCE', 'CHURCHWIKI', 'CHURCHREPORT');
  if (!in_array($module_const, $allowed_modules, true) || !defined($module_const)) return '';
  $template_dir = realpath(constant($module_const) . TEMPLATES);
  $filename = realpath(constant($module_const) . TEMPLATES . "/$template.html");
  if ($template_dir === false || $filename === false
      || strpos($filename, rtrim($template_dir, DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR) !== 0) return '';
  if (is_array($params)) extract($params, EXTR_SKIP);
  ob_start();
  include($filename);
//   include(constant(strtoupper($module)) . TEMPLATES . (empty($hasError) ? "/$template.html" : 'error.html'));
  $content = ob_get_contents();
  ob_end_clean();

  return $content;
}

$filters;
function addFilter($filterName, $funcName, $prio = 10) {
  global $filters;
  $filters[$filterName][$prio] = array('function' => $funcName);
}

function applyFilter($filterName, $value) {
  global $filters;
  if (!isset($filters[$filterName])) return $value;

  ksort($filters[$filterName]);
  do {
    foreach( (array) current($filters[$filterName]) as $the_ )
    if ( !is_null($the_) ){
      $args = array();
      $args[0] = $value;
      $value = call_user_func_array($the_, $args);
    }
  } while ( next($filters[$filterName]) !== false);
  return $value;
}

/**
 * get black or white color, depending on contrast to $hexcolor
 * used for nice, readable calendar colors
 *
 * @author http://24ways.org/2010/calculating-color-contrast/
 * first tri lines added
 *
 * @param string $hexcolor
 * @return string
 */
function getContrastYIQ($hexcolor){
  /**
   * TODO: add config setting for black, white, automatic?
   */
  $hexcolor = trim($hexcolor, '#');
  if ($hexcolor == 'black') $hexcolor = "000000";
  if ($hexcolor == 'white') $hexcolor = "ffffff";
  $r = hexdec(substr($hexcolor,0,2));
  $g = hexdec(substr($hexcolor,2,2));
  $b = hexdec(substr($hexcolor,4,2));
  $yiq = (($r*299)+($g*587)+($b*114))/1000;

  return ($yiq >= 156) ? 'black' : 'white'; // original value was 128
}
