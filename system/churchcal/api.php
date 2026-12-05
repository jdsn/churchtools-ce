<?php
/**
 * ChurchCal typed JSON API.
 *
 * Reads:
 *   index.php?q=churchcal/api&v=1&resource=master
 *   index.php?q=churchcal/api&v=1&resource=events&category_ids=1,2
 *   index.php?q=churchcal/api&v=1&resource=birthdays[&all=1]
 *   index.php?q=churchcal/api&v=1&resource=my-services
 *   index.php?q=churchcal/api&v=1&resource=absents[&cal_ids=1,2|&person_id=3]
 *   index.php?q=churchcal/api&v=1&resource=resource&resource_id=1,2
 *   index.php?q=churchcal/api&v=1&resource=shares&cat_id=1
 *   index.php?q=churchcal/api&v=1&resource=allowed-people&category_id=1
 *   index.php?q=churchcal/api&v=1&resource=event-templates
 *   index.php?q=churchcal/api&v=1&resource=allowed-groups
 *   index.php?q=churchcal/api&v=1&resource=allowed-persons
 *
 * Writes (POST JSON, X-CSRF-Token required):
 *   resource=settings        {sub, val}
 *   resource=category        {id?, bezeichnung, sortkey, ...}
 *   resource=category-delete {id}
 *   resource=shares-save     {cat_id, person, gruppe}
 *   resource=event-create    {bezeichnung, category_id, startdate, ...}
 *   resource=event-update    {id, bezeichnung, category_id, startdate, ...}
 *   resource=event-delete    {event: {id, category_id, ...}}
 *   resource=event-splitt    {newEvent, pastEvent, splitDate, untilEnd_yn}
 *   resource=event-change-impact {newEvent, originEvent, pastEvent, ...}
 *
 * The endpoints delegate to the existing ChurchCal functions so the calendar
 * keeps its current permission rules, repeat expansion and date formats. The
 * response uses the same typed envelope as the ChurchDB and ChurchReport APIs:
 *
 *   success: {data, meta, links}
 *   error:   {errors: [{code, message, fields?}]}
 */

include_once(__DIR__ . '/churchcal_db.php');
include_once(__DIR__ . '/churchcal.php');
include_once(__DIR__ . '/classes/CTChurchCalModule.class.php');

/**
 * Send a typed API error response and stop.
 *
 * @param string $code Machine-readable error code.
 * @param string $message Human-readable message.
 * @param int $status HTTP status.
 * @return void
 */
function churchcal_api_error($code, $message, $status = 400) {
  drupal_json_output(array(
    'errors' => array(array(
      'code' => (string) $code,
      'message' => (string) $message,
    )),
  ), (int) $status);
  exit;
}

/**
 * Send a successful API response and stop.
 *
 * @param mixed $data Result payload.
 * @param array $meta Metadata.
 * @param array $links Links.
 * @param int $status HTTP status.
 * @return void
 */
function churchcal_api_success($data, $meta = array(), $links = array(), $status = 200) {
  drupal_json_output(array(
    'data' => $data,
    'meta' => $meta,
    'links' => $links,
  ), (int) $status);
  exit;
}

/**
 * Require a module right or stop with a typed 403.
 *
 * @param string $right Right name.
 * @param string $module Module name.
 * @return void
 */
function churchcal_api_require($right, $module) {
  if (!user_access($right, $module)) {
    churchcal_api_error('forbidden', 'No permission to read this resource.', 403);
  }
}

/**
 * Require a logged-in user.
 *
 * @return void
 */
function churchcal_api_require_login() {
  if (!userLoggedIn()) {
    churchcal_api_error('unauthorized', 'Login required for this resource.', 401);
  }
}

/**
 * Read a positive integer list from a parameter.
 *
 * Accepts both repeated parameters and comma-separated values.
 *
 * @param array $params Request parameters.
 * @param string $name Parameter name.
 * @return array<int, int>
 */
function churchcal_api_ids($params, $name) {
  $raw = isset($params[$name]) ? $params[$name] : '';
  if (is_array($raw)) {
    $values = $raw;
  }
  else {
    $values = explode(',', (string) $raw);
  }
  $ids = array();
  foreach ($values as $value) {
    if (is_array($value)) continue;
    $id = (int) $value;
    if ($id > 0) $ids[$id] = $id;
  }
  return array_values($ids);
}

/**
 * Collect query, form and JSON body parameters.
 *
 * @return array
 */
