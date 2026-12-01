debug=false;
debug_conflict=false;
debug_renderField=false;
lang=new Array();
dayNames= ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
dayNamesShort = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
DATETIMEFORMAT_EN= "YYYY-MM-DD HH:mm";
DATEFORMAT_EN= "YYYY-MM-DD";
DATETIMEFORMAT_DE= "DD.MM.YYYY HH:mm";
DATEFORMAT_DE= "DD.MM.YYYY";

// Contains all masterData
var masterData=new Object();

function _(s) {
  var modulename="churchcore";
  res=lang[modulename][s];
  if (res==null && masterData!=null && masterData.modulename!=null) {
    res=lang[masterData.modulename][s];
  }
  if (res==null)
    return "***"+s+"***";
  each(arguments, function(k,a) {
    if (k>0) res=res.replace("{"+(k-1), a).replace("}","");
  });
//  console.log (res);
  return res;
}

function log(s) {
  if (typeof(console)!=="undefined") {
    var d=new Date();
    console.log(d.toStringDe(true)+":"+d.getMilliseconds()+" - "+s);
  }
}

function churchcore_handyformat() {
  return window.innerWidth<767;
}

function churchcore_tabletformat() {
  return window.innerWidth<900;
}

function churchcore_touchscreen() {
  return "ontouchstart" in document.documentElement;
}

/**
 * Get FieldAuth as Array, e.g. "view all�|| tralala" => ["view all","tralala"]
 * @param auth
 * @returns {Array} of perms
 */
function churchcore_getAuthAsArray(auth) {
  var arr=new Array();
  if (auth!=null && auth!="") {
    each(auth.split("||"), function(k,a) {
      if (a.trim()!="") arr.push(a.trim());
    });
  }
  return arr;
}

/*
 * Check permission of auth. When datafield is given, this will be checked, too
 * E.g. user_access("edit category", 2);
 * @return true/false
 */
function user_access(auth, datafield) {
  var res=false;
  each(churchcore_getAuthAsArray(auth), function(k,a) {
    if (masterData.auth!=null && masterData.auth[a.trim()]){
      if (datafield==null) res=true;
      else if (masterData.auth[a.trim()][datafield]!=null) res=true;
    }
  });
  return res;
}

/**
 * Extract the field "bezeichnung" out of the masterData
 * @param name
 * @param id
 */
function churchcore_getCaption(name, id) {
  if (masterData[name]==null)
    return '<span class="error">Stammdaten '+name+"?</span>";
  if (masterData[name][id]==null)
    return '<span class="error">Id:'+id+"?</span>";
  return masterData[name][id].bezeichnung;
}

/**
 * Sortiert Daten im Object
 * @param data Object, das sortiert werden soll
 * @param sortVariable, nach der sortiert werden soll
 * @param sortVariable2: wenn sortVariable gleich ist, dann gehe nach dem zweiten.
 * @return sortiertes Object
 */
function churchcore_sortData(data, sortVariable, reverse, alphanumeric, sortVariable2) {
  if ((alphanumeric==null) || (alphanumeric==true))
    return churchcore_sortData_alpha(data, sortVariable, reverse, sortVariable2);
  else
    return churchcore_sortData_numeric(data, sortVariable, reverse, sortVariable2);
}

function churchcore_getLast(obj, max) {
  var countObjects = churchcore_countObjectElements(obj);
  var newObj = new Object();
  var i = 0;
  each (obj, function(k, o) {
    if (i >= countObjects - max) {
      newObj[k] = o;
    }
    i++;
  })
  return newObj;
}

function churchcore_isObjectEmpty(obj) {
  if (obj == null) return true;
  return Object.keys(obj).length === 0;
}
/* Löschen 260927-JT - Prüfen, ob wirklich Leer = True ergeben soll
function churchcore_isObjectEmpty(obj) {
  if (obj==null) return false;
  var ret = true;
  each(obj, function(k,a) {
    ret=false;
    return false;
  });
  return ret;
}*/

/**
 * Iterate through each object or array
 * @param obj
 * @param func function with key and value as parameter
 */
function each(obj, func) {
  if (obj===null || func===null || obj==="") return null;
  if (obj instanceof Array) {
    var i=0;
    for (i=0; i < obj.length; i++ ) {
      if (func(i, obj [i])===false) break;
    }
  }
  else {
    for (var k in obj) {
      if (func(k, obj[ k ])===false) break;
    }
  }
}

function churchcore_countObjectElements(obj) {
  if (obj==null) return 0;
  var ret = 0;
  for (k in obj) {
    ret++;
  }
  return ret;
}

function churchcore_getFirstElement(obj) {
  if (obj==null) return null;
  var elem=null;
  for (k in obj) {
    elem=obj[k];
    break;
  }
  return elem;
}

function churchcore_getLastElement(obj) {
  if (obj==null) return null;
  var elem=null;
  for (k in obj) {
    elem=obj[k];
  }
  return elem;
}

/**
 * Sepearte String like [1,5] to array
 * @param arrayString
 * @returns {Array} never null
 */
function churchcore_getArrStrAsArray(arrayString) {
  var arr = new Array();
  if ((arrayString!=null) && (arrayString!="")) {
    var a = arrayString.substr(1,arrayString.length-2);
    each(a.split(","), function(k,a) {
      if (a!="")
        arr.push(a);
    });
  }
  return arr;
}

