/**
 * Format the result of getEventChangeImpact()
 * @param {[type]} data
 * @param {[type]} func if confirm(true) otherwise (false)
 */

function confirmImpactOfEventChange(data, func) {
  var rows = new Array();
  var showConfirm = false;
  //console.log("confirmImpactOfEventChange", data);
  if (data.hint!=null) {
    rows.push('<p>' + data.hint);
    showConfirm = true;
  }

  // Render Impacts of Cal
  if (churchcore_countObjectElements(data.cal)>0) {
    rows.push('<h4>'+ _("changes.in.x", masterData.churchcal_name) +'</h4><ul>');
    var dates = new Object();
    each(data.cal, function(k, a) {
      rows.push('<li>' + _("date") + ": " + a.startdate.toDateEn(false).toStringDe(false) + '<ul>');
      var fields = new Array();
      each(a.changes, function(j, c) {
        //        showConfirm = true;
        if (c["old"] == null) fields.push(_(j) + ": " + c["new"] + '<br>');
        else fields.push(_(j) + ": " + c["new"] + ' <span class="old">' + c["old"] + "</span>");
      });
      rows.push(fields.join(",<br>"));
      rows.push('</ul>');
    });
    rows.push('</ul>');
  }

  // Render Impacts of bookings
  if (churchcore_countObjectElements(data.bookings)>0) {
    var dates = new Object();
    each(data.bookings, function(k, a) {
      if (a.status.indexOf("no.change")!=0) {
          if (dates[a.startdate] == null) dates[a.startdate] = new Array();
          dates[a.startdate].push(a);
      }
    });
    var rows_cr = new Array();
    each(dates, function(k, a) {
      //rows_cr.push('<li>' + _("date") + ": " +  k.toDateEn(false).toStringDe(false) + '<ul>'); //hier gibt es kein startdatum
      //console.log("a",a);
      var sameBookingID = null; 
      each(a, function(i,b) {
        //console.log("b",b);
        if(sameBookingID!=b.booking.id){ //241109-JT: Damit Änderungen in einer Serie nicht doppelt gezeigt werden, bei der gleichen Booking-ID
          if(b.booking.status_id!=99){
            rows_cr.push('<li><b>' + masterData.resources[b.booking.resource_id].bezeichnung+':   ('+_(b.status)+')</b><br>');
            if (b.changes == null) {
              if (b.status != "new" ) {
                showConfirm = true;
                rows_cr.push('<b><i>'+_(b.status)+'</i></b>');
              }
            }
            else {
              var fields = new Array();
              each(b.changes, function(j, c) {
                showConfirm = true;
                if ((j == 'status')) {
                  fields.push('<b><span >'+_(j) + ': </span>');
                  fields.push('<span class="red" style="color: red;">' + c["new"] + '</span></b>');
                  if (c["old"] != null) fields.push(' <b><span class="old">' + c["old"] + '</span></b><br>') 
                  else fields.push('<br>');                
                }
                else if (j == 'conflicts') fields.push('<span class="conflicts"><ul><b>'+_(j) + ': ' + c +'</b></ul></span>');
                else if (c["old"] == null) fields.push(_(j) + ': ' + c["new"] + '<br>'); //240217-JT: bei neuer Ressurce wird nun auch das Begin/Ende-Datum mit gezeigt.
                else fields.push(_(j) + ': ' + c["new"] + ' <span class="old">' + c["old"] + '</span><br>');
              });
              rows_cr.push(fields.join(""));
              rows_cr.push('<br>');
            }
          }
          sameBookingID=b.booking.id;
        }
      });
      rows_cr.push('</ul>');
    });
    if (rows_cr.length > 0) {
      rows.push('<h4>' + _("impact.on.x", masterData.churchresource_name) + '</h4><ul>');
      rows.push(rows_cr.join(""));
      rows.push('</ul>');
    }
  }

  // Render impact of services
  if (churchcore_countObjectElements(data.services)>0) {
    showConfirm=true;
    //console.log("churchcore_countObjectElements",data.services);
    rows.push('<h4>'+ _("impact.on.x", masterData.churchservice_name)+'</h4>');
    rows.push('<ul>');
    each(data.services, function(k,a) {
      rows.push('<li>' + a.date.toDateEn().toStringDe(true) +" " + a.service + ": " + a.name);
      if ( !a.confirmed ) rows.push('? <i>(' + _("not.approved") + ')</i>');
      else rows.push('<i> (' + _("approved") + ')</i>');
    });
    rows.push('</ul>');
  }

  // Check if there is something to confirm
  if (rows.length==0 || !showConfirm) func(true);
  else {
    $txt = _("the.following.changes.have.impact.on.other.modules.please.check") + rows.join("");
    var elem = form_showDialog(_("approve.impact"), $txt, 500, 500, {
      [_("execute")]: function() {
        elem.dialog("close");
        func(true);
      },
      [_("cancel")]: function() {
        elem.dialog("close");
        func(false);
      }
    });
    //elem.dialog("addcancelbutton"); //240114-JT: Die Funktion ist falsch und muss bei cancel als separater func(false) hinterlegt werden.
  }
}

