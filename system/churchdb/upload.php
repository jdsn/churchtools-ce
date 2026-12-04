<?php

/**
 * Handle file uploads via XMLHttpRequest
 */
/*class qqUploadedFileXhr {
    function save($path) {
        $input = fopen("php://input", "r");
        if ($input === false) return false;
        $target = fopen($path, "w");
        if ($target === false) {
            fclose($input);
            return false;
        }
        $this->realSize = stream_copy_to_stream($input, $target);
        fclose($target);
        fclose($input);
        if ($this->realSize === false || $this->realSize <= 0) {
            @unlink($path);
            return false;
        }
        return true;
    }
    function getName() {
        return $_GET['qqfile'];
    }
    public function getSize() {
        if (isset($_SERVER["CONTENT_LENGTH"])) {
            return (int) $_SERVER["CONTENT_LENGTH"];
        }

        return 0;
    }
}*/

/**
 * Handle file uploads via regular form post (uses the $_FILES array)
 */
class qqUploadedFileForm {
    /**
     * Save the file to the specified path
     * @return boolean TRUE on success
     */
    function save($path) {
        if(!move_uploaded_file($_FILES['qqfile']['tmp_name'], $path)){
            return false;
        }
        return true;
    }
    function getName() {
        return $_FILES['qqfile']['name'];
    }
    function getSize() {
        return $_FILES['qqfile']['size'];
    }
}

class qqFileUploader {
    private $allowedExtensions = array();
    private $sizeLimit = 10485760;
    private $file;

    function __construct(array $allowedExtensions = array(), $sizeLimit = 10485760){
        $allowedExtensions = array_map("strtolower", $allowedExtensions);

        $this->allowedExtensions = $allowedExtensions;
        $this->sizeLimit = $sizeLimit;

        $this->checkServerSettings();

        if (isset($_GET['qqfile'])) {
            $this->file = new qqUploadedFileXhr();
        } elseif (isset($_FILES['qqfile'])) {
            $this->file = new qqUploadedFileForm();
        } else {
            $this->file = false;
        }
    }

    private function checkServerSettings(){
        $postSize = $this->toBytes(ini_get('post_max_size'));
        $uploadSize = $this->toBytes(ini_get('upload_max_filesize'));

        if ($postSize < $this->sizeLimit || $uploadSize < $this->sizeLimit){
            $size = max(1, $this->sizeLimit / 1024 / 1024) . 'M';
            die("{'error':'Bitte post_max_size und upload_max_filesize erhoehen auf mindestens $size (current-PostSize:$postSize, current-UploadSize: $uploadSize)'}");
        }
    }
    private function toBytes($str){
       $val = substr(trim($str), 0, strlen($str)-1);
       $last = strtolower($str[strlen($str)-1]);
       switch($last) {
            case 'g': $val = intval($val) * 1024;
            case 'm': $val = intval($val) * 1024 * 1024;
            case 'k': $val = intval($val) * 1024;
        }
        return $val;
    }

