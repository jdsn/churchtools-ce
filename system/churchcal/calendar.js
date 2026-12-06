/**
 * Read ChurchCal data through the typed API on hybrid pages.
 *
 * The legacy `churchInterface.jsendRead(obj, callback)` signature is kept so
 * existing calendar sources barely need to change. Unmapped functions still
 * use the legacy AJAX path.
 *
 * @param {Object} obj Request object with a `func` key.
 * @param {Function} callback Callback receiving `(ok, data)`.
 * @returns {void}
 */
function calRead(obj, callback) {
  if (window.ChurchCalApi && window.ChurchCalApi.read) {
    window.ChurchCalApi.read(obj, callback);
    return;
  }
  churchInterface.jsendRead.apply(churchInterface, arguments);
}

/**
 * Write ChurchCal data through the typed API on hybrid pages.
 *
 * @param {Object} obj Request object with a `func` key.
 * @param {Function} callback Callback receiving `(ok, data)`.
 * @returns {void}
 */
function calWrite(obj, callback) {
  if (window.ChurchCalApi && window.ChurchCalApi.write) {
    window.ChurchCalApi.write(obj, callback);
    return;
  }
  churchInterface.jsendWrite.apply(churchInterface, arguments);
}

/**
 * Load the calendar master data through the typed API or legacy AJAX.
 *
 * @param {Function} nextFunction Callback after the data is applied.
 * @returns {void}
 */
function calLoadMasterData(nextFunction) {
  if (!window.ChurchCalApi) {
    churchInterface.loadMasterData(nextFunction);
    return;
  }
  window.ChurchCalApi.request('master', {}, function(json) {
    if (masterData == null) masterData = new Object();
    each(json.data, function(k, a) {
      masterData[k] = a;
    });
    if (masterData.reminder != null) {
      if (churchInterface.reminderTimer != null) window.clearTimeout(churchInterface.reminderTimer);
      churchInterface.acticateReminderPopup();
    }
    if (nextFunction != null) nextFunction();
  }, function(json) {
    $.alert(_("error") + ": " + window.ChurchCalApi.errorMessage(json), {
      title: _('title.alert'),
      confirmButton: _('close')
    });
  });
}

/**
 * Calendar adapter.
 *
 * ChurchCal currently runs FullCalendar 3. This small facade isolates the
 * imperative FullCalendar API used by the legacy views so a future
 * FullCalendar 7 implementation can be swapped in without touching every call
 * site. FullCalendar 7 is ESM-based and uses a different instance/event-source
 * API, so it needs its own adapter implementation.
 */
var ChurchCalCalendar = {
  /**
   * Initialise FullCalendar on an element.
   *
   * @param {jQuery} element Calendar container.
   * @param {Object} options FullCalendar options.
   * @returns {void}
   */
  init: function(element, options) {
    if (window.ChurchCalFc7Adapter) {
      window.ChurchCalFc7Adapter.init(element, options);
      return;
    }
    element.fullCalendar(options);
  },

  /**
   * Call a FullCalendar command.
   *
   * @param {string} action Command name.
   * @param {*} data Optional command data.
   * @returns {void}
   */
  call: function(action, data) {
    if (window.ChurchCalFc7Adapter) {
      window.ChurchCalFc7Adapter.call(action, data);
      return;
    }
    if (!calendar || calendar.length === 0) return;
    if (data === undefined) calendar.fullCalendar(action);
    else calendar.fullCalendar(action, data);
  },

  /**
   * Set or read a FullCalendar option.
   *
   * @param {string} name Option name.
   * @param {*} value Optional value.
   * @returns {void}
   */
  option: function(name, value) {
    if (window.ChurchCalFc7Adapter) {
      window.ChurchCalFc7Adapter.option(name, value);
      return;
    }
    if (!calendar || calendar.length === 0) return;
    if (value === undefined) calendar.fullCalendar('option', name);
    else calendar.fullCalendar('option', name, value);
  },

  /**
   * Navigate to a date.
   *
   * @param {*} date Date or moment.
   * @returns {void}
   */
  gotoDate: function(date) {
    if (window.ChurchCalFc7Adapter) {
      window.ChurchCalFc7Adapter.gotoDate(date);
      return;
    }
    this.call('gotoDate', date);
  },

  /**
   * Re-render the calendar.
   *
   * @returns {void}
   */
  render: function() {
    if (window.ChurchCalFc7Adapter) {
      window.ChurchCalFc7Adapter.render();
      return;
    }
    this.call('render');
  },

  /**
   * Add an event source.
   *
   * @param {Object} source Event source.
   * @returns {void}
   */
  addEventSource: function(source) {
    if (window.ChurchCalFc7Adapter) {
      window.ChurchCalFc7Adapter.addEventSource(source);
      return;
    }
    this.call('addEventSource', source);
  },

  /**
   * Remove an event source.
   *
   * @param {Object} source Event source.
   * @returns {void}
   */
  removeEventSource: function(source) {
    if (window.ChurchCalFc7Adapter) {
      window.ChurchCalFc7Adapter.removeEventSource(source);
      return;
    }
    this.call('removeEventSource', source);
  }
};

if (typeof window !== 'undefined') window.ChurchCalCalendar = ChurchCalCalendar;

function CalView() {
    StandardTableView.call(this);
    this.name = "CalView";
    this.allDataLoaded = false
}
Temp.prototype = StandardTableView.prototype;
CalView.prototype = new Temp;
function getCalView() {
    return new CalView
}
CalView.prototype.getNeededJSFiles = function() {
  var files = ["/churchcal/cal_sources.js"];
  if (!window.ChurchCalFc7Adapter) {
    files.push("/assets/fullcalendar-"
      + ASSET_SETTINGS["fullcalendar"]
      + "/fullcalendar.min.js");
  }
  return files;
}
;
CalView.prototype.messageReceiver = function(a, b) {
    this == churchInterface.getCurrentView() && ("allDataLoaded" == a ? this.allDataLoaded = !0 : "pollForNews" == a && each(b, function(a, b) {
        "category" == b.domain_type && calCCType.needData(b.domain_id, !0)
    }))
}
;

allPersons = allEvents = currentEvent = calendar = null;
allData = {};
allBookings = null;
datesIndex = null;
viewName = "calView";
filterName = "";
var saveSettingTimer = previousBookings = null
  , filter = {}
  , embedded = false
  , minical = false
  , max_entries = 400 //JT200730: von 50 erhöht, um auch alle Zeilen in der Tabellenansicht auszugeben!
  , newbookingid = 0
  , oldStartdate = null
  , oldEnddate = null
  , oldTitle = "";

// For loading ChurchResource-Bookings
allBookings=new Object();
datesIndex=new Object();
conflictsTxt=new Object();
filterCategoryIds=null;
filterId=null;
var printview=false;

/*function getCALEvent(a) {
  var event = new CCEvent(a);
  event.saveSuccess = saveCalSuccess;
  event.saveSplitSuccess = saveSplitCalSuccess;
  event.name = "Event";
  return event;
}*/

function getCALEvent(source) {
  var event = new CCEvent(source,"Event");
  event.name = "Event";
  event.saveSuccess = saveCalSuccess;
  event.saveSplitSuccess = saveSplitCalSuccess;
  return event;
}



/*
 * Collect database conform event vom source
 * with FC3 there is no structure anymore. only data in object and config in source
 */
/*
function getEventFromEventSourceOld(event) {
  if ((event.source==null) || (event.source.container.data==null)
       || (event.source.category_id==0)
             || (event.source.container.data[event.source.category_id]==null))
    return null;
  else
    return event.source.container.data[event.source.category_id].events[event.id];
}
*/

//function getOriginalEvent(fcEvent) {
//  return calCCType.data[fcEvent.category_id].events[fcEvent.id];
//}

function getOriginalEvent(fcEvent) {
  if (fcEvent == null) {
    console.warn("getOriginalEvent: FullCalendar-Ereignis fehlt");
    return null;
  }
  var categoryId = fcEvent.category_id;
  var eventId = fcEvent.sourceEventId != null
    ? fcEvent.sourceEventId
    : fcEvent.id;
  if (categoryId == null || eventId == null) {
    console.warn("getOriginalEvent: ID oder Kategorie fehlt", {
        categoryId: categoryId,
        eventId: eventId,
        fcEvent: fcEvent
      }
    );
    return null;
  }
  var categoryData = calCCType.data[categoryId];
  if (categoryData == null || categoryData.events == null) {
    console.warn("getOriginalEvent: Kalenderdaten fehlen", {
        categoryId: categoryId,
        eventId: eventId
      }
    );
    return null;
  }
  var originalEvent = categoryData.events[eventId];
  if (originalEvent == null) {
    console.warn(
      "getOriginalEvent: Originalereignis fehlt",
      {
        categoryId: categoryId,
        eventId: eventId
      }
    );
    return null;
  }
  return originalEvent;
}

function getEventFromEventSource(fcEvent) {
  var originalEvent = getOriginalEvent(fcEvent);
  if (originalEvent == null) return null;
  var myEvent = originalEvent.clone();
  myEvent.allDay = fcEvent.allDay === true;
  myEvent.name = "Event";
  myEvent.saveSuccess = saveCalSuccess;
  myEvent.saveSplitSuccess = saveSplitCalSuccess;
  return myEvent;
}

function saveSplitCalSuccess(newEvent, pastEvent, originEvent) {
  if (newEvent == null || pastEvent == null || originEvent == null) {
    console.error("saveSplitCalSuccess wurde " + "außerhalb eines echten " + "Seriensplits aufgerufen",{
        newEvent: newEvent,
        pastEvent: pastEvent,
        originEvent: originEvent
      }
    );
    return false;
  }
  var originCategory = calCCType.data[originEvent.category_id];
  var newCategory = calCCType.data[newEvent.category_id];
  var pastCategory = calCCType.data[pastEvent.category_id];
  if (originCategory != null && originCategory.events != null) delete originCategory.events[originEvent.id];
  if (newCategory != null && newCategory.events != null) newCategory.events[newEvent.id] = newEvent;
  if (pastCategory != null && pastCategory.events != null) pastCategory.events[pastEvent.id] = pastEvent;
  var categoriesToRefresh = {};
  categoriesToRefresh[originEvent.category_id] = true;
  categoriesToRefresh[newEvent.category_id] = true;
  categoriesToRefresh[pastEvent.category_id] = true;
  each(categoriesToRefresh, function (categoryId) {
      if (categoryId != null && calCCType.data[categoryId] != null) {
        calCCType.refreshView(categoryId,false);
      }
    }
  );
  return true;
}

function saveCalSuccess(newEvent, originEvent, data) {

    if (newEvent?.copychurchservice) {
        calCCType.refreshView(newEvent.category_id, true);
        return;
    }
    if (data != null) {
        // Neue Termin-ID übernehmen
        if (newEvent.id == null && data.id != null) {
            newEvent.id = data.id;
        }
        // CSEvent-IDs aktualisieren
        if (newEvent.csevents != null && data.cseventIds != null) {
            each(data.cseventIds, function(k, a) {
                newEvent.csevents[a] = newEvent.csevents[k];
                if (newEvent.csevents[a] != null) newEvent.csevents[a].id = a;
                delete newEvent.csevents[k];
            });
        }
        // Booking-IDs aktualisieren
        if (newEvent.bookings != null && data.bookingIds != null) {
            each(data.bookingIds, function(k, a) {
                newEvent.bookings[a] = newEvent.bookings[k];
                if (newEvent.bookings[a] != null) newEvent.bookings[a].id = a;
                delete newEvent.bookings[k];
            });
        }
    }
    // Gelöschte CSEvents entfernen
    if (newEvent.csevents != null) {
        each(newEvent.csevents, function(k, a) {
            if (a.action == "delete") delete newEvent.csevents[k];
        });
    }
    // Kalenderwechsel behandeln
    if (
        originEvent != null &&
        originEvent.id != null &&
        originEvent.category_id != null &&
        originEvent.category_id != newEvent.category_id
    ) {
        if (
            calCCType.data[originEvent.category_id] != null &&
            calCCType.data[originEvent.category_id].events != null
        ) {
            delete calCCType.data[originEvent.category_id].events[originEvent.id];
            calCCType.refreshView(originEvent.category_id,false);
        }
    }
    // Neuen/geänderten Termin direkt in den lokalen Kalender übernehmen
    if (calCCType.data[newEvent.category_id] != null) {
        calCCType.data[newEvent.category_id].events[newEvent.id] = newEvent;
        calCCType.refreshView(newEvent.category_id,false);
    }
    else {
        $("#filterCalender_" + (newEvent.category_id * 1 + 100)).colorcheckbox("check", true);
        calCCType.refreshView(newEvent.category_id,true);
    }
}

/**
* event: fullCalendar event
* @func: false if something is wrong, or func(true, newEvent) for changes in new Event
*/
function doEventChanges(event, delta, jsEvent, func) {
  clearTooltip(true);
  //console.log("allBookings",allBookings);
  var originEvent=getEventFromEventSource(event);
  if ((originEvent==null) || originEvent.category_id == null || (masterData.auth["edit category"]==null) || (masterData.auth["edit category"][originEvent.category_id]==null)) {
    $.alert(_("info.errorornoaccess"),{title: _('error'), confirmButton: _('close')});
    func(false);
    return;
  }
  else {
    //console.log("doEventChanges", originEvent); 
    //240114-JT: Neue Prüfung, ob es der eigene Termin ist.
    if ((originEvent!=null) && (eventEditable(originEvent.id, originEvent.category_id, originEvent.modified_pid))
      && (!masterData.category[originEvent.category_id].ical_source_url)) {

      var splitDate = new Date( event.start.format(DATETIMEFORMAT_EN).toDateEn(true).getTime() - delta.asMilliseconds());
      originEvent.askForSplit(jsEvent, function(untilEnd) {
        if (untilEnd==null) func(false);  // Cancel          
        else {
          originEvent.doSplit(splitDate, untilEnd, function(newEvent, pastEvent) {
            // Change new event
            newEvent = func(true, newEvent);
            //console.log("_doEventChanges",newEvent, pastEvent, splitDate, untilEnd);
            conflictCheckingBookings(newEvent); //240120-JT: Neue Prüfung eingebaut
            //console.log("doEventChanges_prooveEventChangeImpact",newEvent, pastEvent, splitDate, untilEnd);
            originEvent.prooveEventChangeImpact(newEvent, pastEvent, splitDate, untilEnd, function(ok) {
              if (!ok) {
                //console.log("_prooveEventChangeImpact - Abbruch");   
                func(false);
              }
              else {
                originEvent.saveSplitted(newEvent, pastEvent, splitDate, untilEnd, function(ok) { if (!ok) func(false); });
              }
            });
          });
        }
      });
    }
    else func(false);
  }
}

/**
 * event - Event wie in der DB
 * month - Monatsansicht=true
 * currentDate - Das Datum auf das geklickt wurde, nur bei Wiederholungsterminen kann es anders sein
 * jsEVent
 * editSeries - Soll die ganze Serie geöffnet werden oder nur der einzelne Termin
 */
function editEvent(myEvent, viewname = "month", currentDate, jsEvent) {
  //if (debug) console.log("editEvent", myEvent, month, currentDate);
  clearTooltip(true);

  //console.log("jsEvent=", jsEvent);
  myEvent.askForSplit(jsEvent, function(untilEnd) {
    if (untilEnd!=null) {
      myEvent.doSplit(currentDate, untilEnd, function(newEvent, pastEvent) {
        var removeSingleOccurrence = function(done) {
          if (pastEvent == null) {
            console.error(
              "Einzeltermin kann nicht entfernt werden: pastEvent fehlt",
              {
                currentDate: currentDate,
                originalEvent: myEvent,
                newEvent: newEvent
              }
            );
            if (done != null) done(false);
            return;
          }
          /*
          * pastEvent enthält bereits:
          * - den ursprünglichen Serienbeginn
          * - die ursprüngliche Serien-ID
          * - die Exception für currentDate
          */
          var exceptionSeries = pastEvent.clone();

          myEvent.prooveEventChangeImpact(exceptionSeries,null,null,null,function(ok) {
              if (!ok) {
                if (done != null) done(false);
                return;
              }
              exceptionSeries.save(myEvent, function(saved) {if (done != null) done(saved);});
            }
          );
        };
        renderEditEvent(newEvent,myEvent,myEvent.isSeries(),untilEnd,currentDate,removeSingleOccurrence,function(changedEvent, callback) {
            conflictCheckingBookings(changedEvent);
            myEvent.prooveEventChangeImpact(changedEvent,pastEvent,currentDate,untilEnd,function(ok) {
                if (!ok) {
                  callback(false);
                  return;
                }
                myEvent.saveSplitted(changedEvent,pastEvent,currentDate,untilEnd,callback);
              }
            );
          }
        );
      });
    }
  });
}