function eventDifferentDates(a, b) {
  if (a.startdate.getTime()!=b.startdate.getTime() ||
      a.enddate.getTime()!=b.enddate.getTime())
    return true;

  if (a.repeat_id!=b.repeat_id)
    return true;

  if (a.repeat_id>0) {
    if ((a.repeat_until==null && b.repeat_id!=null) ||
      (a.repeat_until!=null && b.repeat_id==null) ||
      (a.repeat_until!=null && b.repeat_until!=null && a.repeat_until.getTime()!=b.repeat_until.getTime()))
    return true;
  }

  if (JSON.stringify(a.exceptions)!=JSON.stringify(b.exceptions))
    return true;

  if (JSON.stringify(a.additions)!=JSON.stringify(b.additions))
    return true;

  return false;
}

// Object CCEvent

/**
 * Read the date in format En or as Date. If d is null, then it returns null
 * @param {[type]} d
 */
function readDate(d) {
  if (d == null) return null;
  else if (d instanceof Date) return d;
  else return d.toDateEn(true);
}

function CCEvent(source, name) {
  var t = this;
  var eventType = typeof name === "string" && name !== "" ? name : "Event";
  t.startdate = null;
  t.enddate = null;
  t.repeat_id = 0;
  t.name = eventType;
  t.saveSuccess = function() {$.alert("Please overwrite saveSuccess!", {title: _("title.alert"), confirmButton: _("close")});};
  t.saveSplitSuccess = function() {$.alert("Please overwrite saveSplitSuccess!",{title: _("title.alert"), confirmButton: _("close")});};
  if (source != null && typeof source === "object") {
    each(source, function(k, a) {
      if (k === "name") return;
      if (k === "saveSuccess" || k === "saveSplitSuccess") return;
      if (
        k === "startdate" ||
        k === "enddate" ||
        k === "cal_startdate" ||
        k === "cal_enddate" ||
        k === "repeat_until"
      ) {
        t[k] = readDate(a);
      }
      else t[k] = a;
    });
  }
  t.name = eventType;
}


/**
 * Delete all functions of the event object
 */
CCEvent.prototype.clean = function () {
  if (this == null || typeof this.clone !== "function") {
    console.error("CCEvent.clean wurde ohne gültiges CCEvent aufgerufen", this);
    return {};
  }
  var cleanedEvent = this.clone();
  Object.keys(cleanedEvent).forEach(function (key) {
      if (typeof cleanedEvent[key] === "function") delete cleanedEvent[key];
    }
  );
  return cleanedEvent;
};

CCEvent.prototype.clone = function () {
    var sourceEvent = this;
    var eventType = typeof sourceEvent.name === "string" && sourceEvent.name !== "" ? sourceEvent.name : "Event";
    var clonedEvent = new CCEvent(null,eventType);
    $.extend(true,clonedEvent,sourceEvent);
    if (clonedEvent.csevents == null) {
        clonedEvent.csevents = {};
    }
    else if (clonedEvent.csevents instanceof Array) {
        var csEventsObject = {};
        Object.keys(clonedEvent.csevents).forEach(function(key) {
            if (clonedEvent.csevents[key] != null) csEventsObject[key] = clonedEvent.csevents[key];
        });
        clonedEvent.csevents = csEventsObject;
    }
    clonedEvent.name = eventType;
    if (sourceEvent.startdate != null) clonedEvent.startdate = new Date(sourceEvent.startdate.getTime());
    if (sourceEvent.enddate != null) clonedEvent.enddate = new Date(sourceEvent.enddate.getTime());
    if (sourceEvent.repeat_until != null) clonedEvent.repeat_until = new Date(sourceEvent.repeat_until.getTime());
    if (clonedEvent.csevents != null) {
        each(clonedEvent.csevents, function (_, csevent) {
            if (csevent != null && csevent.startdate != null) csevent.startdate = new Date(csevent.startdate.getTime());
        });
    }
    if (clonedEvent.cc_cal_id == null) delete clonedEvent.cc_cal_id;
    return clonedEvent;
};

