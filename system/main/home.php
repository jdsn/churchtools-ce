<?php

/**
 * Process membership changes submitted from the home dashboard.
 *
 * The old home page mutated memberships through GET parameters. The new page
 * uses POST with a CSRF token and redirects back to the dashboard.
 *
 * @return void
 */
function home_process_membership_action() {
  global $user;
  if (!isset($user->id)) return;

  $action = getVarString('home_membership_action', '', $_POST);
  $groupId = getVarInt('group_id', 0, $_POST);
  if ($action === '' || $groupId <= 0) return;

  if (!ct_csrf_validate()) {
    addErrorMessage(t('error.occured'));
    return;
  }

  include_once (CHURCHDB . '/churchdb_ajax.php');
  include_once (CHURCHDB . '/churchdb_db.php');

  if ($action === 'subscribe') {
    $group = db_query("SELECT * FROM {cdb_gruppe} WHERE id=:id AND offen_yn=1",
                      array(':id' => $groupId))->fetch();
    if (!$group) {
      addErrorMessage(t('error.requesting.group.membership'));
    }
    else {
      $existing = db_query("SELECT gpg.* FROM {cdb_gemeindeperson_gruppe} gpg, {cdb_gemeindeperson} gp
                            WHERE gpg.gemeindeperson_id=gp.id AND gp.person_id=:person_id
                              AND gpg.gruppe_id=:group_id",
                            array(':person_id' => (int) $user->id, ':group_id' => $groupId))->fetch();
      if ($existing) {
        addErrorMessage(t('error.requesting.group.membership'));
      }
      else {
        churchdb_addPersonGroupRelation($user->id, $groupId, -2, null, null, null, t('request.by.form'));
        addInfoMessage(t('membership.requested.by.form.leader.will.be.informed', ct_html($group->bezeichnung)));
      }
    }
  }
  elseif ($action === 'unsubscribe') {
    $existing = db_query("SELECT gpg.*, g.bezeichnung
                          FROM {cdb_gemeindeperson_gruppe} gpg, {cdb_gemeindeperson} gp, {cdb_gruppe} g
                          WHERE gpg.gemeindeperson_id=gp.id AND gp.person_id=:person_id
                            AND gpg.gruppe_id=g.id AND gpg.gruppe_id=:group_id",
                          array(':person_id' => (int) $user->id, ':group_id' => $groupId))->fetch();
    if (!$existing) {
      addErrorMessage(t('error.quitting.membership'));
    }
    else {
      _churchdb_editPersonGroupRelation($user->id, $groupId, -1, null, 'null', t('request.quit.membership.by.form'));
      addInfoMessage(t('membership.marked.for.deleting', ct_html($existing->bezeichnung)));
    }
  }

  header('Location: ?q=home');
  exit;
}

/**
 * Render one home card.
 *
 * @param string $title Card title.
 * @param string $body Pre-escaped card body HTML.
 * @param string $link Optional "view all" URL.
 * @param string $linkLabel Link label.
 * @param int|null $count Optional count badge.
 * @param string $class Additional CSS classes.
 * @return string
 */
function home_render_card($title, $body, $link = '', $linkLabel = '', $count = null, $class = '') {
  $html = '<article class="ct-home-card ' . ct_html($class) . '">';
  $html .= '<header class="ct-home-card-header"><h3>' . ct_html($title) . '</h3>';
  if ($count !== null && (int) $count > 0) {
    $html .= '<span class="ct-chip">' . (int) $count . '</span>';
  }
  $html .= '</header>';
  $html .= '<div class="ct-home-card-body">' . $body . '</div>';
  if ($link !== '') {
    $html .= '<footer class="ct-home-card-footer"><a href="' . ct_html($link) . '">'
      . ct_html($linkLabel !== '' ? $linkLabel : t('show.all')) . '</a></footer>';
  }
  $html .= '</article>';
  return $html;
}

/**
 * Render one dashboard section.
 *
 * @param string $id Section id.
 * @param string $title Section title.
 * @param array<int, string> $cards Rendered card HTML.
 * @param string $emptyText Optional empty text; when empty the section is hidden.
 * @return string
 */
function home_render_section($id, $title, $cards, $emptyText = '') {
  if (count($cards) === 0 && $emptyText === '') return '';
  $html = '<section class="ct-home-section" id="ct-home-' . ct_html($id) . '">';
  $html .= '<h2 class="ct-home-section-title">' . ct_html($title) . '</h2>';
  if (count($cards) === 0) {
    $html .= '<div class="ct-home-card ct-home-empty-card"><p class="ct-home-empty">'
      . ct_html($emptyText) . '</p></div>';
  }
  else {
    $html .= '<div class="ct-home-grid">' . implode('', $cards) . '</div>';
  }
  $html .= '</section>';
  return $html;
}

/**
 * Render a membership POST form.
 *
 * @param string $action "subscribe" or "unsubscribe".
 * @param int $groupId Group id.
 * @param string $label Button label.
 * @param string $class Button classes.
 * @return string
 */
function home_membership_form($action, $groupId, $label, $class = 'btn btn-sm btn-outline-primary') {
  $html = '<form method="post" action="?q=home" class="d-inline">';
  $html .= ct_csrf_field();
  $html .= '<input type="hidden" name="home_membership_action" value="' . ct_html($action) . '">';
  $html .= '<input type="hidden" name="group_id" value="' . (int) $groupId . '">';
  $html .= '<button class="' . ct_html($class) . '" type="submit">' . ct_html($label) . '</button>';
  $html .= '</form>';
  return $html;
}

/**
 * Main home dashboard.
 *
 * @return string HTML content.
 */
