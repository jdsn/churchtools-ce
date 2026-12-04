<?php
/**
 * ChurchReport typed JSON API.
 *
 * Route: index.php?q=churchreport/api&v=1&resource=master|query
 */

/**
 * Send a typed API error.
 *
 * @param string $code Error code.
 * @param string $message Message.
 * @param int $status HTTP status.
 * @return void
 */
function churchreport_api_error($code, $message, $status = 400) {
  drupal_json_output(array('errors' => array(array(
    'code' => (string) $code,
    'message' => (string) $message,
  ))), (int) $status);
}

/**
 * Send a typed API response.
 *
 * @param mixed $data Response data.
 * @param array $meta Metadata.
 * @param array $links Links.
 * @param int $status HTTP status.
 * @return void
 */
function churchreport_api_success($data, $meta = array(), $links = array(), $status = 200) {
  drupal_json_output(array(
    'data' => $data,
    'meta' => $meta,
    'links' => $links,
  ), (int) $status);
}

/**
 * Return master data for ChurchReport.
 *
 * @return void
 */
function churchreport_api_master() {
  global $user, $base_url, $files_dir;

  $module = new CTChurchReportModule('churchreport');
  $data = array();
  $data['auth'] = $user->auth['churchreport'] ?? array();
  $data['settings'] = array();
  $data['masterDataTables'] = $module->getMasterDataTablenames();
  $data['files_url'] = $base_url . $files_dir;
  $data['files_dir'] = $files_dir;
  $data['modulename'] = 'churchreport';
  $data['modulespath'] = CHURCHREPORT;
  $data['adminemail'] = getConf('site_mail', 'info@churchtools.de');
  $data['user_pid'] = $user->id;
  $data['userid'] = $user->vorname . ' ' . $user->cmsuserid . ' [' . $user->id . ']';

  $queries = churchcore_getTableData('crp_query');
  $data['query'] = array();
  if (is_array($queries)) {
    foreach ($queries as $query) {
      $data['query'][$query->id] = array(
        'id' => (int) $query->id,
        'sortkey' => $query->sortkey,
        'query_sql' => $query->query_sql,
        'bezeichnung' => $query->bezeichnung,
      );
    }
  }
  $data['report'] = churchcore_getTableData('crp_report');
  if (is_array($data['report'])) {
    foreach ($data['report'] as $report) {
      $report->rows = $report->crp_rows;
      $report->cols = $report->crp_cols;
    }
  }

  $params = $_GET;
  churchreport_api_success(
    $data,
    array('resource' => 'master'),
    array('self' => '?' . http_build_query($params, '', '&', PHP_QUERY_RFC3986))
  );
}

/**
 * Return one query result.
 *
 * @return void
 */
function churchreport_api_query() {
  $id = getVarInt('id', 0);
  if ($id <= 0) {
    churchreport_api_error('invalid_id', 'A valid query id is required.', 422);
  }

  $query = db_query("SELECT * FROM {crp_query} WHERE id=:id",
    array(':id' => $id))->fetch();
  if (!$query) {
    churchreport_api_error('not_found', 'Query not found.', 404);
  }

  $rows = array();
  try {
    $result = db_query($query->query_sql);
    foreach ($result as $row) $rows[] = $row;
  }
  catch (Exception $e) {
    churchreport_api_error('query_failed', 'The report query could not be executed.', 500);
  }

  $params = $_GET;
  churchreport_api_success(
    $rows,
    array('query_id' => $id, 'count' => count($rows)),
    array('self' => '?' . http_build_query($params, '', '&', PHP_QUERY_RFC3986))
  );
}

/**
 * API entry point.
 *
 * @return void
 */
function churchreport__api() {
  if (isset($_SERVER['REQUEST_METHOD']) && $_SERVER['REQUEST_METHOD'] !== 'GET') {
    churchreport_api_error('method_not_allowed', 'Only GET is supported.', 405);
  }
  $version = getVarInt('v', 1);
  if ($version !== 1) {
    churchreport_api_error('unsupported_version', 'Only API version 1 is available.', 400);
  }
  $resource = getVarString('resource', '');
  if ($resource === 'master') {
    churchreport_api_master();
  }
  if ($resource === 'query') {
    churchreport_api_query();
  }
  churchreport_api_error('unknown_resource', 'Unknown API resource: ' . $resource, 404);
}
