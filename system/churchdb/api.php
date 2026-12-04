<?php
/**
 * ChurchDB typed JSON API.
 *
 * Route: index.php?q=churchdb/api&v=1&resource=persons|groups
 *
 * The server owns filtering, sorting and pagination. The browser receives a
 * stable JSON envelope and renders the DOM itself.
 */

include_once(__DIR__ . '/churchdb_db.php');

/**
 * Send a typed API error response and stop.
 *
 * @param string $code Machine-readable error code.
 * @param string $message Human-readable message.
 * @param int $status HTTP status.
 * @param array|null $fields Optional field errors.
 * @return void
 */
function churchdb_api_error($code, $message, $status = 400, $fields = null) {
  $error = array(
    'code' => (string) $code,
    'message' => (string) $message,
  );
  if ($fields !== null) $error['fields'] = $fields;
  drupal_json_output(array('errors' => array($error)), (int) $status);
}

/**
 * Send a successful API response and stop.
 *
 * @param array $data Result rows.
 * @param array $meta Pagination metadata.
 * @param array $links Pagination links.
 * @param int $status HTTP status.
 * @return void
 */
function churchdb_api_success($data, $meta, $links, $status = 200) {
  drupal_json_output(array(
    'data' => $data,
    'meta' => $meta,
    'links' => $links,
  ), (int) $status);
}

/**
 * Read and validate the filter parameter.
 *
 * @return array
 */
function churchdb_api_filter() {
  $raw = getVarString('filter', '');
  if ($raw === '') return array();
  $decoded = json_decode($raw, true);
  if (!is_array($decoded)) {
    churchdb_api_error('invalid_filter', 'The filter parameter is not valid JSON.', 422);
  }
  return $decoded;
}

/**
 * Read and validate pagination parameters.
 *
 * @return array{page:int,per_page:int}
 */
function churchdb_api_pagination() {
  $page = getVarInt('page', 1);
  $perPage = getVarInt('per_page', 25);
  if ($page < 1) $page = 1;
  if ($perPage < 1) $perPage = 25;
  if ($perPage > 200) $perPage = 200;
  return array('page' => $page, 'per_page' => $perPage);
}

/**
 * Parse the sort parameter.
 *
 * @param array $allowed Allowed field names.
 * @param string $default Default sort expression.
 * @return array<int, array{field:string,descending:bool}>
 */
function churchdb_api_sort($allowed, $default) {
  $sort = getVarString('sort', $default);
  if ($sort === '') $sort = $default;
  $result = array();
  foreach (explode(',', $sort) as $part) {
    $part = trim($part);
    if ($part === '') continue;
    $descending = false;
    if ($part[0] === '-') {
      $descending = true;
      $part = substr($part, 1);
    }
    if (!in_array($part, $allowed, true)) {
      churchdb_api_error('invalid_sort', 'Unknown sort field: ' . $part, 422);
    }
    $result[] = array('field' => $part, 'descending' => $descending);
  }
  if (!count($result)) {
    $result[] = array('field' => $default, 'descending' => false);
  }
  // Stable tie-breaker.
  $hasId = false;
  foreach ($result as $sortPart) if ($sortPart['field'] === 'id') $hasId = true;
  if (!$hasId) $result[] = array('field' => 'id', 'descending' => false);
  return $result;
}

/**
 * Read the requested field list.
 *
 * @param array $allowed Allowed output field names.
 * @return array|null
 */
function churchdb_api_fields($allowed) {
  $raw = getVarString('fields', '');
  if ($raw === '') return null;
  $fields = array();
  foreach (explode(',', $raw) as $field) {
    $field = trim($field);
    if ($field === '') continue;
    if (!in_array($field, $allowed, true)) {
      churchdb_api_error('invalid_field', 'Unknown response field: ' . $field, 422);
    }
    $fields[] = $field;
  }
  return count($fields) ? $fields : null;
}

/**
 * Return a row reduced to the requested fields.
 *
 * @param array $row Row.
 * @param array|null $fields Requested fields.
 * @return array
 */