function home_main() {
  global $config, $files_dir, $mapping, $user;

  if ($m = getConf("admin_message")) addErrorMessage($m);
  checkFilesDir();
  home_process_membership_action();

  if (isset($_SESSION["family"])) addInfoMessage(t('there.are.more.users.with.the.same.email'));

  $modules = churchcore_getModulesSorted();
  foreach ($modules as $module) {
    if (getConf($module . "_name") && isset($mapping[$module])) {
      include_once (SYSTEM . '/' . $mapping[$module]);
    }
  }

  $birthdays = function_exists('churchdb_homeBirthdays') ? churchdb_homeBirthdays() : array('yesterday' => array(), 'today' => array(), 'tomorrow' => array());
  $online = function_exists('churchdb_homeWhoIsOnline') ? churchdb_homeWhoIsOnline() : array();
  $memberships = function_exists('churchdb_homeMemberships') ? churchdb_homeMemberships() : array('mine' => array(), 'open' => array());
  $todos = function_exists('churchdb_homeTodos') ? churchdb_homeTodos() : array();
  $mailerGroups = function_exists('churchdb_homeForumGroups') ? churchdb_homeForumGroups() : array();
  $openMeetingRequests = function_exists('churchcal_homeOpenRequests') ? churchcal_homeOpenRequests() : array();
  $nextMeetings = function_exists('churchcal_homeNextMeetings') ? churchcal_homeNextMeetings() : array();
  $myMeetingRequests = function_exists('churchcal_homeMyRequests') ? churchcal_homeMyRequests() : array();
  $groupDates = function_exists('churchcal_homeGroupDates') ? churchcal_homeGroupDates() : array();
  $openServiceRequests = function_exists('churchservice_homeOpenRequests') ? churchservice_homeOpenRequests() : array();
  $nextServices = function_exists('churchservice_homeNextServices') ? churchservice_homeNextServices() : array();
  $currentStaff = function_exists('churchservice_homeCurrentStaff') ? churchservice_homeCurrentStaff() : array();
  $absences = function_exists('churchservice_homeAbsences') ? churchservice_homeAbsences() : array();
  $openBookings = function_exists('churchresource_homeOpenBookings') ? churchresource_homeOpenBookings() : array();
  $currentBookings = function_exists('churchresource_homeCurrentBookings') ? churchresource_homeCurrentBookings() : array();
  $wikiImportant = function_exists('churchwiki_homeImportantPages') ? churchwiki_homeImportantPages() : array();
  $wikiNews = function_exists('churchwiki_homeNews') ? churchwiki_homeNews() : array();

  $html = '<div class="ct-home">';

  $html .= '<section class="ct-home-hero ct-card">';
  $html .= '<div><p class="ct-home-eyebrow">' . ct_html(t('welcome')) . '</p>';
  $html .= '<h1>' . ct_html(trim((string) ($user->vorname ?? '') . ' ' . (string) ($user->name ?? ''))) . '</h1>';
  $html .= '<p class="ct-muted mb-0">' . ct_html(date('d.m.Y')) . '</p></div>';
  $html .= '<div class="ct-home-actions">';
  if (user_access("view", "churchdb")) $html .= '<a class="btn btn-primary" href="?q=churchdb">' . ct_html(getConf('churchdb_name', t('persons'))) . '</a>';
  if (user_access("view", "churchcal")) $html .= '<a class="btn btn-outline-primary" href="?q=churchcal">' . ct_html(getConf('churchcal_name', t('event'))) . '</a>';
  if (user_access("create bookings", "churchresource")) $html .= '<a class="btn btn-outline-primary" href="?q=churchresource">' . ct_html(getConf('churchresource_name', t('resource'))) . '</a>';
  if (user_access("manage absent", "churchservice")) $html .= '<a class="btn btn-outline-secondary" href="?q=churchservice">' . ct_html(t('home.maintain.absence')) . '</a>';
  if (getConf('button_churchstructure_name') !== '') {
    $html .= '<a class="btn btn-outline-secondary" href="' . ct_html(getConf('button_churchstructure_link')) . '">' . ct_html(getConf('button_churchstructure_name')) . '</a>';
  }
  if (user_access("view memberliste", "churchdb")) $html .= '<a class="btn btn-outline-secondary" href="?q=home/memberlist">' . ct_html(t('list.of.members')) . '</a>';
  $html .= '</div></section>';

  $attention = array();
  if (count($openServiceRequests) > 0) {
    $body = '<ul class="ct-home-list">';
    foreach ($openServiceRequests as $request) {
      $body .= '<li class="ct-home-item" data-home-service-request="' . (int) $request['id'] . '" data-comment-confirm="' . ($request['comment_confirm'] ? '1' : '0') . '">';
      $body .= '<div class="ct-home-item-main"><a href="?q=churchservice&id=' . (int) $request['event_id'] . '">'
        . ct_html($request['date'] . ' - ' . $request['event']) . '</a>';
      $body .= '<div class="ct-home-item-meta">' . ct_html($request['service'] . ' (' . $request['servicegroup'] . ')') . '</div></div>';
      $body .= '<div class="ct-home-item-actions">';
      $body .= '<button class="btn btn-sm btn-primary" type="button" data-home-action="service-confirm" data-id="' . (int) $request['id'] . '">' . ct_html(t('confirm')) . '</button>';
      $body .= '<button class="btn btn-sm btn-outline-secondary" type="button" data-home-action="service-decline" data-id="' . (int) $request['id'] . '">' . ct_html(t('deny')) . '</button>';
      $body .= '</div><div class="ct-home-request-answer" data-home-answer></div></li>';
    }
    $body .= '</ul>';
    $attention[] = home_render_card(t('your.pending.service.requests'), $body, '?q=churchservice', t('show.all'), count($openServiceRequests), 'ct-home-attention');
  }
  if (count($openMeetingRequests) > 0) {
    $body = '<ul class="ct-home-list">';
    foreach ($openMeetingRequests as $request) {
      $body .= '<li class="ct-home-item" data-home-meeting-request="' . (int) $request['id'] . '"'
        . ' data-cal-id="' . (int) $request['cal_id'] . '"'
        . ' data-person-id="' . (int) $request['person_id'] . '"'
        . ' data-event-date="' . ct_html($request['event_date']) . '"'
        . ' data-mailsend-date="' . ct_html($request['mailsend_date']) . '">';
      $body .= '<div class="ct-home-item-main"><a href="?q=churchcal&id=' . (int) $request['cal_id'] . '">'
        . ct_html($request['title']) . '</a><div class="ct-home-item-meta">'
        . ct_html($request['event_date']) . ' · ' . ct_html(t('request.from')) . ' ' . ct_html($request['from']) . '</div></div>';
      $body .= '<div class="ct-home-item-actions">';
      $body .= '<button class="btn btn-sm btn-primary" type="button" data-home-action="meeting-confirm" data-id="' . (int) $request['id'] . '">' . ct_html(t('confirm')) . '</button>';
      $body .= '<button class="btn btn-sm btn-outline-secondary" type="button" data-home-action="meeting-decline" data-id="' . (int) $request['id'] . '">' . ct_html(t('deny')) . '</button>';
      $body .= '<button class="btn btn-sm btn-outline-secondary" type="button" data-home-action="meeting-perhaps" data-id="' . (int) $request['id'] . '">' . ct_html(t('perhaps')) . '</button>';
      $body .= '</div><div class="ct-home-request-answer" data-home-answer></div></li>';
    }
    $body .= '</ul>';
    $attention[] = home_render_card(t('your.open.meeting.requests'), $body, '?q=churchcal', t('show.all'), count($openMeetingRequests), 'ct-home-attention');
  }
  $html .= home_render_section('attention', t('home.section.attention'), $attention, t('home.nothing.pending'));

  $upcoming = array();
  if (count($nextServices) > 0) {
    $body = '<ul class="ct-home-list">';
    foreach (array_slice($nextServices, 0, 5) as $service) {
      $body .= '<li class="ct-home-item"><div class="ct-home-item-main"><a href="?q=churchservice&id=' . (int) $service['event_id'] . '">'
        . ct_html($service['date'] . ' - ' . $service['event']) . '</a><div class="ct-home-item-meta">'
        . ct_html($service['service'] . ' (' . $service['servicegroup'] . ')') . '</div></div></li>';
    }
    $body .= '</ul>';
    $upcoming[] = home_render_card(t('your.next.services'), $body, '?q=churchservice', t('show.all'), count($nextServices));
  }
  if (count($nextMeetings) > 0) {
    $body = '<ul class="ct-home-list">';
    foreach (array_slice($nextMeetings, 0, 5) as $meeting) {
      $body .= '<li class="ct-home-item"><div class="ct-home-item-main"><a href="?q=churchcal&id=' . (int) $meeting['cal_id'] . '">'
        . ct_html($meeting['title']) . '</a><div class="ct-home-item-meta">' . ct_html($meeting['event_date']) . '</div></div></li>';
    }
    $body .= '</ul>';
    $upcoming[] = home_render_card(t('your.next.meetings'), $body, '?q=churchcal', t('show.all'), count($nextMeetings));
  }
  if (count($currentBookings) > 0) {
    $body = '<ul class="ct-home-list">';
    foreach (array_slice($currentBookings, 0, 5) as $booking) {
      $body .= '<li class="ct-home-item"><div class="ct-home-item-main"><a href="?q=churchresource&id=' . (int) $booking['id'] . '">'
        . ct_html($booking['text']) . '</a><div class="ct-home-item-meta">'
        . ct_html($booking['start'] . ' - ' . $booking['end'] . ' · ' . $booking['resource']) . '</div></div></li>';
    }
    $body .= '</ul>';
    $upcoming[] = home_render_card(t('current.bookings'), $body, '?q=churchresource', t('show.all'), count($currentBookings));
  }
  if (count($groupDates) > 0) {
    $body = '<ul class="ct-home-list">';
    foreach ($groupDates as $group) {
      $body .= '<li class="ct-home-item"><div class="ct-home-item-main"><strong>' . ct_html($group['name']) . '</strong>';
      foreach ($group['entries'] as $entry) {
        $body .= '<div class="ct-home-item-meta">' . ct_html($entry['date'] . ' - ' . $entry['title']) . '</div>';
      }
      if ($group['more'] > 0) $body .= '<div class="ct-home-item-meta">... ' . (int) $group['more'] . '</div>';
      $body .= '</div></li>';
    }
    $body .= '</ul>';
    $upcoming[] = home_render_card(t('upcoming.dates.of.your.group.calendars'), $body, '?q=churchcal', t('show.all'), count($groupDates));
  }
  if (count($openBookings) > 0) {
    $body = '<ul class="ct-home-list">';
    foreach ($openBookings as $booking) {
      $body .= '<li class="ct-home-item"><div class="ct-home-item-main"><a href="?q=churchresource&id=' . (int) $booking['id'] . '">'
        . ct_html($booking['text']) . '</a><div class="ct-home-item-meta">'
        . ct_html($booking['start'] . ' · ' . $booking['resource'] . ' · ' . $booking['person']) . '</div></div></li>';
    }
    $body .= '</ul>';
    $upcoming[] = home_render_card(t('pending.booking.requests'), $body, '?q=churchresource', t('show.all'), count($openBookings));
  }
  $html .= home_render_section('upcoming', t('home.section.upcoming'), $upcoming);

  $community = array();
  $birthdayCount = count($birthdays['yesterday']) + count($birthdays['today']) + count($birthdays['tomorrow']);
  if ($birthdayCount > 0) {
    $body = '<ul class="ct-home-list">';
    foreach (array('yesterday' => t('yesterday'), 'today' => t('today'), 'tomorrow' => t('tomorrow')) as $key => $label) {
      foreach ($birthdays[$key] as $person) {
        $body .= '<li class="ct-home-item"><div class="ct-home-item-main"><a href="?q=churchdb#PersonView/searchEntry:#' . (int) $person['person_id'] . '">'
          . ct_html($person['name']) . '</a><div class="ct-home-item-meta">' . ct_html($label . ' · ' . $person['date'])
          . ($person['age'] !== '' ? ' · ' . ct_html($person['age']) : '') . '</div></div></li>';
      }
    }
    $body .= '</ul>';
    $community[] = home_render_card(t('birthdays'), $body, '?q=churchdb/birthdaylist', t('show.all'), $birthdayCount);
  }
  if (count($online) > 0) {
    $body = '<ul class="ct-home-list">';
    foreach ($online as $person) {
      $body .= '<li class="ct-home-item"><div class="ct-home-item-main">' . ct_html($person['name']) . '</div></li>';
    }
    $body .= '</ul>';
    $community[] = home_render_card(t('who.is.online'), $body, '', '', count($online));
  }
  if (count($memberships['mine']) > 0 || count($memberships['open']) > 0) {
    $body = '';
    if (count($memberships['mine']) > 0) {
      $body .= '<h4 class="ct-home-subtitle">' . ct_html(t('home.my.groups')) . '</h4><ul class="ct-home-list">';
      foreach ($memberships['mine'] as $group) {
        $status = '';
        if ((int) $group['status_no'] === -2) $status = t('home.requested');
        elseif ((int) $group['status_no'] === 4) $status = t('home.employee');
        $body .= '<li class="ct-home-item"><div class="ct-home-item-main">' . ct_html($group['name'])
          . ($status !== '' ? ' <span class="ct-chip">' . ct_html($status) . '</span>' : '') . '</div>'
          . '<div class="ct-home-item-actions">'
          . home_membership_form('unsubscribe', $group['id'], (int) $group['status_no'] === -2 ? t('home.cancel.request') : t('home.leave.group'), 'btn btn-sm btn-outline-secondary')
          . '</div></li>';
      }
      $body .= '</ul>';
    }
    if (count($memberships['open']) > 0) {
      $body .= '<h4 class="ct-home-subtitle">' . ct_html(t('home.open.groups')) . '</h4><ul class="ct-home-list">';
      foreach ($memberships['open'] as $group) {
        $body .= '<li class="ct-home-item"><div class="ct-home-item-main">' . ct_html($group['name'])
          . ($group['capacity'] !== null ? ' <span class="ct-chip">' . (int) $group['capacity'] . '</span>' : '') . '</div>'
          . '<div class="ct-home-item-actions">'
          . home_membership_form('subscribe', $group['id'], t('home.request.membership'))
          . '</div></li>';
      }
      $body .= '</ul>';
    }
    $community[] = home_render_card(t('manage.my.membership'), $body, '', '', count($memberships['mine']) + count($memberships['open']));
  }
  if (count($todos) > 0) {
    $body = '<ul class="ct-home-list">';
    foreach ($todos as $todo) {
      $body .= '<li class="ct-home-item"><div class="ct-home-item-main"><strong>' . ct_html($todo['status']) . '</strong>';
      foreach ($todo['entries'] as $entry) {
        $body .= '<div class="ct-home-item-meta"><a href="?q=churchdb#PersonView/searchEntry:#' . (int) $entry['person_id'] . '">'
          . ct_html($entry['name']) . '</a> · ' . ct_html($entry['group']) . '</div>';
      }
      $body .= '</div></li>';
    }
    $body .= '</ul>';
    $community[] = home_render_card(t('todos.in', getConf('churchdb_name', 'ChurchDB')), $body, '?q=churchdb', t('show.all'), count($todos));
  }
  if (count($mailerGroups) > 0) {
    $body = '<form id="ct-home-mailer" class="ct-home-mailer">';
    $body .= '<label class="form-label" for="ct-home-mailer-group">' . ct_html(t('group')) . '</label>';
    $body .= '<select class="form-select mb-2" id="ct-home-mailer-group" name="groupid">';
    foreach ($mailerGroups as $group) {
      $body .= '<option value="' . (int) $group['id'] . '">' . ct_html($group['name']) . '</option>';
    }
    $body .= '</select>';
    $body .= '<label class="form-label" for="ct-home-mailer-message">' . ct_html(t('home.message')) . '</label>';
    $body .= '<textarea class="form-control mb-2" id="ct-home-mailer-message" name="message" rows="3"></textarea>';
    $body .= '<button class="btn btn-primary" type="submit">' . ct_html(t('send')) . '</button>';
    $body .= '<div class="ct-home-mailer-status ct-muted mt-2" data-home-answer></div>';
    $body .= '</form>';
    $community[] = home_render_card('ChurchMailer', $body, '', '', null);
  }
  $html .= home_render_section('community', t('home.section.community'), $community);

  $serving = array();
  if (count($currentStaff) > 0) {
    $body = '<ul class="ct-home-list">';
    foreach ($currentStaff as $event) {
      $body .= '<li class="ct-home-item"><div class="ct-home-item-main"><a href="?q=churchservice&id=' . (int) $event['id'] . '">'
        . ct_html($event['date'] . ' - ' . $event['event']) . '</a>';
      foreach ($event['services'] as $service) {
        $body .= '<div class="ct-home-item-meta">' . ct_html($service['service'] . ': ' . $service['name'])
          . ($service['accepted'] ? '' : ' ?') . '</div>';
      }
      $body .= '</div></li>';
    }
    $body .= '</ul>';
    $serving[] = home_render_card(t('your.current.event.staff'), $body, '?q=churchservice', t('show.all'), count($currentStaff));
  }
  if (count($absences) > 0) {
    $body = '<ul class="ct-home-list">';
    foreach ($absences as $absence) {
      $body .= '<li class="ct-home-item"><div class="ct-home-item-main">' . ct_html($absence['name'])
        . '<div class="ct-home-item-meta">' . ct_html($absence['start_short'] . ' - ' . $absence['end'] . ' · ' . $absence['reason'])
        . ($absence['note'] !== '' ? ' · ' . ct_html($absence['note']) : '') . '</div></div></li>';
    }
    $body .= '</ul>';
    $serving[] = home_render_card(t('absence.of.next.x.days', 30), $body, '?q=churchservice', t('show.all'), count($absences));
  }
  if (count($myMeetingRequests) > 0) {
    $body = '<ul class="ct-home-list">';
    foreach ($myMeetingRequests as $request) {
      $body .= '<li class="ct-home-item"><div class="ct-home-item-main"><a href="?q=churchcal&id=' . (int) $request['id'] . '">'
        . ct_html($request['title']) . '</a><div class="ct-home-item-meta">' . ct_html($request['startdate'])
        . ' · ' . ct_html(t('home.open')) . ' ' . (int) $request['open']
        . ' · ' . ct_html(t('home.accepted')) . ' ' . (int) $request['accepted']
        . ' · ' . ct_html(t('home.maybe')) . ' ' . (int) $request['maybe']
        . ' · ' . ct_html(t('home.declined')) . ' ' . (int) $request['declined'] . '</div></div></li>';
    }
    $body .= '</ul>';
    $serving[] = home_render_card(t('your.next.meetings'), $body, '?q=churchcal', t('show.all'), count($myMeetingRequests));
  }
  $html .= home_render_section('serving', t('home.section.serving'), $serving);

  $knowledge = array();
  if (count($wikiNews) > 0) {
    $body = '<ul class="ct-home-list">';
    foreach ($wikiNews as $page) {
      $body .= '<li class="ct-home-item"><div class="ct-home-item-main"><a href="?q=churchwiki#WikiView/filterWikicategory_id:'
        . (int) $page['category_id'] . '/doc:' . rawurlencode($page['doc_id']) . '">' . ct_html($page['title']) . '</a>'
        . '<div class="ct-home-item-meta">' . ct_html($page['category'] . ' · ' . $page['date'] . ' · ' . $page['user']) . '</div></div></li>';
    }
    $body .= '</ul>';
    $knowledge[] = home_render_card(t('news.from', getConf('churchwiki_name', 'Wiki')), $body, '?q=churchwiki', t('show.all'), count($wikiNews));
  }
  if (count($wikiImportant) > 0) {
    $body = '<ul class="ct-home-list">';
    foreach ($wikiImportant as $page) {
      $body .= '<li class="ct-home-item"><div class="ct-home-item-main"><a href="?q=churchwiki#WikiView/filterWikicategory_id:'
        . (int) $page['category_id'] . '/doc:' . rawurlencode($page['doc_id']) . '">' . ct_html($page['title']) . '</a>'
        . '<div class="ct-home-item-meta">' . ct_html($page['category'] . ' · ' . $page['date'] . ' · ' . $page['user']) . '</div></div></li>';
    }
    $body .= '</ul>';
    $knowledge[] = home_render_card(t('important.from', getConf('churchwiki_name', 'Wiki')), $body, '?q=churchwiki', t('show.all'), count($wikiImportant));
  }
  $html .= home_render_section('knowledge', t('home.section.knowledge'), $knowledge);

  $html .= '<dialog class="ct-dialog" id="ct-home-decline-dialog">';
  $html .= '<div class="p-4"><h2 class="h5">' . ct_html(t('deny')) . '</h2>';
  $html .= '<p class="ct-muted">' . ct_html(t('reason')) . '</p>';
  $html .= '<form method="dialog"><textarea class="form-control mb-3" name="reason" rows="3"></textarea>';
  $html .= '<div class="d-flex justify-content-end gap-2">';
  $html .= '<button class="btn btn-outline-secondary" type="submit" value="cancel">' . ct_html(t('cancel')) . '</button>';
  $html .= '<button class="btn btn-primary" type="submit" value="confirm">' . ct_html(t('send')) . '</button>';
  $html .= '</div></form></div></dialog>';

  $html .= '</div>';
  return $html;
}