function churchcore_sortData_alpha(data, sortVariable, reverse, sortVariable2) {
  if (data==null) return null;
  var r=1;
  if (reverse) r=(-1);

  function sortfunc(a,b) {
    if ((a==null) || (b==null)) return 0;

    var a1=a[sortVariable];
    var b1=b[sortVariable];

    if (a[sortVariable]==null) {
      if ((a[sortVariable2!=null] && (b[sortVariable2]!=null))) {
        a1=a[sortVariable2];
        b1=b[sortVariable2];
      }
      else return 1*r ;
    }
    else if (b1==null) {
      if ((a[sortVariable2!=null] && (b[sortVariable2]!=null))) {
        a1=a[sortVariable2];
        b1=b[sortVariable2];
      }
      else return (-1)*r;
    }

    if (((typeof a1)=="string") && ((typeof b1)=="string")) {
      a1 = a1.toLowerCase();
      a1 = a1.replace(/\u00e4/g,"azz");
      a1 = a1.replace(/\u00f6/g,"ozz");
      a1 = a1.replace(/\u00fc/g,"uzz");
      a1 = a1.replace(/\u00df/g,"szz");

      b1 = b1.toLowerCase();
      b1 = b1.replace(/\u00e4/g,"azz");
      b1 = b1.replace(/\u00f6/g,"ozz");
      b1 = b1.replace(/\u00fc/g,"uzz");
      b1 = b1.replace(/\u00df/g,"szz");
    }

    if (a1==b1)
      return 0;
    else if (a1>b1) return 1*r;
    else return (-1)*r;
  }
  /*var arr = new Array();
  var i=0;
  // Hier muss ich mit i z�hlen und nicht mit k, weil Arrays it Neg. Index Probleme machen.
  each(data,function(k,a){
    arr[i]=a;
    i=i+1;
  });
  arr.sort(sortfunc);
  obj = new Object();
  each(arr,function(k,a){
    if (a!=null)
      obj[k]=a;
  });*/

  var arr = new Array();
  for (var k in data) {
      if (data[k] != null) {
          arr.push(data[k]);
      }
  }
  arr.sort(sortfunc);
  var obj = new Object();
  each(arr, function(k,a) {
      if (a != null)
          obj[k] = a;
  });
  return obj;
};

function churchcore_sortData_numeric(data, sortVariable, reverse, sortVariable2) {
  if (data==null) return null;
  var r=1;
  if (reverse) r=(-1);

  function sortfunc(a,b) {
    if ((a==null) || (b==null)) return 0;

    var a1=a[sortVariable];
    var b1=b[sortVariable];

    if (a[sortVariable]==null) {
      if ((a[sortVariable2!=null] && (b[sortVariable2]!=null))) {
        a1=a[sortVariable2];
        b1=b[sortVariable2];
      }
      else return 1*r ;
    }
    else if (b1==null) {
      if ((a[sortVariable2!=null] && (b[sortVariable2]!=null))) {
        a1=a[sortVariable2];
        b1=b[sortVariable2];
      }
      else return (-1)*r;
    }

    if (a1*1>b1*1) return 1*r;
    else return (-1)*r;
  }
  arr = new Array();
  each(data,function(k,a){
    arr[k]=a;
  });
  arr.sort(sortfunc);
  obj = new Object();
  each(arr,function(k,a){
    if (a!=null)
      obj[k]=a;
  });
  return obj;
};

function churchcore_sortArray(data, sortVariable, reverse, alphanumeric) {
  if ((alphanumeric==null) || (alphanumeric==true))
    return churchcore_sortArray_alpha(data, sortVariable, reverse);
  else
    return churchcore_sortArray_numeric(data, sortVariable, reverse);
}


function churchcore_sortArray_alpha(arr, sortVariable, reverse) {
  var r=1;
  if (reverse) r=(-1);

  function sortfunc(a,b) {
    if ((a==null) || (b==null)) return 0;
    else if (a[sortVariable]==null) return 1*r ;
    else if (b[sortVariable]==null) return (-1)*r;

    if (a[sortVariable].toLowerCase()>b[sortVariable].toLowerCase()) return 1*r;
    else return (-1)*r;
  }
  return arr.sort(sortfunc);
};

function churchcore_sortArray_numeric(arr, sortVariable, reverse) {
  var r=1;
  if (reverse) r=(-1);

  function sortfunc(a,b) {
    if ((a==null) || (b==null)) return 0;
    else if (a[sortVariable]==null) return 1*r ;
    else if (b[sortVariable]==null) return (-1)*r;

    if (a[sortVariable]*1>b[sortVariable]*1) return 1*r;
    else return (-1)*r;
  }
  return arr.sort(sortfunc);
};

/**
 * Sort master data and returns an object
 */
churchcore_sortMasterData = function (data) {
  function sortfunc(a,b) {
    if ((a==null) || (b==null)) return 0;

    // Erst schauen, ob es ein SortKey gibt, sonst gehe nach Bezeichnung
    if ((a.sortkey!=null) || (b.sortkey!=null)) {
      if (a.sortkey==null) return 1;
      if (b.sortkey==null) return -1;
      // Erzwinge numerisch
      if (a.sortkey*1>b.sortkey*1) return 1;
      else return -1;
    }
    else {
      // ID=0 soll als erstes stehen bleiben, denn das ist meistens "Unbekannt" o.�.
      if ((a.id!=null) && (a.id==0)) return -1;
      if ((b.id!=null) && (b.id==0)) return 1;

      if (a.bezeichnung==null) return 1;
      if (b.bezeichnung==null) return -1;

      var a1 = a.bezeichnung.toLowerCase();
      a1 = a1.replace(/\u00e4/g,"azz");
      a1 = a1.replace(/\u00f6/g,"ozz");
      a1 = a1.replace(/\u00fc/g,"uzz");
      a1 = a1.replace(/\u00df/g,"szz");

      var b1 = b.bezeichnung.toLowerCase();
      b1 = b1.replace(/\u00e4/g,"azz");
      b1 = b1.replace(/\u00f6/g,"ozz");
      b1 = b1.replace(/\u00fc/g,"uzz");
      b1 = b1.replace(/\u00df/g,"szz");
      if (a1>b1) return 1;
      else return -1;
    }
  }
  arr = new Array();
  for (k in data) {
    arr.push(data[k]);
  }
  arr.sort(sortfunc);
  obj = new Object();
  each(arr,function(k,a){
    if (a!=null)
      obj[k]=a;
  });
  return obj;
};

function churchcore_sendEmail(modulename, to, subject, body) {
  jQuery.getJSON("index.php?q="+modulename+"/ajax", { func: "send_email",  subject: subject, body:body, to:to}, function(json) {
  });
}

function churchcore_inObject(obj, objArray) {
  if ((obj==null) || (objArray==null)) return false;
  ret=false;
  each(objArray, function(k,a) {
    if (a==obj) ret=true;
  });
  return ret;
}
/**
 * like id:10 in ObjectList
 * @param element
 * @param objArray
 * @returns {Boolean}
 */
