<?php
/**
 * Home Module class
 *
 * TODO: maybe this functions all belong to another module and should called from the respective class like
 *
 * public function updateEventService($params) {
 *   return CTServiceModule::updateEventService($params);
 * }
 */
class CTHomeModule extends CTAbstractModule {

  // 230205_JT: von CTChurchServiceModule.class.php übertragen  
  public function getMasterDataTablenames() {
    $res = array ();
    // $res[2]=churchcore_getMasterDataEntry(2, "Service", "service", "cs_service");
    // $res[3] = churchcore_getMasterDataEntry(3, "Service-Gruppe", "servicegroup", "cs_servicegroup", "sortkey");
    // $res[4]=churchcore_getMasterDataEntry(4, "Event-Kategorien", "category", "cs_category","sortkey");
    $res[5] = churchcore_getMasterDataEntry(5, "Abwesenheitsgrund", "absent_reason", "cs_absent_reason", "sortkey");
    // $res[6] = churchcore_getMasterDataEntry(6, "Fakten", "fact", "cs_fact", "sortkey");
    // $res[7] = churchcore_getMasterDataEntry(7, "Song-Kategorien", "songcategory", "cs_songcategory", "sortkey");

    return $res;
  }


  /**
   *
   * @see CTModuleInterface::getMasterData()
   */
  public function getMasterData() {
    global $user, $base_url, $files_dir, $config;
    
    //> 230205_JT: von CTChurchServiceModule.class.php übertragen  
    $auth = $this->churchcore_getAuthorization();
    $res = $this->getMasterDataTables();
    $res["modulename"] = "churchcore";
    $res["masterDataTables"] = $this->getMasterDataTablenames();
    $res["auth"] = $auth;
    $res["base_url"] = $base_url;
    $res["files_url"] = $base_url . $files_dir;
    $res["files_dir"] = $files_dir;
    $res["user_pid"] = $user->id;
    $res["user_name"] = $user->vorname . " " . $user->name;
    $res["userid"] = $user->cmsuserid;
    $res["adminemail"] = getConf('site_mail', '');

    $modules = churchcore_getModulesSorted();
    if (in_array("churchdb", $modules)) {
      include_once ('./'. CHURCHDB. '/churchdb_db.php');
      $res["mygroups"] = churchdb_getMyGroups($user->id, false, false);
      foreach ($res["mygroups"] as $g) {
        if (!isset($g->status_no) || 
            (($g!= null) && ($g->members_allowedmail_eachother_yn== 0) && ($g->status_no!= 1) && ($g->status_no!= 2))) {
          unset($res["mygroups"][$g->id]);
        }
      }
    }
    if (in_array("churchcal", $modules)) {
      include_once ('./'. CHURCHCAL. '/churchcal_db.php');
      $res["meetingRequests"] = churchcal_getMyMeetingRequest();
    }
    return $res;
  }

  public function churchcore_getAuthorization() {
    global $auth;
    if (!isset($_SESSION["user"]->auth["churchservice"])) return null;
  
    $auth = $_SESSION["user"]->auth["churchservice"];
    $user_pid = $_SESSION["user"]->id;
    $res = null; // TODO: why not $res = array();
    $res["user_pid"] = $user_pid;
  
    if (user_access("view", "churchdb")) $res["viewchurchdb"] = true;
    if (user_access("administer persons", "churchcore")) $res["administer persons"] = true;
  
    if (isset($auth["view"])) $res["read"] = true;
    if (isset($auth["edit events"])) {
      $res["read"] = true;
      $res["write"] = true;
    }
      if (isset($auth["manage absent"])) $res["manageabsent"] = true;

    $auth = $res; //$auth is global; TODO: why not use $auth all the way rather then the additional $res?

    return $res;
  }

  /**
   * update event service
   *
   * @param array $params
   * @return array
   */
  public function updateEventService($params) {
    include_once ('./'. CHURCHSERVICE. '/churchservice_ajax.php');
    return churchservice_updateEventService($params);
  }