/**
 * Add an additional manual date to the event
 * @param {Date} date
 * @param {Number} with_repeat_yn default 0
 */
CCEvent.prototype.addAddition = function (date, with_repeat_yn) {
  var t = this;
  if (t.additions == null)
    t.additions = new Object();
  else if (t.additions instanceof Array) {
    // Change array to object, for adding -1 etc.
    t.additions = t.additions.reduce(function(o, v, i) {
      o[i] = v;
      return o;
    }, {});
  }
  if (t.exceptionids == null) t.exceptionids = 0;
  t.exceptionids = t.exceptionids - 1;
  if (with_repeat_yn == null) with_repeat_yn = 0;
  t.additions[t.exceptionids] = {
    id: t.exceptionids,
    add_date: date.toStringEn(),
    with_repeat_yn: with_repeat_yn
  };
}

/**
 * [_addException description]
 * @param {[type]} currentEvent
 * @param {[type]} date
 * @param {[type]} deleteCS default false, true means csevents will be deleted, otherwise action:delete
 */
CCEvent.prototype.addException = function (date, deleteCS) {
  var t = this;
  if (t.exceptions==null) t.exceptions = new Object();
  else if (t.exceptions instanceof Array) {
    // Change array to object, for adding -1 etc.
    t.exceptions = t.exceptions.reduce(function(o, v, i) {
      o[i] = v;
      return o;
    }, {});
  }
  if (t.exceptionids==null) t.exceptionids = 0;
  t.exceptionids = t.exceptionids-1;
  t.exceptions[t.exceptionids]
        ={id:t.exceptionids, except_date_start:date.toStringEn(), except_date_end:date.toStringEn()};
  // Add Exception for CS Events
  var csId = getCSEventId(t, date, true);
  if (csId!=null) {
    if (deleteCS==null || !deleteCS) t.csevents[csId].action="delete";
    else delete t.csevents[csId];
  }
}

//240907-JT: Übernahme aus cr_weekview.js
//20261105-JT: Damit die exception-Ressourcen auch in der CR-Tabelle landen für Serienausnahmen
CCEvent.prototype.addBookingsException = function(booking, date) {
    if (booking.exceptions == null) booking.exceptions = new Object();
    else if (booking.exceptions instanceof Array) {
        booking.exceptions = booking.exceptions.reduce(function(o, v, i) {
            o[i] = v;
            return o;
        }, {});
    }
    if (booking.exceptionids == null) booking.exceptionids = 0;
    booking.exceptionids = booking.exceptionids - 1;
    booking.exceptions[booking.exceptionids] = {
        id: booking.exceptionids,
        except_date_start: date.toStringEn(),
        except_date_end: date.toStringEn()
    };
    return booking;
}

/**
 * Write event data through the typed ChurchCal API when available.
 *
 * ChurchResource and other modules keep using the legacy writer.
 *
 * @param {Object} obj Request payload.
 * @param {Function} callback Callback receiving `(ok, data)`.
 * @returns {void}
 */
function ctEventWrite(obj, callback) {
  if (window.ChurchCalApi && window.ChurchCalApi.write) {
    window.ChurchCalApi.write(obj, callback);
    return;
  }
  churchInterface.jsendWrite(obj, callback);
}

