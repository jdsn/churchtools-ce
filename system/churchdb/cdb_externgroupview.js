/**
}
 * cdb_main.js
 *
 * @Author Jens Martin Rauen
 * @Version 20110101
 */

var churchdb_js_version = "7.x-1.97";

// Alle Stammdaten werden hier gespeichert
var masterData = null;

// Alle Personendaten werden gespeichert, allerdings nur die Namen etc. Erst nach Klick auf Detail
// werden weitere Daten nachgeladen und hier angereichert.
var allPersons = new Object();

// Infos ueber Teilnahme an Gruppen
var groupMeetingStats = null;


// Aktuelle Menutiefe, amain ist der Starteinstieg.
var menuDepth="amain";

// Hilfen fuer Zeitmessungen
var timers = new Array();

function editGroup(a) {
  var g=masterData.groups[a];
  var form = new CC_Form();
  if (g.abschlussdatum!=null) {var arr = (g.abschlussdatum).split(/[- :]/);
  dateAbschluss = new Date(arr[0], arr[1]-1, arr[2], arr[3], arr[4], arr[5]);}

  //  var title="<h4>Infos: </h4>";
  var title="";
  title=title+"<ul>";
  //  if (g.distrikt_id!=null)
  //    title=title+"<li>Distrikt "+masterData.districts[g.distrikt_id].bezeichnung;
  if (g.treffzeit!="") title=title+"<li>"+_("time.of.the.meeting")+": "+g.treffzeit;
  if ((g.treffpunkt!=null) && (g.treffpunkt!="")) title=title+", "+_("location")+": "+g.treffpunkt;
  if (g.treffname!="") title=title+"<li>"+_("meetings")+_("at")+": "+g.treffname;
  if (g.zielgruppe!="") title=title+"<li>"+_("target.group")+": "+g.zielgruppe;
  if (g.max_teilnehmer!="") title=title+"<li>"+_("available.spots")+": <b>"+(g.max_teilnehmer-count_all_member)+"</b> "+_("from")+" "+g.max_teilnehmer;
  if (g.abschlussdatum!=null) title=title+"<li>"+_("registration.only.possible.until")+":  <b>"+dateAbschluss.toStringDe()+" - "+dateAbschluss.toStringDeTime()+"</b>";
  //  if (g.notiz!="") title=title+"<li>"+g.notiz; toLocaleString
  if (g.notiz!="") title=title+"<li><small>"+g.notiz+"</small>"; 
  title=title+"</ul>";

  //System.out.println(""+g.notiz);

  if (g.offen_yn==1) {
    //siehe auch churchdb.php mit function externmapview__ajax() 
    form.addHtml("<legend>"+ _("registration.for.group")+": <br/>"+g.bezeichnung+"</legend>");
    form.addHtml('<p><div class="well">'+title+'</div>');
        form.addHtml("<p><small><b>"+_("existing.users.will.be.searched.by")+"</b></small>");
    form.addInput({cssid:"Vorname",label:_("firstname"),required:true});
    form.addInput({cssid:"Nachname",label:_("surname"),required:true});
    form.addInput({cssid:"E-Mail-Adresse",label:_("email"),required:true});
    form.addInput({cssid:"Adresse",label:_("address")});
    form.addInput({cssid:"Telefon",label:_("phone")});
    form.addTextarea({cssid:"Kommentar",label:_("comment"), rows:2, maxlength:250});
    form.addHidden({name:"g_id", value:a});
    form.addCheckbox({cssid:"agreementChecked",label:_("datasecurity.privacy.agreement.text.proposal")+" *" ,required:true});

    //"link.to.data.privacy"
    var elem = form_showDialog(_("membership.request"), form.render(null, "horizontal"), 600, 750, {
        [_("submit")]: function() {
          var obj=form.getAllValsAsObject();
          var agreementChecked=$("#agreementChecked").prop("checked")=== true;
          if (!agreementChecked) {  
            $.alert(_("please.accept.privacy.agreement"),{title: _("conflicts"), confirmButton: _("close")});
            return;
          }
          obj.func="sendEMail";
          churchInterface.jsendWrite(obj, function(ok, data) {
            if (ok) {
           //				if (masterData.vorname==)		 
              console.log(data);
              elem.dialog("close");
              $.alert(data,{title: _("title.information"), confirmButton: _("close")});
            }
            else {
              console.log('Err '+data);
              $.alert(_("error")+ ": "+data,{title: _("error.occured"), confirmButton: _("close")});
            }
          });
        },
       [_("cancel")]: function() {
         elem.dialog("close");
        }
    });
  }
  else {
    form.addHtml('<legend>'+g.bezeichnung+'</legend>');
    form.addHtml('<p><div class="well">'+title+'</div>');
    var elem = form_showDialog(_("information.about.the.closed.group"), form.render(null, "horizontal"), 500, 350, { 
       [_("close")]: function() {
         elem.dialog("close");
       }
    });
  }

}