// 240120-JT: Neue TeilFunktion um auch vor allen prooveEventChangeImpact die Konflick-Checks und Ressourcenstatus umzustellen.
// 240407-JT: Holt nun auch die allBookings ab. Prüfen, ob immer aktuell geholt werden muss.
function conflictCheckingBookings(newEvent) {
  //console.log("conflictCheckingBookings__newEvent.bookings", newEvent.bookings);

  this.allBookings = cc_getAllBookings();
  this.datesIndex = cc_buildDates();

  each(newEvent.bookings, function(k,a) {
    var conflicts = "";
    if (a.status_id!=99){               
      var c=$.extend({}, newEvent);
      c.startdate=new Date();
      c.enddate=new Date();
      c.startdate.setTime(newEvent.startdate.getTime() - (a.minpre * 60 * 1000));
      c.enddate.setTime(newEvent.enddate.getTime() + (a.minpost * 60 * 1000));
      c.id=a.id;  
      //if(c.copyevent) a.old_id = -1; // 240828-JT: a ist booking und nicht c.copyevent : 241103-JT: Problem sind dann aber noch die Seriensplits!
      var woID = a.id != null && !c.copyevent ? a.id : a.old_id;
      //console.log("conflictCheckingBookings",c, a.resource_id, a.old_id, woID);
      conflicts=newEvent.cc_calcConflicts(c, a.resource_id, woID);
      //console.log("conflictCheckingBookings_calcConflictsCR",conflicts);
      if (conflicts!="") a.conflicts = conflicts; //240121-JT: Damit der Konflikt auch ausgegeben werden kann.    
      if(a.status_id!=99){
        if (conflicts!="") {
          //console.log("conflictCheckingBookings_conflicts", conflicts);
          a.status_id = 3; //231217-JT: Damit wird bei Konflikten direkt gelöscht!
        }
        else {
          if (masterData.resources[a.resource_id].autoaccept_yn==1) 
            a.status_id = 2; 
          //else 
          //  a.status_id = 1;
        }
      }
    }
  });
}

function _eventResize(event, delta, revertFunc, jsEvent, ui, view) {
  clearTooltip(true);
  //if (debug) console.log("_eventResize", event, delta);
  doEventChanges(event, delta, jsEvent, function(ok, newEvent) {
    if (!ok) revertFunc();
    else {
      newEvent.enddate = new Date(newEvent.enddate.getTime() + delta.asMilliseconds());
      // No impact for CS, cause CS has no enddate!
      return newEvent;
    }
  });
}

function _eventDrop(event, delta, revertFunc, jsEvent, ui, view ) {
  clearTooltip(true);
  //if (debug) console.log("_eventDrop", event, delta);
  doEventChanges(event, delta, jsEvent, function(ok, newEvent) {
    if (!ok) revertFunc();
    else {
      // AllDay
      if (!event.start.hasTime()) {
        newEvent.startdate = new Date(event.start.format(DATEFORMAT_EN)).withoutTime();
        if (event.end==null) {  // Drop from time event to allDay-Event
          newEvent.enddate = new Date(newEvent.startdate.getTime());
        }
        else {
          newEvent.enddate = new Date(event.end.format(DATEFORMAT_EN)).withoutTime();
          newEvent.enddate.addDays(-1);
        }
      }
      else {
        newEvent.startdate = new Date(newEvent.startdate.getTime() + delta.asMilliseconds());
        newEvent.enddate = new Date(newEvent.enddate.getTime() + delta.asMilliseconds());
        if (newEvent.startdate.getTime()==newEvent.enddate.getTime())
          newEvent.enddate.setMinutes(newEvent.enddate.getMinutes()+90);

        // Add changes to csevents
        each (newEvent.csevents, function(k, a) {
          a.startdate = new Date (a.startdate.getTime() + delta.asMilliseconds());
        });
      }
      return newEvent;
    }
  });
}

function _select(start, end, jsEvent, view) {
  //debug = true;
  if (debug) console.log("_select", start, end, jsEvent, view);

  var myEvent = getCALEvent();
  myEvent.startdate = start.format(DATETIMEFORMAT_EN).toDateEn(true);
  myEvent.enddate = end.format(DATETIMEFORMAT_EN).toDateEn(true);
  // fullCalendar works with exclusive dates, CT not!
  if (!start.hasTime()) myEvent.enddate.addDays(-1);
  if (debug) console.log("_select_myEvent", myEvent);
  //editEvent(myEvent, view.name=="month");
  editEvent(myEvent, "month", myEvent.startdate, jsEvent);
  ChurchCalCalendar.call('unselect');
}

function exceptionExists(exceptions, except_date_start) {
  if (exceptions==null) return false;
  var res=false;
  each(exceptions, function(k,a) {
    var s, e;
    if (a.except_date_start instanceof(Date))
      s=a.except_date_start;
    else
      s=a.except_date_start.toDateEn(true);

    if (except_date_start instanceof(Date))
      e=except_date_start;
    else
      e=except_date_start.toDateEn(true);

    if (s.getTime()==e.getTime()) {
      res=true;
      return false;
    }
  });
  return res;
}

function _renderViewChurchResource(elem) {
  // Baue erst ein schönes Select zusammen
  //var originEvent=getEventFromEventSource(event);
  var arr=new Array();
  var sortkey=0;
  each(churchcore_sortMasterData(masterData.resourceTypes, "sortkey"), function(k,a) {
    arr.push({id:"", bezeichnung:'=== '+a.bezeichnung+' ==='});
    each(churchcore_sortMasterData(masterData.resources, "sortkey"), function(i,b) {
      if (b.resourcetype_id==a.id) {
        arr.push({id:b.id, bezeichnung:b.bezeichnung});
      }
    });
  });
  var minutes = getMinutesDuration();

  var form = new CC_Form();

  if (currentEvent.minpre==null) {
    currentEvent.minpre=0; currentEvent.minpost=0;
  }
  form.addSelect({label:_("book.in.advance"), cssid:"min_pre_new", sort:false, selected:currentEvent.minpre, data:minutes});
  form.addSelect({label:_("book.afterwards"), cssid:"min_post_new", sort:false, selected:currentEvent.minpost, data:minutes});
  form.addSelect({cssid:"ressource_new",  htmlclass:"resource", freeoption:true,
    label:_("choose.resource"), data:arr, sort:false, func:function(a) {
      var drin=false;
      each(currentEvent.bookings, function(k,b) { 
        if (b.resource_id==a.id && b.status_id!=99) drin=true; 
      })
      return !drin;
    }});
  //if (currentEvent.bookings==null && previousBookings!=null && previousBookings!=currentEvent.bookings)
  //  form.addButton({controlgroup:true, label:_("use.previous.bookings"), htmlclass:"use-previous-bookings"}); //240114-JT: Es kann zu Fehlern in der Mailkommu. führen.
 
  // $("#ressource_new").focus();

  if (currentEvent.bookings!=null) {
    form.addHtml('<legend>'+_("existing.bookings")+'</legend>');
    form.addHtml('<div class="w_ell"><table class="table table-condensed"><tr><th>'+_("resource")+
                 '<th>'+_("booking.before")+'<th>'+_("booking.after")+'<th>'+_("status")+'<th>');

    this.allBookings = cc_getAllBookings();
    this.datesIndex = cc_buildDates();
    
    //currentEvent.cc_buildDates(allBookings);
    //console.log("BOOKINGS DIREKT VOR TABELLENAUSGABE:",currentEvent.bookings);

    each(currentEvent.bookings, function(k,a) {
      conflicts="";
      if (a.status_id!=99){      
        form.addHtml('<tr><td>');
        if (masterData.resources[a.resource_id]==null)
          form.addHtml("=== "+_("resource.no.longer.exists")+" ===");
        else {
          form.addHtml(masterData.resources[a.resource_id].bezeichnung);
          form.addHtml('<td>');
          form.addSelect({type:"small", cssid:"min-pre-"+k, controlgroup:false, sort:false, selected:a.minpre, data:minutes});
          form.addHtml('<td>');
          form.addSelect({type:"small", cssid:"min-post-"+k, controlgroup:false, sort:false, selected:a.minpost, data:minutes});
          form.addHtml('<td>');

          var c=$.extend({}, currentEvent);
          c.startdate=new Date();
          c.enddate=new Date();
          c.startdate.setTime(currentEvent.startdate.getTime() - (a.minpre * 60 * 1000));
          c.enddate.setTime(currentEvent.enddate.getTime() + (a.minpost * 60 * 1000));
          c.id=a.id;   
          //if(c.copyevent) a.old_id = -1; // 240828-JT: a ist booking und nicht c.copyevent : 241103-JT: Problem sind dann aber noch die Seriensplits!
          var woID = a.id != null && !c.copyevent ? a.id : a.old_id;
          //var woID = a.id != null ? a.id : a.old_id;
         
          //console.log("_renderViewChurchResource_conflict_check",c, a.resource_id, a.old_id, woID);
          conflicts=currentEvent.cc_calcConflicts(c, a.resource_id, woID);
          //conflicts=calcConflictsCR(c, a.resource_id, allBookings[a.old_id]);
          //console.log("_renderViewChurchResource_calcConflictsCR",conflicts);
          if (conflicts!="") a.conflicts = conflicts; //240121-JT: Damit der Konflikt auch ausgegeben werden kann.     
          if(a.status_id!=99){
            if (conflicts!="") {
              //console.log("_renderViewChurchResource_conflicts", conflicts);
              a.status_id = 3; //220508-JT: Damit wird bei Konflikten direkt Abgesagt!
            }
            else {
              if (masterData.resources[a.resource_id].autoaccept_yn==1) 
                a.status_id = 2; 
             // else 
                //a.status_id = 1; //240220-JT: Das Bestätigen findet erst in der addSelect statt.
            }
          }

          form.addSelect({type:"medium", data:masterData.bookingStatus, cssid:"status-"+k, controlgroup:false, selected:a.status_id,
            func:function(s) {
              return (s.id==1 && masterData.resources[a.resource_id].autoaccept_yn==0 && (conflicts==""))
                  || user_access("administer bookings", a.resource_id)
                  || s.id==a.status_id;
            }
          });
        }

        form.addHtml('<td>');
        if (a.status_id!=99)
          form.addImage({src:"trashbox.ico", htmlclass:"delete-booking", link:true, width:20, data:[{name:"id", value:k}]});

        //240901-JT: Neu um auch bei den Bookings die Ausnahmen zu ermöglichen, wenn Parallelbelegungen vorhanden. 
        // Hier soll dann eine andere Ressource ermöglicht werden.
        // DoTo: Es muss noch weiter ausprogrammiert werden.
        //var authexceptions=(this.options.authexceptions==null?true:this.options.authexceptions);       
        if ((currentEvent.repeat_id>0) && (conflicts!="")) {
          form.addHtml('<tr><td colspan="4">');
          form.addHtml('<div id="repeats_bookings_exceptions">');
          form.addHtml('<div class="control-group"><label class="control-label">' + _("exceptions") + '</label>');
          form.addHtml('<div class="controls">');
          //console.log("Repeat_allBookings_ID",a.id);

          if (a.exceptions != null) {
            each(churchcore_sortData(a.exceptions, "except_date_start"),
              function(i, exception) {
                  if (exception != null) {
                      form.addHtml(
                          '<span class="label label-important">'
                          + exception.except_date_start
                              .toDateEn(false)
                              .toStringDe(false)
                          + '</span> &nbsp;'
                      );
                  }
              }
            );
          }
          /*20261105-JT: 
          if (currentEvent.bookings.exceptions!=null) {
            each(churchcore_sortData(currentEvent.bookings.exceptions, "except_date_start"), function(i,b) {

                form.addHtml('<span class="label label-default" title="id:'+b.id+'">');
                if (b.except_date_end!=b.except_date_start) {
                  form.addHtml(b.except_date_start.toDateEn().toStringDe()+"-"+b.except_date_end.toDateEn().toStringDe()+"&nbsp;");
                }
                else
                  form.addHtml(b.except_date_start.toDateEn().toStringDe()+"&nbsp;");
                form.addHtml(form_renderImage({src:"trashbox.png",width:16, label:_("delete.manual.exception"), cssid:"delBookingException"+b.id}));
                form.addHtml('</span>');
              
            })
          }*/

          /*
          if (allBookings[a.id].exceptions!=null) {
            each(churchcore_sortData(allBookings[a.id].exceptions, "exception_start_date"), function(k,b) {
              each(churchcore_sortData(currentEvent.exceptions, "except_date_start"), function(i,c) {
                if(b.exception_start_date!=c.exception_start_date){  //240914-JT: Damit nur die Booking-Exceptions angezeigt werden!
                  form.addHtml('<span class="label label-default" title="id:'+b.id+'">');
                  if (b.except_date_end!=b.except_date_start) {
                    form.addHtml(b.except_date_start.toDateEn().toStringDe()+"-"+b.except_date_end.toDateEn().toStringDe()+"&nbsp;");
                  }
                  else
                    form.addHtml(b.except_date_start.toDateEn().toStringDe()+"&nbsp;");
                  form.addHtml(form_renderImage({src:"trashbox.png",width:16, label:_("delete.manual.exception"), cssid:"delBookingException"+b.id}));
                  form.addHtml('</span>');
                }
              })
            });
          }
            */
          /*
          // die Termin-Ausnahmen brauchen wir nicht noch einmal aufführen.
          if (currentEvent.exceptions!=null) {
            var arr=new Array();
            each(churchcore_sortData(currentEvent.exceptions, "except_date_start"), function(i,b) {
            //each(churchcore_sortData(allBookings[a.id].exceptions, "except_date_start"), function(i,b) {
              arr.push(b.except_date_start.toDateEn(false).toStringDe(false)); 
            });
            if (arr.length>0) {
              each(arr, function(i,b) {
                form.addHtml('<span class="label label-important">'+b+'</span> &nbsp;');
              });
            }
          }
          */

          //form.addImage({src:"plus.png", cssid:"addBookingException", htmlclass:"addBookingException", width:20, link:true});
          
          form.addImage({src:"plus.png", cssid:"add-booking-exception", link:true, width:20, data:[{name:"id", value:k}]});
          form.addHtml('<div id="dp_booking_exception" style="position:absolute;background:#e7eef4;z-index:8011" ></div>');
          
          //form.addHtml('<div id="dp_addbookingsexception" style="position:absolute;background:#e7eef4;z-index:8001;"/></div></div>');
          form.addHtml('</div></div></div>');
        }
          
        if (a.note || a.location) {
          form.addHtml('<tr><td colspan="5"><div class="alert">');
          if (a.location!="") form.addHtml('<i>'+_("note")+': '+a.location+'</i>&nbsp;<br/>');
          if (a.note!="") form.addHtml('<small><i>'+a.note+'</i></small><br/>');
          form.addHtml('</div>');
        }

        if (conflicts!=="") form.addHtml('<tr><td colspan="5"><div class="alert alert-error"><b>Keine Speicherung in "'+masterData.resources[a.resource_id].bezeichnung+'"!</b> Erst muss dieser Konflikt behoben werden: '+conflicts+"</div>");//ToDo: Language
        //}
        //else if (user_access("view churchresource")) {
        //  form.addHtml('<tr><td colspan="5">');
        //  form.addImage({src:"loading.gif"});
        //}
      }
    });
    form.addHtml('</table></div>');
  }

  elem.find("#cal_content").html(form.render(null, "horizontal"));

    elem.find("select.resource").change(function() {
    var resource_id = parseInt($(this).val(), 10);
    if (isNaN(resource_id) || resource_id <= 0) return;
    // bookings muss ein Object sein, da neue Buchungen
    // mit negativen IDs angelegt werden.
    if (currentEvent.bookings == null) currentEvent.bookings = {};
    else if (Array.isArray(currentEvent.bookings)) {
      var bookingObject = {};
      Object.keys(currentEvent.bookings).forEach(function(k) {
        bookingObject[k] = currentEvent.bookings[k];
      });
      currentEvent.bookings = bookingObject;
    }
    currentEvent.minpre = parseInt(elem.find("#min_pre_new").val(), 10) || 0;
    currentEvent.minpost = parseInt(elem.find("#min_post_new").val(), 10) || 0;
    var status_id = masterData.resources[resource_id].autoaccept_yn == 1 ? 2 : 1;
    newbookingid--;
    currentEvent.bookings[newbookingid] = {
      id: newbookingid,
      resource_id: resource_id,
      minpre: currentEvent.minpre,
      minpost: currentEvent.minpost,
      status_id: status_id
    };
    //console.log("ChurchResource Buchung angelegt:",currentEvent.bookings);
    _renderViewChurchResource(elem);
  });
  //elem.find("select").change(function() {
  elem.find("select:not(.resource)").change(function() {
    if ($(this).attr("id").indexOf("min-pre-")==0) {
      currentEvent.bookings[$(this).attr("id").substr(8,99)].minpre=$(this).val();
      _renderEditEventContent(elem);
    }
    else if ($(this).attr("id").indexOf("min-post-")==0) {
      currentEvent.bookings[$(this).attr("id").substr(9,99)].minpost=$(this).val();
      _renderEditEventContent(elem);
    }
    else if ($(this).attr("id").indexOf("status-")==0) {
      currentEvent.bookings[$(this).attr("id").substr(7,99)].status_id=$(this).val();
      _renderEditEventContent(elem);
    }
  });
  elem.find("input.use-previous-bookings").click(function() {
    currentEvent.bookings=previousBookings;
    each(currentEvent.bookings, function(k,a) {
      if (masterData.resources[a.resource_id].autoaccept_yn == 0) a.status_id = 1;
    });
    _renderEditEventContent(elem);
  });
  elem.find("a.delete-booking").click(function() {
    // Is booking created but not saved (fresh), then I can delete it.
    if (currentEvent.bookings[$(this).attr("data-id")].id<0){
      delete currentEvent.bookings[$(this).attr("data-id")];}
    else {
      if (currentEvent.bookings[$(this).attr("data-id")].status_id<99) {
        var _delBookingID = currentEvent.bookings[$(this).attr("data-id")].id;
        //console.log("Del", currentEvent);      
        each(currentEvent.bookings, function(k,a) {
          if (a.id == _delBookingID) a.status_id = 99;
        });
        //delete currentEvent.bookings[$(this).attr("data-id")]; //231110-JT: Hier ist nicht zu löschen, sondern Status zu setzen.
      }
      else {
        //currentEvent.bookings[$(this).attr("data-id")].status_id=99;
      }
    }
    _renderEditEventContent(elem);
    return false;
  });
  elem.find("a.add-booking-exception").click(function() {
      var bookingId = $(this).attr("data-id");
      var booking = currentEvent.bookings[bookingId];
      form_implantDatePicker('dp_booking_exception',currentEvent.startdate,function(dateText) {
              currentEvent.addBookingsException(booking,dateText.toDateDe());
              _renderEditEventContent(elem);
          },
          function(chose) {
              var select = false;
              // Nur echte Termine der Serie duerfen
              // Ressourcen-Ausnahmen werden.
              each(churchcore_getAllDatesWithRepeats(currentEvent),function(k, ds) {
                      if (ds.startdate.withoutTime().getTime() == chose.withoutTime().getTime()) {
                          select = true;
                          return false;
                      }
                  }
              );
              // Bereits vorhandene Ressourcen-Ausnahme
              // nicht erneut auswählbar machen.
              if (select && exceptionExists(booking.exceptions,chose)) select = false;
              return [select];
          }
      );
      return false;
  });

  elem.find("#addBookingException").click(function() {  

    //if (!t.options.beforeChange()) t.render();
    //else {
    //form_getDatesInToObject(currentEvent);
    curBookingsID = currentEvent.bookings[$(this).attr("data-id")].id;
    //console.log("#addBookingException",curBookingsID, currentEvent.startdate); 
    //console.log("#addBookingException", currentEvent.startdate); 
    
    //form_implantDatePicker('dp_addbookingsexception', currentEvent.startdate, function(dateText) {  dp_addexception dp_month
    form_implantDatePicker('dp_addbookingsexception', currentEvent.startdate, function(dateText) {
      //form_getDatesInToObject(currentEvent);
      //console.log("Events_addBookingException",curBookingsID);
      currentEvent.addBookingsException(allBookings[curBookingsID],dateText.toDateDe());
      //_renderViewChurchResource(elem);
      //_renderEditEventContent(elem);
      }, function(chose) {
      var select=false;
      each(churchcore_getAllDatesWithRepeats(currentEvent), function(a,ds) {
        if ((ds.startdate.toStringEn(false).toDateEn(false).getTime()==chose.getTime()))
          select=true;
      });
      return [select];
      });
    //}
    _renderEditEventContent(elem);
    return false;
  });

  elem.find("a.delBookingException").click(function() {
    var exc=currentEvent.exceptions[$(this).attr("id").substr(12,99)];
    //console.log("delBookingException",exc);
    //delete currentEvent.exceptions[exc.id];
    //t.render();

    _renderEditEventContent(elem);
    return false;
  });
}

