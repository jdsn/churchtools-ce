/**
 * Native <dialog> replacement for jQuery UI dialogs in the ChurchDB hybrid page.
 *
 * The legacy views call the jQuery UI dialog API directly:
 *
 *   elem.dialog({...});
 *   elem.dialog('addbutton', label, fn);
 *   elem.dialog('addsaveandcancelbutton', fn);
 *   elem.dialog('close');
 *
 * This file implements that small API with the browser <dialog> element so the
 * dialogs use the Bootstrap 5 visual language without jQuery UI dialog chrome.
 */
(function ($) {
  'use strict';

  if (!window.ctBootstrap5Chrome) return;

  var counter = 0;

  /**
   * Return dialog state attached to a content element.
   *
   * @param {jQuery} element Content element.
   * @returns {Object|null}
   */
  function getState(element) {
    return $.data(element[0], 'ctNativeDialog') || null;
  }

  /**
   * Whether a button label is a cancel/close action.
   *
   * @param {string} label Button label.
   * @returns {boolean}
   */
  function isCancelLabel(label) {
    return label == _('cancel') || label == _('close') || label == _('back');
  }

  /**
   * Render the footer buttons for a dialog state.
   *
   * @param {Object} state Dialog state.
   * @returns {void}
   */
  function renderButtons(state) {
    state.footer.empty();
    var hasButtons = false;

    for (var label in state.buttons) {
      if (!Object.prototype.hasOwnProperty.call(state.buttons, label)) continue;
      var callback = state.buttons[label];
      if (typeof callback !== 'function') continue;
      hasButtons = true;

      var button = $('<button type="button" class="btn btn-sm"></button>').text(label);
      button.addClass(isCancelLabel(label) ? 'btn-outline-secondary' : 'btn-primary');
      (function (handler) {
        button.on('click.ctNativeDialog', function (event) {
          handler.apply(state.element[0], [event]);
        });
      }(callback));
      state.footer.append(button);
    }

    state.footer.toggle(hasButtons);
  }

  /**
   * Create the native dialog wrapper.
   *
   * @param {jQuery} element Content element.
   * @param {Object} options Dialog options.
   * @returns {Object} Dialog state.
   */
  function createDialog(element, options) {
    options = options || {};
    counter++;
    var titleId = 'ct-native-dialog-title-' + counter;
    var dialog = $('<dialog class="ct-native-dialog" role="dialog"></dialog>');
    dialog.attr('aria-labelledby', titleId);

    var titleBar = $('<div class="ct-native-dialog-titlebar"></div>');
    var title = $('<h2 class="ct-native-dialog-title"></h2>').attr('id', titleId);
    var closeButton = $('<button type="button" class="btn-close" aria-label="' + _('close') + '"></button>');
    titleBar.append(title, closeButton);

    var body = $('<div class="ct-native-dialog-body"></div>');
    var footer = $('<div class="ct-native-dialog-footer"></div>');
    dialog.append(titleBar, body, footer);
    $('body').append(dialog);

    element.detach().appendTo(body);

    var state = {
      dialog: dialog,
      body: body,
      footer: footer,
      title: title,
      element: element,
      options: options,
      buttons: options.buttons || {}
    };

    title.text(options.title || '');
    titleBar.toggle(!!options.title);
    if (options.width) {
      dialog.css('width', Math.min(options.width, window.innerWidth - 32) + 'px');
    }

    closeButton.on('click.ctNativeDialog', function () {
      closeDialog(state);
    });

    dialog.on('cancel.ctNativeDialog', function (event) {
      event.preventDefault();
      closeDialog(state);
    });

    dialog.on('close.ctNativeDialog', function (event) {
      cleanup(state, event);
    });

    $.data(element[0], 'ctNativeDialog', state);
    renderButtons(state);
    return state;
  }

  /**
   * Remove the dialog wrapper and notify the caller.
   *
   * @param {Object} state Dialog state.
   * @param {Event} event Optional close event.
   * @returns {void}
   */
  function cleanup(state, event) {
    if (!state || state.cleaned) return;
    state.cleaned = true;
    if (typeof state.options.close === 'function') {
      state.options.close.apply(state.element[0], [event]);
    }
    state.element.detach();
    state.dialog.remove();
    $.removeData(state.element[0], 'ctNativeDialog');
  }

  /**
   * Close a native dialog.
   *
   * @param {Object} state Dialog state.
   * @returns {void}
   */
  function closeDialog(state) {
    if (!state || !state.dialog || !state.dialog[0] || state.cleaned) return;
    var element = state.dialog[0];
    if (element.open && typeof element.close === 'function') {
      element.close();
      return;
    }
    element.removeAttribute('open');
    cleanup(state);
  }

  /**
   * Open a native dialog.
   *
   * @param {Object} state Dialog state.
   * @returns {void}
   */
  function openDialog(state) {
    if (!state || !state.dialog || !state.dialog[0] || state.cleaned) return;
    var element = state.dialog[0];
    if (!element.open) {
      if (typeof element.showModal === 'function') element.showModal();
      else {
        element.setAttribute('open', 'open');
        element.classList.add('ct-native-dialog-fallback');
      }
    }
    var focusable = state.body.find('input, select, textarea, button').first();
    if (focusable.length) focusable.trigger('focus');
  }

  /**
   * jQuery UI dialog API compatibility layer.
   *
   * @param {Object|string} method Options object or method name.
   * @returns {jQuery|Object|undefined}
   */
  $.fn.dialog = function (method) {
    var args = Array.prototype.slice.call(arguments, 1);
    var element = this;
    var state = getState(element);

    if (method && typeof method === 'object') {
      if (!state) state = createDialog(element, method);
      else {
        state.options = $.extend({}, state.options, method);
        state.buttons = method.buttons || state.buttons;
        state.title.text(method.title || '');
        state.dialog.find('.ct-native-dialog-titlebar').toggle(!!method.title);
        renderButtons(state);
      }
      openDialog(state);
      return element;
    }

    if (method === 'close') {
      closeDialog(state);
      return element;
    }

    if (method === 'open') {
      openDialog(state);
      return element;
    }

    if (method === 'isOpen') {
      return !!(state && state.dialog[0] && state.dialog[0].open);
    }

    if (method === 'option') {
      if (!state) return undefined;
      if (args[0] === 'buttons' && args.length > 1) {
        state.buttons = args[1] || {};
        renderButtons(state);
        return element;
      }
      if (args[0] === 'buttons') return state.buttons;
      if (args[0] === 'title' && args.length > 1) {
        state.title.text(args[1] || '');
        state.dialog.find('.ct-native-dialog-titlebar').toggle(!!args[1]);
        return element;
      }
      if (args[0] === 'title') return state.title.text();
      return undefined;
    }

    if (!state) return element;

    if (method === 'addbutton') {
      state.buttons[args[0]] = args[1];
      renderButtons(state);
      return element;
    }

    if (method === 'addcancelbutton') {
      state.buttons[_('cancel')] = function () {
        closeDialog(state);
      };
      renderButtons(state);
      return element;
    }

    if (method === 'addsaveandcancelbutton') {
      state.buttons[_('save')] = args[0];
      state.buttons[_('cancel')] = function () {
        closeDialog(state);
      };
      renderButtons(state);
      return element;
    }

    return element;
  };
}(jQuery));
