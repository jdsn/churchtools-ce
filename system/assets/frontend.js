/**
 * Minimal helpers for the new frontend shell.
 *
 * This file must not depend on jQuery. It only contains helpers that are
 * reused by more than one new page. Page-specific behaviour belongs in the
 * module's own file.
 */
(function () {
  'use strict';

  var settings = window.CT || {};

  /**
   * Send a form-encoded POST request with the CSRF token.
   *
   * @param {string} url Absolute or relative application URL.
   * @param {Object|URLSearchParams} data Request body.
   * @returns {Promise<Object>} Parsed JSON response.
   */
  function post(url, data) {
    var body = data instanceof URLSearchParams ? data : new URLSearchParams(data || {});
    return fetch(url, {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        'X-CSRF-Token': settings.csrfToken || ''
      },
      body: body.toString()
    }).then(function (response) {
      if (!response.ok) {
        throw new Error('Request failed with HTTP ' + response.status);
      }
      return response.json();
    });
  }

  /**
   * Open a native dialog by id.
   *
   * @param {string} id Dialog element id.
   * @returns {boolean} True when the dialog was opened.
   */
  function openDialog(id) {
    var dialog = document.getElementById(id);
    if (!dialog || typeof dialog.showModal !== 'function') return false;
    if (!dialog.open) dialog.showModal();
    return true;
  }

  /**
   * Close a native dialog by id.
   *
   * @param {string} id Dialog element id.
   * @returns {boolean} True when the dialog was closed.
   */
  function closeDialog(id) {
    var dialog = document.getElementById(id);
    if (!dialog || typeof dialog.close !== 'function') return false;
    if (dialog.open) dialog.close();
    return true;
  }

  document.addEventListener('click', function (event) {
    var opener = event.target.closest('[data-ct-dialog-open]');
    if (opener) {
      event.preventDefault();
      openDialog(opener.getAttribute('data-ct-dialog-open'));
      return;
    }

    var closer = event.target.closest('[data-ct-dialog-close]');
    if (closer) {
      event.preventDefault();
      closeDialog(closer.getAttribute('data-ct-dialog-close'));
    }
  });

  document.addEventListener('click', function (event) {
    var dialog = event.target;
    if (typeof HTMLDialogElement !== 'undefined'
        && dialog instanceof HTMLDialogElement
        && event.target === dialog) {
      var rect = dialog.getBoundingClientRect();
      var inside = event.clientX >= rect.left && event.clientX <= rect.right
        && event.clientY >= rect.top && event.clientY <= rect.bottom;
      if (!inside) dialog.close();
    }
  });

  window.CTFrontend = {
    post: post,
    openDialog: openDialog,
    closeDialog: closeDialog,
    settings: settings
  };
}());