function _renderInternVisible(elem, currentEvent) {
  var txt="";
  if ((masterData.category[currentEvent.category_id]!=null) &&
     (masterData.category[currentEvent.category_id].oeffentlich_yn==1)) {
    txt=txt+form_renderCheckbox({
      checked:(currentEvent.intern_yn!=null && currentEvent.intern_yn==1?true:false),
      label:" "+_("only.intern.visible"),
      controlgroup:true,
      controlgroup_class:"",
      cssid:"inputIntern"
    });
  }
  $("#internVisible").html(txt);
}

function _renderEditEventContent(elem) {
  var rows = new Array();
  if (currentEvent.view=="view-main") {

    rows.push('<form class="form-horizontal">');

    var e_summe=new Array();
    var e=new Array();
    e.push({id:-1, bezeichnung:"=== "+_("church.calendar")+" ==="});
    each(churchcore_sortMasterData(masterData.category), function(k,a) {
      if ((a.oeffentlich_yn==1) && (categoryEditable(a.id)) &&
           (!masterData.category[a.id].ical_source_url)) e.push(a);
    });
    if (e.length>1) e_summe=e_summe.concat(e);

    var e=new Array();
    e.push({id:-1, bezeichnung:"=== "+_("group.calendar")+" ==="});
    each(churchcore_sortMasterData(masterData.category), function(k,a) {
      if ((a.oeffentlich_yn==0) && (a.privat_yn==0) && (categoryEditable(a.id))) e.push(a);
    });
    if (e.length>1) e_summe=e_summe.concat(e);

    if (currentEvent.csevents==null) {
      var e=new Array();
      e.push({id:-1, bezeichnung:"=== "+_("personal.calendar")+" ==="});
      each(churchcore_sortMasterData(masterData.category), function(k,a) {
        if ((a.privat_yn==1) && (categoryEditable(a.id)) &&
            (!masterData.category[a.id].ical_source_url)) e.push(a);
      });
      if (e.length>1) e_summe=e_summe.concat(e);
    }

    rows.push(form_renderSelect({
      //data:masterData.category,
      data:e_summe,
      sort:false,
      cssid:"inputCategory",
      selected:currentEvent.category_id,
      label:_("calendar")
    }));

    rows.push(form_renderInput({
      value:currentEvent.bezeichnung,
      cssid:"inputBezeichnung",
      label:_("caption")
    }));

    rows.push(form_renderInput({
      value:currentEvent.ort,
      cssid:"inputOrt",
      label:_("note"),
      placeholder:""
    }));
    rows.push('<div id="internVisible"></div>');
    rows.push('<div id="dates"></div>');
    rows.push('<div id="wiederholungen"></div>');

    rows.push(form_renderTextarea({
      data:currentEvent.notizen,
      label:_("more.information"),
      cssid:"inputNote",
      rows:2,
      cols:100
    }));
    rows.push(form_renderInput({
      value:currentEvent.link,
      label:"Link",
      cssid:"inputLink"
    }));
    //if (user_access("assistance mode") && (currentEvent.modified_pid==null || currentEvent.modified_pid == masterData.user_pid)) { //240406-JT:
    //damit im Nachgang durch den Assist auch noch einmal ein Termin auf eine andere Person übertragen werden kann.
    if (user_access("assistance mode") ) { 
      rows.push(form_renderInput({
        cssid:"assistance_user",
        label:_("by.order.of")
      }));
    }

    rows.push('</form>');

    if (currentEvent.id!=null) {
      rows.push('<p align="right"><small>');
      rows.push(' #'+currentEvent.id);
      if (currentEvent.modified_name!=null) rows.push(' - ' + _("created.by") + ' ' + currentEvent.modified_name);
      if (currentEvent.modified_date!=null) rows.push(' ' + _("on.the") + ' ' + currentEvent.modified_date.toDateEn(true).toStringDe(true)+"&nbsp;");
      rows.push("</small>");
    }
    //rows.push('<br/><br/>'); //240113-JT: Unnötig, warum hier zwei Umbrüche sein sollen!

    elem.find("#cal_content").html(rows.join(""));

    // _renderInternVisible(elem, currentEvent); //240113-JT: Herausgenommen da nicht sinnvoll.

    var firstChangeWarning = false;
    // Check if there are confirmed bookings if no autoaccept resource
    each(currentEvent.bookings, function(k,a) {
      if (masterData.resources[a.resource_id].autoaccept_yn == 0 && a.status_id == 2) {
        firstChangeWarning = true;
      }
    });
    $("#dates").renderCCEvent({
      event: currentEvent,
      beforeChange: function() {
        if (firstChangeWarning) {
          var txt=_("resource.on.unconfirmed.when.edit");
          $.confirm(txt,{
            title: _('request'),
            callEvent:function(){
              firstChangeWarning = false;
              each(currentEvent.bookings, function(k,a) {
                if (masterData.resources[a.resource_id].autoaccept_yn == 0) {
                  $("#dates").renderCCEvent("getCCEvent").bookings[k].status_id = 1;
                  currentEvent.bookings[k].status_id = 1;
                }
              });
            },
            cancelEvent:function(){
            //$.alert('Canceled')
            },
            confirmButton: _('yes'),cancelButton: _('no')
          })            
        }
        else return true;
      }
    });

    form_autocompletePersonSelect("#assistance_user", false, function(divid, ui) {
      $("#assistance_user").val(ui.item.label);
      $("#assistance_user").attr("disabled", true);
      currentEvent.modified_pid = ui.item.value;
      currentEvent.modified_name = ui.item.label;
      $("#assistance_user").attr("data-id", ui.item.value);
      $("#assistance_user").attr("data-name", ui.item.label);
      return false;
    });


    $("#inputBezeichnung").focus();

    elem.find("#inputCategory").change(function() {
      calWrite({func:"saveSetting", sub:"category_id", val:$(this).val()});
      masterData.settings.category_id=$(this).val();
      currentEvent.category_id=$(this).val();
      //_renderInternVisible(elem, currentEvent);  //240113-JT: Herausgenommen da nicht sinnvoll.
      _renderEditEventNavi(elem);
    });
  }
  else if (currentEvent.view=="view-invite") {
    _renderViewInvite(elem);
  }
  else if (currentEvent.view=="view-churchresource") {
    _renderViewChurchResource(elem);
  }
  else if (currentEvent.view=="view-churchservice") {
    _renderViewChurchService(elem);
  }
}

function _renderViewInvite(elem) {
  var rows = new Array();
  rows.push('<div id="meeting-request">'+form_renderImage({src:"loading.gif"})+'</div>');
  elem.find("#cal_content").html(rows.join(""));
  calRead({func:"getAllowedPeopleForCalender", category_id:currentEvent.category_id}, function(ok, data) {
    var form = new CC_Form();
    var invitable=false;
    if (data.length==0)
      form.addHtml('<p>'+_("no.people.or.group.assigned.to.calendar"));
    else {
      var dt = new Date();
      if (currentEvent.startdate<dt) {
        form.addHtml('<div class="alert alert-error">'+_("event.in.past.no.emails.sent")+'</div>');
      }

      form.addHtml('<div class="person-selector"></div>');
      form.addHtml('<div style="height:360px;overflow-y:auto">');
      form.addHtml('<table class="table table-condensed">');
      function _addPerson(p) {
        var mr=null;
        if (currentEvent.meetingRequest!=null)
          mr=currentEvent.meetingRequest[p.id];
        form.addHtml('<tr data-id="'+p.id+'"><td>');
        if (p.email!="" && (mr==null || mr.invite))
          form.addCheckbox({htmlclass:"cb-person", checked:(mr!=null&&mr.invite), controlgroup:false,
              data:[{name:"id", value:p.id}]});
        form.addHtml('<td>'+form_renderPersonImage(p.imageurl, 40));
        form.addHtml('<td>'+p.vorname+" "+p.name);
        form.addHtml('<td><span class="status">');
        if (p.email=="")
          form.addHtml('<i>'+_("email.unknown"));
        else {
          if (mr!=null) {
            if (mr.invite)
              form.addHtml(_("person.will.be.invited"));
            else if (mr.response_date==null)
              form.addImage({src:"question.png",width:24, label:_("no.reply.yet")+"!"});
            else if (mr.zugesagt_yn==null)
              form.addImage({src:"check-64_sw.png",width:24, label:_("confirmed.under.reserve")});
            else if (mr.zugesagt_yn==1)
              form.addImage({src:"check-64.png",width:24, label:_("confirmed")});
            else if (mr.zugesagt_yn==0)
              form.addImage({src:"delete_2.png",width:24, label:_("declined")});
          }
          else {
            form.addHtml(_("person.is.not.invited"));
            invitable=true;
          }
        }
        form.addHtml('</span>');
      }
      each(data, function(k,a) {
        if (a.type=="gruppe") {
          form.addHtml('<tr><td colspan=4><h4>'+a.bezeichnung+'</h4>');
          each(a.data, function(i,p) {
            _addPerson(p);
          });
        }
      });
      form.addHtml('<tr><td colspan=4><h4>Personen</h4>');
      each(data, function(k,a) {
        if (a.type=="person") {
          _addPerson(a.data);
        }
      });
      form.addHtml('</table></div>');
    }

    elem.find("#meeting-request").html(form.render());
    if (invitable) {
      form = new CC_Form();
      form.addHtml('<p><span class="pull-right">');
      form.addButton({label:_("select.all"), htmlclass:"select-all"});
      form.addHtml("&nbsp; ")
      form.addButton({label:_("deselect.all"), htmlclass:"deselect-all"});
      form.addHtml('</span><i>'+_("select.person.for.request")+'</i><br>');
      if (currentEvent.repeat_id!=0) form.addHtml('<small>'+_("recurring.event.only.first.date.requested")+'</small>');
        // if (currentEvent.repeat_id!=0) form.addHtml('<small>Bei Wiederholungsterminen wird nur der erste Termin angefragt!</small>');
      form.addHtml('&nbsp;</p>');
      $('div.person-selector').html(form.render());
    }
    myelem=elem;
    elem.find("input.select-all").click(function() {
      elem.find("input.checkbox").each(function() {
        $(this).prop("checked",true);
        $(this).trigger("change");
      });
    });
    elem.find("input.deselect-all").click(function() {
      elem.find("input.checkbox").each(function() {
        $(this).prop("checked", false);
        $(this).trigger("change");
      });
    });
    elem.find("input.cb-person").change(function() {
      var id=$(this).attr("data-id");
      var checked=$(this).prop("checked");
      if (checked) {
        elem.find("tr[data-id="+id+"]").find("span.status").html(" - "+_("person.will.be.invited"));
        if (currentEvent.meetingRequest==null) currentEvent.meetingRequest=new Object();
        if (currentEvent.meetingRequest[id]==null)
          currentEvent.meetingRequest[id]=new Object();
        currentEvent.meetingRequest[id].invite=true;
      }
      else {
        elem.find("tr[data-id="+id+"]").find("span.status").html(" - "+_("person.is.not.invited"));
        if (currentEvent.meetingRequest[id]!=null)
          delete currentEvent.meetingRequest[id];
      }
    });
  });
}


/**
 * Renders the ChurchService pane in edit/create event
 * @param {[type]} elem
 */
function _renderViewChurchService(elem) {
  if (masterData.eventTemplate==null) {
    calRead({func:"getEventTemplates"}, function(ok, data) {
      if (!ok) 
      $.alert(_("template.load.error")+" "+data,{title: _('error'), confirmButton: _('close')});
      else {
        masterData.eventTemplate=data;
        if (masterData.eventTemplate==null) masterData.eventTemplate=new Object();
        _renderEditEventContent(elem);
      }
    }, null, null, "churchservice");
  }
  else {
    var rows = new Array();
    rows.push(form_renderCaption({text:'<p>'+_("here.create.x.events.for.services.choose.template", masterData.churchservice_name)}));
    //rows.push(form_renderCaption({text:'<p>Hier können für <i>'+masterData.churchservice_name+'</i>'
    //           +' Events angelegt und aufgerufen werden. Um Dienste anzugelegen bitte '
    //           +' eine entsprechende Vorlage auswählen. '}));
    if (currentEvent.copyevent && !currentEvent.isSeries()) {
      var form = new CC_Form(masterData.churchservice_name+' '+_("copy.or.use.template"));
      form.addCheckbox({label:_("copy.all.events.and.service.requests"), //"Alle Events und Dienstanfragen mit kopieren",
        checked:currentEvent.copychurchservice, cssid:"copychurchservice"}  );
      rows.push(form.render(null, "horizontal"));
    }
    rows.push('<div class="well">');
    rows.push('<table class="table-condensed table">');
    rows.push('<tr><th width="115px">'+_("event.date")+'<th>'+_("event.template")+'<th>');
    var isOneNew = false; moreThenOne = false;
    each(churchcore_getAllDatesWithRepeats(currentEvent), function(a,ds) {
      if (a>0) moreThenOne=true;
      rows.push('<tr data-id="'+a+'" data-date="'+ds.startdate.toStringEn(true)+'"><td>' + ds.startdate.toStringDe(true));
      var csEvent=null;
      var id = getCSEventId(currentEvent, ds.startdate);
      if (id==null) isOneNew=true;
      else csEvent = currentEvent.csevents[id];
      rows.push('<td>');
      rows.push(form_renderSelect({cssid:"eventTemplate"+a, htmlclass:"event-template", freeoption:true,
                                    controlgroup:false, type:"medium", disabled:(id!=null && id>=0),
                                    selected:(csEvent!=null?csEvent.eventTemplate:null), data:masterData.eventTemplate}));
      rows.push('<td>');
      if (id!=null && id>=0) rows.push('<a class="btn btn-small" href="?q=churchservice&id='+csEvent.id+'">'+_("call.event")+'</a>');
      rows.push('<span class="event-hint"></span>');
    });
    rows.push('</table>');
    rows.push('</div>');
    elem.find("#cal_content").html(rows.join(""));

    function _refreshCSInfo() {
      elem.find("select.event-template").each(function() {
        var startdate = $(this).parents("tr").attr("data-date").toDateEn();
        var csEventId = getCSEventId(currentEvent, startdate);
        if (csEventId==null || csEventId<0) {
          if ($(this).val()!="") {
            $(this).parents("tr").find(".event-hint").html('<i>'+_("event.will.be.created")+'</i>');
            if (csEventId!=null) currentEvent.csevents[csEventId].eventTemplate = $(this).val();
            else addCSEvent(currentEvent, {startdate: startdate, eventTemplate: $(this).val()});
          }
          else {
            $(this).parents("tr").find(".event-hint").html('');
            if (csEventId!=null) delete currentEvent.csevents[csEventId];
          }
        }
      });
    }
    _refreshCSInfo();

    elem.find("#copychurchservice").change(function() {
      currentEvent.copychurchservice=$(this).prop("checked");
      if (currentEvent.copychurchservice) {
        elem.find("select.event-template").val("");
        currentEvent.eventTemplate=null;
      }
      _refreshCSInfo();
    });
    var firstOne=true;
    elem.find("select.event-template").change(function() {
      // No copy anymore
      elem.find("#copychurchservice").prop("checked", false);
      currentEvent.copychurchservice=false;
      var id = $(this).parents("tr").attr("data-id");
      if (isOneNew && moreThenOne && (id==0 || firstOne)) {
        var newVal = $(this).val();
        $.confirm(_("apply.this.template.on.all.events"),{
          title: _('request'),
          callEvent:function(){
            firstOne=false;
            elem.find("select.event-template").each(function() {
              if ($(this).prop("disabled")==false) $(this).val(newVal);
            });
            _refreshCSInfo();
          },
          cancelEvent:function(){
          //$.alert('Canceled')
          },
          confirmButton: _('yes'),cancelButton: _('no')
        })
      }
      _refreshCSInfo();
    });
  }
}

