<?php
/**
 * Admin-only preview of the new Bootstrap 5 frontend shell.
 *
 * Route: ?q=admin/frontend
 *
 * This page is deliberately small. It is a development surface for the new
 * design system and must not become a production feature page.
 */

/**
 * Render the frontend renewal preview.
 *
 * @return string HTML content.
 */
function admin__frontend() {
  global $user;

  if (!user_access("administer settings", "churchcore")) {
    return '<div class="alert alert-danger">' . ct_html(t('no.permission.for', t('frontend.preview'))) . '</div>';
  }

  $manifest = ct_frontend_manifest();
  $bootstrap_version = ct_frontend_asset_version('bootstrap5');
  $legacy = isset($manifest['legacy']) && is_array($manifest['legacy']) ? $manifest['legacy'] : array();
  $user_name = '';
  if (isset($user) && is_object($user)) {
    $user_name = trim((string) ($user->vorname ?? '') . ' ' . (string) ($user->name ?? ''));
  }

  $html = '';
  $html .= '<div class="ct-page-header">';
  $html .= '<div><h1>' . ct_html(t('frontend.preview')) . '</h1>';
  $html .= '<p class="ct-muted mb-0">Bootstrap 5 shell preview. This route is admin-only and is linked only in the admin user menu as a development preview.</p></div>';
  $html .= '<div class="d-flex flex-wrap gap-2">';
  $html .= '<span class="ct-chip ct-chip-current">Bootstrap ' . ct_html($bootstrap_version) . '</span>';
  $html .= '<span class="ct-chip">PHP ' . ct_html(PHP_VERSION) . '</span>';
  $html .= '<a class="btn btn-sm btn-outline-secondary" href="?q=home">Open legacy home</a>';
  $html .= '</div></div>';

  $html .= '<div class="alert alert-info" role="alert">';
  $html .= '<strong>Foundation only.</strong> No production page has been switched to this shell yet. ';
  $html .= 'The wiki remains on the legacy layout until Phase 3.';
  $html .= '</div>';

  $html .= '<div class="ct-preview-grid mb-4">';

  $html .= '<section class="ct-card"><div class="card-body">';
  $html .= '<h2 class="h5">New stack</h2>';
  $html .= '<p class="ct-muted">Bootstrap 5 CSS, a small vanilla JavaScript helper and native browser elements. No jQuery, no jQuery UI, no Bootstrap 2.</p>';
  $html .= '<ul class="mb-0"><li>Server-rendered PHP templates</li><li>Native <code>&lt;dialog&gt;</code> and <code>fetch()</code></li><li>Pinned, self-hosted assets</li><li>CSRF token available as a meta tag</li></ul>';
  $html .= '</div></section>';

  $html .= '<section class="ct-card"><div class="card-body">';
  $html .= '<h2 class="h5">Legacy island</h2>';
  $html .= '<p class="ct-muted">The wiki keeps the old layout and old core JavaScript. It must not load this CSS or Bootstrap 5.</p>';
  $html .= '<p class="mb-0"><span class="ct-chip ct-chip-legacy">churchwiki</span> ' . ($user_name !== '' ? 'signed in as ' . ct_html($user_name) : '') . '</p>';
  $html .= '</div></section>';

  $html .= '<section class="ct-card"><div class="card-body">';
  $html .= '<h2 class="h5">Deferred decision</h2>';
  $html .= '<p class="ct-muted">A MediaWiki split is deferred. When revisited, it needs identity integration, category permission mapping and an HTML-to-wikitext migration.</p>';
  $html .= '<p class="mb-0"><span class="ct-chip ct-chip-blocked">not started</span></p>';
  $html .= '</div></section>';

  $html .= '</div>';

  $html .= '<div class="row g-4">';
  $html .= '<div class="col-lg-7">';
  $html .= '<section class="ct-card"><div class="card-header">Bootstrap components</div><div class="card-body">';
  $html .= '<form class="row g-3" autocomplete="off">';
  $html .= '<div class="col-md-6"><label class="form-label" for="ct-demo-name">Name</label><input class="form-control" id="ct-demo-name" value="' . ct_html($user_name) . '" readonly></div>';
  $html .= '<div class="col-md-6"><label class="form-label" for="ct-demo-role">Role</label><select class="form-select" id="ct-demo-role"><option>Administrator</option><option>Editor</option><option>Reader</option></select></div>';
  $html .= '<div class="col-12"><label class="form-label" for="ct-demo-note">Note</label><textarea class="form-control" id="ct-demo-note" rows="3">This form uses Bootstrap 5 markup only.</textarea></div>';
  $html .= '<div class="col-12 d-flex gap-2"><button class="btn btn-primary" type="button" data-ct-dialog-open="ct-demo-dialog">Open native dialog</button><button class="btn btn-outline-secondary" type="reset">Reset</button></div>';
  $html .= '</form>';
  $html .= '</div></section>';
  $html .= '</div>';

  $html .= '<div class="col-lg-5">';
  $html .= '<section class="ct-card"><div class="card-header">Asset inventory</div><div class="card-body p-0">';
  $html .= '<div class="table-responsive"><table class="table table-sm align-middle mb-0"><thead><tr><th>Asset</th><th>Version</th><th>Status</th></tr></thead><tbody>';
  $html .= '<tr><td>Bootstrap</td><td>' . ct_html($bootstrap_version) . '</td><td><span class="ct-chip ct-chip-current">current</span></td></tr>';
  $legacy_rows = array(
    'bootstrap2' => array('Bootstrap 2', 'legacy-island'),
    'jquery' => array('jQuery', 'legacy-island'),
    'jquery-ui' => array('jQuery UI', 'legacy-island'),
    'fullcalendar' => array('FullCalendar', 'legacy-island'),
    'ckeditor' => array('CKEditor', 'replace-urgently'),
    'tablesorter' => array('Tablesorter', 'legacy-island'),
  );
  foreach ($legacy_rows as $key => $row) {
    $version = isset($legacy[$key]['version']) ? (string) $legacy[$key]['version'] : '?';
    $status = $row[1];
    $chip = $status === 'replace-urgently' ? 'ct-chip-blocked' : 'ct-chip-legacy';
    $html .= '<tr><td>' . ct_html($row[0]) . '</td><td>' . ct_html($version) . '</td><td><span class="ct-chip ' . $chip . '">' . ct_html($status) . '</span></td></tr>';
  }
  $html .= '</tbody></table></div></div></section>';
  $html .= '</div></div>';

  $html .= '<section class="ct-card mt-4"><div class="card-header">Sample table</div><div class="card-body p-0">';
  $html .= '<div class="table-responsive"><table class="table table-hover align-middle mb-0"><thead><tr><th>Module</th><th>Target</th><th>State</th></tr></thead><tbody>';
  $html .= '<tr><td>login, profile, home, admin, kiosk</td><td>Phase 1</td><td><span class="ct-chip">planned</span></td></tr>';
  $html .= '<tr><td>churchdb, churchcal, churchservice</td><td>Phase 2</td><td><span class="ct-chip">planned</span></td></tr>';
  $html .= '<tr><td>churchwiki</td><td>Phase 3 decision</td><td><span class="ct-chip ct-chip-legacy">legacy</span></td></tr>';
  $html .= '</tbody></table></div></div></section>';

  $html .= '<dialog class="ct-dialog" id="ct-demo-dialog" aria-labelledby="ct-demo-dialog-title">';
  $html .= '<div class="p-4"><h2 class="h5" id="ct-demo-dialog-title">Native dialog</h2>';
  $html .= '<p class="ct-muted">This uses the browser <code>&lt;dialog&gt;</code> element. No jQuery UI or Bootstrap modal plugin is required.</p>';
  $html .= '<div class="d-flex justify-content-end gap-2"><button class="btn btn-primary" type="button" data-ct-dialog-close="ct-demo-dialog">Close</button></div>';
  $html .= '</div></dialog>';

  return $html;
}