function churchdb_api_pick_fields($row, $fields) {
  if ($fields === null) return $row;
  $result = array();
  foreach ($fields as $field) {
    if (array_key_exists($field, $row)) $result[$field] = $row[$field];
  }
  if (!array_key_exists('id', $result) && array_key_exists('id', $row)) {
    $result['id'] = $row['id'];
  }
  return $result;
}

/**
 * Apply a filter expression to a row.
 *
 * @param array $row Normalized row.
 * @param array $filter Filter expression.
 * @param array $allowed Allowed filter fields.
 * @return bool
 */
function churchdb_api_matches($row, $filter, $allowed) {
  foreach ($filter as $field => $spec) {
    if (!isset($allowed[$field])) {
      throw new InvalidArgumentException('Unknown filter field: ' . $field);
    }
    if ($field === 'search') {
      if (!is_array($spec)) $spec = array('contains' => $spec);
      if (!churchdb_api_text_matches($row, isset($spec['contains']) ? $spec['contains'] : '')) return false;
      continue;
    }
    if (!is_array($spec)) $spec = array('eq' => $spec);
    $actual = array_key_exists($field, $row) ? $row[$field] : null;
    foreach ($spec as $operator => $expected) {
      if (!churchdb_api_value_matches($actual, $operator, $expected)) return false;
    }
  }
  return true;
}

/**
 * Match a search term against the common person search fields.
 *
 * @param array $row Row.
 * @param string $query Search query.
 * @return bool
 */
function churchdb_api_text_matches($row, $query) {
  $query = strtoupper(trim((string) $query));
  if ($query === '') return true;

  if ($query[0] === '#') {
    return ('#' . $row['id']) === $query;
  }

  if (strpos($query, 'GRUPPE:') === 0) {
    $groupName = strtoupper(trim(substr($query, 7)));
    foreach ((array) $row['group_names'] as $name) {
      if (strtoupper((string) $name) === $groupName) return true;
    }
    return false;
  }

  if (strpos($query, 'TAG:') === 0) {
    $tagName = strtoupper(trim(substr($query, 4)));
    foreach ((array) $row['tag_names'] as $name) {
      if (strtoupper((string) $name) === $tagName) return true;
    }
    return false;
  }

  $fields = array('first_name', 'last_name', 'nickname', 'email', 'phone', 'cmsuserid');
  foreach ($fields as $field) {
    if (isset($row[$field]) && strpos(strtoupper((string) $row[$field]), $query) !== false) {
      return true;
    }
  }
  if ((string) $row['id'] === $query) return true;

  if (isset($row['group_names']) && is_array($row['group_names'])) {
    foreach ($row['group_names'] as $name) {
      if (strpos(strtoupper((string) $name), $query) !== false) return true;
    }
  }
  return false;
}

/**
 * Compare one value against a filter operator.
 *
 * @param mixed $actual Actual value.
 * @param string $operator Filter operator.
 * @param mixed $expected Expected value.
 * @return bool
 */
function churchdb_api_value_matches($actual, $operator, $expected) {
  if ($operator === 'is_null') return $actual === null || $actual === '';
  if ($operator === 'is_not_null') return $actual !== null && $actual !== '';

  if ($operator === 'in') {
    if (!is_array($expected)) $expected = array($expected);
    $expected = array_map('strval', $expected);
    if (is_array($actual)) {
      foreach ($actual as $value) if (in_array((string) $value, $expected, true)) return true;
      return false;
    }
    return in_array((string) $actual, $expected, true);
  }

  if ($operator === 'eq') {
    if (is_array($actual)) {
      foreach ($actual as $value) if ((string) $value === (string) $expected) return true;
      return false;
    }
    if (is_bool($actual) || is_bool($expected)) return (bool) $actual === (bool) $expected;
    return (string) $actual === (string) $expected;
  }

  if ($operator === 'contains') {
    return strpos(strtoupper((string) $actual), strtoupper((string) $expected)) !== false;
  }

  if ($operator === 'starts_with') {
    return strpos(strtoupper((string) $actual), strtoupper((string) $expected)) === 0;
  }

  if ($operator === 'between') {
    if (!is_array($expected) || count($expected) !== 2) {
      throw new InvalidArgumentException('The between operator needs two values.');
    }
    if ($actual === null || $actual === '') return false;
    $low = $expected[0];
    $high = $expected[1];
    if ($low !== null && $low !== '' && (float) $actual < (float) $low) return false;
    if ($high !== null && $high !== '' && (float) $actual > (float) $high) return false;
    return true;
  }

  throw new InvalidArgumentException('Unknown filter operator: ' . $operator);
}