function _renderEditEventNavi(elem) {
  var navi = new CC_Navi();
  navi.addEntry(currentEvent.view=="view-main","view-main",_("category"));
  if ((masterData.category[currentEvent.category_id].oeffentlich_yn==0)
        && (masterData.category[currentEvent.category_id].privat_yn==0))
    navi.addEntry(currentEvent.view=="view-invite","view-invite",_("meeting.request"));
//  if (masterData.auth["create bookings"] || masterData.auth["administer bookings"]) //231101-JT:Recht auf View Ressource reicht.
  if (masterData.auth["view churchresource"] || masterData.auth["administer bookings"])
    navi.addEntry(currentEvent.view=="view-churchresource","view-churchresource",masterData.churchresource_name);
  if ((masterData.category[currentEvent.category_id].privat_yn==0) 
  //      && (masterData.auth["view churchservice"]) //220501-JT: Es sollen nur die Event-Erstell-Berechtigte auch das Recht haben.
        && (user_access("edit churchservice")))
    navi.addEntry(currentEvent.view=="view-churchservice","view-churchservice",masterData.churchservice_name);
    
  navi.renderDiv("cal_menu", false);

  elem.find("ul.nav a").click(function() {
    if (currentEvent.view == "view-main") {
      var dateEvent = $("#dates").renderCCEvent("getCCEvent");
      if (dateEvent != null) {
        // currentEvent NICHT ersetzen!
        // Dadurch bleiben u.a. bookings erhalten.
        if (dateEvent.startdate != null) currentEvent.startdate = new Date(dateEvent.startdate.getTime());
        if (dateEvent.enddate != null) currentEvent.enddate = new Date(dateEvent.enddate.getTime());
        //currentEvent.allDay = dateEvent.allDay === true;
        currentEvent.repeat_id = dateEvent.repeat_id != null ? dateEvent.repeat_id : 0;
        if (dateEvent.repeat_until != null) currentEvent.repeat_until = new Date(dateEvent.repeat_until.getTime());
        else delete currentEvent.repeat_until;
        currentEvent.repeat_frequence = dateEvent.repeat_frequence;
        currentEvent.repeat_option_id = dateEvent.repeat_option_id;
        currentEvent.additions = dateEvent.additions;
        currentEvent.exceptions = dateEvent.exceptions;
        getCalEditFields(currentEvent);
      }
    }
    currentEvent.view = $(this).attr("id");
    _renderEditEventNavi(elem);
    _renderEditEventContent(elem);
    return false;
  });
}

function getCalEditFields(o) {
  if (o == null) {
    console.error("getCalEditFields: Event fehlt");
    return null;
  }
  form_getDatesInToObject(o);
  o.bezeichnung = $("#inputBezeichnung").val() || "";
  o.ort = $("#inputOrt").val() || "";
  o.intern_yn = $("#inputIntern").prop("checked") ? 1 : 0;
  o.notizen = $("#inputNote").val() || "";
  o.link = $("#inputLink").val() || "";
  var categoryId = $("#inputCategory").val();
  if (categoryId == null || categoryId === "" || categoryId == -1) categoryId = currentEvent != null ? currentEvent.category_id : null;
  if (categoryId == null || categoryId === "" || categoryId == -1) categoryId = masterData.settings.category_id;
  if (categoryId != null && categoryId !== "") o.category_id = parseInt(categoryId, 10);
  if ($("#assistance_user").attr("data-id") != null) {
    o.modified_pid = $("#assistance_user").attr("data-id");
    o.modified_name = $("#assistance_user").attr("data-name");
  }
  return o;
}


function renderEditEvent(myEvent, origEvent, isSeries, editSeries, currentDate, removeSingleOccurrence, func) {
  //calendar=$('#calendar');
  //console.log("renderEditEvent", myEvent, origEvent, isSeries, editSeries, func); 
  currentEvent = myEvent;
	currentEvent.view="view-main";
  if (currentEvent.bookings!=null) previousBookings=$.extend({}, currentEvent.bookings);
  if (currentEvent.enddate==null) {
    currentEvent.enddate=new Date(currentEvent.startdate);
    // Wenn es kein Ganztagstermin ist, dann setze Ende 1h rauf
    if (currentEvent.startdate.getHours()>0)
      currentEvent.enddate.setHours(currentEvent.startdate.getHours()+1);
  }
  if (currentEvent.bezeichnung==null) currentEvent.bezeichnung="";
  if (currentEvent.category_id==null) currentEvent.category_id=masterData.settings.category_id;
  if (!categoryEditable(currentEvent.category_id)) {
    each(masterData.category, function(k,a) {
      if (categoryEditable(k)) {
        currentEvent.category_id=k;
        return false;
      }
    });
  }
  if (currentEvent.category_id==null) {
    if (masterData["edit category"]!=null) {
      $.alert(_("create.a.date.create.calendar.first"),{title: _('error'), confirmButton: _('close')});
      editCategory(null, 0);
    }
    return null;
  }
  var rows = new Array();

  rows.push('<div id="cal_menu"><br/></div>');
  rows.push('<div id="cal_content"></div>');

  var desc = _("appointment");
  if (isSeries) {
    if (editSeries) desc = _("series"); else desc = _("single.appointment");
  }

  var elem=form_showDialog((currentEvent.id==null?_("create.new.x",desc):desc+' '+_("edit.")), rows.join(""), 560, 660, {
    [_("save")]: function() {
      if (currentEvent.bookings!=null) previousBookings=$.extend({}, currentEvent.bookings);

      if (currentEvent.view == "view-main") {
        var previousEvent = currentEvent;
        var dateEvent = $("#dates").renderCCEvent("getCCEvent");
        if (dateEvent == null) {
          console.error("Das Datums-Widget liefert kein Ereignis");
          return;
        }
        /*
        * Vollständiges bisheriges CCEvent klonen.
        * Danach ausschließlich die Datumswerte
        * aus dem Widget übernehmen.
        */
        currentEvent = previousEvent.clone();
        if (dateEvent.startdate != null) currentEvent.startdate = new Date(dateEvent.startdate.getTime());
        if (dateEvent.enddate != null) currentEvent.enddate = new Date(dateEvent.enddate.getTime());
        // Ganztagsstatus aus renderCCEvent übernehmen
        //currentEvent.allDay = dateEvent.allDay === true;
        currentEvent.repeat_id = dateEvent.repeat_id != null ? dateEvent.repeat_id : 0;
        if (dateEvent.repeat_until != null) {
          currentEvent.repeat_until = new Date(dateEvent.repeat_until.getTime());
        }
        else delete currentEvent.repeat_until;
        currentEvent.repeat_frequence = dateEvent.repeat_frequence;
        currentEvent.repeat_option_id = dateEvent.repeat_option_id;
        currentEvent.additions = dateEvent.additions;
        currentEvent.exceptions = dateEvent.exceptions;
        currentEvent.name = "Event";
        currentEvent.saveSuccess = saveCalSuccess;
        currentEvent.saveSplitSuccess = saveSplitCalSuccess;
        getCalEditFields(currentEvent);
        //console.log("Vollständiges Event nach Formular",currentEvent);
      }
      var res = form_validateEventDate(currentEvent);
      if (res) {
        $.alert(res,{title: _('error'), confirmButton: _('close')});
        return;
      }
      if ($("#assistance_user").val()!=null && $("#assistance_user").val()!="") {
        if ($("#assistance_user").attr("disabled")==null) {
          if (user_access("create person")) {
            var txt=_("person.not.found.prompt.creation",$("#assistance_user").val());
            $.confirm(txt,{
              title: _('delete'),
              callEvent:function(){
                form_renderCreatePerson($("#assistance_user").val(), function(personId, personName) {
                  currentEvent.modified_pid=personId;
                  currentEvent.modified_name=personName;
                  $("#assistance_user").val(currentEvent.modified_name);
                  $("#assistance_user").prop("disabled", true);
                });
              },
              cancelEvent:function(){
              //$.alert('Canceled')
              },
              confirmButton: _('yes'),cancelButton: _('no')
            })
          }
          else
            $.alert(_("person.x.not.found",+$("#assistance_user").val()),{title: _('conflicts'), confirmButton: _('close')})
          return null;
        }
      }

      // Check if there are CSEvents to delete
      each(currentEvent.csevents, function(k, a) { a.mark=false; });
      each(churchcore_getAllDatesWithRepeats(currentEvent), function(a, ds) {
        var id = getCSEventId(currentEvent, ds.startdate, true);
        if (id!=null) {
          currentEvent.csevents[id].mark = true;
          currentEvent.csevents[id].startdate = ds.startdate;
        }
      });
      each(currentEvent.csevents, function(k, a) {
        if (!a.mark) a.action = "delete";
      });
      currentEvent.informCreator = $("#inform_creator").prop("checked");
      currentEvent.informMe = $("#inform_me").prop("checked");
      oldStartdate = new Date(currentEvent.startdate.getTime());
      oldEnddate = new Date(currentEvent.enddate.getTime());
      oldTitle = currentEvent.bezeichnung;
      
      var myEvent =  currentEvent.clone();
      myEvent.saveSuccess = saveCalSuccess;
      myEvent.saveSplitSuccess = saveSplitCalSuccess;
      delete myEvent.view;
      delete myEvent.minpre;
      delete myEvent.minpost;
      //console.log("Event vor dem Speichern", myEvent);

      if (myEvent.category_id == null || myEvent.category_id === "" || isNaN(parseInt(myEvent.category_id,10))) {
        console.error("Speichern abgebrochen: category_id fehlt", myEvent);
        $.alert("Es wurde kein Kalender ausgewählt.",{title: _("error"),confirmButton: _("close")});
        return;
      }
      if (myEvent.bezeichnung == null || myEvent.bezeichnung.trim() === "") {
        $.alert("Bitte eine Bezeichnung für den Termin eingeben.",{title: _("error"),confirmButton: _("close")});
        return;
      }
      myEvent.category_id = parseInt(myEvent.category_id,10);
      myEvent.name = "Event";
      myEvent.saveSuccess = saveCalSuccess;
      myEvent.saveSplitSuccess = saveSplitCalSuccess;
      //console.log("Event vor func-Aufruf", myEvent);

      func(myEvent, function(ok) {
        if (ok) {
          //const currentUrl = window.location.href;
          elem.dialog("close");
        }
      });
      
    }
  });
  window.setTimeout(function() {
    elem.find("#inputBezeichnung").focus()
  }, 100);
 
  // Make title bar icons
  if (myEvent.id != null) {
    var txt = "";
    if (myEvent.startdate.getTime() > new Date().getTime()
            || form_getReminder("event", myEvent.id)!=null) {
        txt = txt + form_renderReminder("event", myEvent.id) + " &nbsp;";
      }
    txt = txt + form_renderImage({link: true, htmlclass: "copy", src: "copy.png", width: 20}) + " &nbsp;";
    $("div.ui-dialog-titlebar").append('<div class="ui-dialog-title" style="float:right">' + txt + '</div>');
    $("a.copy").click(function() {
      elem.dialog("close");
      window.setTimeout(function() {
        copyEvent(origEvent, origEvent.startdate)
      }, 500);
      return false;
    });
    $("a.reminder").click(function() {
        elem.dialog("close");
      form_editReminder($(this), origEvent.startdate);
      return false;
    });
  }

  _renderEditEventContent(elem);

  if (isSeries && !editSeries && typeof removeSingleOccurrence === "function") {
    elem.dialog('addbutton', _("delete.appointment"), function() {
      //if (!confirm(_("really.delete.appointment"))) return null;
      var txt=_("really.delete.appointment");
      $.confirm(txt,{
        title: _('delete'),
        //callEvent:function(){
        //  currentEvent.addException(currentEvent.startdate);
        //  func(currentEvent, function(ok) {if (ok) elem.dialog("close");});
        //},
        callEvent: function() {
          removeSingleOccurrence(function(ok) {
            if (ok) elem.dialog("close");
          });
        },
        cancelEvent:function(){
          return null
        },
        confirmButton: _('yes'),cancelButton: _('no')
      })
    });

  }
  else {
    if (isSeries) {
      elem.dialog('addbutton', _("delete.current.and.following.appointments2"), function() {
        var txt=_("really.delete.all.future.appointments");
        $.confirm(txt,{
          title: _('delete'),
          callEvent:function(){
            var d = new Date(currentEvent.startdate.withoutTime().getTime()); d.addDays(-1);
            newEvent = origEvent.clone();
            newEvent.repeat_until=d;
            deleteNewerExceptionsAndAdditions(newEvent, d, false);
            conflictCheckingBookings(newEvent); //240120-JT: Neue Prüfung eingebaut
            origEvent.prooveEventChangeImpact(newEvent, null, null, null, function(ok) {
              if (ok) {
                elem.dialog("close");
                newEvent.save();
              }
            });
          },
          cancelEvent:function(){
          //$.alert('Canceled')
          },
          confirmButton: _('yes'),cancelButton: _('no')
        })
      });
    }
    if (origEvent!=null && origEvent.id!=null) {
      elem.dialog('addbutton', _("delete.x", desc), function() {
        var txt=desc + " '"+currentEvent.bezeichnung+ "' - "+ _("really.delete.with.all.services.and.reservations");
        $.confirm(txt,{
          title: _('delete'),
          callEvent:function(){
            currentEvent = origEvent.clone();
            delEvent(currentEvent, function(ok) {
              if (ok) elem.dialog("close");
            });
          },
          cancelEvent:function(){
          //$.alert('Canceled')
          },
          confirmButton: _('yes'),cancelButton: _('no')
        })
      });
    }
  }
  elem.dialog("addcancelbutton");
  if (currentEvent.modified_pid!=null && currentEvent.modified_pid!=settings.user.id)
    $("div.ui-dialog-buttonset").prepend(
        form_renderCheckbox({label:_("inform.creator.about.changes"), checked:true,
                              controlgroup: false, cssid:"inform_creator"}));
  else if (currentEvent.id==null)
    $("div.ui-dialog-buttonset").prepend(
        form_renderCheckbox({label: _("send.all.infos.by.email"),
                              checked : (masterData.settings.inform_me == null || masterData.settings.inform_me == 1),
                              controlgroup: false, cssid:"inform_me"}));
  $("#inform_me").change(function() {
    masterData.settings.inform_me = ($(this).prop("checked") ? 1 : 0 );
    calWrite({func:"saveSetting", sub:"inform_me", val:masterData.settings.inform_me});
  });
  _renderEditEventNavi(elem, currentEvent);
}

function copyEvent(current_event, splitDate) {
  current_event.orig_id=current_event.id;
  current_event.doSplit(splitDate, true, function(newEvent, pastEvent) {
    newEvent.id = null;
    newEvent.csevents=null;
    newEvent.copyevent=true;
    newEvent.copychurchservice=false;
    newEvent.modified_date=new Date().toStringEn(true); //240407-JT: Damit die Neuanlage auch ein neues Datum erhält.
    each(newEvent.bookings, function(k, a) {  //240407-JT: Damit in den Bookings auch Veränderungen gemacht werden.
      a.id=null; 
      a.status_id='1';
    });
    renderEditEvent(newEvent, null, newEvent.isSeries(), true, splitDate, null,function(newEvent, func) {
      conflictCheckingBookings(newEvent); //240120-JT: Neue Prüfung eingebaut
      //console.log("copyEvent_prooveEventChangeImpact",newEvent, current_event, splitDate);
        newEvent.prooveEventChangeImpact(newEvent, null, null, null, function(ok) {
        if (ok) {
          newEvent.save();
          func(true);
        }
        else func(false);
      });
    });
  });
}