/**
 * check if needed site directories exists and writeable
 * create them if needed
 *
 * TODO: is this related to home or need it to be tested on install only?
 */
function checkFilesDir() {
  global $files_dir;
  if (!file_exists($files_dir . "/files")) mkdir($files_dir . "/files", 0777, true);
  
  if (!is_writable($files_dir . "/files")) {
    addErrorMessage(t('directory.x.has.to.be.writable', "$files_dir/files"));
  }
  else {
    if (!file_exists($files_dir . "/files/.htaccess")) {
      $handle = fopen($files_dir . "/files/.htaccess", 'w+');
      if ($handle) {
        fwrite($handle, "Allow from all\n");
        fclose($handle);
      }
    }
    
    if (!file_exists($files_dir . "/fotos/.htaccess")) {
      $handle = fopen($files_dir . "/fotos/.htaccess", 'w+');
      if ($handle) {
        fwrite($handle, "Allow from all\n");
        fclose($handle);
      }
    }
  }
  
  if (!file_exists($files_dir . "/.htaccess")) {
    $handle = fopen($files_dir . "/.htaccess", 'w+');
    if ($handle) {
      fwrite($handle, "Deny from all\n");
      fwrite($handle, "# IMPORTANT, prevents directory content listing!\nOptions -Indexes\n");
      fclose($handle);
    }
  }
}