/**
 * Sort normalized rows.
 *
 * @param array $rows Rows.
 * @param array $sort Sort expression.
 * @return void
 */
function churchdb_api_sort_rows(&$rows, $sort) {
  usort($rows, function ($a, $b) use ($sort) {
    foreach ($sort as $part) {
      $field = $part['field'];
      $left = isset($a[$field]) ? $a[$field] : null;
      $right = isset($b[$field]) ? $b[$field] : null;
      if ($left == $right) continue;
      if (is_numeric($left) && is_numeric($right)) {
        $cmp = ((float) $left < (float) $right) ? -1 : 1;
      }
      else {
        $cmp = strnatcasecmp((string) $left, (string) $right);
      }
      return $part['descending'] ? -$cmp : $cmp;
    }
    return 0;
  });
}

/**
 * Build pagination metadata and links.
 *
 * @param int $total Total filtered rows.
 * @param int $page Requested page.
 * @param int $perPage Page size.
 * @return array{meta:array,links:array}
 */
function churchdb_api_page_meta($total, $page, $perPage) {
  $hasMore = ($page * $perPage) < $total;
  $meta = array(
    'page' => (int) $page,
    'per_page' => (int) $perPage,
    'total' => (int) $total,
    'has_more' => $hasMore,
  );

  $build = function ($targetPage) {
    $params = $_GET;
    $params['page'] = $targetPage;
    return '?' . http_build_query($params, '', '&', PHP_QUERY_RFC3986);
  };
  $links = array(
    'self' => $build($page),
    'prev' => $page > 1 ? $build($page - 1) : null,
    'next' => $hasMore ? $build($page + 1) : null,
  );
  return array('meta' => $meta, 'links' => $links);
}

/**
 * Calculate age in years from a YYYY-MM-DD value.
 *
 * @param string|null $birthday Birthday.
 * @return int|null
 */
function churchdb_api_age($birthday) {
  if ($birthday === null || $birthday === '') return null;
  $date = DateTime::createFromFormat('Y-m-d', substr((string) $birthday, 0, 10));
  if (!$date) return null;
  $today = new DateTime('today');
  return (int) $today->diff($date)->y;
}

/**
 * Normalize a person for the typed API.
 *
 * @param object $person Person row from churchdb_getAllowedPersonData().
 * @param array $statusMap Status master data.
 * @return array
 */
