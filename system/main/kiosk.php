<?php

/**
 * Non-interactive kiosk calendar.
 *
 * Route: ?q=kiosk
 *
 * Configuration (churchtools.config or cc_config):
 *   kiosk_categories      = "2,12,3,1,15,4,19,7,8"
 *   kiosk_left_fraction   = "0.40"   (20% .. 60%)
 *   kiosk_weeks           = "2"      (1 or 2)
 *   kiosk_start_monday    = "1"      (right calendar starts on Monday)
 *   kiosk_theme           = "dark"   (dark or light)
 *   kiosk_light_mode      = "0"      (alias for kiosk_theme=light)
 *   kiosk_refresh_minutes = "15"
 *   kiosk_title           = "Raumplan"
 *
 * The view intentionally has no navigation and no clickable elements. It is
 * designed for a 1280x1024 display and reloads itself periodically.
 */

function kiosk_h($value) {
  return htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function kiosk_categories() {
  $raw = getConf('kiosk_categories', '');
  if (is_array($raw)) $ids = $raw;
  else $ids = explode(',', (string) $raw);
  $result = array();
  foreach ($ids as $id) {
    $id = trim((string) $id);
    if (preg_match('/^[0-9]{1,10}$/', $id)) $result[] = (int) $id;
  }
  return array_values(array_unique($result));
}

function kiosk_color($color) {
  $color = trim((string) $color);
  if (preg_match('/^#[0-9a-fA-F]{3,8}$/', $color)) return $color;
  if (preg_match('/^[a-zA-Z]{3,20}$/', $color)) return $color;
  return '#607d8b';
}

function kiosk_text_color($color) {
  $color = trim((string) $color);
  if (preg_match('/^#?([0-9a-fA-F]{3,8})$/', $color, $m)) {
    $hex = $m[1];
    if (strlen($hex) === 3) {
      $hex = $hex[0] . $hex[0] . $hex[1] . $hex[1] . $hex[2] . $hex[2];
    }
    elseif (strlen($hex) === 4) {
      $hex = $hex[0] . $hex[0] . $hex[1] . $hex[1] . $hex[2] . $hex[2];
    }
    $hex = substr($hex, 0, 6);
    if (strlen($hex) !== 6) return '#ffffff';
    $r = hexdec(substr($hex, 0, 2));
    $g = hexdec(substr($hex, 2, 2));
    $b = hexdec(substr($hex, 4, 2));
    $yiq = (($r * 299) + ($g * 587) + ($b * 114)) / 1000;
    return $yiq >= 156 ? '#111111' : '#ffffff';
  }
  $named = array(
    'black' => '#ffffff', 'white' => '#111111', 'red' => '#ffffff',
    'green' => '#ffffff', 'blue' => '#ffffff', 'yellow' => '#111111',
    'orange' => '#111111', 'gray' => '#ffffff', 'grey' => '#ffffff',
    'purple' => '#ffffff',
  );
  $key = strtolower($color);
  return isset($named[$key]) ? $named[$key] : '#ffffff';
}

function kiosk_decimal($value, $default) {
  $value = str_replace(array(',', '%'), array('.', ''), trim((string) $value));
  if (!is_numeric($value)) return $default;
  $value = (float) $value;
  if ($value > 1) $value = $value / 100;
  return $value;
}

function kiosk_event_time_label($start, $end) {
  if ($start->format('H:i') === '00:00' && $end->format('H:i') === '00:00') {
    return 'Ganztägig';
  }
  return $start->format('H:i') . '–' . $end->format('H:i');
}

function kiosk_bool($value, $default = false) {
  if (is_bool($value)) return $value;
  if (is_int($value)) return $value !== 0;
  $value = strtolower(trim((string) $value));
  if (in_array($value, array('1', 'true', 'yes', 'on', 'ja'), true)) return true;
  if (in_array($value, array('0', 'false', 'no', 'off', 'nein', ''), true)) return false;
  return $default;
}

function kiosk_main() {
  global $base_url;

  $category_ids = kiosk_categories();
  $left = kiosk_decimal(getConf('kiosk_left_fraction', '0.40'), 0.40);
  $left = max(0.20, min(0.60, $left));
  $weeks = (int) getConf('kiosk_weeks', '2');
  $weeks = ($weeks === 1) ? 1 : 2;
  $days = $weeks * 7;
  $start_monday = kiosk_bool(getConf('kiosk_start_monday', '0'), false);
  $theme = strtolower(trim((string) getConf('kiosk_theme', 'dark')));
  $light_mode = ($theme === 'light' || $theme === 'hell'
                 || kiosk_bool(getConf('kiosk_light_mode', '0'), false));
  $refresh_minutes = (int) getConf('kiosk_refresh_minutes', '15');
  $refresh_minutes = max(1, min(1440, $refresh_minutes));
  $refresh_seconds = $refresh_minutes * 60;
  $title = (string) getConf('kiosk_title', 'Raumplan');

  $date_param = getVarString('date', '');
  if ($date_param === '') $date_param = getVarString('startdate', '');
  $today = null;
  if (preg_match('/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/', $date_param)) {
    $today = DateTime::createFromFormat('!Y-m-d', $date_param);
  }
  if (!$today) $today = new DateTime('today');
  $today->setTime(0, 0, 0);

  // Monday start keeps the current day in the first row of the two-week grid.
  $calendar_start = clone $today;
  if ($start_monday) $calendar_start->modify('monday this week');
  $range_start = ($calendar_start < $today) ? clone $calendar_start : clone $today;
  $today_key = $today->format('Y-m-d');
  $range_start_key = $range_start->format('Y-m-d');
  $range_end = (clone $calendar_start)->modify('+' . ($days + 2) . ' days');

  include_once(CHURCHCAL . '/churchcal_db.php');

  $categories = array();
  $events_by_day = array();
  $resource_names = array();

  if (count($category_ids)) {
    $cat_rows = db_query("SELECT * FROM {cc_calcategory}
                          WHERE id IN (" . db_implode($category_ids) . ")");
    if ($cat_rows) foreach ($cat_rows as $cat) {
      $cat->kiosk_color = kiosk_color($cat->color);
      $cat->kiosk_text = kiosk_text_color($cat->kiosk_color);
      $categories[(int) $cat->id] = $cat;
    }

    $resource_rows = churchcore_getTableData('cr_resource', 'bezeichnung');
    if (is_array($resource_rows)) foreach ($resource_rows as $r) $resource_names[(int) $r->id] = $r->bezeichnung;

    // The existing helper resolves events, bookings and service texts. It is
    // used read-only; the category list is an administrator configuration.
    $all = churchcal_getCalPerCategory(array('category_ids' => $category_ids), false);
    if (!is_array($all)) $all = array();

    foreach ($all as $cat_events) {
      foreach ($cat_events as $event) {
        $category_id = (int) $event->category_id;
        if (!isset($categories[$category_id])) continue;
        $cat = $categories[$category_id];

        $start = new DateTime($event->startdate);
        $end = new DateTime($event->enddate);
        $duration = max(0, $end->getTimestamp() - $start->getTimestamp());

        $occurrences = getAllDatesWithRepeats($event, -31, $days + 2, $range_start);
        foreach ($occurrences as $occurrence) {
          $occ_start = clone $occurrence;
          $occ_end = (clone $occurrence)->modify('+' . $duration . ' seconds');
          $last_day = clone $occ_end;
          if ($last_day->format('H:i:s') === '00:00:00') $last_day->modify('-1 second');

          $day = clone $occ_start;
          $day->setTime(0, 0, 0);
          $last = clone $last_day;
          $last->setTime(0, 0, 0);

          // Include a multi-day event on every day it covers.
          while ($day <= $last) {
            $day_key = $day->format('Y-m-d');
            if ($day_key >= $range_start_key && $day_key <= $range_end->format('Y-m-d')) {
              $rooms = array();
              if ($event->ort !== '') $rooms[] = $event->ort;
              if (!empty($event->bookings)) {
                foreach ($event->bookings as $booking) {
                  if (!empty($booking['resource_id']) && isset($resource_names[(int) $booking['resource_id']])) {
                    $rooms[] = $resource_names[(int) $booking['resource_id']];
                  }
                  elseif (!empty($booking['location'])) {
                    $rooms[] = $booking['location'];
                  }
                }
              }
              $rooms = array_values(array_unique(array_filter($rooms)));

              $services = array();
              if (!empty($event->csevents)) {
                foreach ($event->csevents as $cs_event) {
                  if (!empty($cs_event['service_texts'])) {
                    foreach ($cs_event['service_texts'] as $service_text) {
                      if ($service_text !== '') $services[] = $service_text;
                    }
                  }
                }
              }

              $key = $day_key . '|' . $event->id . '|' . $occ_start->getTimestamp();
              if (!isset($events_by_day[$day_key][$key])) {
                $events_by_day[$day_key][$key] = array(
                  'id' => (int) $event->id,
                  'title' => (string) $event->bezeichnung,
                  'start' => $occ_start->format('H:i'),
                  'end' => $occ_end->format('H:i'),
                  'start_ts' => $occ_start->getTimestamp(),
                  'time' => kiosk_event_time_label($occ_start, $occ_end),
                  'rooms' => $rooms,
                  'services' => array_values(array_unique($services)),
                  'description' => (string) $event->notizen,
                  'category' => (string) $cat->bezeichnung,
                  'color' => $cat->kiosk_color,
                  'text' => $cat->kiosk_text,
                );
              }
            }
            $day->modify('+1 day');
          }
        }
      }
    }
  }

  foreach ($events_by_day as $day_key => $events) {
    uasort($events, function ($a, $b) {
      if ($a['start_ts'] === $b['start_ts']) return strcmp($a['title'], $b['title']);
      return $a['start_ts'] <=> $b['start_ts'];
    });
    $events_by_day[$day_key] = $events;
  }

  $today_events = isset($events_by_day[$today_key]) ? $events_by_day[$today_key] : array();
  $weekdays = array('Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag');
  $weekdays_short = array('Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So');
  $months = array(1 => 'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
                  'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember');
  $left_percent = round($left * 100, 2);
  $theme_vars = $light_mode
    ? array(
        'bg' => '#f3f6fa',
        'panel' => '#ffffff',
        'panel2' => '#e8eff6',
        'line' => '#b9c7d5',
        'text' => '#17222d',
        'muted' => '#4b5d6e',
        'today' => '#9a4500',
        'left_border' => '#c8d5e2',
        'left_bg' => 'linear-gradient(160deg, #ffffff, #edf3f9)',
        'refresh' => '#667789',
      )
    : array(
        'bg' => '#111820',
        'panel' => '#1b2633',
        'panel2' => '#202d3d',
        'line' => '#3b4a5c',
        'text' => '#f2f6fb',
        'muted' => '#aebdcd',
        'today' => '#ffd166',
        'left_border' => '#2b3a4a',
        'left_bg' => 'linear-gradient(160deg, #182331, #111820)',
        'refresh' => '#8293a6',
      );

  header('Content-Type: text/html; charset=utf-8');
  header('Cache-Control: no-store, no-cache, must-revalidate');
  header('Pragma: no-cache');
  ?>
<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=1280, initial-scale=1">
<title><?= kiosk_h($title) ?> – <?= kiosk_h($today->format('d.m.Y')) ?></title>
<meta http-equiv="refresh" content="<?= (int) $refresh_seconds ?>">
<style>
  :root {
    --left: <?= $left_percent ?>%;
    --rows: <?= (int) $weeks ?>;
    --bg: <?= kiosk_h($theme_vars['bg']) ?>;
    --panel: <?= kiosk_h($theme_vars['panel']) ?>;
    --panel2: <?= kiosk_h($theme_vars['panel2']) ?>;
    --line: <?= kiosk_h($theme_vars['line']) ?>;
    --text: <?= kiosk_h($theme_vars['text']) ?>;
    --muted: <?= kiosk_h($theme_vars['muted']) ?>;
    --today: <?= kiosk_h($theme_vars['today']) ?>;
    --left-border: <?= kiosk_h($theme_vars['left_border']) ?>;
    --left-bg: <?= kiosk_h($theme_vars['left_bg']) ?>;
    --refresh: <?= kiosk_h($theme_vars['refresh']) ?>;
  }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; }
  body {
    background: var(--bg); color: var(--text);
    font-family: "Segoe UI", "Helvetica Neue", Arial, sans-serif;
    display: grid; grid-template-columns: var(--left) 1fr;
    width: 100vw; height: 100vh;
  }
  .left {
    min-width: 0; min-height: 0; padding: 22px 24px 18px;
    display: flex; flex-direction: column; overflow: hidden;
    border-right: 4px solid var(--left-border); background: var(--left-bg);
  }
  .kicker { color: var(--today); font-size: 15px; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; }
  .left h1 { margin: 8px 0 0; font-size: clamp(30px, 3.5vw, 56px); line-height: 1.02; font-weight: 800; }
  .date { margin: 7px 0 16px; color: var(--muted); font-size: clamp(17px, 1.8vw, 28px); font-weight: 600; }
  .today-list { display: flex; flex-direction: column; gap: 11px; min-height: 0; overflow: hidden; flex: 1; }
  .today-list.dense { gap: 6px; }
  .today-empty { color: var(--muted); font-size: 24px; margin-top: 26px; }
  .event-detail {
    border-left: 11px solid var(--evcolor); background: var(--panel);
    border-radius: 8px; padding: 12px 14px 12px 16px; min-width: 0;
    break-inside: avoid; overflow: hidden;
  }
  .today-list.dense .event-detail { padding: 7px 10px 7px 13px; }
  .event-detail .event-title { font-size: clamp(20px, 2.1vw, 34px); font-weight: 800; line-height: 1.1; overflow-wrap: anywhere; }
  .dense .event-detail .event-title { font-size: clamp(15px, 1.55vw, 24px); }
  .event-detail .event-time { color: var(--today); font-size: clamp(16px, 1.5vw, 23px); font-weight: 700; margin: 4px 0 2px; }
  .event-detail .event-meta { color: var(--muted); font-size: clamp(13px, 1.2vw, 18px); line-height: 1.3; overflow-wrap: anywhere; }
  .event-detail .event-desc { color: var(--text); font-size: clamp(13px, 1.2vw, 18px); line-height: 1.35; margin-top: 5px; white-space: pre-wrap; overflow-wrap: anywhere; }
  .event-detail .event-cat { display: inline-block; margin-top: 6px; padding: 2px 7px; border-radius: 4px; color: var(--evtext); background: var(--evcolor); font-size: 12px; font-weight: 700; }
  .right {
    min-width: 0; min-height: 0; padding: 16px 18px 18px;
    display: grid; grid-template-columns: repeat(7, minmax(0, 1fr));
    grid-template-rows: repeat(var(--rows), minmax(0, 1fr)); gap: 8px; overflow: hidden;
  }
  .day {
    min-width: 0; min-height: 0; background: var(--panel); border: 1px solid var(--line);
    border-radius: 9px; padding: 8px; display: flex; flex-direction: column; overflow: hidden;
  }
  .day.today { border: 3px solid var(--today); background: var(--panel2); }
  .day-head { display: flex; justify-content: space-between; align-items: baseline; gap: 5px; border-bottom: 1px solid var(--line); padding-bottom: 5px; margin-bottom: 5px; }
  .day-name { color: var(--muted); font-size: clamp(10px, 1vw, 15px); font-weight: 700; text-transform: uppercase; }
  .day-date { color: var(--text); font-size: clamp(13px, 1.2vw, 19px); font-weight: 800; white-space: nowrap; }
  .day.today .day-date { color: var(--today); }
  .day-events { display: flex; flex-direction: column; gap: 4px; min-height: 0; overflow: hidden; }
  .event-chip {
    background: var(--evcolor); color: var(--evtext); border-radius: 4px;
    padding: 3px 5px; font-size: clamp(9px, .82vw, 13px); line-height: 1.18;
    overflow-wrap: anywhere; word-break: break-word;
  }
  .event-chip .chip-time { display: block; font-weight: 800; opacity: .9; }
  .event-chip .chip-title { font-weight: 700; }
  .event-chip .chip-room { display: block; opacity: .85; font-size: .92em; }
  .refresh-note { position: fixed; right: 18px; bottom: 8px; color: var(--refresh); font-size: 10px; }
</style>
</head>
<body style="--left: <?= $left_percent ?>%;">
  <section class="left">
    <div class="kicker">Heute</div>
    <h1><?= kiosk_h($weekdays[(int) $today->format('N') - 1]) ?></h1>
    <div class="date"><?= (int) $today->format('d') ?>. <?= kiosk_h($months[(int) $today->format('n')]) ?> <?= kiosk_h($today->format('Y')) ?></div>
    <div class="today-list <?= count($today_events) > 4 ? 'dense' : '' ?>">
      <?php if (!count($today_events)): ?>
        <div class="today-empty">Keine Termine für heute.</div>
      <?php else: ?>
        <?php foreach ($today_events as $event): ?>
          <article class="event-detail" style="--evcolor: <?= kiosk_h($event['color']) ?>; --evtext: <?= kiosk_h($event['text']) ?>;">
            <div class="event-title"><?= kiosk_h($event['title']) ?></div>
            <div class="event-time"><?= kiosk_h($event['time']) ?></div>
            <?php if (count($event['rooms'])): ?>
              <div class="event-meta"><?= kiosk_h(implode(' · ', $event['rooms'])) ?></div>
            <?php endif; ?>
            <?php if (count($event['services'])): ?>
              <div class="event-meta"><?= kiosk_h(implode(' · ', $event['services'])) ?></div>
            <?php endif; ?>
            <?php if ($event['description'] !== ''): ?>
              <div class="event-desc"><?= kiosk_h($event['description']) ?></div>
            <?php endif; ?>
            <span class="event-cat"><?= kiosk_h($event['category']) ?></span>
          </article>
        <?php endforeach; ?>
      <?php endif; ?>
    </div>
  </section>

  <section class="right" aria-label="Kalender">
    <?php for ($i = 0; $i < $days; $i++): ?>
      <?php
        $day = (clone $calendar_start)->modify('+' . $i . ' days');
        $day_key = $day->format('Y-m-d');
        $is_today = ($day_key === $today_key);
        $day_events = isset($events_by_day[$day_key]) ? $events_by_day[$day_key] : array();
      ?>
      <div class="day <?= $is_today ? 'today' : '' ?>">
        <div class="day-head">
          <span class="day-name"><?= kiosk_h($weekdays_short[(int) $day->format('N') - 1]) ?><?= $is_today ? ' · HEUTE' : '' ?></span>
          <span class="day-date"><?= $day->format('d.m.') ?></span>
        </div>
        <div class="day-events">
          <?php foreach ($day_events as $event): ?>
            <div class="event-chip" style="--evcolor: <?= kiosk_h($event['color']) ?>; --evtext: <?= kiosk_h($event['text']) ?>;">
              <span class="chip-time"><?= kiosk_h($event['time']) ?></span>
              <span class="chip-title"><?= kiosk_h($event['title']) ?></span>
              <?php if (count($event['rooms'])): ?>
                <span class="chip-room"><?= kiosk_h(implode(' · ', $event['rooms'])) ?></span>
              <?php endif; ?>
            </div>
          <?php endforeach; ?>
        </div>
      </div>
    <?php endfor; ?>
  </section>
  <div class="refresh-note">Aktualisierung alle <?= (int) $refresh_minutes ?> Minuten</div>
  <script>window.setTimeout(function () { window.location.reload(); }, <?= (int) $refresh_seconds * 1000 ?>);</script>
</body>
</html>
  <?php
  exit;
}
