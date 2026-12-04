/**
 * Home dashboard interactions.
 *
 * All server communication goes through CTFrontend.jsend(), which adds the
 * CSRF header and parses the application's JSend response.
 */
(function () {
  'use strict';

  var ct = window.CTFrontend;
  if (!ct) return;

  /**
   * Return a human-readable message from a JSend failure.
   *
   * @param {Object} json JSend response.
   * @returns {string}
   */
  function failureMessage(json) {
    if (json && typeof json.data === 'string' && json.data !== '') return json.data;
    if (json && typeof json.message === 'string' && json.message !== '') return json.message;
    return 'Request failed';
  }

  /**
   * Show a status message inside a card.
   *
   * @param {Element} element Container element.
   * @param {string} message Message text.
   * @param {boolean} error Whether this is an error.
   * @returns {void}
   */
  function setStatus(element, message, error) {
    if (!element) return;
    element.textContent = message;
    element.classList.toggle('text-danger', !!error);
  }

  /**
   * Reload the page after a successful mutation.
   *
   * @returns {void}
   */
  function reloadSoon() {
    window.setTimeout(function () {
      window.location.reload();
    }, 250);
  }

  /**
   * Run a service request action.
   *
   * @param {HTMLButtonElement} button Clicked button.
   * @param {number} id Event service id.
   * @param {number} accepted 1 for confirm, 0 for decline.
   * @returns {Promise<void>}
   */
  function serviceAction(button, id, accepted) {
    button.disabled = true;
    var card = button.closest('[data-home-service-request]');
    var status = card ? card.querySelector('[data-home-answer]') : null;
    return ct.jsend('home', 'updateEventService', {
      id: id,
      zugesagt_yn: accepted
    }).then(function (json) {
      if (json.status !== 'success') {
        setStatus(status, failureMessage(json), true);
        button.disabled = false;
        return;
      }
      setStatus(status, accepted ? 'OK' : 'OK', false);
      reloadSoon();
    }).catch(function (error) {
      setStatus(status, error.message || 'Request failed', true);
      button.disabled = false;
    });
  }

  /**
   * Open the decline reason dialog and return its result.
   *
   * @param {HTMLDialogElement} dialog Dialog element.
   * @returns {Promise<string|null>} Reason text, empty string, or null on cancel.
   */
  function askDeclineReason(dialog) {
    if (!dialog || typeof dialog.showModal !== 'function') return Promise.resolve('');
    var textarea = dialog.querySelector('textarea');
    if (textarea) textarea.value = '';
    return new Promise(function (resolve) {
      function cleanup(result) {
        dialog.removeEventListener('close', onClose);
        resolve(result);
      }
      function onClose() {
        if (dialog.returnValue === 'confirm') {
          cleanup(textarea ? textarea.value.trim() : '');
        }
        else {
          cleanup(null);
        }
      }
      dialog.returnValue = '';
      dialog.addEventListener('close', onClose);
      dialog.showModal();
      if (textarea) textarea.focus();
    });
  }

  /**
   * Update a meeting request.
   *
   * @param {HTMLButtonElement} button Clicked button.
   * @param {Element} card Request card.
   * @param {number|null} accepted 1 confirm, 0 decline, null perhaps.
   * @returns {Promise<void>}
   */
  function meetingAction(button, card, accepted) {
    button.disabled = true;
    var status = card.querySelector('[data-home-answer]');
    var now = new Date();
    var pad = function (value) {
      return String(value).padStart(2, '0');
    };
    var responseDate = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate())
      + ' ' + pad(now.getHours()) + ':' + pad(now.getMinutes()) + ':' + pad(now.getSeconds());

    var payload = {
      id: card.getAttribute('data-home-meeting-request'),
      cal_id: card.getAttribute('data-cal-id'),
      person_id: card.getAttribute('data-person-id'),
      event_date: card.getAttribute('data-event-date'),
      mailsend_date: card.getAttribute('data-mailsend-date'),
      response_date: responseDate
    };
    if (accepted === 1) payload.zugesagt_yn = 1;
    else if (accepted === 0) payload.zugesagt_yn = 0;
    else payload.zugesagt_yn = '';

    return ct.jsend('home', 'updateMeetingRequest', payload).then(function (json) {
      if (json.status !== 'success') {
        setStatus(status, failureMessage(json), true);
        button.disabled = false;
        return;
      }
      setStatus(status, 'OK', false);
      reloadSoon();
    }).catch(function (error) {
      setStatus(status, error.message || 'Request failed', true);
      button.disabled = false;
    });
  }

  document.addEventListener('click', function (event) {
    var button = event.target.closest('[data-home-action]');
    if (!button) return;
    var action = button.getAttribute('data-home-action');
    var id = parseInt(button.getAttribute('data-id') || '0', 10);
    if (!id) return;

    if (action === 'service-confirm') {
      event.preventDefault();
      serviceAction(button, id, 1);
    }
    else if (action === 'service-decline') {
      event.preventDefault();
      var card = button.closest('[data-home-service-request]');
      var needsReason = card && card.getAttribute('data-comment-confirm') === '1';
      if (!needsReason) {
        serviceAction(button, id, 0);
        return;
      }
      var dialog = document.getElementById('ct-home-decline-dialog');
      askDeclineReason(dialog).then(function (reason) {
        if (reason === null) return;
        button.disabled = true;
        var status = card.querySelector('[data-home-answer]');
        ct.jsend('home', 'updateEventService', {id: id, zugesagt_yn: 0}).then(function (json) {
          if (json.status !== 'success') {
            setStatus(status, failureMessage(json), true);
            button.disabled = false;
            return false;
          }
          var newId = json.data && json.data.eventservice ? json.data.eventservice.id : null;
          if (reason !== '' && newId) {
            return ct.jsend('home', 'addReasonToEventService', {id: newId, reason: reason}).then(function (reasonJson) {
              if (reasonJson.status !== 'success') {
                setStatus(status, failureMessage(reasonJson), true);
                button.disabled = false;
                return false;
              }
              return true;
            });
          }
          return true;
        }).then(function (ok) {
          if (ok) reloadSoon();
        }).catch(function (error) {
          setStatus(status, error.message || 'Request failed', true);
          button.disabled = false;
        });
      });
    }
    else if (action === 'meeting-confirm' || action === 'meeting-decline' || action === 'meeting-perhaps') {
      event.preventDefault();
      meetingAction(button, button.closest('[data-home-meeting-request]'),
        action === 'meeting-confirm' ? 1 : (action === 'meeting-decline' ? 0 : null));
    }
  });

  var mailer = document.getElementById('ct-home-mailer');
  if (mailer) {
    mailer.addEventListener('submit', function (event) {
      event.preventDefault();
      var group = mailer.querySelector('[name="groupid"]');
      var message = mailer.querySelector('[name="message"]');
      var status = mailer.querySelector('[data-home-answer]');
      var button = mailer.querySelector('button[type="submit"]');
      if (!group || !message || !message.value.trim()) {
        setStatus(status, 'Message is empty', true);
        return;
      }
      button.disabled = true;
      ct.jsend('home', 'sendEMail', {
        groupid: group.value,
        message: message.value
      }).then(function (json) {
        if (json.status !== 'success') {
          setStatus(status, failureMessage(json), true);
          return;
        }
        message.value = '';
        setStatus(status, 'OK', false);
      }).catch(function (error) {
        setStatus(status, error.message || 'Request failed', true);
      }).finally(function () {
        button.disabled = false;
      });
    });
  }
}());
