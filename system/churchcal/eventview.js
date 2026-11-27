
//var fc = $.eventCalendar = { version: "1.0.0" };

$.fn.eventCalendar = function(options) {

  // method calling
  if (typeof options == 'string') {
    var args = Array.prototype.slice.call(arguments, 1);
    var res;
    this.each(function() {
      var calendar = $.data(this, 'eventCalendar');
      if (calendar && $.isFunction(calendar[options])) {
        var r = calendar[options].apply(calendar, args);
        if (res === undefined) {
          res = r;
        }
        if (options == 'destroy') {
          $.removeData(this, 'eventCalendar');
        }
      }
      else alert("no function: "+options)
    });
    if (res !== undefined) {
      return res;
    }
    return this;
  }
    
  this.each(function(i, _element) {
    var element = $(_element);
    var calendar = new eventCalendar(element, options);
    element.data('eventCalendar', calendar); 
  });  
  return this;
};

function openLinkEvent(id) {



  alert("Die Funktion wurde ausgeführt!"+id);
  //editEvent('+a.id+')
}

//Dateninput kommt vom cal_sources.js > function mapEvents
function eventCalendar(element, options, eventSources) {
  var t = this;
  var timer=null;
  t.render=render;
  t.addWeekButtons=addWeekButtons;
  t.renderTimer=null;
  t.addEventSource=addEventSource;
  t.removeEventSource=removeEventSource;
  t.startdate=(options.startdate!=null?options.startdate:new Date());
  t.startdate=t.startdate.withoutTime();
  t.enddate=options.enddate;
  
  t.eventSources=new Array();
  
  function addEventSource(s) {
    t.eventSources.push(s);
    t.render();
  }
  function removeEventSource(s) {
    each(t.eventSources, function(k,a) {
      if (a==s) delete t.eventSources[k];
    });
    t.render();
  }

  function render() {
    renderCalendar();
      var d2 = new Date(); 
      var d = new Date(d2.getFullYear()+"");  
      var year=d.getFullYear();  
      var allData= new Array();
       checker= new Object(); // To check if all data is loaded
      // Get together events with same name and category
      each(t.eventSources, function(k,s) {
        if (s!=null) {
          checker[s.category_id]=true;
          var events = s.events(moment(t.startdate), null, null, function(_events) {
            each(_events, function(i,event) {
              event.container=s.container;
              event.category_id=s.category_id;
              event.compare=s.category_id+"_"+event.start.toStringEn(false)+"_"+event.title;
              var drin=false;
              // For minical we put together dates on one day with same category
              if (minical) {
                each(allData, function(i,b) {
                  if (b.start!=event.start && b.compare==event.compare) {
                    drin=true;
                    if (b.multi==null) {
                      b.multi=new Array();
                      b.multi.push(b.start);
                    }
                    if (!churchcore_inArray(event.start, b.multi)) b.multi.push(event.start);
                    return false;
                  }
                });
              }
              if (!drin) allData.push(event);
            });
          });
          delete checker[s.category_id];
          if (churchcore_countObjectElements(checker)==0) {
            _render();
          }
        }
      });
      
      function _render() {
        var rows = new Array();     		
        rows.push('<table class="table table-condensed">');
        var _filter=filterName.toUpperCase();
        var count=0;
        
          rows.push('<tr>');
          rows.push('<td><b>' + _("day.of.week.shortname") + '</td>');
          rows.push('<td><b>' + _("day") + '</td>');
          rows.push('<td><b>' + _("start.date") + '</td>');
          rows.push('<td><b>' + _("end.date") + '</td>');
          rows.push('<td><b>' + _("caption") + '</td>');
          rows.push('<td><b>' + _("note") + '</td>');
          rows.push('<td><b>' + _("more.information") + '</td>');
          rows.push('</tr>');
              
          each(churchcore_sortData(allData, "start"), function(k,a) {

            if (a.start>=t.startdate && (t.enddate==null || a.start<=t.enddate)) {
              if ((filterName=="") || (a.title.toUpperCase().indexOf(_filter)>=0)
                    || (a.notizen!=null && a.notizen.toUpperCase().indexOf(_filter)>=0)) {
                rows.push('<tr>');
                rows.push('<td>' + dayNamesShort[a.start.getDay()] + '</td>');
                rows.push('<td>' + a.start.toStringDe() + '</td>'); 
                rows.push('<td>' + a.start.toStringDeTime() + '</td>'); 
                rows.push('<td>' +(a.end != null ? a.end.toStringDeTime(): "") +'</td>');
                //rows.push('<td>' + a.bezeichnungservicetext + '</td>');
                rows.push('<td>');
                if(a.repeat_id>0) rows.push(form_renderImage({src:"recurring.png",width:16})+" ");
                /*
                if (eventEditable(a.id, a.category_id, a.modified_pid)) {
                  if(a.repeat_id>0)  {
                    rows.push('<a href="?q=churchcal&category_id='+a.category_id+'&id='+a.id+'">'+a.bezeichnungservicetext+'</a>&nbsp;');
                  } 
                  else {
                    //console.log("evenview_klick_a", a); 
                    //rows.push('<a href="?q=churchcal&category_id='+a.category_id+'&id='+a.id+'">'+a.bezeichnungservicetext+'</a>&nbsp;');                      
                    //rows.push('<a href="#" onclick="openLinkEvent('+a.id+')">'+a.bezeichnungservicetext+'</a>&nbsp;');                      
                  }
                }
                else {
                  rows.push(a.bezeichnungservicetext);
                }
                */
                rows.push(a.bezeichnungservicetext);
                rows.push('</td>');
                a.ort!=null ? rows.push('<td>' + a.ort + '</td>') : rows.push('<td> </td>') ;
                a.notizen!=null ? rows.push('<td>' + a.notizen.trim(250) + '</td>') : rows.push('<td> </td>');
                rows.push('</tr>');
              }
            }

            count++;
            if (count>=max_entries) return false;
          });
        
          rows.push('</table>');
          if (count==0) rows.push(_("no.entry.found"));
          $("#calendar").html(rows.join(""));  
          
          $("#calendar a.event").click(function() {
            var id=$(this).attr("data-id");
            var elem=$("#entry"+id);
            elem.animate({ height: 'toggle'}, "fast");
            return false;
          });
      }  
  }
  
  function _renderDate(a) {
    var rows=new Array();
    rows.push('<class="event-date">');
    rows.push('<span class="date-date">');
    rows.push(a.start.toStringDe(false)+'&nbsp;');
    rows.push('</span>');
    rows.push('<span class="date-time">');
    if (!a.allDay) {
      rows.push("|"+ a.start.toStringDeTime());
      rows.push("|"+ a.start.toStringDeTime());
	}
	else
      rows.push("||");		
    if (a.end!=null) {
      if (a.end.getDate()!=a.start.getDate()) {
        rows.push(" - "+a.end.toStringDe(!a.allDay));
      }
      else 
        rows.push(" - "+a.end.toStringDeTime());
    }
    rows.push('</span>');    
    return rows.join("");
  }

  function addWeekButtons () { //240222-JT: Neu aus cr_weekview hinzugefügt, um auch bei den Listenterminen einen KW-Sprung zu machen.
    if ($("#btn_prevweek").length==0) {
      $("#minicalendar div.ui-datepicker-buttonpane").
      prepend('<button type="button" id="btn_prevweek" '+
     'class="ui-datepicker-current ui-state-default ui-priority-secondary ui-corner-all"><<</button>').
      append('<button type="button" id="btn_nextweek" '+
      'class="ui-datepicker-current ui-state-default ui-priority-secondary ui-corner-all">>></button>');
      $("#btn_prevweek").click(function() {
        t.startdate.addDays(-7);
        $("#minicalendar").datepicker("setDate", t.startdate);
        render();
      });
      $("#btn_nextweek").click(function() {
        t.startdate.addDays(7);
        $("#minicalendar").datepicker("setDate", t.startdate);
        render();
      });
    }
  };

  function renderCalendar() {
    $("#minicalendar").datepicker({
      dateFormat: 'dd.mm.yy',
      showButtonPanel: true,
      dayNamesMin: dayNamesMin,
      monthNames: getMonthNames(), 
      currentText: _("today"),
      defaultDate: t.currentDate,
      firstDay: 1,
      onSelect : function(dateText, inst) {
        t.startdate=dateText.toDateDe();
        if (embedded)  $("#minicalendar").hide();
        addWeekButtons();
        render();
      },
      onChangeMonthYear:function(year, month, inst) {
        var dt = new Date();
        // Wenn es der aktuelle Monat ist, dann gehe auf den heutigen Tag
        if ((dt.getFullYear()==year) && (dt.getMonth()+1==month))
          t.startdate=dt;
        else
          t.startdate=new Date(year, month-1);
        $("#minicalendar").datepicker("setDate", t.startdate);
        if (t.renderTimer!=null) window.clearTimeout(t.renderTimer);
        t.renderTimer=window.setTimeout(function() {
          t.renderTimer=null;
          addWeekButtons();
          render();
        },150);
      }
    });    
    addWeekButtons();
    $("#minicalendar").datepicker($.datepicker.regional['de']);
    //$("#minicalendar").datepicker('setDate', t.startDate.toStringDe());
    shortcut.add("esc", function() {
      $("#minicalendar").hide();
    });  
  };
}
