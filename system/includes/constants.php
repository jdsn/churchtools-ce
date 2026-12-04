<?php
/**
 *  constants to use anywhere
 */
// To prevent Browser caching old versions of JS and CSS Files 
// Und für PNG-Bilder unter churchcore/churchforms.js die Neuerungen hochzählen
define('JS_VERSION',     '26032');

define('JQUERY_VERSION', '3.7.1'); // alt: 2.1.1 neu: 3.7.1
define('JQUERY_MIGRATE_VERSION', '3.4.1'); // alt: 1.2.1 neu: 3.4.1

//define('JQUERY_VERSION', '2.1.1'); // alt: 2.1.1 neu: 3.7.1
//define('JQUERY_MIGRATE_VERSION', '1.2.1'); // alt: 1.2.1 neu: 3.6.0
//260109_JT:bei neuem JQuERY müssten alles Assets neu gemacht werden, auch Fullcalender>
define('UI_CUSTOM_VERSION', '1.10.3'); // alt: 1.10.3 neu: 1.13.3
define('BOOTSTRAP_VERSION', '2.3.2'); // alt: 2.3.2 neu: 3.4.1
define('BOOTSTRAP_MULTISELECT_VERSION', '1.0.0'); // alt: 1.0.0 neu: 1.1.2

define('FULLCALENDAR_VERSION', '3.10.5'); // alt: 2.1.1 neu: 3.10.5

//define('JQUERY_VERSION', '3.7.1'); // alt: 2.1.1 neu: 3.7.1
//define('JQUERY_MIGRATE_VERSION', '3.4.1'); // alt: 1.2.1 neu: 3.4.1
//260109_JT:bei neuem JQuERY müssten alles Assets neu gemacht werden, auch Fullcalender>
//define('UI_CUSTOM_VERSION', '1.13.3'); // alt: 1.10.3 neu: 1.13.3
//define('BOOTSTRAP_VERSION', '3.4.1'); // alt: 2.3.2 neu: 3.4.1
//define('BOOTSTRAP_MULTISELECT_VERSION', '1.1.2'); // alt: 1.0.0 neu: 1.1.2


//TODO: next two maybe not needed?
define('SITES',          'sites');
define('DEFAULT_SITE',   SITES.'/default');
define('PHOTO',          'foto'); //TODO: replace it in code

define('SYSTEM',         'system');
define('ASSETS',         SYSTEM.'/assets');
//define('BOOTSTRAP',      SYSTEM.'/bootstrap'); //über Assits mit separatem Versionsverzeichnis
define('INCLUDES',       SYSTEM.'/includes');
define('LIB',            SYSTEM.'/lib');
define('MAIN',           SYSTEM.'/main');
define('CHURCHCORE',     SYSTEM.'/churchcore');
define('CHURCHSERVICE',  SYSTEM.'/churchservice');
define('CHURCHDB',       SYSTEM.'/churchdb');
define('CHURCHCAL',      SYSTEM.'/churchcal');
define('CHURCHWIKI',     SYSTEM.'/churchwiki');
define('CHURCHREPORT',   SYSTEM.'/churchreport');
define('CHURCHRESOURCE', SYSTEM.'/churchresource');
define('CLASSES',        '/classes');
define('RESOURCES',      '/resources');
define('TEMPLATES',      RESOURCES . '/templates');

define('NL',        "\r\n"); //new line, \n, \r, \r\n or \n\r
define('BR',        "<br/>" . NL); //html new line

define('DEFAULT_LANGUAGE', 'de'); // When user not have language selected

define('PHP_QPRINT_MAXL', 50); // Wie lang daf die Mail-Überschrift in der Übertragung sein. Meist 75, aber hier sicherheitshalber heruntergesetzt.
define('MAX_MAILS', 10);

// speaking constants
define('CR_PENDING',  1);
define('CR_APPROVED', 2);
define('CR_CANCELED', 3);
define('CR_DELETED', 99);

define('DAYS_TO_INFORM_LEADER_ABOUT_OPEN_SERVICES', 60);