function churchcore_ObjectContainsElementWith(objArray, element, val) {
  if ((objArray==null) || (element==null)) return false;
  ret=false;
  each(objArray, function(k,a) {
    if (a!=null && a[element]==val) ret=true;
  });
  return ret;
}
function churchcore_inArray(obj, arrArray) {
  if ((obj==null) || (arrArray==null)) return false;
  ret=false;
  each(arrArray, function(k,a) {
    if (a==obj) ret=true;
  });
  return ret;
}
function churchcore_removeFromArray(obj, arrArray) {
  each(arrArray, function(k,a) {
    if (a==obj) {
      delete arrArray[k];
      return false;
    }
  });
}

function isNumber(n) {
  return !isNaN(parseFloat(n)) && isFinite(n);
}

/**
 * Returns the time in Minute:Seconds
 */
Number.prototype.formatMS = function() {
  var s=this%60+'';
  if (s.length==1) s='0'+s;
  return Math.floor(this/60)+":"+s;
}
String.prototype.formatMS = function() {
  var s=this%60+'';
  if (s.length==1) s='0'+s;
  return Math.floor(this/60)+":"+s;
}
Number.prototype.formatSM = function() {
  var s=Math.round(this/60%60)+'';
  if (s.length==1) s='0'+s;
  return Math.floor(this/3600)+":"+s;
}
String.prototype.formatSM = function() {
  var s=Math.round(this/60%60)+'';
  if (s.length==1) s='0'+s;
  return Math.floor(this/3600)+":"+s;
}

/**
 * Trimmt den String auf die Anzahl Zeichen und erg�nzt es dann mit ".."
 * @param len Anzahl Max-Zeichen
 * @return den beschnittenen String
 */
String.prototype.trim = function (len) {
  var str=this.replace(/^(\s|\u00A0)+|(\s|\u00A0)+$/g, '');
  if (len==null) len=str.length;
  if (str.length>len)
    return str.substr(0,len-2)+"..";
  else
    return str;
};

String.prototype.isIDArray = function() {
  var arr = this.split(",");
  var isNumber = true;
  $.each(arr, function(k, a) {
    if (!$.isNumeric(a)) isNumber = false;
  });
  return isNumber;
}

/**
 * Recognize links and convert them as html a
 */
String.prototype.htmlize = function() {
  var _text=this.replace(/(http:\/\/\S*)/g, '<a target="_clean" href="$1">$1<\/a>');
  _text=_text.replace(/(https:\/\/\S*)/g, '<a target="_clean" href="$1">$1<\/a>');
  _text=_text.replace(/\n/g,'<br/>');
  return _text;
};

String.prototype.html2csv = function() {
  var txt=this;
  txt=txt.replace(/(&uuml;)/g, "ü");
  txt=txt.replace(/(&auml;)/g, "ä");
  txt=txt.replace(/(&ouml;)/g, "ö");
  txt=txt.replace(/(<t(d|h)(|[^>]+)>)/ig, ";");
  txt=txt.replace(/(<([^>]+)>)/ig, "");
  txt=txt.replace(/(&nbsp;)/ig, "");
  return txt;
};

/**
*  Formatiert den String "2008-02-22 10:12:50" um in den Typ Datum, Uhrzeit ist optional
*/
String.prototype.toDateEn = function (withTime) {
  if (this==null) return null;

  var datetime=this.split(" ");
  var dates=datetime[0].split("-");
  if (((withTime!=null) && (!withTime)) || (datetime[1]==null))
    return new Date(dates[0], dates[1]-1, dates[2]);
  else {
    var times=datetime[1].split(":");
    return new Date(dates[0], dates[1]-1, dates[2], times[0], times[1]);
  }
};


/**
*  Format String "22.02.2008" to type Date
*  if only day and month given, year will be 1004, cause auf leap year
*  if only year given, date will be 01.01 plus 7000 years.
*/
String.prototype.toDateDe = function (withTime) {
  if (this==null) return null;
  if (withTime==null) withTime=false;
  var str=this;
  var i=str.indexOf(".");
  var day=0;

  if (i>0)
    day=str.substr(0,i);
  else {
    var d = new Date();
    str=str.toLowerCase();
    // 0 = today!
    if (str=="0") {
      return d;
    }
    // Wenn es sich um eine Differenzmeldung geht, also 15t
    else if (str.indexOf("t")>0) {
      d.addDays(str.substr(0,str.indexOf("t"))*(-1))
    }
    else if (str.indexOf("w")>0) {
      d.addDays(str.substr(0,str.indexOf("w"))*(-7))
    }
    else if (str.indexOf("m")>0) {
      d.setMonth(d.getMonth()-str.substr(0,str.indexOf("m"))*1);
    }
    else if (str.indexOf("j")>0) {
      d.setFullYear(d.getFullYear()-str.substr(0,str.indexOf("j"))*1+7000);
    }
    // Only Year, so I add 7000 years
    else if (str>0) {
      if (str<50) str=str*1+2000;
      else if (str<100) str=str*1+1900;
      d=new Date(7000+str*1,0,1);
    }
    else
      d=null;

    return d;
  }
  str=str.substr(i+1,99);

  i=str.indexOf(".");
  if (i>0)
    month=str.substr(0,i);
  else if (str>0 && str<=12) {
    month=str;
    str="";
    i=0;
  }
  else return null;

  str=str.substr(i+1,99);
  if (str.indexOf(" ")>0)
    year=str.substr(0,str.indexOf(" "));
  else year=str;
  if (year=="") year=1004;

  if (!withTime)
    return new Date(year, month-1, day);

  i=str.indexOf(" ");
  if (i<=0)
    return new Date(year, month-1, day, 0, 0);

  str=str.substring(i+1, 99);
  i=str.indexOf(":");

  var hour=str.substr(0,i);
  str=str.substr(i+1,99);

  // Gibt es noch Sekunden?
  // TODO: where are seconds really needed? On event times in fact view probably not :-)
  i=str.indexOf(":");
  if (i>0)
    minute=str.substr(0,i);
  else
    minute=str.substr(0,99);

  return new Date(year, month-1, day, hour, minute);
};


function churchcore_isAllDayDate(start, end) {
  if ((start.getMinutes()==0) && (start.getHours()==0)
      && (end!=null) && (end.getMinutes()==0) && (end.getHours()==0))
    return true;
  return false;
}

String.prototype.isGermanDateFormat = function() {
  return this.search(/([1-9]|0[1-9]|[12][0-9]|3[01])\.([1-9]|0[1-9]|1[012])\.(19|20)\d\d/)!=-1;
};