CCEvent.prototype.save = function (originEvent, func) {
  var newEvent = this;
  if (typeof newEvent.clean !== "function") {
    console.error("CCEvent.save: clean fehlt", newEvent);
    if (func != null) {func(false);}
    return;
  }
  var requestData = newEvent.clean();
  if (newEvent.id != null) {
    requestData.func = "update" + newEvent.name;
    requestData.currentEvent_id = newEvent.id;
  }
  else {
    requestData.func = "create" + newEvent.name;
  }
  //console.log("Zu sendende Ereignisdaten",requestData);
  if (requestData.category_id == null || requestData.category_id === "") {
    console.error("CCEvent.save: category_id fehlt",{
        requestData: requestData,
        newEvent: newEvent,
        originEvent: originEvent
      }
    );
    $.alert("Der Termin kann nicht gespeichert werden, weil kein Kalender zugeordnet ist.",{title: _("error"),confirmButton: _("close")});
    if (func != null) {func(false);}
    return;
  }
  ctEventWrite(requestData, function (ok, data) {
      if (!ok) {
        $.alert(_("error.occured") + ": " + data,{title:_("title.alert"),confirmButton:_("close")});
        if (func != null) func(false);
        return;
      }
      saveCalSuccess(newEvent, originEvent, data);
      if (func != null) {func(true);}
    }
  );
};


/**
 * Saves the splitted events to the server and refresh FullCalender
 * @param {Object} newEvent
 * @param {Object} pastEvent
 * @param {Object} originEvent
 * @param {Function} func func(flase) or func(true)
 */
CCEvent.prototype.saveSplitted = function (newEvent, pastEvent, splitDate, untilEnd, func) {
  var t = this;
  // If special case, pastEvent is not necessary (see doSplit() for more informations)
  // Second possiblite: No series, so no pastEvent
  // Third one: If I only click on delete, then newEvent is pastEvent to prevent creating new event
  
  //JT 261004
  //if (pastEvent == null || pastEvent.id == newEvent.id) {
  //  newEvent.save(t, func);
  //}
  if (pastEvent == null || (pastEvent.id != null && pastEvent.id == newEvent.id)) {
    if (typeof t.saveSuccess === "function") {
      newEvent.saveSuccess = t.saveSuccess;
    }
    if (typeof t.saveSplitSuccess === "function") {
      newEvent.saveSplitSuccess = t.saveSplitSuccess;
    }
    //console.log("saveSplitted: normaler Speicherweg", newEvent);
    newEvent.save(t, func);
    return;
  }
  else {
    var o = {
      func : "saveSplitted" + t.name,
      newEvent : newEvent,
      pastEvent : pastEvent,
      splitDate : splitDate,
      untilEnd_yn : ( untilEnd ? 1 : 0 )
    };
    if (t.type != null) o.type = t.type;
    ctEventWrite(o, function(ok, data) {
      if (!ok) {
        $.alert(_("error.occured") +": "+  data,{title: _('title.alert'), confirmButton: _('close')});
        if (func!=null) func(false);
        return;
      }
      else {
        if (newEvent.id == null) newEvent.id = data.id;
        if (newEvent.bookings!=null) each(data.bookingIds, function(k,a) {
          newEvent.bookings[k].id = a;
          newEvent.bookings[a] = newEvent.bookings[k];
          delete newEvent.bookings[k];
        });
        t.saveSplitSuccess(newEvent, pastEvent, t);
        if (func!=null) func(true);
      }
    });
  }
}

/**
 * Is same Id
 * @param {Object} event
 */
CCEvent.prototype.isEqual = function (event) {
  return (event !=null && this.id == event.id);
};


/**
 * Ask user to doSplit. When event is no series, it will func(false)
 * @param {[type]} myEvent
 * @param {[type]} position (clientX, clientY)
 * @param {[type]} func (null = cancel || false=single event or single event in series || true=untilEnd)
 */
CCEvent.prototype.askForSplit = function (position, func) {
  var t = this;
  if (!t.isSeries()) func(false);
  // When no position is given, it is called from startpage, so display whole series
  else if (position == null || position.clientX == null) (func(true));
  else {
    $("#popupmenu").popupmenu({
      entries: [_("only.change.this.appointment"), _("current.and.following"), _("cancel")],
      pos: position,
      remove: function() {
        func(null);
      },
      click: function(result) {
        if (result==0) func(false);
        else if (result==1) func(true);
        else func(null);
      }
    });
    $("#popupmenu").popupmenu("show");
  }
};

/**
 * Splits the current Event into two, one for the past and one for the new one created.
 * If this is not a series, just return a cloned event and pastEvent is null
 * func(newEvent, pastEvent)
 */
