<?php

/**
 * Fileuploader
 */
class qqFileUploader {
  private $allowedExtensions = array();
  private $sizeLimit = 10485760;
  private $file;

  /**
   * create qqUploadedFileXhr or qqUploadedFileForm depending of variable set (get or file)
   *
   * @param array $allowedExtensions
   * @param int $sizeLimit
   */
  function __construct(array $allowedExtensions = array(), $sizeLimit = null) {
    $this->allowedExtensions = array_map("strtolower", $allowedExtensions);
    if(isset($sizeLimit)) {
      $this->sizeLimit = $sizeLimit;
    }

    $this->checkServerSettings();

    if (isset($_GET['qqfile'])) {
      $this->file = new qqUploadedFileXhr();
    }
    elseif (isset($_FILES['qqfile'])) {
      $this->file = new qqUploadedFileForm();
    }
    else {
      $this->file = false;
    }
  }

  /**
   * checks if file size match max allowed filesize
   *
   * TODO: use exception rather then die - this error may be shown to web users
   */
  private function checkServerSettings() {
    $postSize = $this->toBytes(ini_get('post_max_size'));
    $uploadSize = $this->toBytes(ini_get('upload_max_filesize'));
    if ($postSize < $this->sizeLimit || $uploadSize < $this->sizeLimit) {
      throw new CTException("Entweder POST_MAX_SIZE und UPLOAD_MAX_SIZE erhöhen oder Zahl erniedrigen.");
    }
  }

  /**
   * check for jpeg file header and footer - also try to fix it
   *
   * @param unknown $f, file
   * @param string $fix, default false
   *
   * @return boolean
   */
  private function check_jpeg($f, $fix = false) {
    // [070203]
    if (false !== (@$fd = fopen($f, 'r+b'))) {
      if (fread($fd, 2) == chr(255) . chr(216)) {
        fseek($fd, -2, SEEK_END);
        if (fread($fd, 2) == chr(255) . chr(217)) {
          fclose($fd);
          return true;
        }
        else {
          if ($fix && fwrite($fd, chr(255) . chr(217))) {
            return true;
          }
          fclose($fd);
          return false;
        }
      }
      else {
        fclose($fd);
        return false;
      }
    }
    else {
      return false;
    }
  }

  //260124-JT: Es treten Rechenfehler mit der alten Funktion auf!!
  /*private function toBytes($str) {
    $val = trim($str);
    $last = strtolower($str[strlen($str) - 1]);
    switch ($last) {
      case 'g': $val *= 1024;
      case 'm': $val *= 1024;
      case 'k': $val *= 1024;
    }
    return $val;
  }
  */

  private function toBytes($val) {
    $val = trim($val);
    if ($val === '' || $val === null) return 0;
    $last = strtolower($val[strlen($val)-1]);
    $num  = (float)$val;
    switch ($last) {
        case 'g': $num *= 1024;
        case 'm': $num *= 1024;
        case 'k': $num *= 1024;
    }
    return (int)$num;
  } 

