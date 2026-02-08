<?php

/**
 * TODO: add description, rename to explain function - interface to what?
 */
class CTInterface {
  private $data = null;

  /**
   * add param $name to data array
   *
   * @param unknown $name          
   * @param string $mandatory          
   */
  function setParam($name, $mandatory = true) {
    $this->data[$name] = $mandatory;
  }

  /**
   * add params modified_date and modified_pid for modified fields
   */
  function addModifiedParams() {
    $this->setParam("modified_date");
    $this->setParam("modified_pid");
    //$this->data["modified_date"] = false;
    //$this->data["modified_pid"] = false;
  }

  /**
   * add common parameters: startdate, enddate, repeat_...
   */
  function addTypicalDateFields() {
    $this->setParam("startdate");
    $this->setParam("enddate");
    $this->setParam("repeat_id");
    $this->setParam("repeat_frequence", 'null');
    $this->setParam("repeat_until", 'null');
    $this->setParam("repeat_option_id", 'null');
  }

  /**
   * Build array for use as DB parameter from $params.
   * Test against $this->data for needed parameters.
   *
   * @param a $params          
   * @throws CTException
   *
   * @return multitype:unknown
   */
  function getDBParamsArrayFromParams($params) {
    $p = array ();
    foreach ($this->data as $key => $val) {
      if (!isset($params[$key]) && $val == true) {
        throw new CTException("Pflicht-Parameter $key wurde nicht uebergeben!");
      }
      else $p[":" . $key] = $params[$key];
    }
    return $p;
  }

  /**
   * Build array for use in DB funtions.
   * Test against $this->data for needed parameters
   *
   * @param array $params          
   * @param string $setOptionalToNullValue          
   * @throws CTException
   *
   * @return array with parameters
   */

  //setParam => Feld, DB-Feld as null > use 'null' or as string > use ''
  function getDBInsertArrayFromParams(array $params) {
    global $user;
    $p =  [];
    foreach ($this->data as $key => $val) {
      if (!array_key_exists($key, $params) || $params[$key] === '' || $params[$key] === 'null') {
        if ($val==='null') {
          $p[$key] = null;
        }
        else if ($val==='') {
          $p[$key] = '';
        }
        else if ($key === "modified_date") {
          $dt = new DateTime();
          $p[$key] = $dt->format('Y-m-d H:i:s');
        }
        else if ($key === "modified_pid") $p[$key] = $user->id;
      }
      else
        $p[$key] = $params[$key];
    }
    return $p;
  }

}