/* //JT-210405: Google-Thema draußen lassen!!
function start() {
  if (geocoder) {
    var image = new google.maps.MarkerImage("http://www.google.com/intl/en_us/mapfiles/ms/micons/blue-dot.png",
        new google.maps.Size(32, 32),
        new google.maps.Point(0, 0),
        new google.maps.Point(8, 16),
        new google.maps.Size(16, 16)
        );

    var latlng = new google.maps.LatLng(masterData.home_lat, masterData.home_lng);
    map=cdb_prepareMap("cdb_content",latlng);

    if (!masterData.auth.viewalldata)
      _cdb_limitZoom(map);

    cdb_addGroupsToMap(map, null, null, function(a) {
      editGroup(a);
     });
  }

}
*/

jQuery(document).ready(function() {
//  churchInterface.registerView("MapView", mapView);
  churchInterface.setModulename("externmapview");

  //cdb_initializeGoogleMaps(); // JT-200629
  // Lade alle Kennzeichentabellen
  churchInterface.jsendWrite({func:"loadMasterData"}, function(status, data) {
    masterData=data;
    masterData.auth=new Object();
    masterData.settings=new Object();

    // Initialisiere Browser-History, ruft damit schon RenderView() auf, falles Parameter uebergeben worden sind
    //churchInterface.activateHistory("PersonView");
    var rows = new Array();


    //JT-210404: Bei max Teilnehmerzahl wird das Formular nicht angezeigt. In churchdb.php die Zeilen 181 - 197 ergänzt.
    // Es muss auch das Datum / Uhrzeit im Feld "abschlussdatum" mit betrachtet werden.

    if ($("#g_id").val()!=null) {
      var gid=$("#g_id").val();
      //console.log(masterData.groups[gid]);  // zur Ausgabe der Array-Daten in der Entwicklungskonsole > Log
      if (masterData.groups==null || masterData.groups[gid]==null) {
        rows.push('<div class="alert alert-error">Gruppe '+gid+" ist nicht &ouml;ffentlich oder eventuell versteckt!<br>"); //JT-210404
		    rows.push('Daher ist eine Anmeldung zu dieser Gruppe auch nicht m&ouml;glich!</div>'); //JT-210404
      }
      else {
        count_all_member = parseInt(masterData.groups[gid].countMembersInGroup) + parseInt(masterData.groups[gid].countApplicantsInGroup);
        if ((masterData.groups[gid].max_teilnehmer!=null) && (masterData.groups[gid].max_teilnehmer<=count_all_member)) {      
          rows.push('<div class="alert alert-error">Die max. Teilnehmeranzahl von <b>'+masterData.groups[gid].max_teilnehmer+'</b> ist in der Gruppe <b>'+masterData.groups[gid].bezeichnung+"</b> erreicht!<br>");
          rows.push('Daher ist eine Anmeldung nicht mehr m&ouml;glich!</div>');
        }
        else {
          if (masterData.groups[gid].abschlussdatum!=null) {
            var arr = (masterData.groups[gid].abschlussdatum).split(/[- :]/);
            dateAbschluss = new Date(arr[0], arr[1]-1, arr[2], arr[3], arr[4], arr[5]);
          }
          if ((masterData.groups[gid].abschlussdatum!=null) && (dateAbschluss<new Date())) {      
            rows.push('<div class="alert alert-error">Die Anmedefrist bis <b>'+dateAbschluss.toStringDe()+' - '+dateAbschluss.toStringDeTime()+'</b> in der Gruppe <b>'+masterData.groups[gid].bezeichnung+"</b> ist überschritten!<br>");
            rows.push('Daher ist eine Anmeldung nicht mehr m&ouml;glich!</div>'); 
          }		
          else {		
            // Logged in
            if (masterData.user_pid>0 && masterData.groups[gid].offen_yn==1) {
              if (masterData.groups[gid].status_no!=null && masterData.groups[gid].status_no!=-1) {
              rows.push('<div class="alert alert-error">'+masterData.vorname+", Du bist bereits f&uuml;r <i>"+masterData.groups[gid].bezeichnung+"</i> angemeldet!</div>");
              }
              else {
                var func="addPersonGroupRelation";
                if (masterData.groups[gid].status_no==-1)
                  func="editPersonGroupRelation";
                churchInterface.jsendWrite({func:func, g_id:gid}, function(ok, data) {
                  var rows = new Array();
                  if (ok) {
                    rows.push('<div class="alert alert-info">Hallo '+masterData.vorname+", <br>");
                    rows.push('Deine Anmeldung f&uuml;r <i>'+masterData.groups[gid].bezeichnung+'</i> wurde aufgenommen und der Gruppenleiter dar&uuml;er infomiert. <br/>Vielen Dank!</div>');
                  }
                  else
                    rows.push('<div class="alert alert-error">Fehler aufgetreten:'+data+"</div>");
                  $("#cdb_content").html(rows.join(""));
                });
              }
            }
            else {	  
              editGroup(gid);
            }
          }	
        }
      }
      $("#cdb_content").html(rows.join(""));
    }
    else {

      //	start();
    }

  });
});