function churchcal_api_request_params() {
  $params = array_merge($_GET, $_POST);
  $contentType = isset($_SERVER['CONTENT_TYPE']) ? (string) $_SERVER['CONTENT_TYPE'] : '';
  if (stripos($contentType, 'application/json') !== false) {
    $raw = file_get_contents('php://input');
    if ($raw !== '') {
      $json = json_decode($raw, true);
      if (!is_array($json)) {
        churchcal_api_error('invalid_json', 'The request body is not valid JSON.', 400);
      }
      $params = array_merge($params, $json);
      // Legacy event functions read a few options via getVar(), which uses
      // $_POST. Mirror the decoded body there so informMe/informCreator keep
      // working through the typed endpoint.
      $_POST = array_merge($_POST, $json);
    }
  }
  return $params;
}

/**
 * API entry point.
 *
 * @return void
 */
function churchcal__api() {
  $params = churchcal_api_request_params();
  $method = isset($_SERVER['REQUEST_METHOD']) ? strtoupper((string) $_SERVER['REQUEST_METHOD']) : 'GET';
  $resource = isset($params['resource']) ? (string) $params['resource'] : '';

  if ($resource === '') {
    churchcal_api_error('missing_resource', 'The resource parameter is required.', 400);
  }
  if ($method !== 'GET' && $method !== 'POST') {
    churchcal_api_error('method_not_allowed', 'Only GET and POST are supported.', 405);
  }
  if ($method === 'POST' && !ct_csrf_validate()) {
    churchcal_api_error('invalid_csrf', 'Invalid CSRF token.', 403);
  }

  try {
    switch ($resource) {
      case 'master':
        $module = new CTChurchCalModule('churchcal');
        churchcal_api_success($module->getMasterData());
        break;

      case 'events':
        $ids = churchcal_api_ids($params, 'category_ids');
        if (!count($ids)) {
          churchcal_api_success(new stdClass());
          break;
        }
        // Only return categories the current user may actually view. Anonymous
        // visitors get the public categories, because the legacy calendar also
        // exposes those without a login.
        $allowed = churchcal_getAllowedCategories(true, true);
        $allowedIds = array_map('intval', array_keys((array) $allowed));
        $ids = array_values(array_intersect($ids, $allowedIds));
        if (!count($ids)) {
          churchcal_api_success(new stdClass());
          break;
        }
        churchcal_api_success(churchcal_getCalPerCategory(array('category_ids' => $ids)));
        break;

      case 'birthdays':
        churchcal_api_require_login();
        churchcal_api_require('view', 'churchcal');
        $birthdayParams = array();
        if (getVarBool('all')) $birthdayParams['all'] = true;
        churchcal_api_success(churchcal_getBirthdays($birthdayParams));
        break;

      case 'my-services':
        churchcal_api_require('view', 'churchservice');
        churchcal_api_success(churchcal_getMyServices());
        break;

      case 'absents':
        churchcal_api_require_login();
        churchcal_api_require('view', 'churchcal');
        $absentParams = array();
        $calIds = churchcal_api_ids($params, 'cal_ids');
        if (count($calIds)) $absentParams['cal_ids'] = $calIds;
        $personId = isset($params['person_id']) ? (int) $params['person_id'] : 0;
        if ($personId > 0) $absentParams['person_id'] = $personId;
        churchcal_api_success(churchcal_getAbsents($absentParams));
        break;

      case 'resource':
        churchcal_api_require('view', 'churchresource');
        $ids = churchcal_api_ids($params, 'resource_id');
        if (!count($ids)) {
          churchcal_api_success(new stdClass());
          break;
        }
        churchcal_api_success(churchcal_getResource(array('resource_id' => $ids)));
        break;

      case 'shares':
        churchcal_api_require_login();
        churchcal_api_require('view', 'churchcal');
        $catId = isset($params['cat_id']) ? (int) $params['cat_id'] : 0;
        if ($catId <= 0) {
          churchcal_api_error('missing_category', 'The cat_id parameter is required.', 422);
        }
        churchcal_api_success(churchcal_getShares(array('cat_id' => $catId)));
        break;

      case 'allowed-people':
        churchcal_api_require_login();
        churchcal_api_require('view', 'churchcal');
        $categoryId = isset($params['category_id']) ? (int) $params['category_id'] : 0;
        if ($categoryId <= 0) {
          churchcal_api_error('missing_category', 'The category_id parameter is required.', 422);
        }
        $allowed = churchcal_getAllowedCategories(true, true);
        if (!isset($allowed[$categoryId])) {
          churchcal_api_error('forbidden', 'No permission to read this calendar category.', 403);
        }
        $module = new CTChurchCalModule('churchcal');
        churchcal_api_success($module->getAllowedPeopleForCalender(array('category_id' => $categoryId)));
        break;

      case 'event-templates':
        churchcal_api_require_login();
        churchcal_api_require('view', 'churchcal');
        churchcal_api_success(churchcore_getTableData('cs_eventtemplate', 'sortkey'));
        break;

      case 'allowed-groups':
        churchcal_api_require('view', 'churchdb');
        churchcal_api_success(churchcal_getAllowedGroups());
        break;

      case 'allowed-persons':
        churchcal_api_require('view', 'churchdb');
        churchcal_api_success(churchcal_getAllowedPersons());
        break;

      case 'settings':
        if ($method !== 'POST') {
          churchcal_api_error('method_not_allowed', 'Use POST to save a setting.', 405);
        }
        churchcal_api_require_login();
        $sub = isset($params['sub']) ? (string) $params['sub'] : '';
        if ($sub === '') {
          churchcal_api_error('missing_setting', 'The sub parameter is required.', 422);
        }
        $module = new CTChurchCalModule('churchcal');
        $val = array_key_exists('val', $params) ? $params['val'] : null;
        // The legacy form layer always sent scalar settings as strings. Keep
        // that behaviour so numeric 0 is stored instead of deleting the row
        // (saveSetting treats a null value as "remove this setting").
        if (is_bool($val)) $val = $val ? '1' : '0';
        elseif (is_int($val) || is_float($val)) $val = (string) $val;
        $module->saveSetting(array(
          'sub' => $sub,
          'val' => $val,
        ));
        churchcal_api_success(null);
        break;

      case 'category':
        if ($method !== 'POST') {
          churchcal_api_error('method_not_allowed', 'Use POST to save a category.', 405);
        }
        churchcal_api_require_login();
        if (!isset($params['bezeichnung'], $params['privat_yn'], $params['oeffentlich_yn'])) {
          churchcal_api_error('missing_category_fields', 'bezeichnung, privat_yn and oeffentlich_yn are required.', 422);
        }
        churchcal_api_success(churchcal_saveCategory($params));
        break;

      case 'category-delete':
        if ($method !== 'POST') {
          churchcal_api_error('method_not_allowed', 'Use POST to delete a category.', 405);
        }
        churchcal_api_require_login();
        $id = isset($params['id']) ? (int) $params['id'] : 0;
        if ($id <= 0) {
          churchcal_api_error('missing_category', 'The id parameter is required.', 422);
        }
        $params['id'] = $id;
        churchcal_deleteCategory($params);
        churchcal_api_success(null);
        break;

      case 'shares-save':
        if ($method !== 'POST') {
          churchcal_api_error('method_not_allowed', 'Use POST to save shares.', 405);
        }
        churchcal_api_require_login();
        churchcal_api_require('view', 'churchcal');
        $catId = isset($params['cat_id']) ? (int) $params['cat_id'] : 0;
        if ($catId <= 0) {
          churchcal_api_error('missing_category', 'The cat_id parameter is required.', 422);
        }
        $params['cat_id'] = $catId;
        churchcal_api_success(churchcal_saveShares($params));
        break;

      case 'event-create':
        if ($method !== 'POST') {
          churchcal_api_error('method_not_allowed', 'Use POST to create an event.', 405);
        }
        churchcal_api_require_login();
        churchcal_api_success(churchcal_createEvent($params));
        break;

      case 'event-update':
        if ($method !== 'POST') {
          churchcal_api_error('method_not_allowed', 'Use POST to update an event.', 405);
        }
        churchcal_api_require_login();
        churchcal_api_success(churchcal_updateEvent($params));
        break;

      case 'event-delete':
        if ($method !== 'POST') {
          churchcal_api_error('method_not_allowed', 'Use POST to delete an event.', 405);
        }
        churchcal_api_require_login();
        churchcal_deleteEvent($params);
        churchcal_api_success(null);
        break;

      case 'event-splitt':
        if ($method !== 'POST') {
          churchcal_api_error('method_not_allowed', 'Use POST to split an event.', 405);
        }
        churchcal_api_require_login();
        churchcal_api_success(churchcal_saveSplittedEvent($params));
        break;

      case 'event-change-impact':
        if ($method !== 'POST') {
          churchcal_api_error('method_not_allowed', 'Use POST to check event changes.', 405);
        }
        churchcal_api_require_login();
        churchcal_api_require('view', 'churchcal');
        churchcal_api_success(churchcal_getEventChangeImpact($params));
        break;

      default:
        churchcal_api_error('unknown_resource', 'Unknown resource: ' . $resource, 404);
    }
  }
  catch (CTNoPermission $e) {
    churchcal_api_error('forbidden', $e->getMessage(), 403);
  }
  catch (CTFail $e) {
    churchcal_api_error('request_failed', $e->getMessage(), 422);
  }
  catch (Throwable $e) {
    error_log('[churchcal/api] ' . $e->getMessage() . "\n" . $e->getTraceAsString());
    churchcal_api_error('server_error', 'The calendar data could not be loaded.', 500);
  }
}
