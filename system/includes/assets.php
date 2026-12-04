<?php
/**
 * Helpers for the new frontend asset stack.
 *
 * The old pages continue to use drupal_add_css() / drupal_add_js(). New pages
 * use the functions below so that every third-party file is referenced through
 * the manifest and never through an unversioned CDN URL.
 */

/**
 * Load and validate the frontend manifest once per request.
 *
 * @return array<string, mixed>
 */
function ct_frontend_manifest() {
  static $manifest = null;
  if ($manifest !== null) return $manifest;

  $file = __DIR__ . '/../assets/frontend-manifest.json';
  if (!is_file($file)) {
    throw new RuntimeException('Frontend manifest is missing: ' . $file);
  }
  $raw = file_get_contents($file);
  if ($raw === false) {
    throw new RuntimeException('Frontend manifest could not be read.');
  }
  try {
    $data = json_decode($raw, true, 64, JSON_THROW_ON_ERROR);
  }
  catch (JsonException $e) {
    throw new RuntimeException('Frontend manifest is invalid JSON: ' . $e->getMessage());
  }
  if (!is_array($data) || !isset($data['assets']) || !is_array($data['assets'])) {
    throw new RuntimeException('Frontend manifest has no assets object.');
  }
  $manifest = $data;
  return $manifest;
}

/**
 * Return one asset group from the manifest.
 *
 * @param string $key Manifest key, for example "bootstrap5".
 * @return array<string, mixed>
 */
function ct_frontend_manifest_asset($key) {
  $manifest = ct_frontend_manifest();
  if (!is_string($key) || !isset($manifest['assets'][$key]) || !is_array($manifest['assets'][$key])) {
    throw new RuntimeException('Unknown frontend asset group: ' . (string) $key);
  }
  return $manifest['assets'][$key];
}

/**
 * Return the pinned version of an asset group.
 *
 * @param string $key Manifest key.
 * @return string Version string from the manifest.
 */
function ct_frontend_asset_version($key) {
  $asset = ct_frontend_manifest_asset($key);
  return isset($asset['version']) && is_string($asset['version']) ? $asset['version'] : '';
}

/**
 * Validate a relative asset path and return its absolute file path.
 *
 * Only files below system/assets are accepted. The path may not be absolute,
 * contain parent traversal, backslashes or unexpected characters.
 *
 * @param string $relative Relative path such as "bootstrap-5.3.9/css/bootstrap.min.css".
 * @return string Absolute path.
 */
function ct_frontend_asset_path($relative) {
  if (!is_string($relative)
      || $relative === ''
      || strpos($relative, '\\') !== false
      || strpos($relative, '..') !== false
      || $relative[0] === '/'
      || !preg_match('#^[A-Za-z0-9._/-]+$#', $relative)) {
    throw new RuntimeException('Unsafe frontend asset path.');
  }

  $path = dirname(__DIR__) . '/assets/' . $relative;
  if (!is_file($path)) {
    throw new RuntimeException('Frontend asset does not exist: ' . $relative);
  }
  return $path;
}

/**
 * Build a cache-busted URL for a local frontend asset.
 *
 * @param string $relative Relative path below system/assets.
 * @param string|null $version Optional explicit version; defaults to JS_VERSION.
 * @return string URL suitable for an HTML attribute.
 */
function ct_frontend_asset_url($relative, $version = null) {
  global $base_url;

  ct_frontend_asset_path($relative);
  $version = is_string($version) && $version !== '' ? $version : JS_VERSION;
  $base = rtrim((string) $base_url, '/');
  return $base . '/' . ASSETS . '/' . $relative . '?v=' . rawurlencode($version);
}

/**
 * Render a stylesheet link for a local frontend asset.
 *
 * @param string $relative Relative path below system/assets.
 * @param string|null $version Optional explicit version.
 * @return string HTML link element.
 */
function ct_frontend_css($relative, $version = null) {
  return '<link rel="stylesheet" href="' . ct_html(ct_frontend_asset_url($relative, $version)) . '">';
}

/**
 * Render a script tag for a local frontend asset.
 *
 * @param string $relative Relative path below system/assets.
 * @param string $attributes Static attributes such as "defer" or "type=\"module\"".
 * @param string|null $version Optional explicit version.
 * @return string HTML script element.
 */
function ct_frontend_js($relative, $attributes = '', $version = null) {
  $attributes = is_string($attributes) ? trim($attributes) : '';
  if ($attributes !== '' && !preg_match('/^[A-Za-z0-9 _\-="]+$/', $attributes)) {
    throw new RuntimeException('Unsafe frontend script attributes.');
  }
  return '<script src="' . ct_html(ct_frontend_asset_url($relative, $version)) . '"'
    . ($attributes !== '' ? ' ' . $attributes : '') . '></script>';
}
