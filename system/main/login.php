<?php

/**
 * main function for login
 * @return string
 */
function login_main() {
  global $q, $config, $user;

  $txt = "";

  if ($t = getConf("admin_message")) addErrorMessage($t);
  if ($t = getVarString("message")) addInfoMessage(ct_html($t));

  // Sicherstellen, dass keiner eingelogt ist!
  if (!userLoggedIn()) {
    if ($t = getVarString("login_message")) addInfoMessage(ct_html($t), true);
    $form = new CTForm("LoginForm", "validateLogin", "Login");
    $form->setHeader(t("login.headline"), t("please.fill.following.fields"));
    $form->addField("email", "", "INPUT_REQUIRED", t("email.or.username"), true);
    if (($email_prefill = getVarString("email")) !== "") $form->fields["email"]->setValue(ct_html($email_prefill));
    $form->addField("password", "", "PASSWORD", t("password"));
    // Show the reset link as helper text, not as a validation error.
    $form->fields["password"]->setHelp('<a href="#" id="newpwd">' . t('forgot.password') . '</a>');
    // TODO: when is this false?
    if (getConf("show_remember_me", 1 ) == 1) $form->addField("rememberMe", "", "CHECKBOX", t("remember.me"));
    $form->addButton(t("login"), "ok");

    // access through externale tools through GET and additional direct
    // POST so no GET is used , so it is not visible in the URL
    if (getVarString("email", "", $_POST) !== ""
             && getVarString("password", "", $_POST) !== ""
             && getVarString("directtool", "", $_POST) !== "") {
      include_once (CHURCHCORE . "/churchcore_db.php");

      $email = getVarString("email", "", $_POST);
      $password = getVarString("password", "", $_POST);
      $directTool = getVarString("directtool", "", $_POST);

      $res = db_query("SELECT * FROM {cdb_person}
                       WHERE email=:email AND active_yn=1 AND archiv_yn=0",
                       array (":email" => $email))
                       ->fetch();
      if (!$res) {
        drupal_json_output(jsend()->fail(t('email.unknown')));
      }
      else if (user_check_password($password, $res)) {
        login_user($res, null, false);
        ct_log("Login by Direct-Tool $directTool with $email", 2, "-1", "login");
        drupal_json_output(jsend()->success());
      }
      else
        drupal_json_output(jsend()->fail(t('wrong.password')));
      return;
    }
    // check for login with one time login key in url
    // e.g. http://localhost:8888/bootstrap/?q=profile&loginstr=123&id=8
    else if (($loginstr = getVarString("loginstr")) !== "" && ($id = getVarInt('id')) > 0) {
      // delete one-time login/registration keys after the documented validity
      // window (registration mails may be opened several days later)
      db_query("DELETE FROM {cc_loginstr}
                WHERE DATEDIFF( current_date, create_date ) > 13");

      $res = db_query("SELECT * FROM {cc_loginstr}
                       WHERE loginstr=:loginstr AND person_id=:id",
                       array (":loginstr" => $loginstr,
                              ":id" => $id
                       ))->fetch();
      if (!$res) {
        $txt .= '<div class="alert alert-info">' . t('login.string.too.old') . '</div>';
      }
      else {
        // delete current loginKey to prevent misuse
        $res = db_query("DELETE FROM {cc_loginstr}
                         WHERE loginstr=:loginstr AND person_id=:id",
                         array (":loginstr" => $loginstr,
                                ":id" => $id,
                         ));
        ct_log("Login User $id erfolgreich mit loginstr ", 2, "-1", "login");
        $res = churchcore_getPersonById($id);
        login_user($res);
      }
    }

    $txt .= '<div class="ct-auth-wrap"><div class="ct-card ct-auth-card"><div class="card-body p-4 p-md-5">';
    $txt .= $form->renderBootstrap5();
    $txt .= '</div></div></div>';
    $txt .= '<script>
      document.addEventListener("DOMContentLoaded", function () {
        var link = document.getElementById("newpwd");
        if (!link) return;
        link.addEventListener("click", function (event) {
          event.preventDefault();
          if (window.confirm(' . json_encode(t('want.to.receive.new.password'), JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) . ')) {
            window.location.href = "?q=login/newpwd";
          }
        });
      });
    </script>';
  }
  // someone is already logged in
  else {
    // switch to another family user (same email)
    if (($familyId = getVarInt("family_id")) > 0) {
      if (isset($_SESSION["family"][$familyId])) {
        // logout_current_user();
        login_user($_SESSION["family"][$familyId]);
        $txt .= '<div class="alert alert-info">'
          . t('user.succesfully.changed.now.you.work.with.permissions.of.x', $_SESSION["user"]->vorname . ' ' . $_SESSION["user"]->name) .
        '</div>';
      }
      else
        $txt .= "<div class='alert alert-info'>"
            . t('user.change.to.familyX.failed.session.is.empty', $familyId) .
        "</div>";
    }
    else if (getVarString("directtool", "", $_POST) !== "") {
      drupal_json_output(jsend()->success("Already logged in"));
    }
    else {
      $txt .= '<div class="alert alert-info">'
          . t('you.are.logged.in.as.x.click.y.to.continue', $_SESSION["user"]->vorname, '<a href="?q=home">' .t('home') . '</a>') .
      '</div>';
    }
  }
  return $txt;
}

/**
 * validate login form
 * TODO: is there a difference between returning false or null?
 * @param CTForm $form
 * @return bool or null?
 */
function validateLogin($form) {

  $res = db_query("SELECT * FROM {cdb_person}
                   WHERE (email=:email OR cmsuserid=:cmsuserid OR id=:personid) AND archiv_yn=0",
                   array (":email" => $form->fields["email"]->getValue(),
                          ":cmsuserid" => $form->fields["email"]->getValue(),
                          ":personid" => $form->fields["email"]->getValue()));

  $accountInactive = false;
  $tooMuchLogins = false;
  $wrongEmail = true;
  // foreach because family emails may be used for more then one user
  foreach ($res as $u) {
    $wrongEmail = false;
    if ($u->loginerrorcount > 6) $tooMuchLogins = true;
    else {
      if (user_check_password($form->fields["password"]->getValue(), $u)) {
        if (!$u->active_yn) $accountInactive = true;
        else {
          login_user($u, isset($form->fields["rememberMe"]) ? $form->fields["rememberMe"]->getValue() : false);
          return null;
        }
      }
      else {
        db_query("UPDATE {cdb_person} SET loginerrorcount=loginerrorcount+1
                  WHERE id=:id",
                  array(':id' => $u->id));
      }
    }
  }

  if ($wrongEmail) {
    $form->fields["email"]->setError(t('email.or.username.unknown'));
    ct_log("Login failed: wrong email " . $form->fields["email"]->getValue(), 2, "-1", "login");
    return false;
  }
  else if ($accountInactive) {
    $form->fields["email"]->setError(t('account.was.locked'));
    ct_log("Login failed: Access locked " . $form->fields["email"]->getValue(), 1, "-1", "login");
    return false;
  }
  else if ($tooMuchLogins) {
    $form->fields["email"]->setError(t('account.was.locked.cause.of.to.many.trials'));
    ct_log("Login failed: To many trials " . $form->fields["email"]->getValue(), 1, "-1", "login");
    return false;
  }
  else {
    $form->fields["password"]->setError(t('wrong.password'));
    ct_log("Login failed: " . $form->fields["email"]->getValue() . " wrong password", 2, "-1", "login");
    return false;
  }
}

/**
 * Look up a valid, unused password reset token.
 */
function _login_get_reset_row($token, $person_id) {
  if (!is_string($token) || $token === '' || (int) $person_id <= 0) return null;
  return db_query("SELECT * FROM {cc_password_reset}
                   WHERE token_hash=:hash AND person_id=:id
                     AND used_yn=0 AND expires>=NOW()",
                   array(':hash' => hash('sha256', $token),
                         ':id'   => (int) $person_id))->fetch();
}

/**
 * Request a password reset link. The response is intentionally identical for
 * existing and non-existing addresses.
 */
function validatePasswordResetRequest($form) {
  global $base_url;
  $email = htmlspecialchars_decode((string) $form->fields["email"]->getValue(), ENT_QUOTES);
  $email = trim($email);
  addInfoMessage(t('new.password.was.sent.to.x', '<i>' . htmlspecialchars($email, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8') . '</i>'));

  if (!filter_var($email, FILTER_VALIDATE_EMAIL)) return null;

  // Simple throttling: no more than three requests per account and hour.
  $person = db_query("SELECT id FROM {cdb_person}
                      WHERE email=:email AND active_yn=1 AND archiv_yn=0",
                     array(':email' => $email))->fetch();
  if (!$person) return null;

  $recent = db_query("SELECT COUNT(*) c FROM {cc_password_reset}
                      WHERE person_id=:id AND created_date>=DATE_SUB(NOW(), INTERVAL 1 HOUR)",
                     array(':id' => $person->id))->fetch();
  if ($recent && (int) $recent->c >= 3) return null;

  $token = bin2hex(random_bytes(32));
  db_query("DELETE FROM {cc_password_reset}
            WHERE person_id=:id AND (used_yn=1 OR expires<NOW())",
           array(':id' => $person->id));
  db_query("INSERT INTO {cc_password_reset}
              (person_id, token_hash, expires, used_yn, created_date)
            VALUES (:id, :hash, DATE_ADD(NOW(), INTERVAL 2 HOUR), 0, NOW())",
           array(':id' => $person->id, ':hash' => hash('sha256', $token)));

  $link = rtrim($base_url, '/') . '/?q=login/newpwd&resetstr=' . rawurlencode($token) . '&id=' . (int) $person->id;
  $content = '<p>' . t('please.take.new.password') . '</p>'
           . '<p><a href="' . htmlspecialchars($link, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8') . '">'
           . t('set.password') . '</a></p>'
           . '<p><small>' . htmlspecialchars($link, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8') . '</small></p>';
  churchcore_systemmail($email, "[" . getConf('site_name') . "] " . t('new.password'), $content, true, 1);
  churchcore_sendMails(1);
  ct_log("Passwort-Reset angefordert: " . $email, 2, "-1", "login");
  return null;
}

/**
 * Set a new password after validating a one-time reset token.
 */
function validatePasswordReset($form) {
  global $base_url;
  $token = getVarString("resetstr");
  $person_id = getVarInt("id");
  $row = _login_get_reset_row($token, $person_id);
  if (!$row) {
    $form->fields["password"]->setError(t('login.string.too.old'));
    return false;
  }

  $password = htmlspecialchars_decode((string) $form->fields["password"]->getValue(), ENT_QUOTES);
  $password2 = htmlspecialchars_decode((string) $form->fields["password2"]->getValue(), ENT_QUOTES);
  if (strlen($password) < 10) {
    $form->fields["password"]->setError(t('password.does.not.match.the.previous'));
    return false;
  }
  if ($password !== $password2) {
    $form->fields["password2"]->setError(t('password.does.not.match.the.previous'));
    return false;
  }

  $hash = scramble_password($password);
  if ($hash === null) {
    $form->fields["password"]->setError(t('error.occured'));
    return false;
  }
  db_query("UPDATE {cdb_person} SET password=:password, loginerrorcount=0 WHERE id=:id",
           array(':password' => $hash, ':id' => $person_id));
  db_query("UPDATE {cc_password_reset} SET used_yn=1 WHERE id=:id",
           array(':id' => $row->id));
  // Invalidate all existing sessions for this account.
  db_query("DELETE FROM {cc_session} WHERE person_id=:id", array(':id' => $person_id));
  ct_log("Passwort zurückgesetzt für Person $person_id", 2, "-1", "login");
  addInfoMessage(t('password.changes.successfully'));
  header("Location: ?q=login&login_message=" . rawurlencode(t('password.changes.successfully')));
  exit;
}

function login__newpwd() {
  $reset_token = getVarString("resetstr");
  $reset_id = getVarInt("id");
  if ($reset_token !== '' && $reset_id > 0) {
    $row = _login_get_reset_row($reset_token, $reset_id);
    if (!$row) {
      return '<div class="ct-auth-wrap"><div class="alert alert-warning">'
           . t('login.string.too.old')
           . '</div><p><a href="?q=login">' . t('back.to.login') . '</a></p></div>';
    }

    $form = new CTForm("ResetPasswordForm", "validatePasswordReset");
    $form->setHeader(t('set.password'), t('to.change.password.complete.following.fields'));
    $form->addField("password", "", "PASSWORD", t('please.take.new.password'), true);
    $form->addField("password2", "", "PASSWORD", t('repeat.new.password'));
    $form->addButton(t('save'), "ok");
    return '<div class="ct-auth-wrap"><div class="ct-card ct-auth-card"><div class="card-body p-4 p-md-5">'
         . $form->renderBootstrap5()
         . '<p class="mt-3 mb-0"><a href="?q=login">' . t('back.to.login') . '</a></p>'
         . '</div></div></div>';
  }

  $form = new CTForm("PasswordRequestForm", "validatePasswordResetRequest");
  $form->setHeader(t('forgot.password'), t('please.enter.valid.email'));
  $form->addField("email", "", "EMAIL", t('email'), true);
  $form->addButton(t('new.password'), "ok");
  return '<div class="ct-auth-wrap"><div class="ct-card ct-auth-card"><div class="card-body p-4 p-md-5">'
       . $form->renderBootstrap5()
       . '<p class="mt-3 mb-0"><a href="?q=login">' . t('back.to.login') . '</a></p>'
       . '</div></div></div>';
}

/**
 *
 * @param array $u userdata
 * @param bool $rember_me
 * @return NULL
 */
function login_user($u, $rember_me = false, $redirect = true) {
  global $q, $q_orig, $config;

  if (empty($u->id)) {
    addErrorMessage(t("login.error.no.id.specified"));
    return null;
  }
  $_SESSION["email"] = $u->email;

  if (!$u->cmsuserid) {
    $u->cmsuserid = "$u->vorname $u->name [" . $u->id . "]";

    db_query("UPDATE {cdb_person}
              SET cmsuserid=:cmsuserid
              WHERE id=:id",
              array(':cmsuserid' => $u->cmsuserid,
                    ':id' => $u->id,
              ));
  }
  if ($u->loginstr) {
    db_query("UPDATE {cdb_person}
              SET loginstr=NULL
              WHERE id=:id",
              array(':id' => $u->id));
  }

  $u->auth = getUserAuthorization($u->id);
  // Prevent session fixation: never keep a pre-login session ID.
  if (session_status() === PHP_SESSION_ACTIVE) session_regenerate_id(true);
  $_SESSION["user"] = $u;

  // TODO: make time configurable
  // login is valid for 6 days
   $cookieExpireTime = time() + 60 * 60 * 24 * 6;

  $remember = ($rember_me === true || $rember_me === 1 || $rember_me === "1" || $rember_me === "on");
  ct_set_auth_cookie("RememberMe", $remember ? "1" : "0", $cookieExpireTime);

  $sessionToken = bin2hex(random_bytes(32));
  $_SESSION["sessionid"] = $sessionToken;
  ct_set_auth_cookie("CC_SessionId", $sessionToken, $cookieExpireTime);
  $dt = new DateTime();

  db_query("UPDATE {cdb_person} SET lastlogin=NOW(), loginerrorcount=0 WHERE id=:id", array(':id' => $u->id));

  // Get language form user setting, if not available set it from current cookie
  $lang = getUserSetting("churchcore", $u->id, "language");
  if (!$lang) _churchcore_savePidUserSetting("churchcore", $u->id, "language", getConf("language"));
  elseif (preg_match('/^[A-Za-z]{2}(?:_[A-Za-z]{2})?$/', (string) $lang)) {
    ct_set_auth_cookie("language", $lang, time() + 60 * 60 * 24 * 30); // 30 days
  }

  db_query("DELETE FROM {cc_session} WHERE datediff(NOW(), datum)>7");
  db_query("INSERT INTO {cc_session} (person_id, session, hostname, datum)
            VALUES (:id, :session, :host, :date)",
            array( ':id' => $u->id,
                   ':session' => ct_session_token_hash($sessionToken),
                   ':host' => ct_request_host(),
                   ':date' => $dt->format('Y-m-d H:i:s'),
            ));

  if ($u->email) {
    // look for family users with the same email
    $res = db_query("SELECT * FROM {cdb_person}
                     WHERE email=:email AND archiv_yn=0",
                     array (":email" => $u->email));
    $family = array();
    $count = 0;
    foreach ($res as $p) {
      if ($p->id != $u->id) $family[$p->id] = $p;
      $count++;
      if ($count > 15) break; //no family should have more then 15 users
    }
    if (count($family)) $_SESSION["family"] = $family;
  }

  ct_log("Login succeed: $u->email with " . getVarString('HTTP_USER_AGENT', "Unknown Browser", $_SERVER), 2, -1, "login");

  if ($redirect) {
    // on switching family login dont forward to login again
    if ($q != $q_orig) {
      $request_uri = isset($_SERVER["REQUEST_URI"]) ? (string) $_SERVER["REQUEST_URI"] : "";
      // Only permit local absolute paths; never "//host" or a CR/LF payload.
      if ($request_uri === "" || $request_uri[0] !== "/" || substr($request_uri, 0, 2) === "//"
          || preg_match('/[\r\n]/', $request_uri)) {
        $request_uri = "?q=home";
      }
      header("Location: " . $request_uri);
    }
    else if ($q == "login") header("Location: ?q=home");
  }
}