/**
 * get member list ordered by name
 *
 * @return array
 */
function home_getMemberList() {
  global $base_url, $files_dir;
  
  $status_id = getConf('churchdb_memberlist_status', '1');
  if ($status_id == "") $status_id = "-1"; //TODO: delete, should never occure for default value 1?
  $station_id = getConf('churchdb_memberlist_station', '1,2,3');
  if ($station_id == "") $station_id = "-1"; //should never occure for default value 1,2,3?
  $res = db_query('SELECT person_id, name, vorname, strasse, ort, plz, land,
                     YEAR(geburtsdatum) year, MONTH(geburtsdatum) month, DAY(geburtsdatum) day,
                     DATE_FORMAT(geburtsdatum, \'%d.%m.%Y\') geburtsdatum, DATE_FORMAT(geburtsdatum, \'%d.%m.\') geburtsdatum_compact,
                     (CASE WHEN geschlecht_no=1 THEN "' . t("mr.") . '" WHEN geschlecht_no=2 THEN "' . t("mrs.") . '" ELSE "" END) "anrede",
                     telefonprivat, telefongeschaeftlich, telefonhandy, fax, email, imageurl
                   FROM {cdb_person} p, {cdb_gemeindeperson} gp
                   WHERE gp.person_id=p.id and gp.station_id IN ('.$station_id.') AND gp.status_id in ('.$status_id.') AND archiv_yn=0
                   ORDER BY name, vorname');
  //                 WHERE gp.person_id=p.id and gp.station_id IN ('.$station_id.') AND gp.status_id in ('.$status_id.') AND archiv_yn=0
  //                 ORDER BY name, vorname'); // TODO: why not with :params?
  
  $return = array ();
  foreach ($res as $p) $return[] = $p;
  
  return $return;
}

/**
 * get member list as html
 *
 * @return string html content
 */
function home__memberlist() {
  global $base_url, $files_dir, $config;
  
  if (!user_access("view memberliste", "churchdb")) {
    addErrorMessage(t("no.permission.for", t("list.of.members")));
    return " ";
  }
  //TODO: use template
  $fields = _home__memberlist_getSettingFields()->fields;
  
  $txt = '<small><i><a class="cdb_hidden" href="?q=home/memberlist_printview" target="_clean">' . t("printview") .
       '</a></i></small>';
  if (user_access("administer settings", "churchcore")) {
    $txt .= '&nbsp; <small><i><a class="cdb_hidden" href="?q=home/memberlist_settings">' . t("admin.settings") . '</a></i></small>';
  }
  
  $txt .= '<table class="table table-condensed"><tr><th><th>' . t("salutation") . '<th>' . t("name") . '<th>' .
       t("address") . '<th>' . t("DOB") . '<th>' . t("contact.information") . '</tr><tr>';
  $link = $base_url;
  
  $res = home_getMemberList();
  foreach ($res as $m) {
    if (!$m->imageurl) $m->imageurl = "nobody.gif";
    $txt .= "<tr><td><img width=\"65px\"src=\"$base_url$files_dir/fotos/" . $m->imageurl . "\"/>";
    $txt .= '<td><div class="dontbreak">' . $m->anrede . '<br/>&nbsp;</div><td><div class="dontbreak">';

//    if ((user_access("view", "churchdb")) && (user_access("view alldata", "churchdb"))) $txt .= "<a href='$link?q=churchdb#PersonView/searchEntry:#" . // 220520-JT: Sollte jeder mit Memberliste haben.
//       $m->person_id . "'>" . $m->name . ", " . $m->vorname . "</a>";
//    else $txt .= $m->name . ", " . $m->vorname;
    $txt .= "<a href='$link?q=churchdb#PersonView/searchEntry:#" . $m->person_id . "'>" . $m->name . ", " . $m->vorname . "</a>";
    
    $txt .= '<br/>&nbsp;</div><td><div class="dontbreak">' . $m->strasse . "<br/>" . $m->plz . " " . $m->ort . "</div>";
    
    $birthday = "";
    if ($m->geburtsdatum) {
      if ($m->year < 7000) $birthday = "$m->day.$m->month.";
      if ($m->year != 1004 && $fields["memberlist_birthday_full"]->getValue()) {
        if ($m->year < 7000) $birthday = $birthday . $m->year;
        else $birthday = ($birthday . $m->year) - 7000;
      }
    }
    $txt .= "<td><div class=\"dontbreak\">$birthday<br/>&nbsp;</div><td><div class=\"dontbreak\">";
    if ($fields["memberlist_telefonprivat"]->getValue() && $m->telefonprivat) $txt .= $m->telefonprivat .
         "<br/>";
    if ($fields["memberlist_telefonhandy"]->getValue() && $m->telefonhandy) $txt .= $m->telefonhandy . "<br/>";
    if (!$m->telefonprivat && !$m->telefonhandy) {
      if ($fields["memberlist_telefongeschaeftlich"]->getValue() && $m->telefongeschaeftlich) $txt .= $m->telefongeschaeftlich . "<br/>";
      if ($fields["memberlist_fax"]->getValue() && $m->fax) $txt .= $m->fax . " (Fax)<br/>";
    }
    if ($fields["memberlist_email"]->getValue() && $m->email) $txt .= '<a href="mailto:' . $m->email . '">' . $m->email . '</a><br/>';
    $txt .= "</div>";
  }
  $txt .= "</table>";
  
  return $txt;
}

/**
 * get member list as pdf
 *
 * TODO: maybe using ISO-8859-1 is not a good idea on going international
 *
 * @return string
 */
/*function home__memberlist_printview() {
  global $base_url, $files_dir, $config;
  // $content='<html><head><meta http-equiv="Content-Type" content="application/pdf; charset=utf-8" />';
  // drupal_add_css(BOOTSTRAP.'/css/bootstrap.min.css');
  // drupal_add_css(CHURCHDB.'/cdb_printview.css');
  // $content=$content.drupal_get_header();
  if (!user_access("view memberliste", "churchdb")) {
    addErrorMessage(t("no.permission.for", t("list.of.members")));
    return " ";
  }
  
  //require_once (ASSETS . '/fpdf17/fpdf.php');
  require_once (ASSETS . '/fpdf186/fpdf.php'); // JT-250708: Neu eingebunden
  $compact = true;
  $compact = getVar("compact");
  
  // instanziate inherited class
  $pdf = new PDF('P', 'mm', 'A4');
  $pdf->AliasNbPages();
  $pdf->AddPage();
  $pdf->SetFont('Arial', '', 9);
  $res = home_getMemberList();
  $pdf->SetLineWidth(0.4);
  $pdf->SetDrawColor(200, 200, 200);
  
  $fields = _home__memberlist_getSettingFields()->fields;
  foreach ($res as $p) {
    $pdf->Line(8, $pdf->GetY() - 1, 204, $pdf->GetY() - 1);
    $pdf->Cell(10, 10, "", 0);
    if (!$p->imageurl || !file_exists("$files_dir/fotos/$p->imageurl")) $p->imageurl = "nobody.gif";
    $pdf->Image("$files_dir/fotos/$p->imageurl", $pdf->GetX() - 10, $pdf->GetY() + 1, 9);
    $pdf->Cell(2);
    $pdf->Cell(13, 9, $p->anrede, 0, 0, 'L');
    //$pdf->Cell(48, 9, utf8_decode("$p->name, $p->vorname"), 0, 0, 'L'); //JT-260111: Siehe PHP wird bald abgeschaltet 
    //$pdf->Cell(45, 9, utf8_decode("$p->strasse"), 0, 0, 'L');
    $pdf->Cell(48, 9, mb_convert_encoding("$p->name, $p->vorname", 'ISO-8859-1', 'UTF-8'), 0, 0, 'L');
    $pdf->Cell(45, 9, mb_convert_encoding("$p->strasse", 'ISO-8859-1', 'UTF-8'), 0, 0, 'L');
    
    // TODO: second occurence of code part - whats this for?
    $birthday = "";
    if ($p->geburtsdatum != null) {
      if ($p->year < 7000) $birthday = "$p->day.$p->month.";
      if ($p->year != 1004 && $fields["memberlist_birthday_full"]->getValue()) {
        if ($p->year < 7000) $birthday = $birthday . $p->year;
        else $birthday = ($birthday . $p->year) - 7000;
      }
    }
    $pdf->Cell(20, 9, $birthday, 0, 0, 'L');
    
    if ($fields["memberlist_telefonprivat"]->getValue() && $p->telefonprivat) $pdf->Cell(30, 9, $p->telefonprivat, 0, 0, 'L');
    else if ($fields["memberlist_telefongeschaeftlich"]->getValue() && $p->telefongeschaeftlich) $pdf->Cell(30, 9, $p->telefongeschaeftlich, 0, 0, 'L');
    else if ($fields["memberlist_telefongeschaeftlich"]->getValue() && $p->fax) $pdf->Cell(30, 9, $p->fax . " (Fax)", 0, 0, 'L');
    else $pdf->Cell(30, 9, "", 0, 0, 'L');
    if ($fields["memberlist_telefonhandy"]->getValue() && $p->telefonhandy) $pdf->Cell(30, 9, $p->telefonhandy, 0, 0, 'L');
    
    // linebreak
    $pdf->Ln(5);
    $pdf->Cell(73);
    //$pdf->Cell(48, 10, "$p->plz " . utf8_decode($p->ort), 0, 0, 'L'); //JT-260111
    $pdf->Cell(48, 10, "$p->plz " . mb_convert_encoding("$p->ort", 'UTF-8', 'ISO-8859-1'), 0, 0, 'L');
    $pdf->Cell(17);
    if ($fields["memberlist_email"]->getValue() && $p->email) {
      $pdf->SetFont('Arial', '', 8);
      $pdf->Cell(30, 9, $p->email);
      $pdf->SetFont('Arial', '', 9);
    }
    $pdf->Ln(12);
  }
  $pdf->Output(t("list.of.members") . '.pdf', 'I');
}
*/

// 260410-JT: Neu aufgesetzt
/**
 * Converts UTF-8 text safely for FPDF (ISO-8859-1).
 */
function pdfText(string $text): string {
    return iconv('UTF-8', 'ISO-8859-1//TRANSLIT', $text);
}

/**
 * get member list as pdf
 * see also PDF.class in churcore/classes
 *
 * @return string
 */
function home__memberlist_printview(): string {
    global $files_dir;

    if (!user_access('view memberliste', 'churchdb')) {
        addErrorMessage(t('no.permission.for', t('list.of.members')));
        return '';
    }

    require_once ASSETS . '/fpdf19/fpdf.php';

    $pdf = new PDF('P', 'mm', 'A4');
    $pdf->AliasNbPages();
    $pdf->AddPage();
    $pdf->SetFont('Arial', '', 9);

    $members = home_getMemberList();
    $fields  = _home__memberlist_getSettingFields()->fields;

    $pdf->SetLineWidth(0.4);
    $pdf->SetDrawColor(200, 200, 200);

    foreach ($members as $p) {

        // Separator line
        $pdf->Line(8, $pdf->GetY() - 1, 204, $pdf->GetY() - 1);
        $pdf->Cell(10, 10);

        // Image
        $image = $p->imageurl && file_exists("$files_dir/fotos/$p->imageurl")
            ? $p->imageurl
            : 'nobody.gif';

        $pdf->Image(
            "$files_dir/fotos/$image",
            $pdf->GetX() - 10,
            $pdf->GetY() + 1,
            9
        );

        $pdf->Cell(2);

        // Main row
        $pdf->Cell(13, 9, pdfText($p->anrede), 0, 0);
        $pdf->Cell(48, 9, pdfText("$p->name, $p->vorname"), 0, 0);
        $pdf->Cell(45, 9, pdfText($p->strasse), 0, 0);

        // Birthday
        $birthday = '';
        if ($p->geburtsdatum !== null && $fields['memberlist_birthday_full']->getValue()) {
            if ($p->year < 7000) {
                $birthday = "{$p->day}.{$p->month}.{$p->year}";
            } else {
                $birthday = (string) ($p->year - 7000);
            }
        }

        $pdf->Cell(20, 9, pdfText($birthday), 0, 0);

        // Phone
        $phone = '';
        if ($fields['memberlist_telefonprivat']->getValue() && $p->telefonprivat) {
            $phone = $p->telefonprivat;
        } elseif ($fields['memberlist_telefongeschaeftlich']->getValue() && $p->telefongeschaeftlich) {
            $phone = $p->telefongeschaeftlich;
        } elseif ($fields['memberlist_telefongeschaeftlich']->getValue() && $p->fax) {
            $phone = "{$p->fax} (Fax)";
        }
        $pdf->Cell(30, 9, pdfText($phone), 0, 0);

        if ($fields['memberlist_telefonhandy']->getValue() && $p->telefonhandy) {
            $pdf->Cell(30, 9, pdfText($p->telefonhandy));
        }

        // Second line
        $pdf->Ln(5);
        $pdf->Cell(73);
        $pdf->Cell(48, 10, pdfText("{$p->plz} {$p->ort}"), 0, 0);

        if ($fields['memberlist_email']->getValue() && $p->email) {
            $pdf->SetFont('Arial', '', 8);
            $pdf->Cell(30, 9, $p->email);
            $pdf->SetFont('Arial', '', 9);
        }

        $pdf->Ln(12);
    }

    $pdf->Output(pdfText(t('list.of.members')) . '.pdf', 'I');
    return '';
}

/**
 * save settings for member list
 * TODO: should return success
 *
 * @param CTForm $form
 * @return
 */
function home__memberlist_saveSettings($form) {
  if (getVar("btn_1") !== false) {
    header("Location: ?q=home/memberlist");
    return null;
  }
  else {
    foreach ($form->fields as $key => $value) {
      db_query("INSERT INTO {cc_config} (name, value)
                VALUES (:name,:value) ON DUPLICATE KEY UPDATE value=:value_upd",
                array (":name" => $key, ":value" => $value, ":value_upd" => $value));
    }
    loadDBConfig();
  }
}

function _home__memberlist_getSettingFields() {
  global $config;
  
  $form = new CTForm("AdminForm", "home__memberlist_saveSettings");
  $form->setHeader(t('preferences.for.memberlist'), t('admin.could.change.preferences.here'));

  // TODO: use checkboxes with status texts
  $form->addField("churchdb_memberlist_status", "", "INPUT_REQUIRED", t('xxx.ids.for.birthdaylist.comma.separated', t('status')))
    ->setValue(getConf("churchdb_memberlist_status"));
  
  // TODO: use checkboxes with status texts
  $form->addField("churchdb_memberlist_station", "", "INPUT_REQUIRED", t('xxx.ids.for.birthdaylist.comma.separated', t('station')))
    ->setValue(getConf("churchdb_memberlist_station"));
  
  $form->addField("memberlist_telefonprivat", "", "CHECKBOX", t('show.fon.number'))
    ->setValue(getConf("memberlist_telefonprivat", true));
  
  $form->addField("memberlist_telefongeschaeftlich", "", "CHECKBOX", t('show.business.fon.number'))
    ->setValue(getConf("memberlist_telefongeschaeftlich", true));
  
  $form->addField("memberlist_telefonhandy", "", "CHECKBOX", t('show.mobile.number'))
    ->setValue(getConf("memberlist_telefonhandy", true));
  
  $form->addField("memberlist_fax", "", "CHECKBOX", t('show.fax.number'))
    ->setValue(getConf("memberlist_fax", true));
  
  $form->addField("memberlist_email", "", "CHECKBOX", t('show.email'))
    ->setValue(getConf("memberlist_email", true));
  
  $form->addField("memberlist_birthday_full", "", "CHECKBOX", t('show.complete.birthday.including.year'))
    ->setValue(getConf("memberlist_birthday_full", false));
  
  return $form;
}


/**
 *
 * @return string html content of form
 */
function home__memberlist_settings() {
  $form = _home__memberlist_getSettingFields();
  $form->addButton(t('save'), "ok");
  $form->addButton(t('back'), "arrow-left");
  
  return $form->render();
}

//230207_JT: Eingebunden vor dem Ajax
  /**
   * delete absent
   * @param int $id
   */
  function churchhome_delAbsent($id) {
    db_query("DELETE FROM {cs_absent} WHERE id=:id", array (":id" => $id));
  }

function home__ajax() {
  $module = new CTHomeModule("home");
  $ajax = new CTAjaxHandler($module);
  
  drupal_json_output($ajax->call());
}