/*function transformAllDatesToString(obj) {
  var res = new Object();
  each(obj, function(k,o) {
    if (o instanceof Date) res[k]=o.toStringEn(true);
    else if (o instanceof Object) res[k]=transformAllDatesToString(o);
    else res[k]=o;
  });
  return res;
}*/

/*function transformAllDatesToString_alt(obj, visited = new WeakSet()) {
    if (obj === null) return obj;
    if (visited.has(obj)) {
        return obj; // oder undefined
    }
    visited.add(obj);
    var res = {};
    each(obj, function(k, o) {
        if (o && o._isAMomentObject && typeof o.format === "function") {
        res[k] = o.format("YYYY-MM-DD HH:mm:ss");
        }
        else if (o instanceof Date) {
            res[k] = o.toStringEn(true);
        }
        else if (o instanceof Object) {
            res[k] = transformAllDatesToString(o, visited);
        }
        else {
            res[k] = o;
        }
    });
    if(obj.func == 'deleteEvent') console.log("transformAllDatesToString",res);
    return res;
}*/

/*function transformAllDatesToString(obj, visited = new WeakSet()) {
    if (obj === null) return obj;
    if (obj instanceof Date) return obj.toStringEn(true);
    if (obj && obj._isAMomentObject && typeof obj.format === "function") return obj;//obj.format("YYYY-MM-DD HH:mm:ss");
    if (typeof obj !== "object") return obj;
    if (visited.has(obj)) return undefined;
    visited.add(obj);
    var res = {};
    each(obj, function(k, o) {
        res[k] = transformAllDatesToString(o, visited);
    });
    if(obj.func == 'deleteEvent') console.log("transformAllDatesToString",res);
    return res;
}*/

function transformAllDatesToString(obj,visited) {
  if (visited == null)  visited = new WeakSet();
  if (obj == null) return obj;
  if (obj instanceof Date) return obj.toStringEn(true);
  if (obj._isAMomentObject && typeof obj.format === "function")   return obj.format("YYYY-MM-DD HH:mm:ss" );
  if (typeof obj === "function") return undefined;
  if (typeof obj !== "object") return obj;
  if (visited.has(obj)) return undefined;
  visited.add(obj);
  var result = Array.isArray(obj) ? [] : {};
  Object.keys(obj).forEach(function (key) {
      var value = obj[key];
      if (typeof value === "function") return;
      var transformedValue = transformAllDatesToString(value, visited);
      if (transformedValue !== undefined) result[key] = transformedValue;
    }
  );
  return result;
}



/**
* Formatiert Date in den String "22.02.2008"
*/
Date.prototype.toStringDe = function (withTime) {
  if (this==null) return null;
  if (this==0) return "Kein Datum";
  if ((withTime!=null) && (withTime==true)) {
   if (this.getHours()<10) //JT
     withTime=" 0"+this.getHours()+":";//231101-JT
    else withTime=" "+this.getHours()+":";//JT
 //JT    withTime=" "+this.getHours()+":";
    if (this.getMinutes()<10)
      withTime=withTime+"0"+this.getMinutes();
    else withTime=withTime+this.getMinutes();
  }
  else withTime="";

  var str="";

  if (this.getFullYear()<7000) {
    var day=this.getDate();
    if (day<10) day="0"+day;
    var month=this.getMonth()+1;
    if (month<10) month="0"+month;
    str=day+"."+month+".";
  }
  if (this.getFullYear()>=7000)
    str=str+this.getFullYear()-7000;
  else if (this.getFullYear()>1004)
    str=str+this.getFullYear();
  str=str+withTime;

  return str;
};

/**
* Formatiert Date in den String "22.02.2008"
*/
Date.prototype.toStringDeTime = function () {
  if (this==null) return null;
  if (this==0) return "Kein Datum";
  if (this.getHours()<10) //JT
    withTime="0"+this.getHours()+":";//JT
  else withTime=this.getHours()+":";//JT
 //JT withTime=this.getHours()+":";
  if (this.getMinutes()<10)
    withTime=withTime+"0"+this.getMinutes();
  else withTime=withTime+this.getMinutes();
  return withTime;
};

function churchcore_getTimeDiff(lastTime) {
  var d=new Date();
  return (d.getTime()-lastTime.getTime());
}

Date.prototype.toStringEn = function (withTime) {
  if (this==null) return null;
  var d=this;
  if (d==0) return "Kein Datum";
  var day=d.getDate();
  if (day<10) day="0"+day;
  var month=d.getMonth()+1;
  if (month<10) month="0"+month;
  if (!withTime)
    return d.getFullYear()+"-"+month+"-"+day;
  else
  return d.getFullYear()+"-"+month+"-"+day+" "+d.getHours()+":"+(d.getMinutes()<10?"0"+d.getMinutes():d.getMinutes());
};


Date.prototype.addDays = function(days) {
  this.setDate(this.getDate()+days);
};

Date.prototype.getKW = function() {
  D0=new Date(this.getFullYear(),0,4);
  if(D0.getDay()>0)while(D0.getDay()>0)D0.setDate(D0.getDate()+1);
  D0.setDate(D0.getDate()-7);
  diff=(this-D0)/6048e5;
  diff=diff<=0?'53 (0)':Math.ceil(diff);
  return diff;
};

/**
 * Get Age in Years
 * returns object:
 *    txt: e.g. "Ca. 12" |�"12"
 *    num: 12
 *    approx: true (now date given)
 */
Date.prototype.getAgeInYears = function() {
  if (this.getFullYear()==1004) return {};
  var jetzt=new Date();
  var d=new Date(this.getTime());
  var txt="";
  var i=null;
  var approx=false;
  if (d.getFullYear()>7000) {
    jetzt.setFullYear(jetzt.getFullYear()+7000);
    approx=true;
    txt="ca. ";
  }
  d.setYear(jetzt.getFullYear());
  i=( d>jetzt?(jetzt.getFullYear()-this.getFullYear()-1):(jetzt.getFullYear()-this.getFullYear()));
  txt=txt+i;
  return {txt:txt, num:i, approx:approx};
};

Date.prototype.getDayInText = function() {
  var ArrayTage = new Array
  ("Sonntag","Montag","Dienstag","Mittwoch","Donnerstag","Freitag","Samstag");
  return ArrayTage[this.getDay()];
};

