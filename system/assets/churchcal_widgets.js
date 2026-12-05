/**
 * Vanilla ChurchCal widgets for the Bootstrap 5 hybrid page.
 *
 * The calendar still uses legacy jQuery code, but two jQuery UI widgets are
 * replaced here:
 *
 *   - $.fn.datepicker (inline calendar used by form_implantDatePicker and the
 *     ChurchCal mini calendar)
 *   - form_autocompletePersonSelect (person search used by event assistance)
 *
 * Both replacements keep the existing call-site API so legacy modules and the
 * ChurchCal views do not need to change.
 */
(function ($, window, document) {
  'use strict';

  if (!window.ctBootstrap5Chrome) return;

  var regionalDe = ($.datepicker && $.datepicker.regional) ? $.datepicker.regional['de'] : null;

  /* -----------------------------------------------------------------------
   * Date helpers
   * -------------------------------------------------------------------- */

  function parseDate(value) {
    if (Object.prototype.toString.call(value) === '[object Date]' && !isNaN(value.getTime())) {
      return new Date(value.getTime());
    }
    if (typeof value === 'string') {
      var dotted = value.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})/);
      if (dotted) return new Date(Number(dotted[3]), Number(dotted[2]) - 1, Number(dotted[1]));
      var iso = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
      if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
      var parsed = new Date(value);
      if (!isNaN(parsed.getTime())) return parsed;
    }
    return new Date();
  }

  function formatDate(date) {
    var day = date.getDate();
    var month = date.getMonth() + 1;
    var year = date.getFullYear();
    return (day < 10 ? '0' : '') + day + '.'
      + (month < 10 ? '0' : '') + month + '.'
      + year;
  }

  function sameDay(a, b) {
    return a.getFullYear() === b.getFullYear()
      && a.getMonth() === b.getMonth()
      && a.getDate() === b.getDate();
  }

  function monthNames(options) {
    // The app is German; the old code always applied the German regional
    // settings after initialization. Keep that result even when the optional
    // monthNames array comes from the browser locale.
    return ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
      'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  }

  function dayNames(options) {
    if (options && Array.isArray(options.dayNamesMin) && options.dayNamesMin.length >= 7) {
      return options.dayNamesMin;
    }
    return ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  }

  /* -----------------------------------------------------------------------
   * Datepicker
   * -------------------------------------------------------------------- */

  function cleanupDatepicker(element) {
    var state = $.data(element, 'ctDatepicker');
    if (!state) return;
    state.el.off('.ctDatepicker').empty();
    $.removeData(element, 'ctDatepicker');
  }

  function renderDatepicker(element, state) {
    var el = $(element);
    var options = state.options || {};
    var selected = state.selected || new Date();
    var view = state.view || new Date(selected.getFullYear(), selected.getMonth(), 1);
    var names = monthNames(options);
    var days = dayNames(options);
    var today = new Date();
    var firstDay = options.firstDay == null ? 1 : Number(options.firstDay);
    var firstOfMonth = new Date(view.getFullYear(), view.getMonth(), 1);
    var startOffset = firstOfMonth.getDay() - firstDay;
    if (startOffset < 0) startOffset += 7;
    var daysInMonth = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();

    var html = [];
    html.push('<div class="ct-datepicker">');
    html.push('<div class="ct-datepicker-header">');
    html.push('<button type="button" class="ct-datepicker-prev" aria-label="Zurück">&#8249;</button>');
    html.push('<span class="ct-datepicker-title">'
      + names[view.getMonth()] + ' ' + view.getFullYear() + '</span>');
    html.push('<button type="button" class="ct-datepicker-next" aria-label="Weiter">&#8250;</button>');
    html.push('</div>');
    html.push('<table class="ct-datepicker-table"><thead><tr>');
    for (var d = 0; d < 7; d++) {
      html.push('<th>' + days[(firstDay + d) % 7] + '</th>');
    }
    html.push('</tr></thead><tbody>');

    var cell = 0;
    for (var row = 0; row < 6; row++) {
      html.push('<tr>');
      for (var col = 0; col < 7; col++) {
        var dayNumber = cell - startOffset + 1;
        if (dayNumber < 1 || dayNumber > daysInMonth) {
          html.push('<td class="ct-datepicker-empty"></td>');
        }
        else {
          var date = new Date(view.getFullYear(), view.getMonth(), dayNumber);
          var classes = ['ct-datepicker-day'];
          if (sameDay(date, selected)) classes.push('is-selected');
          if (sameDay(date, today)) classes.push('is-today');
          var disabled = false;
          var title = '';
          if (typeof options.beforeShowDay === 'function') {
            try {
              var result = options.beforeShowDay(date);
              if (Array.isArray(result)) {
                disabled = result[0] === false;
                if (result[1]) classes.push(result[1]);
                if (result[2]) title = ' title="' + String(result[2]).replace(/"/g, '&quot;') + '"';
              }
              else if (result === false) {
                disabled = true;
              }
            }
            catch (error) {
              disabled = false;
            }
          }
          if (disabled) classes.push('is-disabled');
          html.push('<td class="' + classes.join(' ') + '"'
            + (disabled ? ' aria-disabled="true"' : ' data-date="' + formatDate(date) + '"')
            + title + '>' + dayNumber + '</td>');
        }
        cell++;
      }
      html.push('</tr>');
    }
    html.push('</tbody></table>');
    html.push('<div class="ct-datepicker-buttonpane ui-datepicker-buttonpane">');
    if (options.showButtonPanel) {
      html.push('<button type="button" class="ct-datepicker-current">'
        + (options.currentText || 'Heute') + '</button>');
    }
    html.push('</div>');
    html.push('</div>');

    el.html(html.join(''));

    el.find('.ct-datepicker-prev').on('click.ctDatepicker', function () {
      state.view = new Date(view.getFullYear(), view.getMonth() - 1, 1);
      renderDatepicker(element, state);
      if (typeof options.onChangeMonthYear === 'function') {
        options.onChangeMonthYear(state.view.getFullYear(), state.view.getMonth() + 1, state);
      }
    });
    el.find('.ct-datepicker-next').on('click.ctDatepicker', function () {
      state.view = new Date(view.getFullYear(), view.getMonth() + 1, 1);
      renderDatepicker(element, state);
      if (typeof options.onChangeMonthYear === 'function') {
        options.onChangeMonthYear(state.view.getFullYear(), state.view.getMonth() + 1, state);
      }
    });
    el.find('.ct-datepicker-day:not(.is-disabled)').on('click.ctDatepicker', function () {
      var date = parseDate($(this).attr('data-date'));
      state.selected = date;
      state.view = new Date(date.getFullYear(), date.getMonth(), 1);
      if (typeof options.onSelect === 'function') {
        options.onSelect(formatDate(date), {
          selectedDay: date.getDate(),
          selectedMonth: date.getMonth() + 1,
          selectedYear: date.getFullYear()
        });
      }
    });
    el.find('.ct-datepicker-current').on('click.ctDatepicker', function () {
      var date = new Date();
      state.selected = date;
      state.view = new Date(date.getFullYear(), date.getMonth(), 1);
      if (typeof options.onSelect === 'function') {
        options.onSelect(formatDate(date), {
          selectedDay: date.getDate(),
          selectedMonth: date.getMonth() + 1,
          selectedYear: date.getFullYear()
        });
      }
    });
  }

  $.fn.datepicker = function (arg, value) {
    // jQuery UI applies the regional settings after initialization with
    // datepicker($.datepicker.regional['de']). That is a no-op here.
    if (arg === regionalDe) return this;
    if (arg && $.datepicker && $.datepicker.regional && arg === $.datepicker.regional['de']) return this;

    if (typeof arg === 'string') {
      return this.each(function () {
        var state = $.data(this, 'ctDatepicker');
        if (arg === 'destroy') {
          cleanupDatepicker(this);
          return;
        }
        if (!state) return;
        if (arg === 'setDate') {
          var date = parseDate(value);
          state.selected = date;
          state.view = new Date(date.getFullYear(), date.getMonth(), 1);
          renderDatepicker(this, state);
        }
      });
    }

    var options = arg || {};
    return this.each(function () {
      cleanupDatepicker(this);
      var initial = options.defaultDate != null ? options.defaultDate : new Date();
      var date = parseDate(initial);
      var state = {
        el: $(this),
        options: options,
        selected: date,
        view: new Date(date.getFullYear(), date.getMonth(), 1)
      };
      $.data(this, 'ctDatepicker', state);
      renderDatepicker(this, state);
    });
  };

  /* -----------------------------------------------------------------------
   * Person autocomplete
   * -------------------------------------------------------------------- */

  function buildAutocomplete(input, withMyDeps, callback) {
    var parent = input.parent();
    if (!parent.length) parent = $('body');
    var list = $('<ul class="ct-autocomplete-list" role="listbox"></ul>').appendTo(parent);
    var timer = null;
    var items = [];
    var activeIndex = -1;

    function hide() {
      list.removeClass('is-open').empty();
      items = [];
      activeIndex = -1;
    }

    function position() {
      var offset = input.offset();
      var parentOffset = parent.offset() || {left: 0, top: 0};
      list.css({
        left: (offset.left - parentOffset.left) + 'px',
        top: (offset.top - parentOffset.top + input.outerHeight()) + 'px',
        width: Math.max(input.outerWidth(), 240) + 'px'
      });
    }

    function select(index) {
      var item = items[index];
      if (!item) return;
      input.val(item.label);
      list.removeClass('is-open');
      if (typeof callback === 'function') {
        callback.call(input[0], null, {item: item});
      }
    }

    function render() {
      list.empty();
      activeIndex = -1;
      items.forEach(function (item, index) {
        var li = $('<li class="ct-autocomplete-item" role="option"></li>');
        var image = typeof window.form_renderPersonImage === 'function'
          ? window.form_renderPersonImage(item.imageurl, 32) : '';
        li.html('<span class="ct-autocomplete-image">' + image + '</span>'
          + '<span class="ct-autocomplete-label"></span>');
        li.find('.ct-autocomplete-label').text(item.label);
        li.on('mousedown.ctAutocomplete', function (event) {
          event.preventDefault();
          select(index);
        });
        list.append(li);
      });
      if (items.length) {
        position();
        list.addClass('is-open');
      }
      else {
        list.removeClass('is-open');
      }
    }

    function search(term) {
      if (term.length < 2) {
        hide();
        return;
      }
      input.addClass('throbbing');
      window.churchInterface.jsendRead({
        func: 'getPersonByName',
        searchpattern: $.trim(term),
        withmydeps: withMyDeps
      }, function (ok, json) {
        input.removeClass('throbbing');
        if (!ok || !json || json.result !== 'ok' || json.data == null) {
          hide();
          return;
        }
        var rows = Array.isArray(json.data)
          ? json.data
          : Object.keys(json.data).map(function (key) { return json.data[key]; });
        items = rows.map(function (person) {
          return {
            label: person.name,
            value: person.id,
            imageurl: person.imageurl,
            shortname: person.shortname
          };
        });
        render();
      }, null, null, 'churchdb');
    }

    input.on('input.ctAutocomplete', function () {
      var term = String(input.val() || '');
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(function () {
        search(term);
      }, 180);
    });

    input.on('keydown.ctAutocomplete', function (event) {
      if (!list.hasClass('is-open')) return;
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        activeIndex += event.key === 'ArrowDown' ? 1 : -1;
        if (activeIndex < 0) activeIndex = items.length - 1;
        if (activeIndex >= items.length) activeIndex = 0;
        list.children().removeClass('is-active');
        list.children().eq(activeIndex).addClass('is-active');
      }
      else if (event.key === 'Enter') {
        if (activeIndex >= 0) {
          event.preventDefault();
          select(activeIndex);
        }
      }
      else if (event.key === 'Escape') {
        hide();
      }
    });

    input.on('blur.ctAutocomplete', function () {
      window.setTimeout(hide, 150);
    });

    input.on('focus.ctAutocomplete', function () {
      if (list.children().length) position();
    });

    $(window).on('resize.ctAutocomplete scroll.ctAutocomplete', function () {
      if (list.hasClass('is-open')) position();
    });
  }

  window.form_autocompletePersonSelect = function (divid, withMyDeps, func) {
    if (withMyDeps == null) withMyDeps = false;
    var input = $(divid);
    input.addClass('form-autocomplete');
    input.off('.ctAutocomplete');
    buildAutocomplete(input, withMyDeps, func);
  };

}(jQuery, window, document));