function churchdb_api_person_row($person, $statusMap, $personTags = array(), $tagMap = array()) {
  $groups = isset($person->groups) && is_array($person->groups) ? $person->groups : new stdClass();
  $access = isset($person->access) && is_array($person->access) ? $person->access : new stdClass();
  $groupIds = array();
  $groupNames = array();
  if ($groups instanceof stdClass) $groups = get_object_vars($groups);
  foreach ($groups as $groupId => $relation) {
    if (isset($relation->leiter) && (int) $relation->leiter === 3) continue;
    $groupIds[] = (string) $groupId;
    if (isset($GLOBALS['churchdb_api_groups'][$groupId])) {
      $groupNames[] = $GLOBALS['churchdb_api_groups'][$groupId]->bezeichnung;
    }
  }
  $areaIds = array();
  if ($access instanceof stdClass) $access = get_object_vars($access);
  foreach ($access as $areaId => $value) $areaIds[] = (string) $areaId;

  $statusId = isset($person->sts_id) ? (int) $person->sts_id : null;
  $isMember = isset($statusMap[$statusId]) && (int) $statusMap[$statusId]->mitglied_yn === 1;
  $imageUrl = isset($person->imageurl) ? (string) $person->imageurl : '';
  $hasPicture = $imageUrl !== '' && $imageUrl !== 'nobody.gif';
  $email = isset($person->em) ? (string) $person->em : '';
  $birthday = isset($person->geb) ? (string) $person->geb : null;
  $tagIds = isset($personTags[$person->p_id]) ? $personTags[$person->p_id] : array();
  $tagNames = array();
  foreach ($tagIds as $tagId) {
    if (isset($tagMap[$tagId])) $tagNames[] = $tagMap[$tagId]->bezeichnung;
  }

  return array(
    'id' => (int) $person->p_id,
    'first_name' => isset($person->vorname) ? (string) $person->vorname : '',
    'last_name' => isset($person->name) ? (string) $person->name : '',
    'nickname' => isset($person->spitzname) ? (string) $person->spitzname : '',
    'status_id' => $statusId,
    'station_id' => isset($person->stn_id) ? (int) $person->stn_id : null,
    'email' => $email,
    'phone' => isset($person->tl) ? (string) $person->tl : '',
    'latitude' => isset($person->lat) ? $person->lat : null,
    'longitude' => isset($person->lng) ? $person->lng : null,
    'archived' => isset($person->archiv_yn) ? (int) $person->archiv_yn : 0,
    'birthday' => $birthday,
    'age' => churchdb_api_age($birthday),
    'family_status_id' => isset($person->familienstand_no) ? (int) $person->familienstand_no : null,
    'sex_id' => isset($person->geschlecht_no) ? (int) $person->geschlecht_no : null,
    'nationality_id' => isset($person->nationalitaet_id) ? (int) $person->nationalitaet_id : null,
    'entry_type_id' => isset($person->zugangdurch_id) ? (int) $person->zugangdurch_id : null,
    'exit_reason_id' => isset($person->austrittsgrund_id) ? (int) $person->austrittsgrund_id : null,
    'postal_code' => isset($person->plz) ? (string) $person->plz : '',
    'birth_place' => isset($person->geburtsort) ? (string) $person->geburtsort : '',
    'image_url' => $imageUrl,
    'cmsuserid' => isset($person->cmsuserid) ? (string) $person->cmsuserid : '',
    'is_member' => $isMember,
    'has_picture' => $hasPicture,
    'has_email' => $email !== '',
    'area_id' => $areaIds,
    'group_id' => $groupIds,
    'group_names' => $groupNames,
    'tag_id' => $tagIds,
    'tag_names' => $tagNames,
    'groups' => $groups,
    'access' => $access,
    'auth' => isset($person->auth) ? $person->auth : null,
  );
}

/**
 * GET persons.
 *
 * @return void
 */
