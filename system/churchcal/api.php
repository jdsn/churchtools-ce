<?php
/**
 * ChurchCal typed JSON API.
 *
 * Route:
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
 * The endpoints delegate to the existing ChurchCal database functions so the
 * calendar keeps its current permission rules and date formats. The response
 * uses the same typed envelope as the ChurchDB and ChurchReport APIs:
 *
 *   success: {data, meta, links}
 *   error:   {errors: [{code, message, fields?}]}
 */

include_once(__DIR__ . '/churchcal_db.php');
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
 * Read a positive integer list from a query parameter.
 *
 * Accepts both repeated parameters and comma-separated values.
 *
 * @param string $name Parameter name.
 * @return array<int, int>
 */
function churchcal_api_ids($name) {
  $raw = getVar($name, '');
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

$resource = getVarString('resource', '');
if ($resource === '') {
  churchcal_api_error('missing_resource', 'The resource parameter is required.', 400);
}

try {
  switch ($resource) {
    case 'master':
      $module = new CTChurchCalModule('churchcal');
      churchcal_api_success($module->getMasterData());
      break;

    case 'events':
      $ids = churchcal_api_ids('category_ids');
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
      $params = array();
      if (getVarBool('all')) $params['all'] = true;
      churchcal_api_success(churchcal_getBirthdays($params));
      break;

    case 'my-services':
      churchcal_api_require('view', 'churchservice');
      churchcal_api_success(churchcal_getMyServices());
      break;

    case 'absents':
      churchcal_api_require_login();
      churchcal_api_require('view', 'churchcal');
      $params = array();
      $calIds = churchcal_api_ids('cal_ids');
      if (count($calIds)) $params['cal_ids'] = $calIds;
      $personId = getVarInt('person_id', 0);
      if ($personId > 0) $params['person_id'] = $personId;
      churchcal_api_success(churchcal_getAbsents($params));
      break;

    case 'shares':
      churchcal_api_require_login();
      churchcal_api_require('view', 'churchcal');
      $catId = getVarInt('cat_id', 0);
      if ($catId <= 0) {
        churchcal_api_error('missing_category', 'The cat_id parameter is required.', 422);
      }
      churchcal_api_success(churchcal_getShares(array('cat_id' => $catId)));
      break;

    case 'allowed-people':
      churchcal_api_require_login();
      churchcal_api_require('view', 'churchcal');
      $categoryId = getVarInt('category_id', 0);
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

    case 'resource':
      churchcal_api_require('view', 'churchresource');
      $ids = churchcal_api_ids('resource_id');
      if (!count($ids)) {
        churchcal_api_success(new stdClass());
        break;
      }
      churchcal_api_success(churchcal_getResource(array('resource_id' => $ids)));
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