CCEvent.prototype.doSplit = function (splitDate, untilEnd, func) {
  var t = this;
  var newEvent = t.clone();

  // if this is not a series, nothing to do!
  if (!t.isSeries()) {
    //console.log("keine Serie");    
    func(newEvent, null);
  }
  else {
    splitDate = splitDate.withoutTime();
    var delta = splitDate.getTime() - t.startdate.withoutTime().getTime();
    var pastEvent = t.clone();
    newEvent.startdate = new Date( newEvent.startdate.getTime() + delta );
    newEvent.enddate = new Date( newEvent.enddate.getTime() + delta );
    newEvent.old_id = newEvent.id;
    newEvent.copyevent = true; //241103-JT: Damit die Booking-prüfung möglich wird

    if (!untilEnd) {  // Only single day
      delete newEvent.id;
      newbookingid=-1;
      reIdBookings(newEvent);
      pastEvent.addException(splitDate, true);
      newEvent.repeat_id = 0;
      deleteOlderExceptionsAndAdditions(newEvent, splitDate, true);
      deleteNewerExceptionsAndAdditions(newEvent, splitDate, true);
      delete newEvent.repeat_until;
      delete newEvent.exceptions;
      delete newEvent.additions;
      //console.log('doSplit',newEvent,pastEvent);
      func(newEvent, pastEvent);
    }
    else {  // Split until end
      // If editing first of series, change the whole series, no new Event is neccesary
      if (t.startdate.withoutTime().getTime() == splitDate.getTime()) func(newEvent, null);
      else {
        delete newEvent.id;
        reIdBookings(newEvent);
        deleteOlderExceptionsAndAdditions(newEvent, splitDate, true);
        // Change repeat until date
        var d = new Date(splitDate.getTime());
        d.addDays(-1);
        pastEvent.repeat_until = d;
        deleteNewerExceptionsAndAdditions(pastEvent, splitDate, true);
        //console.log('doSplitMoreDays',newEvent,pastEvent);
        func(newEvent, pastEvent);
      }
    }
  }
}

var newbookingid=-1;
function reIdBookings(newEvent) {
  each(newEvent.bookings, function(k, a) {
    if (k > 0) {
      a.old_id = a.id;
      delete a.id;
      newEvent.bookings[newbookingid] = a;
      delete newEvent.bookings[k];
      newbookingid = newbookingid - 1;
    }
  });
  return newEvent;
}

CCEvent.prototype.isSeries = function () {
  var t = this;
  return t.repeat_id != null && t.repeat_id > 0;
}



//240418-JT: Herübergeholt aus cr_weekview - calcConflicts
function cc_getCRBooking(a) {
  var event = new CCEvent(a);
  //event.saveSuccess = saveCRSuccess;
  //event.saveSplitSuccess = saveSplitCRSuccess;
  event.name = "Booking";
  return event;
}

function cc_getAllBookings() {
  var allBookings = new Object();
  churchInterface.jsendRead({func:"getBookings" }, function(ok, json) {
    each(json, function(k,a) {
      allBookings[a.id]=cc_getCRBooking(a);
      });
  }, false, null, "churchresource");  // async ist bewusst ausgeschaltet mit dem false !!!
  return allBookings;
}

// Die funktion eventuell umstellen, da ein synchroner Request verwendetwird und damit der der Browser-Thread blockiert wird.
// ToDo - Test, ob es etwa bringt!
function cc_getAllBookings_neu() {
  return new Promise((resolve, reject) => {
    churchInterface.jsendRead({ func: "getBookings" }, function (ok, json) {
        if (!ok) {
          reject(json);
          return;
        }
        const allBookings = {};
        each(json, function (_, booking) {
          allBookings[booking.id] = cc_getCRBooking(booking);
        });
        resolve(allBookings);
      }, true, false, "churchresource");
  });
}

function cc_buildDates() {
  var datesIndex=new Object();
  if (allBookings!=null) {
    each(allBookings, function(k,a) {
      if (a!=null) {
        each(churchcore_getAllDatesWithRepeats(a), function(i, ds) {
          // while-Schleife, da es ein Termin �ber mehrere Tage sein kann
          var go_through_days=new Date(ds.startdate);
          while (go_through_days.toStringEn(false)<=ds.enddate.toStringEn(false)) {
            var year=datesIndex[go_through_days.getFullYear()];
            if (year==null) year=new Array();
            var month=year[go_through_days.getMonth()+1];
            if (month==null) month=new Array();
            var day=month[go_through_days.getDate()];
            if (day==null) day=new Array();
            ds.id=a.id;
            day.push(ds);
            month[go_through_days.getDate()]=day;
            year[go_through_days.getMonth()+1]=month;
            datesIndex[go_through_days.getFullYear()]=year; 
            go_through_days.addDays(1);
          }
        });
      }
    });
  }
  //console.log("buildDatesCR_datesIndex", datesIndex);
  return datesIndex;
}