function churchdb_api_persons() {
  global $user;

  $filter = churchdb_api_filter();
  $pagination = churchdb_api_pagination();
  $sort = churchdb_api_sort(array(
    'id', 'first_name', 'last_name', 'email', 'phone', 'status_id',
    'station_id', 'birthday', 'postal_code',
  ), 'last_name');
  $fields = churchdb_api_fields(array(
    'id', 'first_name', 'last_name', 'nickname', 'status_id', 'station_id',
    'email', 'phone', 'latitude', 'longitude', 'archived', 'birthday', 'age',
    'family_status_id', 'sex_id', 'nationality_id', 'entry_type_id',
    'exit_reason_id', 'postal_code', 'birth_place', 'image_url', 'cmsuserid',
    'is_member', 'has_picture', 'has_email', 'area_id', 'group_id',
    'group_names', 'tag_id', 'tag_names', 'groups', 'access', 'auth',
  ));

  $fieldsSql = "p.id p_id, gp.id gp_id, name, vorname, spitzname,
    status_id sts_id, station_id stn_id, email em,
    IF (telefonhandy='', telefonprivat, telefonhandy) tl,
    geolat lat, geolng lng, archiv_yn, date(geburtsdatum) geb,
    familienstand_no, geschlecht_no, nationalitaet_id, zugangdurch_id,
    austrittsgrund_id, plz, geburtsort, imageurl, cmsuserid";

  $GLOBALS['churchdb_api_groups'] = getAllGroups();
  $persons = churchdb_getAllowedPersonData('archiv_yn=0', $fieldsSql);
  $statusMap = churchcore_getTableData('cdb_status');
  if (!is_array($statusMap)) $statusMap = array();
  $tagMap = getAllTags();
  if (!is_array($tagMap)) $tagMap = array();
  $personTags = array();
  $tagRows = db_query("SELECT person_id id, tag_id
                       FROM {cdb_gemeindeperson_tag} gpt, {cdb_gemeindeperson} gp
                       WHERE gpt.gemeindeperson_id=gp.id");
  foreach ($tagRows as $tagRow) {
    if (!isset($personTags[$tagRow->id])) $personTags[$tagRow->id] = array();
    $personTags[$tagRow->id][] = $tagRow->tag_id;
  }

  $rows = array();
  foreach ($persons as $person) {
    $person->auth = getAuthForPerson($person->p_id);
    $rows[] = churchdb_api_person_row($person, $statusMap, $personTags, $tagMap);
  }

  $allowed = array(
    'search' => true,
    'id' => true,
    'status_id' => true,
    'station_id' => true,
    'area_id' => true,
    'group_id' => true,
    'tag_id' => true,
    'family_status_id' => true,
    'sex_id' => true,
    'nationality_id' => true,
    'entry_type_id' => true,
    'exit_reason_id' => true,
    'age' => true,
    'postal_code' => true,
    'birth_place' => true,
    'is_member' => true,
    'has_picture' => true,
    'has_email' => true,
  );

  try {
    $rows = array_values(array_filter($rows, function ($row) use ($filter, $allowed) {
      return churchdb_api_matches($row, $filter, $allowed);
    }));
  }
  catch (InvalidArgumentException $e) {
    churchdb_api_error('invalid_filter', $e->getMessage(), 422);
  }

  churchdb_api_sort_rows($rows, $sort);
  $total = count($rows);
  $pageMeta = churchdb_api_page_meta($total, $pagination['page'], $pagination['per_page']);
  $offset = ($pagination['page'] - 1) * $pagination['per_page'];
  $pageRows = array_slice($rows, $offset, $pagination['per_page']);
  foreach ($pageRows as $index => $row) {
    $pageRows[$index] = churchdb_api_pick_fields($row, $fields);
  }

  churchdb_api_success($pageRows, $pageMeta['meta'], $pageMeta['links']);
}

/**
 * Normalize a group for the typed API while keeping the legacy field aliases
 * used by the existing group view.
 *
 * @param object $group Group row.
 * @return array
 */
function churchdb_api_group_row($group) {
  $row = (array) $group;
  $row['id'] = (int) $group->id;
  $row['name'] = isset($group->bezeichnung) ? (string) $group->bezeichnung : '';
  $row['district_id'] = isset($group->distrikt_id) ? (int) $group->distrikt_id : null;
  $row['group_type_id'] = isset($group->gruppentyp_id) ? (int) $group->gruppentyp_id : null;
  $row['tags'] = isset($group->tags) && is_array($group->tags) ? $group->tags : array();
  return $row;
}

/**
 * GET groups.
 *
 * @return void
 */
function churchdb_api_groups() {
  $filter = churchdb_api_filter();
  $pagination = churchdb_api_pagination();
  $sort = churchdb_api_sort(array(
    'id', 'name', 'district_id', 'group_type_id',
  ), 'name');
  $fields = churchdb_api_fields(array(
    'id', 'name', 'district_id', 'group_type_id', 'tags', 'auth',
    'bezeichnung', 'distrikt_id', 'gruppentyp_id', 'offen_yn',
    'oeffentlich_yn', 'versteckt_yn', 'max_teilnehmer', 'abschlussdatum',
    'group_names', 'district_name', 'group_type_name', 'tag_names',
  ));

  $groups = churchdb_getAllowedGroups();
  if (!is_array($groups)) $groups = array();

  $districtMap = churchcore_getTableData('cdb_distrikt', 'bezeichnung');
  $typeMap = churchcore_getTableData('cdb_gruppentyp', 'bezeichnung');
  $tagMap = churchcore_getTableData('cdb_tag', 'bezeichnung');
  if (!is_array($districtMap)) $districtMap = array();
  if (!is_array($typeMap)) $typeMap = array();
  if (!is_array($tagMap)) $tagMap = array();

  $rows = array();
  foreach ($groups as $group) {
    $row = churchdb_api_group_row($group);
    $row['group_names'] = array($row['name']);
    $row['district_name'] = isset($districtMap[$row['district_id']]) ? $districtMap[$row['district_id']]->bezeichnung : '';
    $row['group_type_name'] = isset($typeMap[$row['group_type_id']]) ? $typeMap[$row['group_type_id']]->bezeichnung : '';
    $tagNames = array();
    foreach ($row['tags'] as $tagId) {
      if (isset($tagMap[$tagId])) $tagNames[] = $tagMap[$tagId]->bezeichnung;
    }
    $row['tag_names'] = $tagNames;
    $rows[] = $row;
  }

  $allowed = array(
    'search' => true,
    'id' => true,
    'group_id' => true,
    'district_id' => true,
    'group_type_id' => true,
    'tag_id' => true,
  );

  try {
    $rows = array_values(array_filter($rows, function ($row) use ($filter, $allowed) {
      if (isset($filter['search'])) {
        $spec = $filter['search'];
        if (!is_array($spec)) $spec = array('contains' => $spec);
        $query = strtoupper(trim((string) (isset($spec['contains']) ? $spec['contains'] : '')));
        if ($query !== '') {
          $matched = false;
          if (strpos($query, 'TAG:') === 0) {
            $tagName = strtoupper(trim(substr($query, 4)));
            foreach ($row['tag_names'] as $name) {
              if (strtoupper((string) $name) === $tagName) $matched = true;
            }
          }
          else {
            $matched = strpos(strtoupper($row['name']), $query) !== false
              || ('#' . $row['id']) === $query;
          }
          if (!$matched) return false;
        }
        unset($filter['search']);
      }
      return churchdb_api_matches($row, $filter, $allowed);
    }));
  }
  catch (InvalidArgumentException $e) {
    churchdb_api_error('invalid_filter', $e->getMessage(), 422);
  }

  churchdb_api_sort_rows($rows, $sort);
  $total = count($rows);
  $pageMeta = churchdb_api_page_meta($total, $pagination['page'], $pagination['per_page']);
  $offset = ($pagination['page'] - 1) * $pagination['per_page'];
  $pageRows = array_slice($rows, $offset, $pagination['per_page']);
  foreach ($pageRows as $index => $row) {
    $pageRows[$index] = churchdb_api_pick_fields($row, $fields);
  }

  churchdb_api_success($pageRows, $pageMeta['meta'], $pageMeta['links']);
}

/**
 * GET one detailed person record.
 *
 * @return void
 */
function churchdb_api_person_details() {
  $id = getVarInt('id', 0);
  if ($id <= 0) {
    churchdb_api_error('invalid_id', 'A valid person id is required.', 422);
  }
  $details = churchdb_getPersonDetails($id);
  if ($details === 'no access') {
    churchdb_api_error('forbidden', 'You are not allowed to see this person.', 403);
  }
  if (!$details) {
    churchdb_api_error('not_found', 'Person not found.', 404);
  }
  $params = $_GET;
  churchdb_api_success(
    $details,
    array('id' => $id),
    array('self' => '?' . http_build_query($params, '', '&', PHP_QUERY_RFC3986))
  );
}

/**
 * API entry point.
 *
 * @return void
 */
function churchdb__api() {
  if (isset($_SERVER['REQUEST_METHOD']) && $_SERVER['REQUEST_METHOD'] !== 'GET') {
    churchdb_api_error('method_not_allowed', 'Only GET is supported.', 405);
  }
  $version = getVarInt('v', 1);
  if ($version !== 1) {
    churchdb_api_error('unsupported_version', 'Only API version 1 is available.', 400);
  }
  $resource = getVarString('resource', '');
  if ($resource === 'persons') {
    churchdb_api_persons();
  }
  if ($resource === 'groups') {
    churchdb_api_groups();
  }
  if ($resource === 'person-details') {
    churchdb_api_person_details();
  }
  churchdb_api_error('unknown_resource', 'Unknown API resource: ' . $resource, 404);
}