function delEvent(event, func) {
  //console.log("delEvent", event);
  if (event == null || event.id == null) {
      console.error("delEvent: Ereignis oder ID fehlt", event);
      if (func != null) {func(false);}
      return;
  }
  if (event.bookings != null) {
    each(event.bookings, function(k, a) {
          a.status_id = 99;
    });
  }
  calWrite({func: "deleteEvent", event: event}, function(ok, data) {
    if (!ok) {console.error("delEvent: Löschen fehlgeschlagen",data);
        $.alert(_("error.occured") + ": " + data,{title: _("error"),confirmButton:_("close")});
        if (func != null) {func(false);}
        return;
    }
    if (calCCType.data[event.category_id] != null && calCCType.data[event.category_id].events != null) {
        delete calCCType.data[event.category_id].events[event.id];
    }
    calCCType.needData(event.category_id,true);
    if (func != null) func(true);
  });
}



function delEventFormular(event, func, currentDate) {
  var newEvent = event.clone();
  if (newEvent.repeat_id>0) {
    var txt=_("recurrent.event.which.dates.remove");
    var elem=form_showDialog(_("what.shall.be.deleted"), txt, 400, 300);

    if (currentDate.getTime() == newEvent.startdate.getTime()) {
      elem.dialog('addbutton', _("delete.entire.series"), function() {
        var txt=_("all.of.this.series.delete.really");
        $.confirm(txt,{
          title: _('delete'),
          callEvent:function(){
            //delEvent(newEvent, func);
            delEvent(newEvent, function(ok) {
              if (ok) 
                elem.dialog("close");
            });
          },
          cancelEvent:function(){
          //$.alert('Canceled')
          },
          confirmButton: _('yes'),cancelButton: _('no')
        })
        //$(this).dialog("close");
      });
    }
    else {
      elem.dialog('addbutton', _("current.and.following"), function() {
        var d=new Date(currentDate.withoutTime().getTime());
        d.addDays(-1);
        newEvent.repeat_until=d;
        deleteNewerExceptionsAndAdditions(newEvent, d, false);
        //conflictCheckingBookings(newEvent); //240120-JT: Neue Prüfung eingebaut - keine prüfung, da für die Löschung
        event.prooveEventChangeImpact(newEvent, null, null, null, function(ok) {
          if (ok) {
            elem.dialog("close");
            newEvent.save();
        }
        });
      });
    }
    elem.dialog('addbutton', _("current.only"), function() {
       newEvent.addException(currentDate);
       //conflictCheckingBookings(newEvent); //240120-JT: Neue Prüfung eingebaut - keine prüfung, da für die Löschung
       event.prooveEventChangeImpact(newEvent, null, null, null, function(ok) {
         if (ok) {
          elem.dialog("close");
          newEvent.save();
      }
       });
    });
    elem.dialog("addcancelbutton");
  }
  else {
    var txt=_("really.delete.appointment.x",newEvent.bezeichnung);
    $.confirm(txt ,{
      title: _('delete'),
      callEvent:function(){
        delEvent(newEvent, func);
      }
    })
  }
}

function _viewChanged(view) {
  if (debug) console.log("_viewChanged", view);

  if (saveSettingTimer!=null) window.clearTimeout(saveSettingTimer);
  saveSettingTimer=window.setTimeout(function() {
    if ((masterData.settings["viewName"]==null) || (masterData.settings["viewName"]!=view.name)) {
      masterData.settings["viewName"]=view.name;
      calWrite({func:"saveSetting", sub:"viewName", val:view.name});
    }
    var d = view.start.format(DATEFORMAT_EN).toDateEn();
    if (view.name=="month") d.addDays(8);
    if ((masterData.settings["startDate"]==null) || (masterData.settings["startDate"]!=d.toStringEn(false))) {
      masterData.settings["startDate"]=d.toStringEn(false);
      calWrite({func:"saveSetting", sub:"startDate", val:d.toStringEn(true)});
    }
    saveSettingTimer=null;
  },700);
}

function categoryEditable(category_id) {
  if (category_id==null || masterData.category[category_id]==null) return false;
  if (user_access("edit category", category_id)) return true;
  return false;
}

//220207_JT: Damit das event auch nur von assistent oder selbst geändert werden kann.
function eventEditable(event_id, category_id, event_modified_pid) {
  if (event_id==null || masterData.category[category_id]==null) return false;
  if (event_modified_pid==masterData.user_pid || event_modified_pid==null) return true;
  if (user_access("edit category", category_id) && user_access("assistance mode")) return true;
  return false;
}

/**
 * Checks for admin rights to change name and color of category
 * @param category_id
 * @returns {Boolean}
 */
function categoryAdminable(category_id) {
  if (!categoryEditable(category_id)) return false;

  var cat=masterData.category[category_id];

  if (cat.oeffentlich_yn==0 && cat.privat_yn==1 && user_access("admin personal category"))
    return true;
  else if (cat.oeffentlich_yn==0 && cat.privat_yn==0 && user_access("admin group category"))
    return true;
  else if (cat.oeffentlich_yn==1 && cat.privat_yn==0 && user_access("admin church category"))
    return true;

  if (masterData.category[category_id].modified_pid==masterData.user_pid) return true;

  return false;
}

function _eventClick(event, jsEvent, view ) {
  clearTooltip(true);
  //console.log(event.start.format(event.start.hasTime()?DATETIMEFORMAT_DE:DATEFORMAT_DE));
  var rows = new Array();
  var title = event.title;
  var myEvent=getEventFromEventSource(event);
  //console.log(myEvent);
  if (debug) console.log("_eventClick", myEvent, event, jsEvent, view);
    //  if ((myEvent!=null) && (categoryEditable(myEvent.category_id)) //220207_JT: jedes event separat checken und nicht nur KalenderID
  if ((myEvent!=null) && (eventEditable(myEvent.id, myEvent.category_id, myEvent.modified_pid))
        && (!masterData.category[myEvent.category_id].ical_source_url)) {
    editEvent(myEvent, "month", event.start.format(DATETIMEFORMAT_EN).toDateEn(true), jsEvent);
  }
  else { //only show click-text like same tooltip-structure
    //myEvent.allDay=event.allDay;
    title= _("calendar") + ': ' + masterData.category[myEvent.category_id].bezeichnung;
    if (myEvent.intern_yn==1) title=title+' (intern)';
    var start_txt=event.start.format(event.start.hasTime()?DATETIMEFORMAT_DE:DATEFORMAT_DE);
    if (event.end!=null){
      if (!event.end.isSame(event.start, "day")) {
        if (event.end.hasTime()) start_txt=start_txt+' - '+event.end.format(DATETIMEFORMAT_DE);
        else {
          var end=event.end.format(DATEFORMAT_EN).toDateEn(false);
          end.addDays(-1);
          if (end.toStringDe(false)!=start_txt) start_txt=start_txt+' - '+end.toStringDe(false);
        }
      }
      else {
        start_txt=start_txt+' - '+event.end.format("HH:mm");
      }
    }
    rows.push('<hr style="margin-top: 5px; margin-bottom: 0px; border-bottom-width: 0px; border-top-width: 0px;" />');
    if ((myEvent.bezeichnung!=null) && (myEvent.bezeichnung!=""))
    rows.push('<b><span style="font-size:24px">'+myEvent.bezeichnung+'</span></b>');
    if ((myEvent.ort!=null) && (myEvent.ort!="")) {
      rows.push('<hr style="margin-top: 5px; margin-bottom: 0px; border-bottom-width: 0px; border-top-width: 0px;" />');    
      rows.push('<span style="font-size:20px"> ( '+myEvent.ort+' )</span>');
    }
    // Now get the service texts out of the events
    if (myEvent.csevents!=null) {
      each(myEvent.csevents, function(i,e) {
        if ((e.service_texts!=null) &&
             (e.startdate.toStringEn(false)==event.start.format(DATEFORMAT_EN))) {
            rows.push('<br> [<span class="event-servicetext">'+e.service_texts.join(", ")+']</span>'); //JT-200614
          return false;
        }
      });
    }
    rows.push('<hr style="margin-top: 5px; margin-bottom: 5px;" />');
    rows.push('<b><span style="font-size:16px">'+start_txt+'</span></b>');
    rows.push('<hr style="margin-top: 5px; margin-bottom: 5px;" />');

    if (myEvent.repeat_id>0) {
      rows.push(form_renderImage({src:"recurring.png",width:16}));
      rows.push('<span style="font-size:14px"> '+_("series") + ': '+(masterData.repeat[myEvent.repeat_id]!=null?masterData.repeat[myEvent.repeat_id].bezeichnung:"id:"+myEvent.repeat_id)+'</span>');
      if (myEvent.repeat_frequence>0) rows.push('<span style="font-size:14px"> '+_("from.lowercase")+' '+myEvent.startdate.toStringDe()+' '+_("until.lowercase")+' '+myEvent.repeat_until.toStringDe()+'</span>');
      //rows.push('<br/><hr style="border-width:0px;">');
      rows.push('<hr style="border:0; border-top:1px solid #e5e5e5; margin:4px 0;">');
    }

    if (myEvent.bookings!=null && masterData.resources!=null) {
      var _bookingsActiv = 0;
      each(myEvent.bookings, function(i,e) {
        if (masterData.resources[e.resource_id]!=null && e.status_id!=99) _bookingsActiv=1;
      });
      if(_bookingsActiv==1){
        rows.push('<span style="font-size:16px" <class="event-resource"><b>' + _("resources") + ': </b>');
        var r = new Array();
        var bookingtimes = "";
        each(myEvent.bookings, function(i,e) {
          if (masterData.resources[e.resource_id]!=null && e.status_id!=99){
            if ((e.minpre>0) || (e.minpost>0)) {
              var startdateX = new Date(myEvent.startdate.getTime() - e.minpre * 60000);
              var enddateX = new Date(myEvent.enddate.getTime() + e.minpost * 60000);             
              bookingtimes = ' ('+ (0 == startdateX.getHours() ? '00' : startdateX.getHours()) +':'
                 + (0 == startdateX.getMinutes() ? '00' : startdateX.getMinutes()) + ' - ' 
                 + (0 == enddateX.getHours() ? '00' : enddateX.getHours()) +':'
                 + (0 == enddateX.getMinutes() ? '00' : (enddateX.getMinutes())) +') ';
            }
            r.push('<span class="cr-status-'+e.status_id+'">'
                    + masterData.resources[e.resource_id].bezeichnung
                    + bookingtimes
                    +'</span>');
          }
        });
        rows.push(r.join(", ")+'</span>');
      }
    }
    if ((myEvent.notizen!=null) && (myEvent.notizen!="") && (masterData.auth["view churchdb"]))
      rows.push('<br><span style="font-size:14px" <class="event-comment"><b>'+_("comment")+': </b>'+myEvent.notizen.trim(60)+'</span>)');
    if ((myEvent.link!=null) && (myEvent.link!=""))
      rows.push('<br><class="event-link"><b>Link: </b><a href="'+myEvent.link+'" target="_clean">'+myEvent.link+'</a>');
    if (event.status!=null)
      rows.push('<br><class="event-status"><span class="event-status">Status: '+event.status+'</span>');
    rows.push('<br><hr style="margin-top: 10px; margin-bottom: 0px;" />');
    if (myEvent!=null && myEvent.modified_name!=null && (masterData.auth["view churchdb"])) {
      rows.push('<class="event-author"><span class="event-author"><small>');
      if (myEvent.modified_date==null) 
        rows.push(_("created.by") + ' ' +myEvent.modified_name);
      else 
        rows.push(_("created.by.on",myEvent.modified_name,myEvent.modified_date.toDateEn().toStringDe(true)));
      rows.push('</small></span>');
    }
    form_showOkDialog(title, rows.join(""), 550, 350);
  }
}

function _calcCalendarHeight() {
  if (printview) return 1000;
  else if (embedded) return 600;
  var height=$( window ).height()-180; //Fensterhöhe einstellbar
  if (height>1000) height=1000;
  else if (height<400) height=400;
  return height;
}