CCEvent.prototype.cc_calcConflicts = function(new_b, resource_id, withoutID){
  // Put txt in objects, so that no repeat conflicts will be shown through
  // Dates with conflicts over more days
  var t=this;
  var rows = new Object();
  var alreadyListed = new Object();
  var IndexedBookingsCR = [];

  //console.log("cc_calcConflicts_b",new_b);
  each(churchcore_getAllDatesWithRepeats(new_b), function(k, ds) {
      var e = new Date(ds.enddate.getTime()); e.addDays(1); // Add 1 day of full day dates // warum???
      each(t.cc_getIndexedBookings(ds.startdate, e), function(i,conflict) {
        IndexedBookingsCR = t.cc_getIndexedBookings(ds.startdate, ds.enddate)
        var booking=allBookings[conflict.id];
        if ((booking!=null) && (booking.resource_id==resource_id)
            && (new_b.id!=booking.id)
            && (booking.id!=withoutID) //241109-JT: Die ID-Nummer muss passen und nicht das alles gleich sein muss!
              //&& (!booking.isEqual(withoutEvent))
            && (masterData.resources[resource_id].virtual_yn==0)) {
          if ((booking.status_id==1) || (booking.status_id==2)) {
            if (churchcore_datesInConflict(ds.startdate, ds.enddate, conflict.startdate, conflict.enddate)) {
              alreadyListed[ds.startdate.getTime()] = true;
              if (conflict.startdate.sameDay(conflict.enddate)) {
                rows[conflict.startdate.toStringDe(true)+' - '+conflict.enddate.toStringDeTime()+': > '+booking.text +' < ('+_("from")+': '+booking.person_name +')'] = true;
              }
              else {
                rows[conflict.startdate.toStringDe(true)+' - '+conflict.enddate.toStringDe(true)+': > '+booking.text +' < ('+_("from")+': '+booking.person_name +')'] = true;
              }
            }
          }
        }
      });
    });
  var txt = "";
  each (rows, function(k, a) {
    txt = txt + '<li>' + k; 
  })
  return txt;
}
;


/*
 * Get Dates for startdate d. e can be null. Otherwise it will return all bookings between d and e
 * @param d startdate
 * @param e enddate
 */
CCEvent.prototype.cc_getIndexedBookings = function(d, e){
  var t = this;
  if (e===null) {
    if ((datesIndex===null) || (datesIndex[d.getFullYear()]===null) ||
        (datesIndex[d.getFullYear()][d.getMonth()+1]===null)
        || (datesIndex[d.getFullYear()][d.getMonth()+1][d.getDate()]===null)
        )
      return new Array();
    return datesIndex[d.getFullYear()][d.getMonth()+1][d.getDate()];
  }
  else {
    var go=new Date(d.getTime());
    //console.log("cc_getIndexedBookings_go", go);
    var arr=new Array();
    while (go.getTime()<e.getTime()) {
      if (datesIndex!==null && datesIndex[go.getFullYear()]!==null && datesIndex[go.getFullYear()]!==undefined &&
        datesIndex[go.getFullYear()][go.getMonth()+1]!==null && datesIndex[go.getFullYear()][go.getMonth()+1]!==undefined &&
        datesIndex[go.getFullYear()][go.getMonth()+1][go.getDate()]!==null && datesIndex[go.getFullYear()][go.getMonth()+1][go.getDate()]!==undefined)
        arr=arr.concat(datesIndex[go.getFullYear()][go.getMonth()+1][go.getDate()]);
      go.addDays(1);
    }
    //console.log("cc_getIndexedBookings_arr", arr);
    return arr;
  }
}


/**
 * Checks the impact of the event changes on the the server and display a dialog when there is
 * something to confirm.
 * @param newEvent - Changed Event
 * @param originEvent - Origin Event
 * @param splitDate - Where the Event should be devided
 * @param func Function callback with func(true) or func(false)
 */
