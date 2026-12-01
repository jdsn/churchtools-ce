<?php

/**
 * Only administrators may start/stop user simulation.
 */
function _simulateCanManage() {
  return userLoggedIn() && user_access("administer persons", "churchcore");
}

/**
 * Simulate only active, non-archived persons.
 */
function _simulateIsValidPerson($person) {
  return is_object($person)
      && !empty($person->id)
      && (int) $person->id > 0
      && (!isset($person->active_yn) || !empty($person->active_yn))
      && empty($person->archiv_yn);
}

/**
 * Redirect only to local application routes, never to an external URL.
 */
function _simulateRedirect($target, $default = "home") {
  $target = (string) $target;
  if (!preg_match('#^[A-Za-z0-9_/-]{1,100}$#', $target)) $target = $default;
  header("Location: ?q=" . rawurlencode($target));
  return "";
}

/**
 * 
 * @param CTForm $form
 */
function prooveEMail($form) {
  $res = churchcore_getPersonByEMail($form->fields["email"]->getValue());
  if (!$res || !_simulateIsValidPerson($res)) $form->fields["email"]->setError(t("email.not.found"));
  else {
    addInfoMessage(t("now.user.x.will.be.simulated", htmlspecialchars($form->fields["email"]->getValue(), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8')));
    _simulateUser($res);
  }
}

function _simulateUser($res) {
  unset($_SESSION["family"]);
  $_SESSION["simulate"] = $_SESSION["user"]->id;
  if (isset($_GET["back"])) $_SESSION["back"] = $_GET["back"];
  $res->auth = getUserAuthorization($res->id);
  $_SESSION["user"] = $res;
}

function simulate_main() {
  // Starting or ending a simulation changes the authenticated identity.
  if ((isset($_SESSION["simulate"]) || isset($_GET["id"])) && !ct_csrf_validate()) {
    addErrorMessage(t("error.occured"));
    return "";
  }
  // Ending an existing simulation must still work if the administrator's
  // permission was revoked in the meantime.
  if (!isset($_SESSION["simulate"]) && !_simulateCanManage()) {
    addErrorMessage(t("no.permission.for", t("simulate.user")));
    return "";
  }

  if (isset($_SESSION["simulate"])) {
    // End simulation
    $user = churchcore_getPersonById((int) $_SESSION["simulate"]);
    if (!is_object($user)) {
      unset($_SESSION["simulate"]);
      return _simulateRedirect("home");
    }
    $user->auth = getUserAuthorization($user->id);
    $_SESSION["user"] = $user;
    unset($_SESSION["simulate"]);
    if (isset($_SESSION["back"])) {
      $back = $_SESSION["back"];
      unset($_SESSION["back"]);
      return _simulateRedirect($back);
    }
    return _simulateRedirect(isset($_GET["link"]) ? $_GET["link"] : "home");
  }

  if (isset($_GET["id"])) {
    if (!_simulateCanManage()) {
      addErrorMessage(t("no.permission.for", t("simulate.user")));
      return "";
    }
    $res = churchcore_getPersonById((int) $_GET["id"]);
    if (_simulateIsValidPerson($res)) {
      _simulateUser($res);
      return _simulateRedirect(isset($_GET["location"]) ? $_GET["location"] : "home");
    }
    addErrorMessage(t("email.not.found"));
    return "";
  }
  
  $form = new CTForm("SimulateUserForm", "prooveEmail");
  $form->setHeader(t('simulate.user'), t("simulate.information.text") . " " . t("please.enter.valid.email") . ":");
  $form->addField("email", "", "EMAIL", "EMail");
  $form->addButton(t('simulate.user'), "ok");
  return $form->render();
}