function initCalendarView() {
  var lang = masterData.settings_core["language"];
  if (typeof ASSET !== 'undefined' && typeof ASSET.language === 'string') {
    lang = ASSET.language;
  }
  calendar=$('#calendar');
  var d = null;
  if ($("#init_startdate").val() != null) var d = $("#init_startdate").val().toDateEn(true);
  else if (masterData.settings.startDate!=null)
    d = masterData.settings.startDate.toDateEn();
  else d = new Date();

  var height=$( window ).height()-150;
  if (height>1000) height=1000;
  if (viewName=="calView") {
    ChurchCalCalendar.init(calendar, {
      //lazyFetching: true, // soll zwischengespeichert werden?
      locale: lang,
      timezone: 'local',
      //aspectRatio: 1.7,
      firstDay: masterData.firstDayInWeek,
      contentHeight: _calcCalendarHeight(),
      defaultEventMinutes:90,
      navLinks: true, // can click day/week names to navigate views
      editable: true,
      weekNumbers: true,
      weekNumberCalculation: "ISO",
      weekNumberTitle : "W ",
      allDayText:'',   
      nowIndicator: true,  
      slotLabelInterval: '01:00:00',
      slotDuration: '00:30:00', // 30min Einteilung
      slotLabelFormat: _("slot.label.format.time"),
      scrollTime: masterData.scrollTime, //'09:00:00'

      forceEventDuration: true,
      eventLimit: {
        'month': 6, // adjust to 6 only for agendaWeek/agendaDay
        'default': true // give the default value to other views
      },
      eventLimitText: _("more"),

      defaultView: ((masterData.settings != null) && (masterData.settings["viewName"] != null) ? masterData.settings["viewName"] : "month"),
      header: {
        left: 'agendaDay,agendaWeek,month,twoWeeks',
        center: 'title',
        right: 'today prev,next'
      },

      buttonText: {
        prev:     '<<',
        next:     '>>', 
        prevYear: '<<', 
        nextYear: '>>',
        today:    _("today"),
        month:    _("month"),
        twoWeeks: _("two.weeks"),
        week:     _("week"),
        day:      _("day")
      },

      //260414-JT: View Option Hashes have been removed in v3. Please use View-Specific Options instead.
      views: {
          month: {
          titleFormat: _("title.date.format.month"),
          timeFormat: _("slot.label.format.time"),
          columnHeaderFormat: 'ddd'
        },        
        agendaWeek: {
          titleFormat: _("title.date.format.day"),
          timeFormat: _("slot.label.format.time"),
          columnHeaderFormat: _("column.date.format.week")
        },        
        agendaDay: {
          titleFormat: _("title.date.format.day"),
          timeFormat: _("slot.label.format.time"),
          columnHeaderFormat: _("column.date.format.day")
        },
        twoWeeks: {
          type: "basic",
          duration: { weeks: 2 },
          buttonText: '2 Wochen',
          // Kopfzeile: Montag, Dienstag, Mittwoch ...
          columnHeaderFormat: 'dddd',
          timeFormat: _("slot.label.format.time")
        }
      },

      eventDrop: _eventDrop,
      eventResize: _eventResize,
      eventResizeStart:  function() {clearTooltip(true);},
      eventDragStart:  function() {clearTooltip(true);},

      eventClick: _eventClick,
      eventMouseover: _eventMouseover,
      eventMouseout: function(calEvent, jsEvent) {clearTooltip(false);},

      eventRender: function (event, element) {
        var titleElement = element.find(".fc-title");
        titleElement.html(titleElement.text());
      },
      dayRender: function(date, cell) {
        if (printview) {
          var dateString = date.format("YYYY-MM-DD");
          setTimeout(function() {
            $('.fc-day-top[data-date="' + dateString + '"] .fc-day-number')
                .text(date.format("DD.MM."));
          }, 0);
        }
      },
      //eventAfterRender // nach dem Rendern
      //eventDestroy     // bevor ein Event entfernt wird

      viewRender: _viewChanged,

      selectable:true,
      selectHelper:true,
      //unselectAuto: true
      select: _select
    });

    if (window.ChurchCalFc7Adapter && window.ChurchCalFc7Adapter.isActive()) {
      // FullCalendar 7 renders hashed toolbar classes, so the legacy custom
      // controls live in their own strip above the calendar.
      $('.ct-cal-fc-controls').remove();
      var fc7Controls = $('<div class="ct-cal-fc-controls"></div>');
      if (!embedded) {
        fc7Controls.append('<button type="button" id="eventView" class="ct-cal-text-button">Event View</button>');
      }
      fc7Controls.append(form_renderImage({src:"printer.png", width:28, htmlclass:"printview", link:true}));
      if (!embedded) {
        fc7Controls.append('<button type="button" id="showTooltip" class="ct-cal-tooltip-toggle ' + (showTooltip ? 'fc-state-active' : '') + '">Popup zeigen</button>');
        fc7Controls.append('<span class="ct-cal-open-cal-wrap">'
          + form_renderImage({src:"cal.png", width:28, htmlclass:"open-cal", link:true})
          + '<div class="ct-cal-month-picker" id="dp_month"></div></span>');
      }
      $('#calendar').before(fc7Controls);

      if (!embedded) {
        // Put the filter toggle directly to the left of the view tabs
        // ("Tag / Woche / Monat / 2 Wochen") instead of at the far right of
        // the custom control strip.
        var fc7ViewTabs = document.querySelector('#calendar [role="tablist"]');
        var filterToggle = $('<button type="button" id="menuCalFilterButton" class="hamburger ct-cal-toolbar-hamburger" aria-label="Kalenderfilter"><span class="bar"></span></button>')[0];
        if (fc7ViewTabs && fc7ViewTabs.parentNode) {
          fc7ViewTabs.parentNode.insertBefore(filterToggle, fc7ViewTabs);
        }
        else {
          fc7Controls.prepend(filterToggle);
        }
      }
    }
    else {
      if (!embedded) {
        //      $("div.fc-left").prepend('<button type="button" id="menuCalFilterButton" sty_le="overflow:inherit" class=" fc-button fc-state-default fc-corner-right fc-corner-left">Kalender</button>');//JT-250101: neu
        //      $("div.fc-left").prepend('<label for="sb-trigger"><input type="checkbox" class="trigger" id="sb-trigger"/><div class="hamburger"><span></span><span></span><span></span></div></label>');
        $("div.fc-left").prepend('<button id="menuCalFilterButton" class="hamburger" ><div class="bar"></div></button>');//JT-250101: neu
        //$("div.fc-left>div.fc-button-group").append('<button type="button" id="yearView" class="fc-button fc-state-default fc-corner-right">'+_("year")+'</button>');
        $("div.fc-left>div.fc-button-group").append('<button type="button" id="eventView" class="fc-button fc-state-default fc-corner-right">Event View</button>');
      }
      $("div.fc-left").append(" "+form_renderImage({src:"printer.png", width:28, htmlclass:"printview", link:true}));
      if (!embedded) {
        $("div.fc-right").prepend("&nbsp; "+form_renderImage({src:"cal.png", width:28, htmlclass:"open-cal", link:true})+'<div style="position:absolute;width:220px;z-index:12001" id="dp_month"></div>');
        $("div.fc-right").prepend('<button type="button" id="showTooltip" sty_le="overflow:inherit" class="' + (showTooltip?"fc-state-active":"")+' fc-button fc-state-default fc-corner-right fc-corner-left">Popup zeigen</button>');
      }
    }
    $( window ).resize(function() {
      ChurchCalCalendar.option('contentHeight', _calcCalendarHeight());
      style="overflow:scroll;height:"+(_calcCalendarHeight()+20)+"px"
    });
    $("#header").html("");
    ChurchCalCalendar.gotoDate(moment(d));
  }
  else if (viewName=="yearView") {
    calendar.yearCalendar({});
    $("#header").append('<button type="button" id="calView" style="overflow:inherit" class="fc-button fc-state-default fc-corner-right">'+_("calendar")+'</button>');
    $("#header").append('<button type="button" id="eventView" class="fc-button fc-state-default fc-corner-right">Event View</button>');
  }
  else if (viewName=="eventView") {
    var enddate=null;
    if ($("#init_enddate").val()!=null)
      enddate=$("#init_enddate").val().toDateEn(true);
    calendar.eventCalendar({startdate:d, enddate:enddate});
    $("#header").append(form_renderInput({controlgroup:false, cssid:"searchEntry", placeholder:_("search"),htmlclass:"input-maximium search-query"}));
    $("#header").append('<button id="menuCalFilterButton" class="hamburger" ><div class="bar"></div></button>');//JT-250101: neu
    $("#menuCalFilterButton").insertBefore("#searchEntry");
    $("#header").append('&nbsp&nbsp<button type="button" id="calView" style="overflow:inherit" class="fc-button fc-state-default fc-corner-right">'+_("calendar")+'</button></br></br>');
    }
  else
    $.alert("Unkwnown viewname!",{title: _('error'), confirmButton: _('close')});

  $("a.open-cal").click(function() {
    form_implantDatePicker('dp_month', masterData.settings["startDate"].toDateEn(), function(dateText) {
      var viewdate=dateText.toDateDe();
      ChurchCalCalendar.gotoDate(viewdate);
      ChurchCalCalendar.render();
    });
  });

  $("a.printview").click(function() {
    if (printview) {
      window.print();
    }
    else {
      var ids = new Array();
      $("span.colorcheckbox .checked").each(function() {
        ids.push($(this).parents("span.colorcheckbox").attr("data-id")*1-100);
      });
      var fenster=window.open("?q=churchcal&printview=true&category_id="+ids.join(","), '_blank', 'location=yes,height=570,width=700,scrollbars=yes,status=yes');
      fenster.focus();
    }
  });

  $("#menuCalFilterButton").click(function() {
	var menu_btn = document.querySelector('.hamburger');
	var mobile_menu_l = document.querySelector('.well.filterCalender');
	var mobile_menu_r = document.querySelector('.fc-view-container');

	if (menu_btn) menu_btn.classList.toggle('is-active');
	if (mobile_menu_l) mobile_menu_l.classList.toggle('is-active');
	if (mobile_menu_r) mobile_menu_r.classList.toggle('is-active');
  });

  $("#calView").click(function(k) {
    window.location.href="?q=churchcal&viewname=calView";
  });
  $("#yearView").click(function(k) {
    window.location.href="?q=churchcal&viewname=yearView";
  });
  $("#eventView").click(function(k) {
    window.location.href="?q=churchcal&viewname=eventView";
  });
  $("#showTooltip").click(function(k) {
    if (showTooltip) $(this).removeClass("fc-state-active");
    else $(this).addClass("fc-state-active");
    showTooltip=!showTooltip;
    calWrite({func:"saveSetting", sub:"showTooltip", val:(showTooltip?1:0)});

    return false;
  });
  $("#searchEntry").keyup(function() {
    filterName=$(this).val();
    send2Calendar("render");
  });
  $("#searchEntry").focus();
}

function send2Calendar(action, data) {
  //console.log("send2Calendar", {action: action, data: data, viewName: viewName});

  if (!calendar || calendar.length === 0) {
    console.error("send2Calendar: Kalender wurde nicht initialisiert");
    return;
  }

  if (viewName === "calView") {
    if (typeof data === "undefined") {
      ChurchCalCalendar.call(action);
    } else {
      ChurchCalCalendar.call(action, data);
    }
  }
  else if (viewName === "yearView") {
    if (typeof data === "undefined") {
      calendar.yearCalendar(action);
    } else {
      calendar.yearCalendar(action, data);
    }
  }
  else if (viewName === "eventView") {
    if (typeof data === "undefined") {
      calendar.eventCalendar(action);
    } else {
      calendar.eventCalendar(action, data);
    }
  }
  else {
    console.error("Unbekannte Kalenderansicht:", viewName);
    return;
  }

  if (
    data &&
    data.category_id == filterCategoryIds &&
    filterId != null
  ) {
    var myEvent = getEventFromEventSource(data);

    if (myEvent && typeof myEvent.askForSplit === "function") {
      console.log("myEvent", myEvent);
    }
    else {
      console.error("send2Calendar: kein gültiges CCEvent", {
        original: data,
        converted: myEvent
      });
    }
  }
}

function renderTooltip(event) {
  var rows = new Array();
  var title = event.title;
  rows.push('<div id="tooltip_inner" class="CalView">');
  var myEvent=getEventFromEventSource(event);
  //console.log('tooltip', myEvent);
  if (myEvent!=null) {
    //myEvent.allDay=event.allDay;
    title= '<i>'+_("calendar") + ': ' + masterData.category[myEvent.category_id].bezeichnung+'</i>';
    if (myEvent.intern_yn==1) title=title+'<b><span style="color:red"> (intern)</span></b>';

    title=title+'<span class="pull-right">&nbsp;<nobr>';
    if (myEvent.startdate.getTime() > new Date().getTime()
           || form_getReminder("event", myEvent.id)!=null) {
      title=title + form_renderReminder("event", myEvent.id);
    }
    //220501-JT: Damit können auch nur die eigenen Termine im ToolTipp gelöscht oder kopiert werden.
    if ((myEvent!=null) && (eventEditable(myEvent.id, myEvent.category_id, myEvent.modified_pid))
        && (!masterData.category[myEvent.category_id].ical_source_url)){
        //    if (categoryEditable(myEvent.category_id)) {
      title=title+'&nbsp;&nbsp;&nbsp;'+form_renderImage({cssid:"copyevent", htmlclass:"copy", label:_("copy"), src:"copy.png", width:20});
      title=title+"&nbsp;&nbsp;&nbsp;"+form_renderImage({cssid:"delevent", htmlclass:"delete", label:_("delete"), src:"trashbox.ico", width:20});
    }
    title = title + "</nobr></span>";

    var start_txt=event.start.format(event.start.hasTime()?DATETIMEFORMAT_DE:DATEFORMAT_DE);
  
    if (event.end!=null){
      if (!event.end.isSame(event.start, "day")) {
        if (event.end.hasTime()) start_txt=start_txt+' - '+event.end.format(DATETIMEFORMAT_DE);
        else {
          var end=event.end.format(DATEFORMAT_EN).toDateEn(false);
          end.addDays(-1);
          if (end.toStringDe(false)!=start_txt) start_txt=start_txt+' - '+end.toStringDe(false);
        }
      }
      else {
        start_txt=start_txt+' - '+event.end.format("HH:mm");
      }
    }

    if ((myEvent.bezeichnung!=null) && (myEvent.bezeichnung!=""))
    rows.push('<span style="font-size:20px">'+myEvent.bezeichnung+'</span>');
    
    if ((myEvent.ort!=null) && (myEvent.ort!="")) rows.push('<br>( '+myEvent.ort+' )');
   
    // Now get the service texts out of the events
    if (myEvent.csevents!=null) {
      each(myEvent.csevents, function(i,e) {
        if ((e.service_texts!=null) &&
             (e.startdate.toStringEn(false)==event.start.format(DATEFORMAT_EN))) {
            rows.push('<br> [<span class="event-servicetext">'+e.service_texts.join(", ")+']</span>'); //JT-200614
          return false;
        }
      });
    }
    rows.push('<hr style="border:0; border-top:1px solid #e5e5e5; margin:4px 0;">');
    rows.push('<b><span style="font-size:14px">'+start_txt+'</span></b>');
    rows.push('<hr style="border:0; border-top:1px solid #e5e5e5; margin:4px 0;">');

    if (myEvent.repeat_id>0) {
      rows.push(form_renderImage({src:"recurring.png",width:16}));
      rows.push('<span style="font-size:14px"> '+_("series") + ': ');
      if (myEvent.repeat_frequence>1) rows.push(myEvent.repeat_frequence+" ");
      rows.push((masterData.repeat[myEvent.repeat_id]!=null?masterData.repeat[myEvent.repeat_id].bezeichnung:"id:"+myEvent.repeat_id)+'</span>');
      if (myEvent.startdate != null) {
        rows.push('<span style="font-size:14px"> '+ _("from.lowercase")+ ' '+ myEvent.startdate.toStringDe());
        if (myEvent.repeat_until != null) {rows.push(' '+ _("until.lowercase")+ ' '+ myEvent.repeat_until.toStringDe());}
        rows.push('</span>');
      }
      // Exceptions anzeigen
      if (myEvent.exceptions != null && churchcore_countObjectElements(myEvent.exceptions) > 0) {
        var exceptionDates = [];
        each(churchcore_sortData(myEvent.exceptions, "except_date_start"), function(k, exception) {
          if (exception != null) {
            var d = exception;
            // Falls Exception ein Objekt mit Datum ist
            if (exception.except_date_start != null)
              d = exception.except_date_start;
            if (d instanceof Date)
              exceptionDates.push(d.toStringDe(false));
            else
              exceptionDates.push(d.toDateEn(false).toStringDe(false));
          }
        });
        if (exceptionDates.length > 0) {
          rows.push('<br><span style="font-size:12px;color:#777;">'+ _("exceptions") + ': '+ exceptionDates.join(', ')+ '</span>');
        }
      }
      // Additions anzeigen
      if (myEvent.additions != null && churchcore_countObjectElements(myEvent.additions) > 0) {
        var additionDates = [];
        each(churchcore_sortData(myEvent.additions, "add_date"), function(k, addition) {
          if (addition == null) return;
          var d = null;
          if (addition.add_date != null) d = addition.add_date;
          else if (addition.startdate != null) d = addition.startdate;
          else if (typeof addition === "string") d = addition;
          if (d == null) return;
          if (d instanceof Date) additionDates.push(d.toStringDe(false));
          else if (typeof d === "string") additionDates.push(d.toDateEn(false).toStringDe(false));
        });
        if (additionDates.length > 0) {
          rows.push('<br><span style="font-size:12px;color:#777;">'+ _("additions") + ': '+ additionDates.join(', ')+ '</span>');
        }
      }
      rows.push('<hr style="border:0; border-top:1px solid #e5e5e5; margin:4px 0;">');
    }

    if (myEvent.bookings!=null && masterData.resources!=null) {
      var _bookingsActiv = 0;
      each(myEvent.bookings, function(i,e) {
        if (masterData.resources[e.resource_id]!=null && e.status_id!=99) _bookingsActiv=1;
      });
      if(_bookingsActiv==1){
        rows.push('<class="event-resource"><b>' + _("resources") + ': </b>');
        var r = new Array();
        var bookings_id1 = "";
        each(myEvent.bookings, function(i,e) {
          var bookingtimes = "";          
          if (masterData.resources[e.resource_id]!=null && e.status_id!=99){
            bookings_id1 = e.id;
            if ((e.minpre>0) || (e.minpost>0)) {
              var startdateX = new Date(myEvent.startdate.getTime() - e.minpre * 60000);
              var enddateX = new Date(myEvent.enddate.getTime() + e.minpost * 60000);             
              bookingtimes = ' ('+ (0 == startdateX.getHours() ? '00' : startdateX.getHours()) +':'
                + (0 == startdateX.getMinutes() ? '00' : startdateX.getMinutes()) + ' - ' 
                + (0 == enddateX.getHours() ? '00' : enddateX.getHours()) +':'
                + (0 == enddateX.getMinutes() ? '00' : enddateX.getMinutes()) +') ';
            }
            r.push('<span class="cr-status-'+e.status_id+'">'
              + masterData.resources[e.resource_id].bezeichnung
              + bookingtimes
              +'</span>');
        }
        });
        rows.push(r.join(", "));
      }
    }
    //    if ((myEvent.notizen!=null) && (myEvent.notizen!=""))
    //      rows.push('<br><class="event-comment"><b>'+_("comment")+': </b>'+myEvent.notizen.trim(60));
    if ((myEvent.link!=null) && (myEvent.link!=""))
      rows.push('<br><class="event-link"><b>Link: </b><a href="'+myEvent.link+'" target="_clean">'+myEvent.link+'</a>');
  }
  if (event.status!=null)
    rows.push('<br><class="event-status"><span class="event-status">Status: '+event.status+'</span>');

  if (myEvent!=null && myEvent.modified_name!=null && (masterData.auth["view churchdb"])) {
    rows.push('<br><class="event-author"><span class="event-author"><small>');
    if (myEvent.modified_date==null) 
      rows.push(_("created.by") + ' ' +myEvent.modified_name);
    else 
      rows.push(_("created.by.on",myEvent.modified_name,myEvent.modified_date.toDateEn().toStringDe(true)));
    rows.push('</small></span>');
  }

  // A calender event
  if (myEvent!=null) {
    rows.push('<br>');
    if ((!embedded) && (myEvent.bookings!=null) && (masterData.auth["view churchresource"]) && (_bookingsActiv==1))
      rows.push('<a href="?q=churchresource&id='+bookings_id1+'"><span class="label label-info">'+masterData.churchresource_name+'</label></a>&nbsp;');
    if ((!embedded) && (masterData.auth["view churchservice"]) && (churchcore_countObjectElements(myEvent.csevents)>0))
      rows.push('<a href="?q=churchservice&id='+myEvent.event_id+'"><span class="label label-info">'+masterData.churchservice_name+'</label></a>&nbsp;');
    if (myEvent.meetingRequest!=null && churchcore_countObjectElements(myEvent.meetingRequest) > 0){
      rows.push('<h5><b>' + _("meeting.request") + '</b></h5>');
      var confirm=0, decline=0, offen=0, perhaps=0;
      each(myEvent.meetingRequest, function(k,a) {
        if (a.zugesagt_yn==1) confirm=confirm+1;
        else if (a.zugesagt_yn==0) decline=decline+1;
        else if (a.response_date!=null) perhaps=perhaps+1;
        else offen=offen+1;
      });
      if (confirm>0) rows.push('<span class="badge badge-success">'+confirm+'</span>'+_("confirmation")+'<br/>');
      if (perhaps>0) rows.push('<span class="badge">'+perhaps+'</span>'+_("perhaps")+'<br/>');
      if (decline>0) rows.push('<span class="badge badge-important">'+decline+'</span>'+_("denial")+'<br/>');
      if (offen>0) rows.push('<span class="badge badge-info">'+offen+'</span>'+_("open")+' ');
    }
  }
  else {
    if (event.category_id==null) return null;
    title=event[event.category_id].name;
    if ((event.bezeichnung!=null))
      rows.push('<span style="font-size:20px">'+event.title+' ('+event.bezeichnung+')</span>');
    else
      rows.push('<span style="font-size:20px">'+event.title+'</span>');
  }
  rows.push('</div>');
  return [rows.join(""), title];
}