CCEvent.prototype.prooveEventChangeImpact = function (newEvent, pastEvent, splitDate, untilEnd, func) {
  var t = this;
  // If it is an existing event, otherwise there nothing to prove
  //console.log("prooveEventChangeImpact", newEvent, pastEvent, splitDate, untilEnd, func); 
  if (t.id == null) {
    func(true);
    return;
  }
  var o = new Object();
  o.func = "getEventChangeImpact";
  o.newEvent = newEvent;
  o.pastEvent = pastEvent;
  o.originEvent = t;
  o.splitDate = splitDate;
  o.untilEnd_yn = (untilEnd ? 1 : 0);
  //console.log("getEventChangeImpact", o); 
  
  ctEventWrite(o, function(ok, data) {
    if (!ok) {
      $.alert(_("error.occured") +": "+ data,{title: _('title.alert'), confirmButton: _('close')});
      if (func!=null) func(false);
    }
    else { confirmImpactOfEventChange(data, function(ok) { func(ok); }); }
  });
}

function getCSEventId(currentEvent, date, withoutTime) {
  var id=null;
  if (withoutTime==null) withoutTime=false;
  each(currentEvent.csevents, function(k,e) {
    if ((withoutTime && e.startdate.withoutTime().getTime()==date.withoutTime().getTime())
        || (!withoutTime && e.startdate.getTime()==date.getTime())) {
      id=k;
      return false;
    }
  });
  return id;
}

function addCSEvent(currentEvent, csevent) {
    if (currentEvent.csevents == null) {
        currentEvent.csevents = {};
    }
    else if (currentEvent.csevents instanceof Array) {
        var csEventsObject = {};
        Object.keys(currentEvent.csevents).forEach(function(key) {
            if (currentEvent.csevents[key] != null) csEventsObject[key] = currentEvent.csevents[key];
        });
        currentEvent.csevents = csEventsObject;
    }
    if (currentEvent.newCSEventId == null) currentEvent.newCSEventId = 0;
    currentEvent.newCSEventId--;
    currentEvent.csevents[currentEvent.newCSEventId] = csevent;
}

/*function addCSEvent(currentEvent, csevent) {
  if (currentEvent.newCSEventId == null) currentEvent.newCSEventId = 0;
  currentEvent.newCSEventId = currentEvent.newCSEventId - 1;
  if (currentEvent.csevents == null) currentEvent.csevents = new Object();
  currentEvent.csevents[currentEvent.newCSEventId] = csevent;
}*/

/**
 * [deleteNewerExceptionsAndAdditions description]
 * @param {[type]} event
 * @param {[type]} date
 * @param {[type]} deleteCS default false, true means csevents will be deleted, otherwise action:delete
 */
function deleteNewerExceptionsAndAdditions(event, date, deleteCS) {
  each(event.exceptions, function(k,a) {
    if ((a != null) && (a.except_date_start.toDateEn(false).getTime() > date.getTime())) {
      delete event.exceptions[k];
    }
  });
  each(event.additions, function(k,a) {
    if ((a != null) && (a.add_date.toDateEn(false).getTime() >= date.getTime())) {
      delete event.additions[k];
    }
  });
  each(event.csevents, function(k,a) {
    if ((a != null) && (a.startdate.withoutTime().getTime() >= date.getTime())) {
      if (deleteCS==null || !deleteCS) event.csevents[k].action="delete";
      else delete event.csevents[k];
    }
  })
}

/**
 * [deleteOlderExceptionsAndAdditions description]
 * @param {[type]} event
 * @param {[type]} date
 * @param {[type]} deleteCS default false, true means csevents will be deleted, otherwise action:delete
 */
function deleteOlderExceptionsAndAdditions(event, date, deleteCS) {
  each(event.exceptions, function(k,a) {
    if ((a != null) && (a.except_date_start.toDateEn(false).getTime() < date.getTime())) {
      delete(event.exceptions[k]);
    }
  });
  each(event.additions, function(k,a) {
    if ((a != null) && (a.add_date.toDateEn(false).getTime() <= date.getTime())) {
      delete(event.additions[k]);
    }
  });
  each(event.csevents, function(k,a) {
    if ((a != null) && (a.startdate.withoutTime().getTime() < date.getTime())) {
      if (deleteCS==null || !deleteCS) event.csevents[k].action="delete";
      else delete event.csevents[k];
    }
  })
}
