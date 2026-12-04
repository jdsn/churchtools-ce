<?php
/**
 * Update or verify the pinned frontend assets listed in
 * system/assets/frontend-manifest.json.
 *
 * The manifest is the single source of truth for downloadable frontend
 * dependencies. Every entry must contain an exact version, an HTTPS source
 * URL, a destination path below system/assets and a SHA-256 checksum.
 *
 * Usage:
 *   php utils/update-frontend.php --check
 *   php utils/update-frontend.php
 *   php utils/update-frontend.php --asset=bootstrap5
 *
 * Options:
 *   --check          Verify existing files only; never write.
 *   --asset=<key>    Process only the named manifest asset group.
 */

declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
  fwrite(STDERR, "This utility may only be run from the command line.\n");
  exit(2);
}

const CT_FRONTEND_MANIFEST = __DIR__ . '/../system/assets/frontend-manifest.json';
const CT_FRONTEND_ASSET_ROOT = __DIR__ . '/../system/assets';

/**
 * Parse the supported command line options.
 *
 * @param array<int, string> $argv Raw command line arguments.
 * @return array{check: bool, asset: ?string}
 */
function ct_update_parse_args(array $argv): array {
  $options = array('check' => false, 'asset' => null);
  foreach (array_slice($argv, 1) as $arg) {
    if ($arg === '--check') {
      $options['check'] = true;
      continue;
    }
    if (strpos($arg, '--asset=') === 0) {
      $value = substr($arg, strlen('--asset='));
      if ($value === '' || !preg_match('/^[A-Za-z0-9_-]+$/', $value)) {
        throw new InvalidArgumentException('Invalid --asset value.');
      }
      $options['asset'] = $value;
      continue;
    }
    throw new InvalidArgumentException('Unknown option: ' . $arg);
  }
  return $options;
}

/**
 * Load and validate the frontend manifest.
 *
 * @return array<string, mixed>
 */
function ct_update_load_manifest(): array {
  if (!is_file(CT_FRONTEND_MANIFEST)) {
    throw new RuntimeException('Manifest not found: ' . CT_FRONTEND_MANIFEST);
  }
  $raw = file_get_contents(CT_FRONTEND_MANIFEST);
  if ($raw === false) {
    throw new RuntimeException('Could not read the frontend manifest.');
  }
  $manifest = json_decode($raw, true, 64, JSON_THROW_ON_ERROR);
  if (!is_array($manifest) || !isset($manifest['assets']) || !is_array($manifest['assets'])) {
    throw new RuntimeException('Manifest does not contain an assets object.');
  }
  return $manifest;
}

/**
 * Validate a relative asset path and return the absolute destination.
 *
 * Paths are always resolved below system/assets. Absolute paths, parent
 * traversal, backslashes and unexpected characters are rejected.
 *
 * @param string $relative Relative path from the manifest.
 * @return string Absolute destination path.
 */
function ct_update_destination(string $relative): string {
  if ($relative === ''
      || strpos($relative, '\\') !== false
      || strpos($relative, '..') !== false
      || $relative[0] === '/'
      || !preg_match('#^[A-Za-z0-9._/-]+$#', $relative)) {
    throw new RuntimeException('Unsafe asset path: ' . $relative);
  }

  $root = realpath(CT_FRONTEND_ASSET_ROOT);
  if ($root === false) {
    throw new RuntimeException('Asset root does not exist: ' . CT_FRONTEND_ASSET_ROOT);
  }
  $destination = $root . '/' . $relative;
  $parent = realpath(dirname($destination));
  if ($parent === false) {
    // Parent may not exist yet. Validate the normalized path instead.
    $normalized = str_replace('\\', '/', $destination);
    if (strpos($normalized, $root . '/') !== 0) {
      throw new RuntimeException('Asset path escapes the asset root: ' . $relative);
    }
    return $destination;
  }
  if ($parent !== $root && strpos($parent, $root . '/') !== 0) {
    throw new RuntimeException('Asset path escapes the asset root: ' . $relative);
  }
  return $destination;
}

/**
 * Verify that a file exists and matches its expected SHA-256 checksum.
 *
 * @param string $path Absolute file path.
 * @param string $expected Expected lowercase SHA-256 hex digest.
 * @return bool True when the file exists and matches.
 */
function ct_update_file_matches(string $path, string $expected): bool {
  if (!is_file($path)) return false;
  $actual = hash_file('sha256', $path);
  return is_string($actual) && hash_equals($expected, strtolower($actual));
}

/**
 * Download a file over HTTPS to a temporary file and verify its checksum.
 *
 * The destination is only replaced after the checksum matches. A failed
 * download never leaves a partial file in the asset tree.
 *
 * @param string $url HTTPS source URL.
 * @param string $destination Absolute destination path.
 * @param string $expected Expected lowercase SHA-256 hex digest.
 * @return void
 */
