<?php 
/**
 * ChurchTools 2.x
 *
 * Copyright (c) 2014 Jens Martin Rauen up from V.2.6 (c) 2025 Juergen Taeuber
 * Licensed under the MIT license, located in LICENSE.txt 
 */

if (!version_compare(PHP_VERSION, '8.5.13', '>=')) {
  die("Software requires PHP version 8.5.13 or newer");
}

//public/index.php oder früh in der Bootstrap-Datei
error_reporting(E_ALL);
ini_set('display_errors', getenv('CHURCHTOOLS_DEBUG') === '1' ? '1' : '0');
ini_set('log_errors', '1');

include_once("system/includes/start.php");
churchtools_main(); 