    /**
     * Returns array('success'=>true) or array('error'=>'error message')
     */
    /*function handleUpload($uploadDirectory, $replaceOldFile = FALSE){
      global $files_dir;
        if (!is_writable($uploadDirectory)){
            return array('error' => "Server error. Upload directory $uploadDirectory isn't writable.");
        }

        if (!$this->file){
            return array('error' => 'No files were uploaded.');
        }

        $size = $this->file->getSize();

        if ($size == 0) {
            return array('error' => 'File is empty');
        }

        if ($size > $this->sizeLimit) {
            return array('error' => 'File is too large');
        }

        $pathinfo = pathinfo($this->file->getName());
        $filename = $pathinfo['filename'];
        //$filename = md5(uniqid());
        $ext = $pathinfo['extension'];
        if($this->allowedExtensions && !in_array(strtolower($ext), $this->allowedExtensions)){
            $these = implode(', ', $this->allowedExtensions);
            return array('error' => 'File has an invalid extension, it should be one of '. $these . '.');
        }

        if(!$replaceOldFile){
            /// don't overwrite previous files that were uploaded
            while (file_exists($uploadDirectory . $filename . '.' . $ext)) {
                $filename .= rand(10, 99);
            }
        }
        if ($this->file->save($uploadDirectory . $filename . '.' . $ext)){

          $filename_old = $uploadDirectory . $filename . '.' . $ext;
            
          if (function_exists('openssl_random_pseudo_bytes')) {
              $filename = bin2hex(openssl_random_pseudo_bytes(16)).'.'.$ext;
          } else {
              $rands = array_map('mt_rand', array_fill(0, 10, 0), array_fill(0, 10, mt_getrandmax()));
              $filename = md5(implode($rands)).'.'.$ext;
          }

          if (rename($filename_old, $files_dir."/fotos/".$filename)) {
              // Get new dimensions
              $ret = getimagesize($files_dir."/fotos/".$filename);
              if (!$ret) return array('error'=>'Fehler bei der Ermittlung des Bildformates. Bitte valides JPG-Bild hochladen.');

              list($width, $height, $imagetype) = $ret;

              if ($imagetype!=IMAGETYPE_JPEG && $imagetype!=IMAGETYPE_JPEG2000 && $imagetype!=IMAGETYPE_PNG)
                return array('error'=>'Bildformat wird nicht unterstüzzt');

              if ($width>$height) {
                $new_width=235; $new_height=$height*$new_width/$width;
              } else {
                $new_height=200; $new_width=$width*$new_height/$height;
              }

              // Resample
              $image_p = imagecreatetruecolor($new_width, $new_height);
              if (!$image_p) return array('error'=>'Error in imagecreatetruecolor');

              if ($imagetype==IMAGETYPE_PNG) {
                $image = imagecreatefrompng($files_dir."/fotos/".$filename);
              }
              else {
                $image = imagecreatefromjpeg($files_dir."/fotos/".$filename);
              }
              if (!$image) return array('error'=>'Error in imagecreatefrom_XXX');

              $ret = imagecopyresampled($image_p, $image, 0, 0, 0, 0, $new_width, $new_height, $width, $height);
              if (!$ret) return array('error'=>'Error in imagecopyresampled');

              // Output
              $ret = imagejpeg($image_p, $files_dir."/fotos/".$filename, 100);
              if (!$ret) return array('error'=>'Error in imagejpeg');

              return array('success'=>true, 'filename'=>$filename);
          }
          else
            return array('error'=> 'Datei konnte nicht von '.$filename_old.' nach '.$filename.' verschoben werden.');

        }
        else {
            return array('error'=> 'Could not save uploaded file.' .
                'The upload was cancelled, or server error encountered');
        }
    }*/
    function handleUpload($uploadDirectory, $replaceOldFile = FALSE) {
        global $files_dir;

        if (!is_dir($uploadDirectory) || !is_writable($uploadDirectory)) {
            return array(
            'error' => "Server error. Upload directory $uploadDirectory isn't writable."
            );
        }

        if (!$this->file) {
            return array('error' => 'No files were uploaded.');
        }

        $size = $this->file->getSize();

        if ($size <= 0) {
            return array('error' => 'File is empty');
        }

        if ($size > $this->sizeLimit) {
            return array('error' => 'File is too large');
        }

        $pathinfo = pathinfo($this->file->getName());

        $filename = preg_replace('/[^A-Za-z0-9_\-]/', '', $pathinfo['filename'] ?? '');
        $ext = strtolower($pathinfo['extension'] ?? '');

        if ($filename === '' || $ext === '') {
            return array('error' => 'File has no valid name or extension.');
        }

        if ($this->allowedExtensions &&
            !in_array($ext, $this->allowedExtensions, true)) {
            $these = implode(', ', $this->allowedExtensions);

            return array(
            'error' => 'File has an invalid extension, it should be one of ' .
                        $these . '.'
            );
        }

        // Use a random temporary name; never trust the client-supplied name
        // for the path that will be written below the web root.
        $temporaryFile = rtrim($uploadDirectory, '/\\') . '/upload_' .
                         bin2hex(random_bytes(12)) . '.' . $ext;

        if (!$this->file->save($temporaryFile)) {
            return array(
            'error' => 'Could not save uploaded file. ' .
                        'The upload was cancelled, or server error encountered'
            );
        }

        $photoDirectory = rtrim($files_dir, '/') . '/fotos/';

        if (!is_dir($photoDirectory) || !is_writable($photoDirectory)) {
            @unlink($temporaryFile);

            return array(
            'error' => 'Das Fotoverzeichnis ist nicht vorhanden oder nicht beschreibbar.'
            );
        }

        $imageInfo = @getimagesize($temporaryFile);

        if ($imageInfo === false) {
            @unlink($temporaryFile);

            return array(
            'error' => 'Fehler bei der Ermittlung des Bildformates. ' .
                        'Bitte ein valides JPG- oder PNG-Bild hochladen.'
            );
        }

        $width = (int) $imageInfo[0];
        $height = (int) $imageInfo[1];
        $imageType = (int) $imageInfo[2];

        if ($width <= 0 || $height <= 0) {
            @unlink($temporaryFile);

            return array('error' => 'Das Bild besitzt ungültige Abmessungen.');
        }

        if ($imageType !== IMAGETYPE_JPEG &&
            $imageType !== IMAGETYPE_PNG) {
            @unlink($temporaryFile);

            return array('error' => 'Bildformat wird nicht unterstützt.');
        }

        if ($imageType === IMAGETYPE_PNG) {
            $sourceImage = @imagecreatefrompng($temporaryFile);
        }
        else {
            $sourceImage = @imagecreatefromjpeg($temporaryFile);
        }

        if ($sourceImage === false) {
            @unlink($temporaryFile);

            return array('error' => 'Das Bild konnte nicht gelesen werden.');
        }

        if ($width > $height) {
            $newWidth = 235;
            $newHeight = max(
            1,
            (int) round($height * $newWidth / $width)
            );
        }
        else {
            $newHeight = 200;
            $newWidth = max(
            1,
            (int) round($width * $newHeight / $height)
            );
        }

        $targetImage = imagecreatetruecolor($newWidth, $newHeight);

        if ($targetImage === false) {
            @unlink($temporaryFile);

            return array('error' => 'Das Zielbild konnte nicht erzeugt werden.');
        }

        // Weißer Hintergrund für transparente PNG-Dateien.
        $white = imagecolorallocate($targetImage, 255, 255, 255);
        imagefill($targetImage, 0, 0, $white);

        imagecopyresampled(
            $targetImage,
            $sourceImage,
            0,
            0,
            0,
            0,
            $newWidth,
            $newHeight,
            $width,
            $height
        );

        // Die verarbeitete Datei wird immer als echtes JPEG gespeichert.
        $newFilename = bin2hex(random_bytes(16)) . '.jpg';
        $destinationFile = $photoDirectory . $newFilename;

        $saved = imagejpeg(
            $targetImage,
            $destinationFile,
            90
        );

        @unlink($temporaryFile);

        if (!$saved) {
            return array('error' => 'Das bearbeitete Bild konnte nicht gespeichert werden.');
        }

        return array(
            'success' => true,
            'filename' => $newFilename
        );
    }
}

function churchdb__uploadImage() {
  global $files_dir;

  if (!ct_csrf_validate()) {
    echo htmlspecialchars(json_encode(array('error' => 'Invalid CSRF token')), ENT_NOQUOTES);
    exit;
  }

  // list of valid image extensions
  $allowedExtensions = array('jpg', 'jpeg', 'png', 'gif');
  // max file size in bytes
  $sizeLimit = 6 * 1024 * 1024;

  $uploader = new qqFileUploader($allowedExtensions, $sizeLimit);
  if (!is_dir("$files_dir/tmp")) @mkdir("$files_dir/tmp", 0700, true);
  @chmod("$files_dir/tmp", 0700);
  $result = $uploader->handleUpload("$files_dir/tmp/");
  // to pass data through iframe you will need to encode all html tags
  echo htmlspecialchars(json_encode($result), ENT_NOQUOTES);
  exit;
}