Date.prototype.sameDay = function(date) {
  if (date==null) return false;
  return ((this.getFullYear()==date.getFullYear())
      && (this.getMonth()==date.getMonth())
      && (this.getDate()==date.getDate()));
};

Date.prototype.monthDiff = function(d) {
  var months;
  months = (d.getFullYear() - this.getFullYear()) * 12;
  months -= this.getMonth();
  months += d.getMonth();
  return months;
};

Date.prototype.dayDiff = function(d) {
  return (d-this)/(1000*60*60*24);
};


Date.prototype.withoutTime = function() {
  var d=new Date(this);
  d.setHours(0);
  d.setMinutes(0);
  d.setSeconds(0);
  return d;
};


function churchcore_isFullDay(startdate, enddate) {
  if ((startdate.getHours()==0) && (startdate.getMinutes()==0) && (startdate.getSeconds()==0)
      && ((enddate==null) || (enddate.getHours()==0) && (enddate.getMinutes()==0) && (enddate.getSeconds()==0)))
    return true;
 return false;
}

// Gibt true zur�ck, wenn sich die Dat�mer irgendwo �berschneiden
// Wenn startdate=enddate und uhrzeit beides 0:00 gehe ich von ganztags aus
function churchcore_datesInConflict(startdate, enddate, startdate2, enddate2) {
  var _enddate=new Date(enddate.getTime());
  var _enddate2=new Date(enddate2.getTime());
  if (churchcore_isFullDay(startdate, enddate)) {
    // Wenn ganztags setze Enddatum auf 23:59:59
    _enddate.addDays(1);
    _enddate=new Date(_enddate.getTime()-1);
  }
  if (churchcore_isFullDay(startdate2, enddate2)) {
    // Wenn ganztags setze Enddatum auf 23:59:59
    _enddate2.addDays(1);
    _enddate2=new Date(_enddate2.getTime()-1);
  }
  // Enddatum2 liegt innerhalb des Datums
  if (((_enddate2>startdate) && (_enddate2<_enddate))
      // oder Startdatum 2liegt innerhalb des Datums
      || ((startdate2>startdate) && (startdate2<_enddate))
      // oder Datum2 komplett au�erhalb 1
      || ((startdate2<=startdate) && (_enddate2>=_enddate))
      // oder Datum2 komplett innerhalb 1
      || ((startdate2>=startdate) && (_enddate2<=_enddate))) {
    if (debug_conflict) {
      console.log("DateConflict! Datum1:"+startdate.toStringDe(true)+"=>"+_enddate.toStringDe(true)+"   -    "+
        "Datum2:"+startdate2.toStringDe(true)+" "+_enddate2.toStringDe(true));
    }
    return true;
  }
  return false;
}


function cc_copyArray(source) {
  for (i in source) {
    if (typeof source[i] == 'source') {
        this[i] = new cloneObject(source[i]);
    }
    else{
        this[i] = source[i];
    }
  }
}

/**
 * Reimplement the jQuery.getScript function.
 * See here for more information why
 * http://techmonks.net/getscript-and-firebug-code/
 */
jQuery.extend({
  getCTScript: function(url, callback) {
    var head = document.getElementsByTagName("head")[0] || document.documentElement;
    var script = document.createElement("script");
    if (url.indexOf("?")==-1)
      script.src = url+"?"+jsversion;
    else
      script.src = url+"&"+jsversion;

    // Handle Script loading
    var done = false;

    // Attach handlers for all browsers
    script.onload = script.onreadystatechange = function() {
      if ( !done && (!this.readyState || this.readyState === "loaded" ||
         this.readyState === "complete") ) {
          done = true;
          //success();
          //complete();
          if ( callback)
                  callback();

          // Handle memory leak in IE
          script.onload = script.onreadystatechange = null;
          if ( head && script.parentNode ) {
                  head.removeChild( script );
          }
      }
    };
    head.insertBefore( script, head.firstChild );
    return undefined;
  }
});


// Kann Text in der TextArea einf�gen an der Cursorposition
jQuery.fn.extend({
  insertAtCaret: function(myValue){
  var obj;
  if( typeof this[0].name !='undefined' ) obj = this[0];
  else obj = this;

  if (jQuery.browser.msie) {
    obj.focus();
    sel = document.selection.createRange();
    sel.text = myValue;
    obj.focus();
    }
  else if (jQuery.browser.mozilla || jQuery.browser.webkit) {
    var startPos = obj.selectionStart;
    var endPos = obj.selectionEnd;
    var scrollTop = obj.scrollTop;
    obj.value = obj.value.substring(0, startPos)+myValue+obj.value.substring(endPos,obj.value.length);
    obj.focus();
    obj.selectionStart = startPos + myValue.length;
    obj.selectionEnd = startPos + myValue.length;
    obj.scrollTop = scrollTop;
  } else {
    obj.value += myValue;
    obj.focus();
   }
 }
});

String.prototype.str_replace = function (a,b) {
  if (this==null) return null;
  var i;
  var txt=this;
  i=txt.indexOf(a);
  while (i>0) {
    txt=txt.substr(0,i)+b+txt.substr(i+1,999);
    i=txt.indexOf(a);
  }
  return txt;
};

Number.prototype.maskWithZero = function(length) {
  var s = this+"";
  while (s.length<length) {
    s="0"+s;
  }
  return s;
};

function churchcore_storeObject(key, value) {
  if (typeof(localStorage) == 'object' ) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    }
    catch (e) {
      log("Fehler bei setObject von "+key+": "+e);
//      if (e == QUOTA_EXCEEDED_ERR) {
//      }
    }
  }
}

function churchcore_retrieveObject(key) {
  try {
    if (typeof(localStorage) == 'object' )
      return JSON.parse(localStorage.getItem(key));
    else return null;
    }
  catch (e) {
    log("Fehler beim einladen von "+key+"!");
    return null;
  }
}

Storage.prototype.setObject = function(key, value) {
  churchcore_storeObject(key, value);
};

Storage.prototype.getObject = function(key) {
  return churchcore_retrieveObject(key);
};

function escapeHtml(value) {
  return String(value ?? "")
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;")
  .replaceAll("'", "&#039;");
};

