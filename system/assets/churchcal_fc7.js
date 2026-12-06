/**
 * FullCalendar 7 backend for ChurchCal.
 *
 * The legacy views still speak the FullCalendar 3 imperative API through the
 * `ChurchCalCalendar` facade in calendar.js. This file implements that facade
 * with the FullCalendar 7 global build and translates the legacy options,
 * event sources and callbacks.
 *
 * Loaded only on the ChurchCal hybrid page, after the FullCalendar 7 global
 * script, the German locale and the classic theme plugin.
 */
(function (window, $) {
  'use strict';

  // Capture the FullCalendar namespace that belongs to this file. A stale
  // page (browser cache or a partially deployed server) may still load the
  // FullCalendar 3 bundle in addition to FullCalendar 7 and reassign
  // `window.FullCalendar`. FullCalendar 3 also exposes a `Calendar` class,
  // but its constructor expects a jQuery object and does `this.el.addClass()`
  // on what it is given. Initialising it with the raw DOM element used by
  // FullCalendar 7 therefore throws "e.addClass is not a function" and aborts
  // the whole ChurchCal page. Keep a hard reference to the v7 namespace and
  // refuse to act as the adapter when only FullCalendar 3 is available.
  var Fc = window.FullCalendar;
  if (!Fc || typeof Fc.Calendar !== 'function') return;
  // FullCalendar 3 exports `Calendar` as well, but not the v7 plugin registry
  // (`globalLocales`/`Shared`). Require a v7-only export so the adapter is
  // never bound to the legacy namespace.
  if (!Fc.globalLocales && !Fc.Shared) return;
  if (window.ctChurchCalFc7 === false) return;
  if (/[?&]fc7=0(?:&|$)/.test(window.location.search)) return;

  // FullCalendar 3 patched moment with hasTime(). Keep the legacy views
  // working without loading the FullCalendar 3 script.
  function ensureMomentCompat() {
    if (window.moment && window.moment.fn && !window.moment.fn.hasTime) {
      window.moment.fn.hasTime = function () {
        return this._ctAllDay !== true;
      };
    }
  }

  var state = {
    active: false,
    calendar: null,
    element: null,
    options: null,
    sources: [],
    sourceCounter: 0
  };

  var legacyToFc7View = {
    month: 'dayGridMonth',
    basicWeek: 'dayGridWeek',
    basicDay: 'dayGridDay',
    agendaWeek: 'timeGridWeek',
    agendaDay: 'timeGridDay',
    twoWeeks: 'twoWeeks',
    week: 'timeGridWeek',
    day: 'timeGridDay'
  };

  var fc7ToLegacyView = {
    dayGridMonth: 'month',
    dayGridWeek: 'basicWeek',
    dayGridDay: 'basicDay',
    timeGridWeek: 'agendaWeek',
    timeGridDay: 'agendaDay',
    twoWeeks: 'twoWeeks'
  };

  function toFc7View(name) {
    return legacyToFc7View[name] || name || 'dayGridMonth';
  }

  function toLegacyView(name) {
    return fc7ToLegacyView[name] || name;
  }

  function headerPart(value) {
    if (!value) return '';
    return String(value).split(',').map(function (part) {
      part = $.trim(part);
      if (part === '' || part === 'title') return part;
      if (part === 'today' || part === 'prev' || part === 'next' ||
          part === 'prevYear' || part === 'nextYear') return part;
      return toFc7View(part);
    }).join(',');
  }

  function legacyDelta(delta) {
    if (!delta) {
      return {asMilliseconds: function () { return 0; }};
    }
    if (typeof delta.asMilliseconds === 'function') return delta;
    if (typeof delta.total === 'function') {
      return {
        asMilliseconds: function () {
          try {
            return delta.total({unit: 'millisecond'});
          }
          catch (error) {
            return 0;
          }
        }
      };
    }
    return {
      asMilliseconds: function () {
        var ms = 0;
        ms += (delta.milliseconds || 0);
        ms += (delta.seconds || 0) * 1000;
        ms += (delta.minutes || 0) * 60000;
        ms += (delta.hours || 0) * 3600000;
        ms += (delta.days || 0) * 86400000;
        ms += (delta.weeks || 0) * 604800000;
        ms += (delta.months || 0) * 2592000000;
        ms += (delta.years || 0) * 31536000000;
        return ms;
      }
    };
  }

  function legacyEvent(info) {
    var event = info.event;
    var props = event.extendedProps || {};
    var sourceEventId = props.sourceEventId != null ? props.sourceEventId : event.id;
    var start = window.moment(event.start);
    start._ctAllDay = event.allDay === true;
    var end = event.end ? window.moment(event.end) : null;
    if (end) end._ctAllDay = event.allDay === true;
    return {
      id: sourceEventId,
      title: event.title,
      start: start,
      end: end,
      allDay: event.allDay === true,
      category_id: props.category_id,
      sourceEventId: sourceEventId,
      modified_pid: props.modified_pid,
      repeat_id: props.repeat_id,
      repeat_number: props.repeat_number,
      fc7Event: event
    };
  }

  function fc7Event(legacyEvent) {
    var uniqueId = String(legacyEvent.id);
    if (legacyEvent.repeat_number != null) uniqueId += '.' + legacyEvent.repeat_number;
    var props = {
      category_id: legacyEvent.category_id,
      sourceEventId: legacyEvent.id,
      modified_pid: legacyEvent.modified_pid,
      repeat_id: legacyEvent.repeat_id,
      repeat_number: legacyEvent.repeat_number
    };
    return {
      id: uniqueId,
      title: legacyEvent.title,
      start: legacyEvent.start,
      end: legacyEvent.end,
      allDay: legacyEvent.allDay === true,
      // FullCalendar 7 replaced the v3 backgroundColor/borderColor/textColor
      // event properties with color/contrastColor. Keep using the category
      // colour from the legacy event so entries stay visually grouped.
      color: legacyEvent.color,
      contrastColor: legacyEvent.textColor,
      // The classic theme only paints all-day entries with the event colour.
      // Tag this event so churchcal_fc7.css can give timed entries the same
      // solid category background as the old calendar.
      className: 'ct-cal-event',
      extendedProps: props
    };
  }

  function translateOptions(options) {
    var viewName = toFc7View(options.defaultView || 'month');
    var header = options.header || {};
    var translated = {
      locale: 'de',
      timeZone: 'local',
      initialView: viewName,
      firstDay: options.firstDay == null ? 1 : options.firstDay,
      contentHeight: options.contentHeight,
      defaultTimedEventDuration: '01:30',
      forceEventDuration: true,
      navLinks: options.navLinks !== false,
      editable: options.editable === true,
      selectable: options.selectable !== false,
      selectMirror: true,
      weekNumbers: options.weekNumbers === true,
      weekNumberCalculation: options.weekNumberCalculation || 'ISO',
      nowIndicator: options.nowIndicator === true,
      allDayText: options.allDayText || '',
      slotDuration: options.slotDuration || '00:30:00',
      scrollTime: options.scrollTime || '09:00:00',
      eventTimeFormat: {hour: '2-digit', minute: '2-digit', hour12: false},
      dayMaxEvents: true,
      moreLinkText: options.eventLimitText || '',
      headerToolbar: {
        left: headerPart(header.left),
        center: 'title',
        right: headerPart(header.right)
      },
      views: {
        dayGridMonth: {
          dayHeaderFormat: {weekday: 'short'}
        },
        timeGridWeek: {
          dayHeaderFormat: {weekday: 'short', day: 'numeric', month: 'numeric'}
        },
        timeGridDay: {
          dayHeaderFormat: {weekday: 'long', day: 'numeric', month: 'numeric'}
        },
        twoWeeks: {
          type: 'dayGrid',
          duration: {weeks: 2},
          buttonText: '2 Wochen',
          dayHeaderFormat: {weekday: 'short'}
        }
      },
      eventContent: function (info) {
        return {html: info.event.title};
      },
      eventClick: function (info) {
        if (typeof window._eventClick === 'function') {
          window._eventClick(legacyEvent(info), info.jsEvent, info.view);
        }
      },
      eventMouseEnter: function (info) {
        if (typeof window._eventMouseover === 'function') {
          window._eventMouseover.call(info.el, legacyEvent(info), info.jsEvent, info.view);
        }
      },
      eventMouseLeave: function () {
        if (typeof window.clearTooltip === 'function') window.clearTooltip(false);
      },
      eventDragStart: function () {
        if (typeof window.clearTooltip === 'function') window.clearTooltip(true);
      },
      eventResizeStart: function () {
        if (typeof window.clearTooltip === 'function') window.clearTooltip(true);
      },
      eventDrop: function (info) {
        if (typeof window._eventDrop === 'function') {
          window._eventDrop(
            legacyEvent(info),
            legacyDelta(info.delta),
            info.revert,
            info.jsEvent,
            null,
            info.view
          );
        }
      },
      eventResize: function (info) {
        if (typeof window._eventResize === 'function') {
          window._eventResize(
            legacyEvent(info),
            legacyDelta(info.endDelta),
            info.revert,
            info.jsEvent,
            null,
            info.view
          );
        }
      },
      select: function (info) {
        if (typeof window._select === 'function') {
          var start = window.moment(info.start);
          var end = window.moment(info.end);
          start._ctAllDay = info.allDay === true;
          end._ctAllDay = info.allDay === true;
          window._select(start, end, info.jsEvent, info.view);
        }
      },
      datesSet: function (info) {
        if (typeof window._viewChanged === 'function') {
          window._viewChanged({
            name: toLegacyView(info.view.type),
            start: window.moment(info.view.currentStart)
          });
        }
        fixViewLabels();
      }
    };

    return translated;
  }

  function addEventSource(legacySource) {
    if (!state.calendar || !legacySource) return null;

    var sourceId = 'ct-cal-source-' + (++state.sourceCounter);
    var fc7Source = {
      id: sourceId,
      color: legacySource.color,
      contrastColor: legacySource.textColor,
      editable: legacySource.editable,
      events: function (info, successCallback, failureCallback) {
        try {
          legacySource.events(
            window.moment(info.start),
            window.moment(info.end),
            info.timeZone,
            function (events) {
              successCallback((events || []).map(fc7Event));
            }
          );
        }
        catch (error) {
          if (typeof failureCallback === 'function') failureCallback(error);
          else throw error;
        }
      }
    };

    var created = state.calendar.addEventSource(fc7Source);
    state.sources.push({legacy: legacySource, fc7: created, id: sourceId});
    return created;
  }

  function removeEventSource(legacySource) {
    for (var i = 0; i < state.sources.length; i++) {
      if (state.sources[i].legacy === legacySource) {
        if (state.sources[i].fc7 && typeof state.sources[i].fc7.remove === 'function') {
          state.sources[i].fc7.remove();
        }
        state.sources.splice(i, 1);
        return;
      }
    }
  }

  function fixViewLabels() {
    if (!state.element) return;
    var tabs = state.element.querySelectorAll('[role="tab"]');
    for (var i = 0; i < tabs.length; i++) {
      if (tabs[i].textContent === 'twoWeeks') tabs[i].textContent = '2 Wochen';
    }
  }

  function init(element, options) {
    ensureMomentCompat();
    state.element = element && element[0] ? element[0] : element;
    state.options = options || {};
    state.calendar = new Fc.Calendar(state.element, translateOptions(state.options));
    state.active = true;
    state.calendar.render();
    fixViewLabels();
  }

  function call(action, data) {
    if (!state.calendar) return;
    if (action === 'addEventSource') {
      addEventSource(data);
      return;
    }
    if (action === 'removeEventSource') {
      removeEventSource(data);
      return;
    }
    if (action === 'render') {
      state.calendar.refetchEvents();
      return;
    }
    if (action === 'unselect') {
      state.calendar.unselect();
      return;
    }
    if (action === 'gotoDate') {
      gotoDate(data);
      return;
    }
    if (typeof state.calendar[action] === 'function') {
      if (data === undefined) state.calendar[action]();
      else state.calendar[action](data);
    }
  }

  function option(name, value) {
    if (!state.calendar) return;
    state.calendar.setOption(name, value);
  }

  function gotoDate(date) {
    if (!state.calendar || !date) return;
    state.calendar.gotoDate(window.moment && window.moment.isMoment(date) ? date.toDate() : date);
  }

  function render() {
    if (!state.calendar) return;
    state.calendar.refetchEvents();
  }

  window.ChurchCalFc7Adapter = {
    init: init,
    call: call,
    option: option,
    gotoDate: gotoDate,
    render: render,
    addEventSource: addEventSource,
    removeEventSource: removeEventSource,
    isActive: function () { return state.active; },
    calendar: function () { return state.calendar; }
  };
}(window, jQuery));