  /**
   * process uploaded files (test, save to DB + upload dir)
   *
   * @param string $uploadDirectory
   * @param bool $replaceOldFile
   *
   * @return array ('success'=>true) or ('error'=>'error message')
   */
  function handleUpload($uploadDirectory, $replaceOldFile = false) {
      global $user;
      // Upload-Verzeichnis prüfen
      if (!is_writable($uploadDirectory)) {return array('error' => t("uploaddircetdory.not.writable"));}
      // Prüfen, ob überhaupt eine Datei übergeben wurde
      if (!$this->file) {return array('error' => t('no.uploaded.files'));}
      // Dateigröße prüfen
      $size = $this->file->getSize();
      if ($size == 0) {return array('error' => t('file.is.empty'));}
      if ($size > $this->sizeLimit) {return array('error' => t('file.is.to.large'));}
      // Dateiinformationen ermitteln
      $pathinfo = pathinfo($this->file->getName());
      $bezeichnung = $pathinfo['filename'];
      $filename    = $this->file->getFileHash();
      if ($filename === false) {return array('error' => 'Die temporäre Upload-Datei konnte nicht erstellt werden.');}
      $ext         = isset($pathinfo['extension'])
                  ? $pathinfo['extension']
                  : '';
      // Dateiendung prüfen
      if ($this->allowedExtensions && !in_array(strtolower($ext), $this->allowedExtensions)) {
        return array('error' => t('invalid.fileextension.should.be.one.of.this',implode(', ', $this->allowedExtensions)));}
      // ---------------------------------------------------------
      // 1. Zielpfad bestimmen
      // ---------------------------------------------------------
      $filename_absolute = "$uploadDirectory$filename";
      // ---------------------------------------------------------
      // 2. Datei ZUERST physisch speichern
      // ---------------------------------------------------------
      if (!$this->file->save($filename_absolute)) {
          // Eventuell angelegte unvollständige Datei entfernen
          if (file_exists($filename_absolute)) {
              @unlink($filename_absolute);
          }
          return array('error' => t('could.not.save.file.upload.canceled.or.server.error'));
      }
      // ---------------------------------------------------------
      // 3. Prüfen, ob die Datei wirklich angelegt wurde
      // ---------------------------------------------------------
      if (!file_exists($filename_absolute)) {
          return array('error' => t('could.not.save.file.upload.canceled.or.server.error'));
      }
      // ---------------------------------------------------------
      // 4. Tatsächlich gespeicherte Dateigröße prüfen
      // ---------------------------------------------------------
      clearstatcache(true, $filename_absolute);
      $actualSize = filesize($filename_absolute);
      if ($actualSize === false || $actualSize <= 0) {
          @unlink($filename_absolute);
          return array('error' => t('file.is.empty'));
      }
      // ---------------------------------------------------------
      // 4b. Inhalt grob gegen die erlaubte Dateiendung prüfen
      // ---------------------------------------------------------
      $mime_by_ext = array(
          'jpg'  => array('image/jpeg'),
          'jpeg' => array('image/jpeg'),
          'png'  => array('image/png'),
          'pdf'  => array('application/pdf'),
          'txt'  => array('text/plain', 'application/octet-stream'),
          'docx' => array(
              'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
              'application/zip', 'application/octet-stream'),
          'xlsx' => array(
              'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
              'application/zip', 'application/octet-stream'),
          'sng'  => array('text/plain', 'application/octet-stream', 'application/xml', 'text/xml'),
      );
      $detected_mime = null;
      if (class_exists('finfo')) {
          $finfo = new finfo(FILEINFO_MIME_TYPE);
          $detected_mime = $finfo->file($filename_absolute);
      }
      elseif (function_exists('mime_content_type')) {
          $detected_mime = mime_content_type($filename_absolute);
      }
      if ($detected_mime !== null && strtolower($ext) !== 'sng'
          && isset($mime_by_ext[strtolower($ext)])
          && !in_array($detected_mime, $mime_by_ext[strtolower($ext)], true)) {
          @unlink($filename_absolute);
          return array('error' => t('invalid.fileextension.should.be.one.of.this', implode(', ', $this->allowedExtensions)));
      }
      // ---------------------------------------------------------
      // 5. ERST JETZT Datenbankeintrag erstellen
      // ---------------------------------------------------------
      $id = null;
      $domain_type = getVarString("domain_type");
      $domain_id = getVarInt("domain_id");
      if (!preg_match('/^[A-Za-z0-9_\-]{1,64}$/', $domain_type)) $domain_type = '';
      if ($domain_type !== '' && $domain_id > 0) {
          $dt = new DateTime();
          try {
              $id = db_insert('cc_file')->fields(array(
                  "domain_type"   => $domain_type,
                  "domain_id"     => $domain_id,
                  "filename"      => $filename,
                  "bezeichnung"   => $bezeichnung . '.' . $ext,
                  "modified_date" => $dt->format('Y-m-d H:i:s'),
                  "modified_pid"  => $user->id
              ))->execute();
          }
          catch (Exception $e) {
              // DB-Eintrag fehlgeschlagen.
              // Physisch bereits gespeicherte Datei wieder entfernen.
              if (file_exists($filename_absolute)) {
                  @unlink($filename_absolute);
              }
              return array('error' => 'Die Datei konnte nicht in der Datenbank gespeichert werden.');
          }
      }
      // ---------------------------------------------------------
      // 6. Bild gegebenenfalls verkleinern
      // ---------------------------------------------------------
      if (
          ($resize = getVarInt("resize")) > 0 && $this->check_jpeg($filename_absolute)) {
            list($width, $height) = getimagesize($filename_absolute);
          // Nur verkleinern, wenn notwendig
          if ($resize < $width || $resize < $height) {
              if ($width > $height) {
                  $new_width  = $resize;
                  $new_height = $height * $new_width / $width;
              }
              else {
                  $new_height = $resize;
                  $new_width  = $width * $new_height / $height;
              }
              $image_p = imagecreatetruecolor($new_width, $new_height);
              $image = imagecreatefromjpeg($filename_absolute);
              imagecopyresampled(
                  $image_p,
                  $image,
                  0,
                  0,
                  0,
                  0,
                  $new_width,
                  $new_height,
                  $width,
                  $height
              );
              imagejpeg(
                  $image_p,
                  $filename_absolute,
                  100
              );
              imagedestroy($image_p);
              imagedestroy($image);
          }
      }
      // ---------------------------------------------------------
      // 7. Upload erfolgreich
      // ---------------------------------------------------------
      return array(
          'success'     => true,
          'id'          => $id,
          'filename'    => "$filename",
          'bezeichnung' => "$bezeichnung.$ext"
      );
  }
}