function parseURL(url) {
  var parser = document.createElement('a'),
      searchObject = {},
      queries, split, i;
  // Let the browser do the work
  parser.href = url;
  // Convert query string to object
  queries = parser.search.replace(/^\?/, '').split('&');
  for( i = 0; i < queries.length; i++ ) {
      split = queries[i].split('=');
      searchObject[split[0]] = split[1];
  }
  return {
      protocol: parser.protocol,
      host: parser.host,
      hostname: parser.hostname,
      port: parser.port,
      pathname: parser.pathname,
      search: parser.search,
      searchObject: searchObject,
      hash: parser.hash
  };
}
function getCurrentURLAsObject() {
  return parseURL(window.location.href);
}

function churchcore_openPopupWindow(url) {
  window.open(url,"ctPopUp","toolbar=no, menubar=no, scrollbars=no, resizable=no, location=no, directories=no, status=no,height=550,width=550");
}
function churchcore_openNewWindow(url) {
  window.open(url,"ctNew","");
}


// o enth�lt alle f�r Dat�mer notwendige Datums-Objekte
function churchcore_getAllDatesWithRepeats(o) {
  var dates=new Array();
  var diff=null;
  if (o.enddate!=null)
    diff=o.enddate.getTime()-o.startdate.getTime();


  // repear_until gibt mir vor, wann Schlu� ist.
  var _repeat_until=new Date(o.repeat_until);
  _repeat_until.addDays(1); // Da der Tag ja mit gelten soll!

  // Max verhindert, dass es durch Fehler zu einer Endlosschleife wird
  var max=999;
  var d = new Date();
  var max_year = d.getFullYear()+3; // Max. 2 Jahre im Voraus
  if (o.additions!=null) additions=$.extend({},o.additions);
  else additions=new Object;
  additions[0]=new Object();
  additions[0].add_date=new Date(o.startdate).toStringEn();
  additions[0].with_repeat_yn=1;
  // d wird mein Iterator
  var d=null;
  each(additions, function(k,a) {
    d=a.add_date.toDateEn();
    d.setHours(o.startdate.getHours());
    d.setMinutes(o.startdate.getMinutes());

    do {
      var exception=false;
      if ((o.exceptions!=null)) {
        each(o.exceptions, function(k,e) {
          // wenn der Tag der gleiche ist, Ausnahme!
          if ((e!=null) && (churchcore_datesInConflict(e.except_date_start.toDateEn(), e.except_date_end.toDateEn(),
                    d, (diff!=null?new Date(d.getTime()+diff):d)))) {
            exception=true;
            return false;
          }
        });
      }
      if (!exception) {
        if (diff!=null)
          dates.push({startdate:new Date(d), enddate:new Date(d.getTime()+diff)});
        else
          dates.push({startdate:new Date(d), enddate:null});
      }
      if ((o.repeat_id==1) || (o.repeat_id==7)) {
        d.addDays(o.repeat_id*o.repeat_frequence); // Also jede zweite Woche gleich 7*2 => 14 Tage
      }
      // monatlich nach Datum
      else if (o.repeat_id==31) {
        // Plus einen Monat, aber nur, wenn es den Tag auch gibt, z.B. wegen 31.
        var counter=0;
        do {
          var tester=new Date(d);
          tester.setMonth(d.getMonth()+counter+1*o.repeat_frequence);
          if (tester.getDate()==d.getDate()) {
            d.setMonth(d.getMonth()+counter+1*o.repeat_frequence);
            counter=999;
          }
          counter=counter+1;
        } while (counter<999);
      }
      // Monatlich nach Wochentag
      else if (o.repeat_id==32) {
        // letzten Wochentag finden
        if (o.repeat_option_id==6) {
          d.setMonth(d.getMonth()+1+1*o.repeat_frequence,1);
          d.addDays(-1);
          while (d.getDay()!=a.add_date.toDateEn().getDay()) {
            d.addDays(-1);
          }
        }
        // konkreten Wochentag, also z.B. der a.repeat_option_id te Monat
        else {
          var counter=0;
          d.setMonth(d.getMonth()+1*o.repeat_frequence,0);
          while (counter<o.repeat_option_id) {
            var m=d.getMonth();
            d.addDays(1);
            // Pr�fe ob ich den Monat �berspringe, dann hat der Monat nicht genug Tage
            // und Termin f�llt flach, v.a. beim 5.Wochentag im Monat)
            if (d.getMonth()!=m) counter=0;
            if (d.getDay()==a.add_date.toDateEn().getDay()) counter=counter+1;
          }
        }
      }
      else if (o.repeat_id==365) {
        d.setFullYear(d.getFullYear()+1*o.repeat_frequence);
      }

      max=max-1;
    } while ((d.getFullYear()<max_year) && (d<_repeat_until) && (max>0) && (a.with_repeat_yn==1) && (o.repeat_id>0) && (o.repeat_frequence>0));
  });

  if (max==0) log("Maximale Wiederholung erreicht! ["+o.id+"]");
  return dates;
}