function _eventMouseover(event, jsEvent, view) {
  //console.log("_eventMouseover", event, jsEvent, view);
  if (event.category_id==null) return;
  if (!showTooltip) return;

  // No tooltip when popupmenu is visible
  if ($("#popupmenu").data("popupmenu")!=null) return;

  var placement="bottom";
  if (jsEvent.pageX>$("#calendar").width()+$("#calendar").position().left-300)
    placement="left";
  else if (jsEvent.pageY>$("#calendar").height()+$("#calendar").position().top-150)
    placement="top";
  else if (jsEvent.pageX<$("#calendar").position().left+300)
    placement="right";

  $(this).tooltips({
    data:{id:"1", event:event},
    show:true,
    container:"#calendar",
    placement:placement,
    auto:false,
    render:function(data) {
      return renderTooltip(data.event);
    },
    afterRender:function(element, data) {
      var event=getEventFromEventSource(data.event);
      $("a.copy").click(function() {
        clearTooltip(true);
        copyEvent(event, data.event.start.format(DATETIMEFORMAT_EN).toDateEn(true));
        return false;
      });
      $("a.reminder").click(function() {
        clearTooltip(true);
        form_editReminder($(this), event.startdate);
        return false;
      });
      $("a.edit").click(function() {
        clearTooltip(true);
        editEvent(event);
        return false;
      });
      $("a.delete").click(function() {
        clearTooltip(true);
        currentDate=data.event.start;
        currentEvent=event;
        delEventFormular(event, null, data.event.start.format(DATETIMEFORMAT_EN).toDateEn(true));
        return false;
      });
    }
  });
  $(this).tooltips("show");
}

function createMultiselect(name, data) {
  var t=this;
  filter[name]=new CC_MultiSelect(data, function(id, selected) {
    masterData.settings[name]=this.getSelectedAsArrayString();
    calWrite({func:"saveSetting", sub:name, val:masterData.settings[name]});
    if (id=="allSelected") {
      if (filter[name]!=null) {
        each(filter[name].data, function(k,a) {
          if (churchcore_inArray(k,filter[name].selected))
            needData(name, k);
          else
            hideData(name, k);
        });
      }
    }
    else {
      if (name=="filterGemeindekalendar" && (id==6 || id==4)) {
        var counterpart=(id==4?6:4);
        if (filter[name].isSelected(counterpart)) {
          hideData(name, counterpart);
          filter[name].toggleSelected(counterpart);
          filterMultiselect("filterGemeindekalendar", (!embedded?_("church.calendar"):"Kalender"));
        }
      }
      if (selected)
        needData(name, id);
      else
        hideData(name, id);
    }
  });
  if (name=="filterGemeindekalendar") {
    if ($('#filtercategory_select').val()!=null) {
      var arr= new Array();
      each($('#filtercategory_select').val().split(","), function(k,a) {
        arr.push(a*1+100);
      });
      filter[name].setSelectedAsArrayString("["+arr.join(",")+"]");
    }
    else {
      // Select all categories is nothing given
      filter[name].selectAll();
    }
  }
  else
    filter[name].setSelectedAsArrayString(masterData.settings[name]);
}

function filterMultiselect(name, label) {
  if (filter[name]!=null) {
    filter[name].render2Div(name, {label:label, controlgroup:!embedded});
  }
}

function _loadAllowedGroups(func) {
  var elem=form_showCancelDialog(_("load.data"),"");
  calRead({func:"getAllowedGroups"}, function(ok, data) {
    elem.dialog("close");
    if (!ok) {
      $.alert(_("error.while.loading")+" "+_("group")+": "+data,{title: _('error'), confirmButton: _('close')});
      masterData.groups=new Array();
    }
    else {
      masterData.groups=data;
      if (masterData.groups==null) masterData.groups=new Array();
      func();
    }
  });
}

function _loadAllowedPersons(func) {
  var elem=form_showCancelDialog(_("load.data"),"");
  calRead({func:"getAllowedPersons"}, function(ok, data) {
    elem.dialog("close");
    if (!ok) {
      $.alert(_("error.while.loading")+" "+_("person")+": "+data,{title: _('error'), confirmButton: _('close')});
      allPersons=new Array();
    }
    else {
      allPersons=new Object();
      if (data!=null) {
        each(data, function(k,a) {
          allPersons[a.p_id]=new Object();
          allPersons[a.p_id].bezeichnung=a.name+", "+a.vorname;
          if (a.spitzname!="") allPersons[a.p_id].bezeichnung=allPersons[a.p_id].bezeichnung+" ("+a.spitzname+")";
          allPersons[a.p_id].id=a.p_id;
        });
      }
      func();
    }
  });
}

function editCategory(cat_id, privat_yn, oeffentlich_yn) {
  //console.log("editCategory", cat_id, privat_yn, oeffentlich_yn);
  var current=$.extend({}, masterData.category[cat_id]);
  if (privat_yn==null) privat_yn=masterData.category[cat_id].privat_yn;
  if (oeffentlich_yn==null) oeffentlich_yn=masterData.category[cat_id].oeffentlich_yn;
  if (current.sortkey==null) current.sortkey=0;

  var form = new CC_Form((cat_id==null?_("create.new.calendar"):_("admin.calendar")), current);
  
  if ((cat_id==null) && (privat_yn==0) && (oeffentlich_yn==0)) {
    if (masterData.groups==null) {
      _loadAllowedGroups(function() {editCategory(cat_id, privat_yn, oeffentlich_yn)});
      return false;
    }
    form.addSelect({label:_("for.group"), freeoption:true, cssid:"accessgroup", data:masterData.groups});
    form.addCaption({text:"<p><small>"+_("group.specified.automatically.see.calendar")+"</small></p>"});
    form.addCheckbox({label:_("group.members.get.write.access"), cssid:"writeaccess", checked:false});
  }
  form.addInput({label:_("caption"), cssid:"bezeichnung", required:true});
  form.addHtml('<span class="color"></span>');
  form.addInput({label:_("sortkey"), cssid:"sortkey"});
  if (oeffentlich_yn == 1 || privat_yn == 1) {
    form.addInput({label:_("external.ical.source"), cssid:"ical_source_url"});
    form.addCaption({text:"<p><small>"+_("data.will.be.reloaded.daily")});
	  form.addInput({label:_("import.ical.source"), cssid:"ical_source_url_import"});
    form.addInput({label:_("delete.from.date"), cssid:"delete_from_date", datepicker:"dp_delete_from_date"});
  }

  form.addHtml('<p><p><p class="pull-right"><small>#'+cat_id);

  var elem = form_showDialog((cat_id==null?_("create.new.calendar"):_("admin.calendar")), form.render(false, "horizontal"), 500, 500, {
    [_("save")]: function() {
      var obj = form.getAllValsAsObject();
      if (obj.ical_source_url && masterData.category[cat_id]!=null &&
             !confirm(_("caution.if.there.is.a.ical.all.appointments.deleted", masterData.category[cat_id].bezeichnung)))
        return;
      if (obj.delete_from_date!="") obj.delete_from_date=obj.delete_from_date.toDateDe().toStringEn(false)+" 00:00";
	    obj.color=current.color;
      obj.textColor=current.textColor;
      if (obj.color==null) obj.color="black";
      if (obj.textColor==null) obj.textColor="white";
      obj.privat_yn=privat_yn;
      obj.oeffentlich_yn=oeffentlich_yn;
      if (oeffentlich_yn==1) obj.privat_yn=0;
      obj.func="saveCategory";
      obj.id=cat_id;
      elem.html("<legend>"+_("save.data")+"</legend>");
      calWrite(obj, function(ok, data) {
        if (!ok) 
          $.alert(_("error.occured2")+" "+data,{title: _('error'), confirmButton: _('close')});
        else {
          obj.id=data;
          if (cat_id==null) obj.modified_pid=masterData.user_pid;
          else obj.modified_pid=masterData.category[data].modified_pid;
          masterData.category[data]=obj;
          window.location.reload();
          elem.dialog("close");
          window.location.reload();
        }
      });
    },
    [_("cancel")]: function() {
      elem.dialog("close");
    }
  });
  $("#delete_from_date").click(function() {
    var dt = new Date();
    form_implantDatePicker("dp_delete_from_date", dt.toStringDe(), function(dateText) {
      $("#delete_from_date").val(dateText.toDateDe().toStringDe());
	    $("#delete_from_date").keyup();
    });
  });
  form_renderColorPicker({label: _("color"), value:current.color, elem:elem.find("span.color"), func:function() {
    current.color=$(this).val();
  }});
  elem.find("#accessgroup").change(function() {
    if ($(this).val()!="") elem.find("#bezeichnung").val(masterData.groups[$(this).val()].bezeichnung);
  });
}

function shareCategory(cat_id, privat_yn, oeffentlich_yn) {
  if (masterData.groups==null) {
    _loadAllowedGroups(function() {shareCategory(cat_id, privat_yn, oeffentlich_yn);});
    return false;
  }
  if (allPersons==null) {
    _loadAllowedPersons(function() {shareCategory(cat_id, privat_yn, oeffentlich_yn);});
    return false;
  }
  var dlg=form_showCancelDialog(_("load.data"),"");
  calRead({func:"getShares", cat_id:cat_id}, function(ok, data) {
    dlg.dialog("close");
    if (!ok) 
      $.alert(_("error.occured2")+" "+data,{title: _('error'), confirmButton: _('close')});
    else {
      current=$.extend({}, masterData.category[cat_id]);
      if (current.sortkey==null) current.sortkey=0;
      if (data.person!=null) {
        if (data.person[403]!=null)
          current.personRead=data.person[403].splice(",");
        if (data.person[404]!=null)
          current.personWrite=data.person[404].splice(",");
      }
      if (data.gruppe!=null) {
        if (data.gruppe[403]!=null)
          current.gruppeRead=data.gruppe[403].splice(",");
        if (data.gruppe[404]!=null)
          current.gruppeWrite=data.gruppe[404].splice(",");
      }

      var form = new CC_Form(null, current);
      form.addHtml('<legend>'+_("share.calendar.to.people")+'</legend>');

      form.addHtml('<div class="control-group"><label class="control-label">'+_("read.access")+'</label>');
      form.addHtml('<div class="controls" id="personRead">');
      form.addHtml('</div></div>');
      form.addHtml('<div class="control-group"><label class="control-label">'+_("write.access")+'</label>');
      form.addHtml('<div class="controls" id="personWrite">');
      form.addHtml('</div></div>');


      form.addHtml('<legend>'+_("share.calendar.for.groups")+'</legend>');
      form.addHtml('<div class="control-group"><label class="control-label">'+_("read.access")+'</label>');
      form.addHtml('<div class="controls" id="gruppeRead">');
      form.addHtml('</div></div>');
      form.addHtml('<div class="control-group"><label class="control-label">'+_("write.access")+'</label>');
      form.addHtml('<div class="controls" id="gruppeWrite">');


      var elem = form_showDialog(_("share.calendar.x", masterData.category[cat_id].bezeichnung), form.render(false, "horizontal"), 500, 500, {
        [_("save")]: function() {
          var obj = form.getAllValsAsObject();
          obj["person"]=new Object();
          obj["person"][403]=current.personRead;
          obj["person"][404]=current.personWrite;
          obj["gruppe"]=new Object();
          obj["gruppe"][403]=current.gruppeRead;
          obj["gruppe"][404]=current.gruppeWrite;
          obj.cat_id=cat_id;
          elem.html("<legend>"+_("save.data")+"</legend>");
          obj.func="saveShares";
          calWrite(obj, function(ok, data) {
            if (!ok) 
              $.alert(_("error.occured2")+" "+data,{title: _('error'), confirmButton: _('close')});
            else {
              elem.dialog("close");
            }
          });
        },
        [_("cancel")]: function() {
          elem.dialog("close");
        }
      });
      form_renderLabelList(current, "personRead", allPersons);
      form_renderLabelList(current, "personWrite", allPersons);
      form_renderLabelList(current, "gruppeRead", masterData.groups);
      form_renderLabelList(current, "gruppeWrite", masterData.groups);
    }
  });
}

function editCategories(privat_yn, oeffentlich_yn, reload) {
  var rows = new Array();
  if (reload==null) reload=false;
  if (privat_yn==1)
    rows.push('<legend>'+_("personal.calendar")+'</legend>');
  else if (oeffentlich_yn==0)
    rows.push('<legend>'+_("group.calendar")+'</legend>');
  else
    rows.push('<legend>'+_("church.calendar")+'</legend>');
  rows.push('<table class="table table-condensed">');
  rows.push('<tr><th width="20px"><th>'+_("bezeichnung")+'<th width="40px">');
  rows.push('<th width="25px">');

  rows.push('<th width="25px"><th width="25px">');

  each(churchcore_sortData(masterData.category, "sortkey"), function(k,cat) {
    if ((cat.oeffentlich_yn==oeffentlich_yn) && (cat.privat_yn==privat_yn)) {
      rows.push('<tr><td>'+form_renderColor(cat.color));
      rows.push('<td>'+cat.bezeichnung);
      rows.push('<td><a href="#" class="ical" data-id="'+cat.id+'"><span class="label">iCal</span></a>');
      if (categoryAdminable(cat.id)) {
        rows.push('<td>'+form_renderImage({src:"persons.png", width:20, htmlclass:"share", link:true, data:[{name:"id", value:cat.id}]}));
        rows.push('<td>'+form_renderImage({src:"options.png", width:20, htmlclass:"options", link:true, data:[{name:"id", value:cat.id}]}));
        rows.push('<td>'+form_renderImage({src:"trashbox.ico", width:20, htmlclass:"delete", link:true, data:[{name:"id", value:cat.id}]}));
      }
      else rows.push('<td><td><td>');
    }
  });

  if (
       ((privat_yn==1) && (user_access("create personal category || admin personal category")))
       || ((privat_yn==0) && (oeffentlich_yn==0) && (user_access("create group category || admin group category")))
       || ((privat_yn==0) && (oeffentlich_yn==1) && (user_access("admin church category")))
      )
    rows.push('<tr><td><td><a href="#" class="add"><i>'+_("create.new.calendar")+'</i></a><td><td><td>'+form_renderImage({link:true, htmlclass:"add", src:"plus.png", width:20})+"<td>");

  rows.push('</table>');
  var elem = form_showDialog(_("admin.calendar"), rows.join(""), 500, 500, {
    [_("close")]: function() {
      elem.dialog("close");
      if (reload) window.location.reload();
    }
  });

  elem.find("a.options, a.add").click(function() {
    elem.dialog("close");
    editCategory($(this).attr("data-id"), privat_yn, oeffentlich_yn);
    return false;
  });
  elem.find("a.share").click(function() {
    elem.dialog("close");
    shareCategory($(this).attr("data-id"), privat_yn, oeffentlich_yn);
    return false;
  });
  elem.find("a.ical").click(function() {
    showICalDialog($(this).attr("data-id"));
    return false;
  });
  elem.find("a.delete").click(function() {
    var id=$(this).attr("data-id");
    var txt=_("really.delete.calendar.x",masterData.category[id].bezeichnung);
    $.confirm(txt,{
      title: _('request'),
      callEvent:function(){
        calWrite({func:"deleteCategory", id:id}, function(ok, info) {
          if (!ok) 
          $.alert(_("error.occured2")+" "+info,{title: _('error.occured'), confirmButton: _('close')});
          else {
            calCCType.hideData(id);
            delete masterData.category[id];
            elem.dialog("close");
            editCategories(privat_yn, oeffentlich_yn, true);
          }
        });
      },
      cancelEvent:function(){
      //$.alert('Canceled')
      },
      confirmButton: _('yes'),cancelButton: _('no')
    }) 
  });
}

function showICalDialog(id) {
  var rows=new Array();
  rows.push(_("public.dates.can.be.subscribed.if.iCal.is.supported")+'<br><br>');
  rows.push(form_renderInput({
    label:"<a target='_clean' href='"+masterData.base_url+"?q=churchcal/ical&security="+masterData.category[id].randomurl+"&id="+id+"'>iCal-URL</a>"
    + " &nbsp;|&nbsp; <a target='_clean' href='"+masterData.base_url.replace(/https|http/, "webcal")+"?q=churchcal/ical&security="+masterData.category[id].randomurl+"&id="+id+"'>WebCal-URL</a>",
    htmlclass:"ical-link",
    value:masterData.base_url+"?q=churchcal/ical&security="+masterData.category[id].randomurl+"&id="+id,
    disable:true}));
  var elem=form_showOkDialog(_("subscribe.calendar"), rows.join(""));
  elem.find("input.ical-link").select();

}