  /**
   * undo Last Update Event Service
   *
   * @param array $params
   * @throws CTNoPermission
   */
  public function undoLastUpdateEventService($params) {
    global $user;
    if ($params["old_id"] !=  $params["new_id"]) {
      $db = db_query("SELECT * FROM {cs_eventservice} 
                      WHERE id=:id AND modified_pid=:user_id",
                      array (':id' => $params["new_id"], ':user_id' => $user->id))
                      ->fetch();
      if (!$db) throw new CTNoPermission("undoLastUpdateEventService", "home");

      db_query('DELETE FROM {cs_eventservice} 
                WHERE id=:id and modified_pid=:user_id',
                array (':id' => $params["new_id"], ':user_id' => $user->id));
      
      db_query('UPDATE {cs_eventservice} SET valid_yn=1 
                WHERE id=:id ', 
                array (':id' => $params["old_id"]));
    }
    else {
      db_query('UPDATE {cs_eventservice} SET valid_yn=1, cdb_person_id=:user_id, zugesagt_yn=0, name=:name 
                WHERE id=:id and modified_pid=:user_id2',
                array (':id' => $params["old_id"], 
                       ':user_id' => $user->id,
                       ':user_id2' => $user->id,
                       ':name' => "$user->vorname $user->name",
                ));
    }
  }

  /**
   * add reason to event service
   *
   * @param array $params
   */
  public function addReasonToEventService($params) {
    global $user;
    db_query('UPDATE {cs_eventservice} SET reason=:reason 
              WHERE id=:id AND modified_pid=:user_id',
              array (':reason' => $params["reason"], 
                     ':id' => $params["id"], 
                     ':user_id' => $user->id,
              ));
  }

  /**
   *
   * @param array $params
   * @throws CTException
   */
  public function sendEMail($params) {
    global $user;
    include_once ('./'. CHURCHDB. '/churchdb_db.php');
    $groups = churchdb_getMyGroups($user->id, true, false);
    if (empty($groups[$params["groupid"]])) throw new CTException("Group is not allowed!");
    $ids = churchdb_getAllPeopleIdsFromGroups(array($params["groupid"]));
    churchcore_sendEMailToPersonIDs(implode(",", $ids), "[" . getConf('site_name') . "] " . t('message.from.x', "$user->vorname  $user->name"), $params["message"], null, true);
  }

  public function getAbsent($params) {
    global $config;
    return churchcore_getTableData("cs_absent", "startdate"); // "datediff(startdate,current_date)>-".$config["churchservice_entries_last_days"]);
  }

  //230219_JT: von churchservice übertragen, damit im core die DB-Abfrage ausgeführt werden kann
  public function getBlockAbsents($params) {
    global $config;
    return churchcore_getBlockAbsents(); // "datediff(startdate,current_date)>-".$config["churchservice_entries_last_days"]);
  }


  /**
   *
   * @param array $params
   */
  public function updateMeetingRequest($params) {
    include_once (CHURCHCAL. '/churchcal_db.php');
    churchcal_updateMeetingRequest($params);
  }

  //230205_JT: von CTChurchServiceModule.class.php übertragen
  public function saveAbsent($params) {
    global $user;
    $i = new CTInterface();
    $i->setParam("person_id");
    $i->setParam("absent_reason_id");
    $i->setParam("bezeichnung",'null');
    $i->setParam("startdate");
    $i->setParam("enddate");
    $i->addModifiedParams();
    if (isset($params["id"])) {
      $id = $params["id"];

      db_update("cs_absent")
        ->fields($i->getDBInsertArrayFromParams($params))
        ->condition("id", $params["id"], "=")
        ->execute();
    }
    else {
      $id = db_insert("cs_absent")
        ->fields($i->getDBInsertArrayFromParams($params))
        ->execute();
    }
    return $id;
  }
 
  public function delAbsent($params) {
    return churchhome_delAbsent($params["id"]);
  }

}