//220418_JT aus cs_listview übertragen und mit Ladungen ergänzt, 230215_JT: oldThis ergänzt damit BackgroundFenster angesteuert werden können
function editAbsent (pid, name, fullday, currentAbsent, oldThis) {
  var oldThisFunk=oldThis;
  var this_object=this;
  var d=new Date();
    
  this_object.currentDate=d.withoutTime();
  var rows = new Array();
  if (currentAbsent==null) {
    var currentAbsent=new Object();
    if (fullday==null) fullday=true;

    currentAbsent.startdate=this_object.currentDate.toStringDe(false).toDateDe(false);
    currentAbsent.enddate=new Date(currentAbsent.startdate);
    if (fullday)
      currentAbsent.enddate.addDays(7);
    else {
      currentAbsent.startdate.setHours(10);
      currentAbsent.enddate.setHours(20);
    }
  }
  else
    fullday=churchcore_isFullDay(currentAbsent.startdate, currentAbsent.enddate);

  if (pid==null) {
    pid=masterData.user_pid;
    name=masterData.user_name;
  }

  if (allPersons[pid]==null)
    allPersons[pid]=new Object();

  var form = new CC_Form(_("new.absence.for", name));
  if (masterData.auth.manageabsent)
    form = new CC_Form(_("new.absence.for", '<a href="#" id="changePerson"><font style="text-decoration:underline">'+name+'</font> <small>('+_("change")+')</small></a>'));
  form.addHtml("<table><tr><td>");
  form.addInput({
    cssid:"inputStartdate",
    label:_("from"),
    c_ontrolgroup:false,
    separator:"&nbsp;",
    value:currentAbsent.startdate.toStringDe(),
    type:"small"
  });
  form.addHtml("<div id=\"dp_startdate\" style=\"position:absolute;background:#e7eef4;z-index:12001;\"/>");

  if (fullday!=true) {
    form.addHtml("<td>");
    var hours=_getHoursArray();
    form.addSelect({
      data:hours,
      cssid:"inputStarthour",
      label:_("hour"),
      selected:currentAbsent.startdate.getHours(),
      htmlclass:"input-mini"
    });
    form.addHtml("<td>");

    var minutes=_getMinutesArray();
    form.addSelect({
      data:minutes,
      label:_("minutes"),
      cssid:"inputStartminutes",
      selected:currentAbsent.startdate.getMinutes(),
      type:"mini"
    });
    form.addHtml("<td>");
  }

  form.addHtml("<td>");
  form.addInput({
    cssid:"inputEnddate",
    label:_("until"),
    c_ontrolgroup:false,
    separator:"&nbsp;",
    value:currentAbsent.enddate.toStringDe(),
    type:"small"
  });
  form.addHtml("<div id=\"dp_enddate\" style=\"position:absolute;background:#e7eef4;z-index:12001;\"/>");
  form.addHtml("<td>");

  if (fullday!=true) {
    form.addSelect({
      data:hours,
      cssid:"inputEndhour",
      label:_("hour"),
      selected:currentAbsent.enddate.getHours(),
      htmlclass:"input-mini"
    });
    form.addHtml("<td>");

    form.addSelect({
      data:minutes,
      label:_("minutes"),
      cssid:"inputEndminutes",
      selected:currentAbsent.enddate.getMinutes(),
      type:"mini"
    });
    form.addHtml("<tr><td colspan=2>");
  }

  form.addSelect({
    data:churchcore_sortData(masterData.absent_reason,"sortkey"),
    selected:currentAbsent.absent_reason_id, //230101_JT: es hat ansonsten den Grund nicht übernommen
    label:_("reason"),
    cssid:"inputAbsentReason",
    type:"medium"
  });
  form.addHtml("<td colspan=2>");
  form.addInput({
    value:currentAbsent.bezeichnung,
    label:_("comment"),
    cssid:"inputBezeichnung",
    type:"medium"
  });
  form.addHtml("<td>");
  form.addHtml("<tr><td>");
  form.addCheckbox({label:_("all.day"), checked:fullday, cssid:"wholeday"});
  form.addHtml("<tr><td colspan=4>");
  form.addLink("", "addabsent", _("save.absence"));
  form.addHtml("</table>");

  rows.push(form.render(false, "inline"));

  if (allPersons[pid].absent!=null) {
    rows.push('<legend>'+_("already.entered.absence")+'</legend>');
    rows.push('<div style="max-height:180px; overflow-y:auto; overflow-x:auto">');
    rows.push('<table class="table table-condensed"><tr><th>'+_("date")+'<th>'+_("reason")+'<th>'+_("comment")+'<th>');
    var sum=new Object();
    each(churchcore_sortData(allPersons[pid].absent, "startdate", true), function(k,a) {
      if (currentAbsent.id!=a.id) {
        if ((a.startdate.getHours()==0) && (a.enddate.getHours()==0))
          rows.push('<tr><td>'+a.startdate.toStringDe(false)+" - "+a.enddate.toStringDe(false));
        else
          rows.push('<tr><td>'+a.startdate.toStringDe(true)+" - "+a.enddate.toStringDe(true));
        rows.push("<td>"+masterData.absent_reason[a.absent_reason_id].bezeichnung);
        rows.push("<td><small>"+(a.bezeichnung!=null?a.bezeichnung:"")+"</small>");
        rows.push('<td><a href="#" id="editabsent_'+a.id+'">'+form_renderImage({src:"options.png", width:16})+'</a>&nbsp');
        rows.push('<a href="#" id="delabsent_'+a.id+'">'+form_renderImage({src:"trashbox.png", width:16})+'</a>');
        if (sum[a.startdate.getFullYear()]==null)
        sum[a.startdate.getFullYear()]=new Object();
        if (sum[a.startdate.getFullYear()][a.absent_reason_id]==null)
          sum[a.startdate.getFullYear()][a.absent_reason_id]=0;
        sum[a.startdate.getFullYear()][a.absent_reason_id]=sum[a.startdate.getFullYear()][a.absent_reason_id]
               +(a.enddate-a.startdate)/1000/24/60/60+1;
      }
    });
    rows.push('</table>');
    rows.push("<p><small><i>Summe:</i><br/>");
    each(sum, function(k,years) {
      rows.push(k+": ");
      each(years, function(i,sum) {
        rows.push(masterData.absent_reason[i].bezeichnung+": "+Math.round(sum)+"  ");
      });
      rows.push("<br/>");
    });
    rows.push("</small></p>");
    rows.push('</div>');
  }
  var elem=this.form_showDialog("Abwesenheiten bearbeiten", rows.join(""), 620, 600, {
    "Schliessen": function() {
      $(this).dialog("close");
    }
  });
  $("#inputStartdate").click(function() {
    this_object.form_implantDatePicker("dp_startdate", currentAbsent.startdate.toStringDe(), function(dateText) {
      currentAbsent.startdate=dateText.toDateDe();
      $("#inputStartdate").val(dateText);
      currentAbsent.enddate=new Date(currentAbsent.startdate);
      currentAbsent.enddate.addDays(7);
      $("#inputEnddate").val(currentAbsent.enddate.toStringDe());
    });
  });
  $("#inputEnddate").click(function() {
    this_object.form_implantDatePicker("dp_enddate", currentAbsent.enddate.toStringDe(), function(dateText) {
      currentAbsent.enddate=dateText.toDateDe();
      $("#inputEnddate").val(dateText);
    });
  });
  elem.find("#inputStarthour").change(function() {
    elem.find("#inputEndhour").val($(this).val()+1);
  });
  elem.find("#wholeday").change(function() {
    elem.dialog("close");
    if ($(this).prop("checked")) {
      currentAbsent.startdate=currentAbsent.startdate.toStringDe(false).toDateDe(false);
      currentAbsent.enddate=currentAbsent.enddate.toStringDe(false).toDateDe(false);
    }
    else {
      currentAbsent.startdate.setHours(10);
      currentAbsent.enddate.setHours(12);
    }
    this_object.editAbsent(pid, name, $(this).prop("checked"), currentAbsent, oldThisFunk);
  });
  elem.find("a").click(function() {
    if ($(this).attr("id").indexOf("addabsent")==0) {
      var d=$("#inputStartdate").val();
      currentAbsent.startdate=d.toDateDe(true);
      var d=$("#inputEnddate").val();
      currentAbsent.enddate=d.toDateDe(true);
      currentAbsent.func="saveAbsent";
      currentAbsent.person_id=pid;
      currentAbsent.absent_reason_id=$("#inputAbsentReason").val();
      currentAbsent.bezeichnung=$("#inputBezeichnung").val();
      if (!fullday) {
        currentAbsent.startdate.setHours($("#inputStarthour").val());
        currentAbsent.startdate.setMinutes($("#inputStartminutes").val());
        currentAbsent.enddate.setHours($("#inputEndhour").val());
        currentAbsent.enddate.setMinutes($("#inputEndminutes").val());
      }
      elem.html(_("save.data"));
      churchInterface.jsendWrite(currentAbsent, function(ok, data) {
        if (ok) {
          if (allPersons[pid].absent==null)
            allPersons[pid].absent=new Array();
          currentAbsent.id=data;
          allPersons[pid].absent[data]=currentAbsent;
          elem.dialog("close");
//          console.log (masterData.modulename);
          if(masterData.modulename=='churchservice')
            oldThisFunk.renderCalendar();
          if(masterData.modulename=='churchcore')
            oldThisFunk.renderBoxAbsent();
          this_object.editAbsent(pid, name, null, null, oldThisFunk);
        }
        else $.alert(_("error.while.saving")+data);
      });
    }
    else if ($(this).attr("id").indexOf("delabsent")==0) {
      var absent_id=$(this).attr("id").substr(10,99);
      elem.html(_('save.data'));     
      $.confirm(_("really.delete.absence"),{
        title: _('delete'),
        callEvent:function(){
          churchInterface.jsendWrite({func:"delAbsent", id:absent_id}, function(ok, data) {
            if (ok) {
              each(allPersons[pid].absent, function(k,a) {
                if ((a!=null) && (a.id==absent_id))
                  delete allPersons[pid].absent[k];
              });
              elem.dialog("close");
              if(masterData.modulename=='churchservice')
                oldThisFunk.renderCalendar();
              if(masterData.modulename=='churchcore')
                oldThisFunk.renderBoxAbsent();
              this_object.editAbsent(pid, name, null, null, oldThisFunk);
             }
            else $.alert(_("error.while.removing")+data);
          });
        },
        cancelEvent:function(){
          elem.dialog("close");
          this_object.editAbsent(pid, name, null, null, oldThisFunk);
        },
        confirmButton: _('yes'),cancelButton: _('no')
      })
    }
    else if ($(this).attr("id").indexOf("editabsent_")==0) {
      var absent_id=$(this).attr("id").substr(11,99);
      elem.dialog("close");
      this_object.editAbsent(pid, name, false, $.extend({},allPersons[pid].absent[absent_id],true),oldThisFunk);
    }
    else if ($(this).attr("id").indexOf("changePerson")==0) {
      var rows=new Array();
      rows.push(form_renderInput({
        label:_("name.of.person"),
        cssid:"inputPerson"
      }));
      var elemPerson=this_object.form_showDialog(_("select.person.for.absence"), rows.join(""), 400, 400);
      elemPerson.dialog("addbutton", _("cancel"), function() {
        $(this).dialog("close");
      });
      this_object.form_autocompletePersonSelect("#inputPerson", false, function(divid, ui) {
        elemPerson.dialog("close");
        elem.dialog("close");
        this_object.editAbsent(ui.item.value, ui.item.label, null, null, oldThisFunk);
      });
    }
    return false;
  });
};