class qqUploadedFileXhr {
    private $tmpfile = null;
    private $realSize = null;
    /**
     * Temporäre Upload-Datei erzeugen.
     *
     * Wegen open_basedir darf /tmp nicht verwendet werden.
     * Deshalb wird ein temporäres Verzeichnis innerhalb
     * der ChurchTools-Installation verwendet.
     */
    private function createTempFile() {
        global $files_dir;
        if (!isset($this->tmpfile)) {
            $input = fopen('php://input', 'rb');
            if ($input === false) {
                return false;
            }
            /*
            * Temporäre Datei direkt innerhalb eines garantiert
            * erlaubten ChurchTools-Verzeichnisses anlegen.
            *
            * Kein tempnam(), da PHP sonst bei Problemen
            * automatisch auf /tmp zurückfallen kann.
            */
            $tempDir = rtrim((string) $files_dir, '/\\') . '/tmp';
            if (!is_dir($tempDir)) @mkdir($tempDir, 0700, true);
            @chmod($tempDir, 0700);
            if (!is_dir($tempDir) || !is_writable($tempDir)) {
                fclose($input);
                return false;
            }
            /*
            * Eindeutigen Dateinamen erzeugen.
            */
            try {
                $random = bin2hex(random_bytes(16));
            } catch (Exception $e) {
                $random = uniqid('', true);
            }
            $this->tmpfile =
                $tempDir .
                '/upload_' .
                $random .
                '.tmp';
            /*
            * Temporäre Datei erzeugen.
            */
            $temp = fopen(
                $this->tmpfile,
                'xb'
            );
            if ($temp === false) {
                fclose($input);
                $this->tmpfile = null;
                return false;
            }
            /*
            * Upload-Daten in Temp-Datei schreiben.
            */
            $this->realSize = stream_copy_to_stream(
                $input,
                $temp
            );
            fclose($temp);
            fclose($input);
            /*
            * Prüfen, ob tatsächlich Daten geschrieben wurden.
            */
            if (
                $this->realSize === false ||
                $this->realSize <= 0
            ) {
                if (file_exists($this->tmpfile)) {
                    @unlink($this->tmpfile);
                }
                $this->tmpfile = null;
                return false;
            }
        }
        return $this->tmpfile;
    }
    /**
     * SHA-256-Hash der hochgeladenen Datei ermitteln
     */
    function getFileHash($algo = 'sha256') {
        $tmpfile = $this->createTempFile();
        if ($tmpfile === false) {
            return false;
        }
        return hash_file($algo, $tmpfile);
    }
    /**
     * Datei dauerhaft speichern
     */
    function save($path) {
        $tmpfile = $this->createTempFile();
        if ($tmpfile === false) {
            return false;
        }
        $temp = fopen($tmpfile, 'rb');
        if ($temp === false) {
            return false;
        }
        $target = fopen($path, 'wb');
        if ($target === false) {
            fclose($temp);
            return false;
        }
        $written = stream_copy_to_stream(
            $temp,
            $target
        );
        fclose($target);
        fclose($temp);
        if ($written === false || $written <= 0) {
            @unlink($path);
            return false;
        }
        return true;
    }
    /**
     * Original-Dateiname
     */
    function getName() {
        return $_GET['qqfile'];
    }
    /**
     * Dateigröße
     */
    public function getSize() {
        if (isset($_SERVER["CONTENT_LENGTH"])) {
            return (int) $_SERVER["CONTENT_LENGTH"];
        }
        return 0;
    }
    /**
     * Temporäre Datei aufräumen
     */
    function __destruct() {
        if (
            $this->tmpfile !== null &&
            file_exists($this->tmpfile)
        ) {
            @unlink($this->tmpfile);
        }
    }
}

