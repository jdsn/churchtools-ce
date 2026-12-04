<?php
/**
 * Closing part of the new Bootstrap 5 page shell.
 */
?>
  </main>

  <footer class="ct-footer container-fluid">
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2">
      <small>&copy; <a href="https://www.churchtools.de" target="_blank" rel="noopener">www.churchtools.de</a>
        v<?= ct_html(isset($config["version"]) ? (string) $config["version"] : '') ?></small>
      <small class="text-body-secondary"><?= t('new.frontend.preview.note') ?></small>
    </div>
  </footer>

  <?php if (getConf("cronjob_delay") > 0 && !$embedded): ?>
    <img width="0" height="0" alt="" src="?q=cron&amp;standby=true">
  <?php endif; ?>
</body>
</html>