function ct_update_download(string $url, string $destination, string $expected): void {
  if (strpos($url, 'https://') !== 0) {
    throw new RuntimeException('Refusing non-HTTPS asset URL: ' . $url);
  }

  $directory = dirname($destination);
  if (!is_dir($directory) && !mkdir($directory, 0775, true) && !is_dir($directory)) {
    throw new RuntimeException('Could not create asset directory: ' . $directory);
  }

  $temp = tempnam($directory, '.ct-asset-');
  if ($temp === false) {
    throw new RuntimeException('Could not create a temporary file in ' . $directory);
  }

  $handle = fopen($temp, 'wb');
  if ($handle === false) {
    @unlink($temp);
    throw new RuntimeException('Could not open temporary file for writing.');
  }

  $curl = curl_init($url);
  if ($curl === false) {
    fclose($handle);
    @unlink($temp);
    throw new RuntimeException('Could not initialize cURL.');
  }

  curl_setopt_array($curl, array(
    CURLOPT_FILE => $handle,
    CURLOPT_FOLLOWLOCATION => true,
    CURLOPT_MAXREDIRS => 3,
    CURLOPT_CONNECTTIMEOUT => 15,
    CURLOPT_TIMEOUT => 120,
    CURLOPT_FAILONERROR => true,
    CURLOPT_PROTOCOLS => CURLPROTO_HTTPS,
    CURLOPT_USERAGENT => 'ChurchTools-frontend-updater/1.0',
  ));

  $ok = curl_exec($curl);
  $error = curl_error($curl);
  $status = (int) curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
  curl_close($curl);
  fclose($handle);

  if ($ok === false || $status !== 200 || !ct_update_file_matches($temp, $expected)) {
    @unlink($temp);
    throw new RuntimeException(
      'Download failed or checksum mismatch for ' . $url
      . ' (HTTP ' . $status . ($error !== '' ? ', ' . $error : '') . ')'
    );
  }

  if (!rename($temp, $destination)) {
    @unlink($temp);
    throw new RuntimeException('Could not move downloaded asset into place: ' . $destination);
  }
  @chmod($destination, 0644);
}

/**
 * Process one manifest asset group.
 *
 * @param string $key Asset group key.
 * @param array<string, mixed> $group Manifest group.
 * @param bool $checkOnly Do not download; only verify.
 * @return array{ok: int, failed: int}
 */
function ct_update_group(string $key, array $group, bool $checkOnly): array {
  $result = array('ok' => 0, 'failed' => 0);
  if (!isset($group['files']) || !is_array($group['files'])) {
    throw new RuntimeException('Asset group ' . $key . ' has no files list.');
  }

  foreach ($group['files'] as $file) {
    if (!is_array($file)
        || !isset($file['path'], $file['url'], $file['sha256'])
        || !is_string($file['path'])
        || !is_string($file['url'])
        || !is_string($file['sha256'])) {
      throw new RuntimeException('Invalid file entry in asset group ' . $key . '.');
    }

    $expected = strtolower($file['sha256']);
    if (!preg_match('/^[a-f0-9]{64}$/', $expected)) {
      throw new RuntimeException('Invalid SHA-256 checksum for ' . $file['path'] . '.');
    }

    $destination = ct_update_destination($file['path']);
    if (ct_update_file_matches($destination, $expected)) {
      fwrite(STDOUT, "[ok]   " . $file['path'] . "\n");
      $result['ok']++;
      continue;
    }

    if ($checkOnly) {
      fwrite(STDERR, "[fail] " . $file['path'] . " (missing or checksum mismatch)\n");
      $result['failed']++;
      continue;
    }

    fwrite(STDOUT, "[get]  " . $file['path'] . "\n");
    ct_update_download($file['url'], $destination, $expected);
    if (!ct_update_file_matches($destination, $expected)) {
      throw new RuntimeException('Post-download verification failed for ' . $file['path'] . '.');
    }
    fwrite(STDOUT, "[ok]   " . $file['path'] . "\n");
    $result['ok']++;
  }

  return $result;
}

try {
  $options = ct_update_parse_args($argv);
  $manifest = ct_update_load_manifest();
  $assets = $manifest['assets'];

  if ($options['asset'] !== null) {
    if (!isset($assets[$options['asset']])) {
      throw new RuntimeException('Unknown asset group: ' . $options['asset']);
    }
    $assets = array($options['asset'] => $assets[$options['asset']]);
  }

  $ok = 0;
  $failed = 0;
  foreach ($assets as $key => $group) {
    if (!is_string($key) || !is_array($group)) {
      throw new RuntimeException('Invalid asset group in manifest.');
    }
    $res = ct_update_group($key, $group, $options['check']);
    $ok += $res['ok'];
    $failed += $res['failed'];
  }

  fwrite(STDOUT, "Checked " . $ok . " file(s), " . $failed . " failure(s).\n");
  exit($failed === 0 ? 0 : 1);
}
catch (Throwable $e) {
  fwrite(STDERR, "frontend asset update failed: " . $e->getMessage() . "\n");
  exit(1);
}