/**
 * Handle file uploads via regular form post (uses the $_FILES array)
 */
class qqUploadedFileForm {
    private $tmpfile = null;
    /**
     * Die von PHP angelegte Upload-Datei in ein Verzeichnis
     * innerhalb des erlaubten open_basedir-Bereichs verschieben.
     */
    private function createTempFile() {
        global $files_dir;
        // Datei wurde bereits verschoben
        if ($this->tmpfile !== null) {
            return $this->tmpfile;
        }
        // Upload prüfen
        if (
            !isset($_FILES['qqfile']) ||
            !isset($_FILES['qqfile']['tmp_name']) ||
            !is_uploaded_file($_FILES['qqfile']['tmp_name'])
        ) {
            return false;
        }
        // Das vorhandene ChurchTools-Temp-Verzeichnis verwenden
        $tempDir = rtrim($files_dir, '/\\') . '/tmp/';
        // Verzeichnis gegebenenfalls anlegen
        if (!is_dir($tempDir)) {
            if (!mkdir($tempDir, 0775, true)) {
                return false;
            }
        }
        // Schreibberechtigung prüfen
        if (!is_writable($tempDir)) {
            return false;
        }
        // Eindeutigen temporären Namen erzeugen
        try {
            $randomName = bin2hex(random_bytes(16));
        }
        catch (Exception $e) {
            $randomName = str_replace(
                '.',
                '',
                uniqid('', true)
            );
        }
        $targetFile =
            $tempDir .
            'upload_' .
            $randomName .
            '.tmp';
        /*
         * Wichtig:
         * move_uploaded_file() verschiebt die PHP-Upload-Datei
         * aus .phptmp in das erlaubte CT-Temp-Verzeichnis.
         */
        if (!move_uploaded_file(
            $_FILES['qqfile']['tmp_name'],
            $targetFile
        )) {
            return false;
        }
        $this->tmpfile = $targetFile;
        return $this->tmpfile;
    }
    /**
     * Datei dauerhaft speichern.
     */
    public function save($path) {
        $tmpfile = $this->createTempFile();
        if ($tmpfile === false) {
            return false;
        }
        /*
         * Die Datei wurde bereits mit move_uploaded_file()
         * aus dem PHP-Temp-Verzeichnis verschoben.
         * Deshalb hier rename() verwenden.
         */
        if (!rename($tmpfile, $path)) {
            return false;
        }
        $this->tmpfile = null;
        return true;
    }
    /**
     * Hash erst nach dem Verschieben in das erlaubte
     * ChurchTools-Temp-Verzeichnis erzeugen.
     */
    public function getFileHash($algo = 'sha256') {
        $tmpfile = $this->createTempFile();
        if ($tmpfile === false) {
            return false;
        }
        return hash_file(
            $algo,
            $tmpfile
        );
    }
    /**
     * Ursprünglichen Dateinamen liefern.
     */
    public function getName() {
        if (!isset($_FILES['qqfile']['name'])) {
            return '';
        }
        return $_FILES['qqfile']['name'];
    }
    /**
     * Ursprüngliche Dateigröße liefern.
     */
    public function getSize() {
        if (!isset($_FILES['qqfile']['size'])) {
            return 0;
        }

        return (int) $_FILES['qqfile']['size'];
    }
    /**
     * Temporäre Datei aufräumen, falls der Uploadablauf
     * vorher abgebrochen wurde.
     */
    public function __destruct() {
        if (
            $this->tmpfile !== null &&
            file_exists($this->tmpfile)
        ) {
            @unlink($this->tmpfile);
        }
    }
}