function needData(filtername, id) {
  if ((filtername=="filterRessourcen")) {
    calResourceType.needData(id);
  }
  else {
    // Wenn es sich um wirklich Kalendardaten handelt dann ist id>100, habe ich ja vorher addiert
    if (id>=100) {
      calCCType.needData(id-100);
      if ((filter["filterGruppenKalender"]!=null) && (churchcore_inArray(5, filter["filterGruppenKalender"].selected)))
        calAbsentsType.needData(0);
    }
    else if (id==1) calMyServicesType.needData(0);
    else if (id==2) calMyAbsentsType.needData(0);
    else if (id==4) calBirthdayType.needData(0);
    else if (id==5) calAbsentsType.needData(0);
    else if (id==6) calAllBirthdayType.needData(0);
  }
}
function hideData(filtername, id) {
  if ((filtername=="filterRessourcen")) {
    calResourceType.hideData(id);
  }
  else {
    // Wenn es sich um wirklich Kalendardaten handelt dann ist id>100, habe ich ja vorher addiert
    if (id>=100) {
      calCCType.hideData(id-100);
      if ((filter["filterGruppenKalender"]!=null) && (churchcore_inArray(5, filter["filterGruppenKalender"].selected))) {
        calAbsentsType.hideData(0);
        calAbsentsType.needData(0);
      }
    }
    else if (id==1) calMyServicesType.hideData(0);
    else if (id==2) calMyAbsentsType.hideData(0);
    else if (id==4) calBirthdayType.hideData(0);
    else if (id==5) calAbsentsType.hideData(0);
    else if (id==6) calAllBirthdayType.hideData(0);
  }
}

function renderChurchCategories() {
  var rows= new Array();
  if (viewName!="yearView") {
    var sortkey=0;
    var form=new CC_Form();

    if (!embedded) {
      form = new CC_Form(_("church.calendar")+" "+form_renderImage({cssid:"edit_church", src:"options.png", top:8, width:24, htmlclass:"pull-right"}));
      form.setHelp(_("church.calendar"));
    }

    var oeff_cals=new Object();
    if (churchcore_countObjectElements(masterData.category)>0) {
      if (embedded) {
        var dabei=false;
        each(churchcore_sortMasterData(masterData.category), function(k,a) {
          if ((a.oeffentlich_yn==0) && (a.privat_yn==0) && ((filterCategoryIds==null) || (churchcore_inArray(a.id, filterCategoryIds)))) {
            dabei=true;
            var title=a.bezeichnung;
            form_addEntryToSelectArray(oeff_cals,(a.id*1+100),title,sortkey);
            sortkey++;
          }
        });
        if (dabei) form_addEntryToSelectArray(oeff_cals,-2,'-',sortkey);  sortkey++;
      }

      each(churchcore_sortMasterData(masterData.category), function(k,a) {
        if ((a.oeffentlich_yn==1) && ((filterCategoryIds==null) || (churchcore_inArray(a.id, filterCategoryIds)))) {
          var title=a.bezeichnung;
          form_addEntryToSelectArray(oeff_cals,(a.id*1+100),title,sortkey);
          sortkey++;
        }
      });
    }

    if (masterData.auth["view churchdb"]) {
      if (sortkey>=0) {
        form_addEntryToSelectArray(oeff_cals,3,'-',sortkey);  sortkey++;
      }
      if (masterData.auth["view alldata"]) {
        form_addEntryToSelectArray(oeff_cals,4,_("cal.name.birthday.group"),sortkey, true);  sortkey++;
        form_addEntryToSelectArray(oeff_cals,6,_("cal.name.birthday.all"),sortkey, true);  sortkey++;
      }
      else {
        form_addEntryToSelectArray(oeff_cals,6,_("birthdays"),sortkey);  sortkey++;
      }
    }


    createMultiselect("filterGemeindekalendar", oeff_cals);

    if ((embedded) && (!minical)) {
      form.addHtml('<table width="100%"><tr>');
      if ((filterCategoryIds==null) || (filterCategoryIds.length>1))
        form.addHtml('<td width="190px"><div style="width:180px" id="filterGemeindekalendar"></div>');

      if  (viewName=="eventView") {
        form.addHtml('<td width="110px">');
        form.addInput({controlgroup:false, cssid:"searchEntry", placeholder:"Suche",htmlclass:"input-small search-query"});

        form.addHtml('<td width="50px"> &nbsp;');
        form.addImage({src:'cal.png', cssid:'showminical', size:24});
        form.addHtml('<div id="minicalendar" style="display:none; position:absolute;background:#e7eef4;z-index:8001; height:240px; max-width:350px"></div>');
      }

      var title="Kalender";
      if ($("#embeddedtitle").val()!=null) title=$("#embeddedtitle").val();
      form.addHtml('<td><font class="pull-right" style="font-size:180%">'+title+'</font> &nbsp; ');
      form.addHtml("</table>");
    }
    else if (!embedded){
      form.addHtml('<div id="filterGemeindekalendar"></div>');
    }
    /*
    if ((filterCategoryIds==null || !embedded) && (masterData.auth["view churchresource"])) {
      createMultiselect("filterRessourcen", masterData.resources);
      form.addHtml('<div id="filterRessourcen"></div>');
      each(masterData.resourceTypes, function(k,a) {
        filter["filterRessourcen"].addFunction(a.bezeichnung+" w&auml;hlen", function(b) {
          return b.resourcetype_id==a.id;
        });
      });

    }*/

    rows.push(form.render(true));
  }
  return rows.join("");
}

function renderFilterCalender() {
  var rows = new Array ();
  //rows.push('<legend>Kalenderauswahl</legend>');  
  rows.push('<div class="well filterCalender" style="overflow:scroll;height:'+(_calcCalendarHeight()+20)+'px">');
  rows.push('<div style="white-space: nowrap">');
  rows.push('<ul class="ct-ul-list">');

  function _renderCalenderEntry(name, id, color, textColor, desc) {
    var rows = new Array ();
    if (color==null) color="#000000";
    rows.push('<li class="hoveractor">');
    // Editable category, not personal calendar like service cal
    if (id>6) {
      rows.push('<span class="pull-right dropdown" data-id="'+id+'"><a href="#" class="dropdown-toggle" data-toggle="dropdown" data-id="'+id+'"><i class="icon-cog icon-white"></i></a>');
      rows.push('<ul class="dropdown-menu" role="menu" aria-labelledby="dLabel">');
      rows.push('<li><a href="#" class="options show-ical">'+_("subscribe")+'</a></li>');
      if (categoryAdminable(id-100)) {
        rows.push('<li><a href="#" class="options share">'+_("edit.permissions")+'</a></li>');
        rows.push('<li><a href="#" class="options edit-cal">'+_("edit.group.member.more.options")+'</a></li>');
      }
      if (masterData.user_pid>0) {
          rows.push('<li><a href="#" class="options notification">'+_("manage.mail.subscription")+'</a></li>');
      }
      rows.push('<li class="divider"></li>');
      rows.push('<li><a href="#" class="options enable-all">'+_("select.all")+'</a></li>');
      rows.push('<li><a href="#" class="options disable-all">'+_("deselect.all.other")+'</a></li>');
      rows.push('</ul></span>');
    }

    var checked=churchcore_inArray(id, churchcore_getArrStrAsArray(masterData.settings[name]));
    if (masterData.settings[name]==null && id>100) checked=true;
    if (filterCategoryIds!=null && churchcore_inArray(id-100, filterCategoryIds)) checked=true;
    if (filterCategoryIds==null && masterData.settings[name]==null && name=="filterGemeindekalendar") checked=true;
    rows.push('<span '
                +'data-checked="' + (checked ? 'true' : 'false') + '" '
                +'data-id="'+(id)+'" '
                +'data-name="'+name+'" '
                +'data-color="'+color+'" '
                +'data-textColor="'+textColor+'" '
                +'data-label="'+desc+'" '
                +'class="colorcheckbox" id="filterCalender_'+id+'"></span>');
//                +'data-textColor="'+textColor+'" '
    rows.push('</li>');
    return rows.join("");
  }

  // Church Calendar
  if (!embedded && user_access("admin church category")) {
    rows.push(form_renderImage({cssid:"edit_church", src:"options.png", top:0, width:24, htmlclass:"pull-right"}));
  }
  rows.push('<h4>'+_("church.calendar"));
  rows.push('</h4>');

  each(churchcore_sortData(masterData.category,"sortkey"), function(k, cat) {
    if ((cat.oeffentlich_yn==1) && (cat.privat_yn==0)) {
      rows.push(_renderCalenderEntry("filterGemeindekalendar", cat.id*1+100, cat.color, cat.textColor, cat.bezeichnung));
    }
  });
  rows.push('</ul>');

  // Group calendar
  var rows_cal = new Array();
  each(churchcore_sortData(masterData.category,"sortkey"), function(k, cat) {
    if ((cat.oeffentlich_yn==0) && (cat.privat_yn==0)) {
      rows_cal.push(_renderCalenderEntry("filterGruppenKalender", cat.id*1+100, cat.color, cat.textColor, cat.bezeichnung));
    }
  });
  if (!embedded && (rows_cal.length>0 || user_access("create group category"))) {
    rows.push('<ul class="ct-ul-list">');
    if (user_access("admin group category") || user_access("create group category"))
      rows.push(form_renderImage({cssid:"edit_group", src:"options.png", top:0, width:24, htmlclass:"pull-right"}));
    rows.push('<h4>'+_("group.calendar"));
    rows.push('</h4>');
    rows.push(rows_cal.join(""));
    rows.push('</ul><ul class="ct-ul-list">');
  }

  // Personal Calendar
  var rows_cal = new Array();
  each(churchcore_sortData(masterData.category,"sortkey"), function(k, cat) {
    if ((cat.oeffentlich_yn==0) && (cat.privat_yn==1)) {
      rows_cal.push(_renderCalenderEntry("filterPersonalKalender", cat.id*1+100, cat.color, cat.textColor, cat.bezeichnung));
    }
  });
  if (user_access("view churchservice")) {
    rows_cal.push(_renderCalenderEntry("filterPersonalKalender", 1, "blue", "white", _("my.services")));
    rows_cal.push(_renderCalenderEntry("filterPersonalKalender", 2, "lightgreen", "green", _("calendar.myabsence.name")));
  }
  if (masterData.auth["view churchdb"]) {
    if (masterData.auth["view alldata"]) {
      rows_cal.push(_renderCalenderEntry("filterPersonalKalender", 4, "lightblue", "blue", _("cal.name.birthday.group")));
      rows_cal.push(_renderCalenderEntry("filterPersonalKalender", 6, "lightblue", "blue", _("cal.name.birthday.all")));
    }
    else {
      rows_cal.push(_renderCalenderEntry("filterPersonalKalender", 6, "lightblue", "blue", _("birthdays")));
    }
  }
  if (user_access("view churchservice")) {
    rows_cal.push(_renderCalenderEntry("filterGruppenKalender", 5, "red", "white", _("calendar.groupabsences.name")));
  }
  if (!embedded && (rows_cal.length>0 || user_access("create personal category") || user_access("admin personal category"))) {
    rows.push('<ul class="ct-ul-list">');
    if (user_access("admin personal category") || user_access("create personal category"))
      rows.push(form_renderImage({cssid:"edit_personal", src:"options.png", top:0, width:24, htmlclass:"pull-right"}));
    rows.push('<h4>'+_("personal.calendar"));
    rows.push('</h4>');
    rows.push(rows_cal.join(""));
    rows.push('</ul><ul class="ct-ul-list">');
  }

  $("#filterCalender").html(rows.join(""));

  $( window ).resize(function() {
     $("div.filterCalender").css("height",(_calcCalendarHeight()+20)+"px");
  });

  $("#filterCalender").find("a.options").click(function() {
    var id=$(this).parents("span").attr("data-id");
    if (id>100) id=id-100;
    if ($(this).hasClass("edit-cal")) {
      editCategory(id);
    }
    else if ($(this).hasClass("show-ical")) {
      showICalDialog(id);
    }
    else if ($(this).hasClass("share")) {
      shareCategory(id);
    }
    else if ($(this).hasClass("notification")) {
      form_editNotification("category", id);
    }
    else if ($(this).hasClass("enable-all")) {
      each(masterData.category, function(k,a) {
        if (a.oeffentlich_yn == masterData.category[id].oeffentlich_yn
             && a.privat_yn == masterData.category[id].privat_yn)
          $("span.colorcheckbox[data-id="+(a.id*1+100)+"]").colorcheckbox("check", true);
      });
    }
    else if ($(this).hasClass("disable-all")) {
      each(masterData.category, function(k,a) {
        if (a.oeffentlich_yn == masterData.category[id].oeffentlich_yn
          && a.privat_yn == masterData.category[id].privat_yn
          && a.id != id)
          $("span.colorcheckbox[data-id="+(a.id*1+100)+"]").colorcheckbox("check", false);
        });
    }

  });

  $(".colorcheckbox").each(function() {
    var isChecked = $(this).attr("data-checked") === "true";
    $(this).colorcheckbox({
      checked: isChecked,
      color: $(this).attr("data-color"),
      textColor: $(this).attr("data-textColor"),
      name: $(this).attr("data-name"),
      label: $(this).attr("data-label"),
      id: $(this).attr("data-id"),
      change: function(checked, id, name) {
        var arr = churchcore_getArrStrAsArray(masterData.settings[name]);
        if (checked) {
          needData("", id);
          //arr.push(id);
          if (arr.indexOf(id) == -1) arr.push(id);
        }
        else {
          hideData("", id);
          var index = arr.indexOf(id);
          if (index >= 0) arr.splice(index, 1);
        }
        masterData.settings[name]="["+arr.join(",")+"]";
        calWrite({func:"saveSetting", sub:name, val:masterData.settings[name]});
      }
    });
    if (isChecked) needData("", $(this).attr("data-id"));
  });

  $(".hoveractor").off("hover");
  $(".hoveractor").hover(
      function () {
        $(this).find("span.hoverreactor").fadeIn('fast',function() {});
      },
      function () {
        $(this).find("span.hoverreactor").fadeOut('fast');
      }
    );
}

$(document).ready(function() {
  churchInterface.setModulename("churchcal");
  if ($("#filtercategory_id").val()!=null) {
    filterCategoryIds=$("#filtercategory_id").val().split(",");
    filterId=$("#filterevent_id").val();
  }

  if ($("#printview").length!=0) {
    printview=true;
    $("#cdb_filter").hide();
  }
  $("#cdb_content").append('<div id="popupmenu"></div>');
  if ($("#isembedded").length!=0) embedded=true;
  if ($("#isminical").length!=0) minical=true;
  if ($("#entries").length!=0) max_entries=$("#entries").val();
  
  calLoadMasterData(function() {
    showTooltip = masterData.settings.showTooltip==null || masterData.settings.showTooltip==1;

    if ($("#viewname").val()!=null) viewName=$("#viewname").val();
    initCalendarView();
    var rows= new Array();

    if ((viewName=="eventView") && (!embedded)) {
      rows.push('<div id="minicalendar" style="height:240px; max-width:350px"></div><br/><br/><br/>');
    }
    if (!embedded) {
      rows.push('<div id="filterCalender"></div>');
    }
    else {
      // All together in one well div.
      rows.push(renderChurchCategories());
    }


    $("#cdb_filter").html(rows.join(""));
    renderFilterCalender();

    if (!embedded) {
      filterMultiselect("filterMeineKalender", _("personal.calendar"));
    }
    else {
      filterMultiselect("filterGemeindekalendar", _("calendar"));
    }
    //filterMultiselect("filterRessourcen", _("resources"));

    if (embedded) {
      $("#searchEntry").keyup(function() {
        filterName=$(this).val();
        send2Calendar("render");
      });
      $("#searchEntry").keydown(function(a) {
        if (a.keyCode==13) return false;
      });
      $("#searchEntry").focus();
    }

    $("#edit_personal").click(function() {
      editCategories(1, 0);
      return false;
    });
    $("#edit_group").click(function() {
      editCategories(0, 0);
      return false;
    });
    $("#create_group_cal").click(function() {
      editCategory(null, 0, 0);
      return false;
    });
    $("#edit_church").click(function() {
      editCategories(0, 1);
      return false;
    });
    $("#showminical").click(function() {
      $("#minicalendar").toggle();
      return false;
    });
    $("#abo").click(function() {
      var rows=new Array();
      rows.push(_("public.dates.can.be.subscribed.if.iCal.is.supported")+'<br><br>');
      var id=$(this).attr("data-id");
      //      rows.push(form_renderInput({label:"iCal-URL", value:masterData.base_url+"?q=churchcal/ical", disable:true}));
      rows.push(form_renderInput({
        label:"<a href='"+masterData.base_url+"?q=churchcal/ical'>iCal-URL</a> &nbsp;|&nbsp; "
              +"<a href='"+masterData.base_url.replace(/https|http/, "webcal")+"?q=churchcal/ical'>WebCal-URL</a>",
        value:masterData.base_url+"?q=churchcal/ical",
        disable:true
      }));
      form_showOkDialog(_("subscribe.calendar"), rows.join(""));
      return false;
    });

    //Sucht sich die Kalender zusammen die neu geholt werden m�ssen
    each(filter, function(k,a) {
      if (a.data!=null)
      each(a.data, function(i,s) {
        // Wenn es ausgew�hlt ist
        if (churchcore_inArray(i, a.selected)) {
          needData(k, s.id);
        }
        else {
          hideData(k, s.id);
        }
      });
    });
  });
});
