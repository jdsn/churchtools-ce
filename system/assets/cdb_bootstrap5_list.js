/**
 * Bootstrap 5 list renderer for ChurchDB person and group views.
 *
 * The person and group lists fetch their rows from the typed ChurchDB API.
 * Filtering, sorting and pagination are server-side. Other ChurchDB views keep
 * the existing local renderer until they are migrated.
 */
(function ($) {
  'use strict';

  if (!window.ctBootstrap5Chrome || typeof StandardTableView === 'undefined') return;

  var originalRenderList = StandardTableView.prototype.renderList;

  var PERSON_FILTERS = {
    searchEntry: true,
    'filterMeine Gruppen': true,
    filterStatus: true,
    filterStation: true,
    filterBereich: true,
    filterFamilienstatus: true,
    filterGeschlecht: true,
    filterNationalitaet: true,
    filterZuAbDurch: true,
    filterAustrittsgrund: true,
    ageFrom: true,
    ageTo: true,
    plz: true,
    isMember: true,
    withoutPicture: true,
    withoutEMail: true
  };

  var GROUP_FILTERS = {
    searchEntry: true,
    'filterMeine Gruppen': true,
    filterDistrikt: true,
    filterGruppentyp: true
  };

  var PERSON_SORT = {
    id: 'id',
    vorname: 'first_name',
    name: 'last_name',
    email: 'email',
    tel: 'phone',
    status: 'status_id',
    station: 'station_id'
  };

  var GROUP_SORT = {
    id: 'id',
    bezeichnung: 'name',
    distrikt_id: 'district_id',
    gruppentyp_id: 'group_type_id'
  };

  /**
   * Whether a filter value is empty.
   *
   * @param {*} value Filter value.
   * @returns {boolean}
   */
  function isEmpty(value) {
    if (value === null || value === undefined || value === '' || value === false) return true;
    if (typeof value === 'object') {
      if (value.selected) return value.selected.length === 0;
      if (value.length !== undefined) return value.length === 0;
    }
    return false;
  }

  /**
   * Convert a filter value to an array of selected ids.
   *
   * @param {*} value Filter value.
   * @returns {Array<string>}
   */
  function selectedIds(value) {
    if (value === null || value === undefined || value === '') return [];
    if (value.selected) return value.selected.map(String);
    if (Array.isArray(value)) return value.map(String);
    if (typeof value === 'string' && value.charAt(0) === '[') {
      try {
        return JSON.parse(value).map(String);
      }
      catch (error) {
        return [];
      }
    }
    return [String(value)];
  }

  /**
   * Whether the current view can use the server-side API.
   *
   * @param {Object} view View.
   * @returns {boolean}
   */
  function supportsApi(view) {
    return view.name === 'PersonView' || view.name === 'GroupView';
  }

  /**
   * Detect filters that the API does not support yet.
   *
   * Unsupported filters fall back to the existing local list so that advanced
   * legacy filters keep working while they are migrated.
   *
   * @param {Object} view View.
   * @returns {boolean}
   */
  function hasUnsupportedFilters(view) {
    var supported = view.name === 'GroupView' ? GROUP_FILTERS : PERSON_FILTERS;
    var unsupported = false;

    each(view.filter, function (key, value) {
      if (isEmpty(value)) return;
      if (supported[key]) return;
      if (key === 'filterMeine Gruppen'
          && typeof value === 'string'
          && value.indexOf('filter') === 0) return;
      unsupported = true;
    });

    return unsupported;
  }

  /**
   * Build the API filter expression.
   *
   * @param {Object} view View.
   * @returns {Object}
   */
  function apiFilter(view) {
    var filter = {};
    var search = view.getFilter('searchEntry');
    var group = view.filter['filterMeine Gruppen'];

    if (!isEmpty(search)) filter.search = {contains: String(search)};

    if (!isEmpty(group) && !(typeof group === 'string' && group.indexOf('filter') === 0)
        && Number(group) > 0) {
      filter.group_id = {eq: String(group)};
    }

    function addIn(field, key) {
      if (isEmpty(view.filter[key])) return;
      var ids = selectedIds(view.filter[key]);
      if (!ids.length) return;
      filter[field] = {in: ids};
    }

    function addEq(field, key) {
      if (isEmpty(view.filter[key])) return;
      filter[field] = {eq: String(view.filter[key])};
    }

    if (view.name === 'GroupView') {
      addEq('district_id', 'filterDistrikt');
      addEq('group_type_id', 'filterGruppentyp');
      return filter;
    }

    addIn('status_id', 'filterStatus');
    addIn('station_id', 'filterStation');
    addIn('area_id', 'filterBereich');
    addEq('family_status_id', 'filterFamilienstatus');
    addEq('sex_id', 'filterGeschlecht');
    addEq('nationality_id', 'filterNationalitaet');
    addEq('entry_type_id', 'filterZuAbDurch');
    addEq('exit_reason_id', 'filterAustrittsgrund');

    if (!isEmpty(view.filter.ageFrom) || !isEmpty(view.filter.ageTo)) {
      filter.age = {
        between: [
          isEmpty(view.filter.ageFrom) ? null : String(view.filter.ageFrom),
          isEmpty(view.filter.ageTo) ? null : String(view.filter.ageTo)
        ]
      };
    }
    if (!isEmpty(view.filter.plz)) filter.postal_code = {starts_with: String(view.filter.plz)};
    if (!isEmpty(view.filter.isMember)) filter.is_member = {eq: true};
    if (!isEmpty(view.filter.withoutPicture)) filter.has_picture = {eq: false};
    if (!isEmpty(view.filter.withoutEMail)) filter.has_email = {eq: false};

    return filter;
  }

  /**
   * Build the API sort expression.
   *
   * @param {Object} view View.
   * @returns {string}
   */
  function apiSort(view) {
    var map = view.name === 'GroupView' ? GROUP_SORT : PERSON_SORT;
    if (view.name !== 'GroupView') {
      if (view.sortVariable === 'name') return 'last_name,first_name';
      if (view.sortVariable === 'vorname') return 'first_name,last_name';
    }
    return map[view.sortVariable] || (view.name === 'GroupView' ? 'name' : 'last_name');
  }

  /**
   * Map an API person row into the legacy person object shape.
   *
   * @param {Object} row API row.
   * @param {Object|null} person Existing person object.
   * @returns {Object}
   */
  function mapApiPerson(row, person) {
    person = person || {};
    person.id = row.id;
    person.name = row.last_name || '';
    person.vorname = row.first_name || '';
    person.spitzname = row.nickname || '';
    person.status_id = row.status_id;
    person.station_id = row.station_id;
    person.email = row.email || '';
    person.tel = row.phone || '';
    person.geolat = row.latitude;
    person.geolng = row.longitude;
    person.archiv_yn = row.archived;
    person.geburtsdatum = row.birthday;
    person.familienstand_no = row.family_status_id;
    person.geschlecht_no = row.sex_id;
    person.nationalitaet_id = row.nationality_id;
    person.zugangdurch_id = row.entry_type_id;
    person.austrittsgrund_id = row.exit_reason_id;
    person.plz = row.postal_code || '';
    person.geburtsort = row.birth_place || '';
    person.imageurl = row.image_url || '';
    person.cmsuserid = row.cmsuserid || '';
    person.gruppe = row.groups || {};
    person.access = row.access || {};
    person.tags = row.tag_id || [];
    person.tag_names = row.tag_names || [];
    person.auth = row.auth;
    person.searchable = true;
    return person;
  }

  /**
   * Load the current page from the API.
   *
   * @param {Object} view View.
   * @param {boolean} newSort Whether the sort changed.
   * @returns {void}
   */
  function fetchApiList(view, newSort) {
    var maxRows = masterData.settings['listMaxRows' + view.name];
    if (maxRows == null) maxRows = 25;
    else maxRows = maxRows * 1;
    if ((!view.overrideMaxRows) && churchcore_handyformat()
        && churchInterface.getCurrentView().name != 'SongView'
        && churchInterface.getCurrentView().name != 'WeekView') {
      maxRows = 10;
    }
    masterData.settings['listMaxRows' + view.name] = maxRows;

    var page = Math.floor(view.listOffset / maxRows) + 1;
    if (page < 1) page = 1;

    var params = {
      page: page,
      per_page: maxRows,
      sort: apiSort(view)
    };
    if (!isEmpty(view.getFilter('searchEntry'))) params.search = view.getFilter('searchEntry');
    var filter = apiFilter(view);
    if (Object.keys(filter).length) params.filter = JSON.stringify(filter);

    view.apiRequestId = (view.apiRequestId || 0) + 1;
    var requestId = view.apiRequestId;

    $('#cdb_content').html('<div class="ct-empty-state">' + _('load.data') + '...</div>');

    CDBApi.request(view.name === 'GroupView' ? 'groups' : 'persons', params, function (json) {
      if (requestId !== view.apiRequestId) return;
      var rows = [];
      if (view.name === 'GroupView') {
        each(json.data, function (key, row) {
          masterData.groups[row.id] = row;
          rows.push(row);
        });
      }
      else {
        each(json.data, function (key, row) {
          var person = mapApiPerson(row, allPersons[row.id]);
          allPersons[row.id] = person;
          rows.push(person);
        });
      }
      view.counter = json.meta.total;
      renderTable(view, rows, json.meta, true, newSort);
    }, function (json, status) {
      if (requestId !== view.apiRequestId) return;
      var message = CDBApi.errorMessage(json);
      $('#cdb_content').html('<div class="alert alert-danger mb-0">' + message + '</div>');
    });
  }

  /**
   * Render the list from the local data set.
   *
   * @param {Object} view View.
   * @param {boolean} newSort Whether the sort changed.
   * @returns {void}
   */
  function renderLocalList(view, newSort) {
    if (view.renderListTimer != null) return;
    view.renderListTimer = window.setTimeout(function () {
      var listObject = view.getData(true, newSort);
      renderTable(view, listObject, null, false, newSort);
      view.renderListTimer = null;
    }, 10);
  }

  /**
   * Render the table using either API rows or the local data set.
   *
   * @param {Object} t View.
   * @param {Object|Array} listObject Rows.
   * @param {Object|null} meta API metadata.
   * @param {boolean} serverFiltered Whether rows are already filtered.
   * @param {boolean} newSort Whether the sort changed.
   * @returns {void}
   */
  function renderTable(t, listObject, meta, serverFiltered, newSort) {
    var rows = [];
    var currentId = 0;
    var maxRows = meta ? meta.per_page : masterData.settings['listMaxRows' + t.name];
    if (maxRows == null) maxRows = 25;
    if (!meta) masterData.settings['listMaxRows' + t.name] = maxRows;

    if (listObject == null || churchcore_isObjectEmpty(listObject)) {
      rows.push('<div class="ct-empty-state">'
        + (churchInterface.allDataLoaded || serverFiltered ? _('no.entry.found') : _('load.data') + '...')
        + '</div>');
    }
    else {
      var header = t.getListHeader();
      rows.push('<div class="ct-cdb-list-card">');
      rows.push('<div class="table-responsive"><table class="table table-hover align-middle ct-cdb-list mb-0">');
      rows.push('<thead><tr>');
      if (t.showCheckboxes) {
        rows.push('<th class="ct-cdb-check"><input type="checkbox" class="form-check-input checked" id="markAll" title="'
          + _('select.all') + '"></th>');
      }
      rows.push(header);
      rows.push('</tr></thead><tbody>');

      var lastGrouping = null;
      var visibleIndex = 0;
      each(listObject, function (key, item) {
        if (item == null) return;
        if (!serverFiltered && !t.checkFilter(item)) return;
        visibleIndex++;

        if (!serverFiltered) {
          t.counter = visibleIndex;
          if (t.counter < t.listOffset || t.counter > maxRows + t.listOffset) return;
        }

        var itemText = t.renderListEntry(item);
        if (itemText == null) {
          if (!serverFiltered) t.counter--;
          return;
        }

        var grouping = t.groupingFunction(item);
        if (grouping != lastGrouping) {
          lastGrouping = grouping;
          rows.push('<tr class="ct-cdb-grouping"><td colspan="' + t.getCountCols() + '">'
            + grouping + '</td></tr>');
        }

        var rowNumber = serverFiltered ? (t.listOffset + visibleIndex) : t.counter;
        rows.push('<tr class="data" id="' + item.id + '">');
        if (t.showCheckboxes) {
          rows.push('<td class="ct-cdb-check"><input type="checkbox" class="form-check-input checked" id="check'
            + item.id + '"' + (item.checked ? ' checked' : '') + '></td>');
        }
        if (t.rowNumbering && lastGrouping == null) {
          rows.push('<td class="ct-cdb-index"><a href="#" id="detail' + item.id + '">'
            + rowNumber + '</a></td>');
        }
        rows.push(itemText);
        rows.push('</tr>');
        currentId = item.id;
      });

      rows.push('</tbody></table></div>');

      var total = meta ? meta.total : t.counter;
      var countText = '';
      if (t.showFoundEntries) {
        if (meta) {
          var first = total ? (meta.page - 1) * meta.per_page + 1 : 0;
          var last = Math.min(total, first + visibleIndex - 1);
          countText = _('show.x.from.y.entries', last, total);
        }
        else {
          countText = t.counter >= maxRows
            ? _('show.x.from.y.entries', maxRows, t.counter)
            : _('show.x.entries', t.counter);
        }
      }

      var paging = '';
      if (t.showPaging) {
        paging += '<div class="btn-group btn-group-sm me-2" role="group" aria-label="' + _('number.of.rows') + '">';
        each(t.availableRowCounts, function (i, count) {
          paging += '<a href="#" class="btn btn-outline-secondary changemaxrow'
            + (maxRows == count ? ' active' : '')
            + '" data-id="' + count + '">' + count + '</a>';
        });
        paging += '</div>';
        paging += '<a href="#" class="btn btn-sm btn-outline-secondary me-1" id="showAll">'
          + _('open.all') + '</a>';
        paging += '<a href="#" class="btn btn-sm btn-outline-secondary" id="hideAll">'
          + _('close.all') + '</a>';
      }

      var pagination = '';
      var hasPrev = meta ? meta.page > 1 : t.listOffset > 0;
      var hasNext = meta ? meta.has_more : t.counter >= maxRows;
      if (hasPrev || hasNext) {
        pagination = '<nav aria-label="' + _('paging') + '"><ul class="pagination pagination-sm mb-0">'
          + '<li class="page-item' + (hasPrev ? '' : ' disabled') + '"><a class="page-link" href="#" id="offset0">&laquo;</a></li>'
          + '<li class="page-item' + (hasPrev ? '' : ' disabled') + '"><a class="page-link" href="#" id="offsetMinus">&lsaquo;</a></li>'
          + '<li class="page-item' + (hasNext ? '' : ' disabled') + '"><a class="page-link" href="#" id="offsetPlus">&rsaquo;</a></li>'
          + '</ul></nav>';
      }

      rows.push('<div class="ct-cdb-list-footer">');
      rows.push('<div class="ct-cdb-list-count">' + countText + '</div>');
      rows.push('<div class="ct-cdb-list-tools">' + paging + pagination + '</div>');
      rows.push('</div>');
      rows.push('</div>');
      rows.push(t.addSecondMenu());
    }

    $('#cdb_content').html(rows.join(''));

    $('#cdb_content a').off('click.ctcdblist').on('click.ctcdblist', function () {
      var id = $(this).attr('id');
      if (id == 'offset0') {
        t.listOffset = 0;
        t.renderList();
      }
      else if (id == 'offsetMinus') {
        t.listOffset = t.listOffset - maxRows;
        if (t.listOffset < 0) t.listOffset = 0;
        t.renderList();
      }
      else if (id == 'offsetPlus') {
        t.listOffset = t.listOffset + maxRows;
        t.renderList();
      }
      else if (id == 'showAll') {
        each(listObject, function (key, item) {
          if (item != null && (serverFiltered || t.checkFilter(item))) {
            t.renderEntryDetail(item.id);
          }
        });
      }
      else if (id == 'hideAll') {
        each(listObject, function (key, item) {
          if (item != null) item.open = false;
        });
        t.renderList();
      }
      return false;
    });

    $('#cdb_content a.changemaxrow').off('click.ctcdblist').on('click.ctcdblist', function () {
      masterData.settings['listMaxRows' + t.name] = $(this).attr('data-id');
      t.listOffset = 0;
      t.renderList();
      if (!churchcore_handyformat()) {
        churchInterface.jsendWrite({
          func: 'saveSetting',
          sub: 'listMaxRows' + t.name,
          val: $(this).attr('data-id')
        });
      }
      t.overrideMaxRows = true;
      return false;
    });

    // Reset to the first page before the shared sort handler re-renders.
    $('#cdb_content thead a[id^="sort"]').off('click.ctcdbsort').on('click.ctcdbsort', function () {
      t.listOffset = 0;
    });

    t.addTableContentCallbacks('#cdb_content');

    if (listObject != null) {
      var onlyOne = serverFiltered ? (meta && meta.total == 1) : (t.counter == 1);
      each(listObject, function (key, item) {
        if (item != null && (serverFiltered || t.checkFilter(item))
            && (item.open || (onlyOne && t.openIfOnlyOneIsAvailable))) {
          t.renderEntryDetail(item.id);
        }
      });
    }
  }

  /**
   * Render a list or update one row.
   *
   * @param {Object|null} entry Single entry to update, or null for the list.
   * @param {boolean} newSort Whether to re-sort the data.
   * @returns {void}
   */
  StandardTableView.prototype.renderListBootstrap5 = function (entry, newSort) {
    // Several legacy view helpers still read the global "t" set by the old
    // renderer. Keep it in sync while the list markup is replaced.
    window.t = this;
    var t = this;
    var rows = [];

    if (entry != null) {
      if (t.checkFilter(entry)) {
        rows.push('<td class="ct-cdb-check"><input type="checkbox" class="form-check-input checked" id="check'
          + entry.id + '"' + (entry.checked ? ' checked' : '') + '></td>');
        if (t.rowNumbering && t.groupingFunction(entry) == null) {
          rows.push('<td><a href="#" id="detail' + entry.id + '">'
            + $('tr[id=' + entry.id + ']').find('td').next().first().text() + '</a></td>');
        }
        var singleText = t.renderListEntry(entry);
        if (singleText != null) {
          rows.push(singleText);
          $('#cdb_content tr[id=' + entry.id + ']').html(rows.join(''));
          t.addTableContentCallbacks('#cdb_content');
          if (entry.open) t.renderEntryDetail(entry.id);
        }
      }
      else {
        $('#cdb_content tr[id=' + entry.id + ']').remove();
      }
      return;
    }

    if (supportsApi(t) && !hasUnsupportedFilters(t)) {
      if (t.apiTimer != null) window.clearTimeout(t.apiTimer);
      t.apiTimer = window.setTimeout(function () {
        t.apiTimer = null;
        fetchApiList(t, newSort);
      }, 10);
    }
    else {
      renderLocalList(t, newSort);
    }
  };

  StandardTableView.prototype.renderList = function (entry, newSort) {
    if (window.ctBootstrap5Chrome) {
      return this.renderListBootstrap5(entry, newSort);
    }
    return originalRenderList.call(this, entry, newSort);
  };
}(jQuery));
