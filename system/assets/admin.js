/**
 * Vanilla JavaScript helpers for the new admin settings page.
 *
 * The legacy admin page used a jQuery uploader for the site logo. This file
 * implements the same flow with fetch() and a regular file input so the page
 * can stay on the Bootstrap 5 stack.
 */
(function () {
  'use strict';

  var settings = window.CT || {};

  /**
   * Update the status text below a file upload field.
   *
   * @param {Element} wrap Upload wrapper.
   * @param {string} text Message.
   * @param {boolean} error Whether the message describes an error.
   * @returns {void}
   */
  function setStatus(wrap, text, error) {
    var node = wrap.querySelector('[data-ct-upload-status]');
    if (!node) return;
    node.textContent = text || '';
    node.classList.toggle('text-danger', !!error);
    node.classList.toggle('text-success', !error && !!text);
  }

  /**
   * Upload one file and store the returned filename in the hidden field.
   *
   * @param {Element} wrap Upload wrapper.
   * @param {File} file Selected file.
   * @returns {void}
   */
  function uploadFile(wrap, file) {
    var url = wrap.getAttribute('data-ct-upload-url');
    var target = document.getElementById(wrap.getAttribute('data-ct-upload-target') || '');
    var preview = document.getElementById(wrap.getAttribute('data-ct-upload-preview') || '');
    if (!url || !target || !file) return;

    var body = new FormData();
    body.append('logo', file);
    setStatus(wrap, 'Wird hochgeladen ...', false);

    fetch(url, {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'X-CSRF-Token': settings.csrfToken || ''
      },
      body: body
    }).then(function (response) {
      return response.json().then(function (json) {
        if (!response.ok || !json || json.status !== 'success') {
          var message = json && (json.data || json.message);
          throw new Error(message || 'Upload fehlgeschlagen.');
        }
        return json;
      });
    }).then(function (json) {
      var filename = json.data && json.data.filename;
      if (!filename) throw new Error('Upload lieferte keinen Dateinamen.');
      target.value = filename;

      if (preview) {
        preview.src = (settings.filesUrl || '') + '/files/logo/' + encodeURIComponent(filename);
        var box = preview.closest('.ct-file-preview');
        if (box) box.classList.remove('d-none');
      }
      setStatus(wrap, 'Logo hochgeladen. Zum Übernehmen speichern.', false);
    }).catch(function (error) {
      setStatus(wrap, error.message || 'Upload fehlgeschlagen.', true);
    });
  }

  document.addEventListener('change', function (event) {
    var input = event.target;
    if (!input || input.type !== 'file') return;
    var wrap = input.closest('[data-ct-upload-url]');
    if (!wrap) return;
    if (!input.files || !input.files.length) return;
    uploadFile(wrap, input.files[0]);
  });

  document.addEventListener('click', function (event) {
    var button = event.target.closest('[data-ct-upload-remove]');
    if (!button) return;
    event.preventDefault();

    var wrap = button.closest('[data-ct-upload-url]');
    if (!wrap) return;
    var target = document.getElementById(wrap.getAttribute('data-ct-upload-target') || '');
    var preview = document.getElementById(wrap.getAttribute('data-ct-upload-preview') || '');
    var input = wrap.querySelector('input[type="file"]');

    if (target) target.value = '';
    if (input) input.value = '';
    if (preview) {
      preview.removeAttribute('src');
      var box = preview.closest('.ct-file-preview');
      if (box) box.classList.add('d-none');
    }
    setStatus(wrap, 'Logo wird beim Speichern entfernt.', false);
  });
}());