function getNotification(domain_type, domain_id) {
  if (masterData.notification[domain_type]==null) return false;
  if (masterData.notification[domain_type][domain_id]==null) return false;
  return masterData.notification[domain_type][domain_id];
}

function toDateOnly(d) {
  return d.getFullYear() + '-' +
    String(d.getMonth() + 1).padStart(2, '0') + '-' +
    String(d.getDate()).padStart(2, '0');
}

$(document).ready(function() {
  $("#email_admin").click(function() {
    var form = new CC_Form();
    form.addInput({label:_("subject"), type:"xlarge", cssid:"subject", required:true});
    form.addTextarea({label:_("content"), type:"xlarge", cssid:"text", cols:120, rows:6, required:true});
    var elem=form_showDialog(_("write.email.to.admin"), form.render(false, "vertical"), 400,400);
    elem.dialog('addbutton', _("send"), function() {
      var obj=form.getAllValsAsObject();
      if (obj!=null) {
        obj.func="sendEmailToAdmin";
        churchInterface.jsendWrite(obj, function(ok, data) {
          if (!ok) $.alert(data);
          else {
            $.alert(_("email.was.sent"));
            elem.dialog("close");
          }
        }, null, false, "about");
      }
    });
    elem.dialog('addcancelbutton');
    return false;
  });
  $("#simulate_person").click(function() {
    var form = new CC_Form(_("looking.for.a.person"));
    form.addInput({cssid:"simulate_input_person", label:_("name.of.person")});
    form_showCancelDialog(_("simulate.user"), form.render());
    form_autocompletePersonSelect("#simulate_input_person", true, function(a,b) {
      window.location.href="?q=simulate&id="+b.item.value+"&location="+settings.q+"&csrf_token="+settings.csrf_token;
    });
    return false;
  });
  $("#language_selector").click(function() {
    var form = new CC_Form();
    var data = [{id:"de", bezeichnung:"deutsch"},
                {id:"en", bezeichnung:"english"},
                {id:"fr", bezeichnung:"français"}];
    form.addHtml('<p><p>');
    form.addSelect({data:data, label:_("please.select.your.language"), htmlclass:"language"});
    var elem=form_showDialog(_("select.language"), form.render(null, "vertical"), 350, 250).
      dialog("addbutton", _("save"), function() {
        churchInterface.jsendWrite({func:"setLanguage", "language": elem.find("select.language").val()}, function() {
          location.reload(true);
        });
      })
    return false;
  });
  window.setTimeout(function() {
    $("div.hide_automatically").hide('slow');
  }, 5000);
});
