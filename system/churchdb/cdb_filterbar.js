/**
 * Compact filter bar for ChurchDB person and group lists.
 *
 * The bar replaces the old filter column. It renders one chip per active
 * filter and a plus button that opens a small property/value overlay.
 */
(function ($) {
  'use strict';

  /**
   * Translate a key and fall back to a literal when a generated language
   * bundle is stale or incomplete.
   *
   * @param {string} key Translation key.
   * @param {string} fallback Fallback text.
   * @returns {string}
   */
  function translate(key, fallback) {
    var value = _ (key);
    return (value == null || String(value).indexOf('***') === 0) ? fallback : value;
  }

  /**
   * Return a readable label for a master-data field.
   *
   * @param {string} field Field name.
   * @param {string} fallback Fallback label.
   * @returns {string}
   */
  function fieldLabel(field, fallback) {
    if (typeof f === 'function') {
      var value = f(field);
      if (value != null && value !== '') return value;
    }
    return fallback;
  }

  /**
   * Convert a master-data collection to an option list.
   *
   * @param {Object|Array} data Master-data collection.
   * @returns {Array<{id: string, label: string}>}
   */
  function optionList(data) {
    var result = [];
    if (data == null) return result;
    each(data, function (key, entry) {
      if (entry == null) return;
      var id = entry.id != null ? entry.id : key;
      var label = entry.bezeichnung != null ? entry.bezeichnung : (entry.name != null ? entry.name : String(id));
      result.push({id: String(id), label: String(label)});
    });
    return result;
  }

  /**
   * Find an option label by id.
   *
   * @param {Array<{id: string, label: string}>} options Options.
   * @param {string} id Value id.
   * @returns {string}
   */
  function optionLabel(options, id) {
    var value = String(id);
    for (var i = 0; i < options.length; i++) {
      if (options[i].id === value) return options[i].label;
    }
    return value;
  }

  /**
   * Ensure a multi-select filter is stored as a CC_MultiSelect instance.
   *
   * @param {Object} view ChurchDB view.
   * @param {string} key Filter key.
   * @param {Object|Array} data Master-data collection.
   * @returns {void}
   */
  function ensureMulti(view, key, data) {
    var current = view.filter[key];
    if (current != null && typeof current === 'object' && current.selected != null) return current;
    if ((typeof current === 'string' && current !== '')
        || (masterData.settings[key] != null && masterData.settings[key] !== '')) {
      var multi = new CC_MultiSelect(data, null);
      multi.setSelectedAsArrayString(typeof current === 'string' && current !== ''
        ? current : masterData.settings[key]);
      view.filter[key] = multi;
      return multi;
    }
    return null;
  }

  /**
   * Return the filter definitions for a view.
   *
   * @param {Object} view ChurchDB view.
   * @returns {Array<Object>}
   */
  function definitions(view) {
    var result = [];
    var isGroup = view.name === 'GroupView';
    var myGroups = isGroup ? personView.getMyGroupsSelector() : view.getMyGroupsSelector(true);

    if (myGroups) {
      result.push({
        key: 'filterMeine Gruppen',
        label: _('my.groups'),
        type: 'select',
        options: optionList(myGroups)
      });
    }

    if (isGroup) {
      result.push({
        key: 'filterDistrikt',
        label: fieldLabel('distrikt_id', 'Distrikt'),
        type: 'select',
        options: optionList(churchcore_sortData(masterData.districts, 'bezeichnung'))
      });
      result.push({
        key: 'filterGruppentyp',
        label: fieldLabel('gruppentyp_id', 'Gruppentyp'),
        type: 'select',
        options: optionList(churchcore_sortData(masterData.groupTypes, 'bezeichnung'))
      });
      result.push({
        key: 'searchChecked',
        label: _('selected'),
        type: 'checkbox'
      });
      return result;
    }

    if (masterData.auth.viewalldetails) {
      ensureMulti(view, 'filterStatus', masterData.status);
      result.push({
        key: 'filterStatus',
        label: fieldLabel('status_id', 'Status'),
        type: 'multi',
        options: optionList(masterData.status)
      });
    }
    if (masterData.fields.f_category.fields.station_id != null) {
      ensureMulti(view, 'filterStation', masterData.station);
      result.push({
        key: 'filterStation',
        label: fieldLabel('station_id', 'Station'),
        type: 'multi',
        options: optionList(masterData.station)
      });
    }
    ensureMulti(view, 'filterBereich', masterData.auth.dep);
    result.push({
      key: 'filterBereich',
      label: fieldLabel('bereich_id', 'Bereich'),
      type: 'multi',
      options: optionList(masterData.auth.dep)
    });

    if (masterData.auth.viewstats && masterData.familyStatus) {
      result.push({key: 'filterFamilienstatus', label: 'Familienstatus', type: 'select', options: optionList(masterData.familyStatus)});
    }
    if (masterData.sex) {
      result.push({key: 'filterGeschlecht', label: 'Geschlecht', type: 'select', options: optionList(masterData.sex)});
    }
    if (masterData.nationalitaet) {
      result.push({key: 'filterNationalitaet', label: 'Nationalität', type: 'select', options: optionList(masterData.nationalitaet)});
    }
    if (masterData.auth.viewstats && masterData.zuabdurch) {
      result.push({key: 'filterZuAbDurch', label: 'Zugang durch', type: 'select', options: optionList(masterData.zuabdurch)});
    }
    if (masterData.auth.viewstats && masterData.austrittsgrund) {
      result.push({key: 'filterAustrittsgrund', label: 'Abgangsgrund', type: 'select', options: optionList(masterData.austrittsgrund)});
    }

    result.push({key: 'ageFrom', label: 'Alter von', type: 'text'});
    result.push({key: 'ageTo', label: 'Alter bis', type: 'text'});
    result.push({key: 'plz', label: 'PLZ', type: 'text'});
    result.push({key: 'isMember', label: 'Nur Mitglieder', type: 'checkbox'});
    result.push({key: 'withoutPicture', label: 'Ohne Bild', type: 'checkbox'});
    result.push({key: 'withoutEMail', label: 'Ohne E-Mail', type: 'checkbox'});
    result.push({key: 'searchChecked', label: _('selected'), type: 'checkbox'});
    return result;
  }

  /**
   * Return a human-readable value for a filter.
   *
   * @param {Object} def Filter definition.
   * @param {*} value Filter value.
   * @returns {string}
   */
  function displayValue(def, value) {
    if (def.type === 'checkbox') return '';
    if (def.type === 'multi') {
      if (value == null || value.selected == null) return '';
      var labels = [];
      for (var i = 0; i < value.selected.length; i++) {
        labels.push(optionLabel(def.options, value.selected[i]));
      }
      return labels.join(', ');
    }
    if (def.options) return optionLabel(def.options, value);
    return String(value);
  }

  /**
   * Return the active filter entries for a view.
   *
   * @param {Object} view ChurchDB view.
   * @param {Array<Object>} defs Definitions.
   * @returns {Array<{def: Object, value: *}>}
   */
  function activeFilters(view, defs) {
    var byKey = {};
    for (var i = 0; i < defs.length; i++) byKey[defs[i].key] = defs[i];
    var result = [];
    each(view.filter, function (key, value) {
      var def = byKey[key];
      if (!def || value == null || value === '' || value === false) return;
      if (def.type === 'multi' && (value.selected == null || value.selected.length === 0)) return;
      result.push({def: def, value: value});
    });
    return result;
  }

  /**
   * Apply a filter value.
   *
   * @param {Object} view ChurchDB view.
   * @param {Object} def Filter definition.
   * @param {string|boolean} value Value to apply.
   * @returns {void}
   */
  function applyFilter(view, def, value) {
    var oldValue = view.filter[def.key];
    if (def.type === 'multi') {
      var data = def.key === 'filterStatus' ? masterData.status
        : (def.key === 'filterStation' ? masterData.station : masterData.auth.dep);
      var multi = ensureMulti(view, def.key, data);
      if (!multi) {
        multi = new CC_MultiSelect(data, null);
        view.filter[def.key] = multi;
      }
      if (multi.selected.indexOf(String(value)) < 0) multi.selected.push(String(value));
    }
    else if (def.type === 'checkbox') {
      view.filter[def.key] = true;
    }
    else {
      view.filter[def.key] = value;
    }
    if (typeof churchInterface !== 'undefined' && churchInterface.sendMessageToAllViews) {
      churchInterface.sendMessageToAllViews('filterChanged', [def.key, oldValue]);
    }
    view.listOffset = 0;
    view.renderFilter();
    view.renderList(null, false);
  }

  /**
   * Bind the legacy filter actions that used to live in the filter column.
   *
   * @param {Object} view ChurchDB view.
   * @returns {void}
   */
  function bindLegacyActions(view) {
    $('#cdb_filter_save').off('click.cdbfilter').on('click.cdbfilter', function () {
      var rows = [];
      rows.push('Bitte einen Namen f&uuml;r die intelligente Gruppe eingeben<br/>');
      rows.push('Name: <input type="text" id="inputName" class="cdb-textfield"><br/><br/>');
      rows.push('<small><i>Die aktuelle Filtereinstellung kann als "intelligente Gruppe" abgespeichert werden. '
        + 'Diese Gruppe enth&auml;lt dann keine festen Verbindung zu Personen, sondern beim Aufruf werden alle '
        + 'Personen gefiltert, die zu dieser Gruppe passen. Der Aufruf ist dann &uuml;ber "Meine Gruppen" m&ouml;glich.</i></small><br/><br/>');
      var elem = view.showDialog('Filter speichern', rows.join(''), 400, 400);
      elem.dialog('addsaveandcancelbutton', function () {
        var name = ($('#inputName').val() || '').trim();
        if (!name) return;
        if (view.filter.filterStatus && view.filter.filterStatus.getSelectedAsArrayString) {
          view.filter.filterStatus = view.filter.filterStatus.getSelectedAsArrayString();
        }
        if (view.filter.filterStation && view.filter.filterStation.getSelectedAsArrayString) {
          view.filter.filterStation = view.filter.filterStation.getSelectedAsArrayString();
        }
        if (view.filter.filterBereich && view.filter.filterBereich.getSelectedAsArrayString) {
          view.filter.filterBereich = view.filter.filterBereich.getSelectedAsArrayString();
        }
        churchInterface.saveSetting('myFilter[' + name + ']', view.filter);
        view.makeMasterDataMultiselectFilter('Status', masterData.settings.filterStatus);
        view.makeMasterDataMultiselectFilter('Station', masterData.settings.filterStation);
        view.makeMasterDataMultiselectFilter('Bereich', masterData.settings.filterBereich, masterData.auth.dep);
        view.filter['filterMeine Gruppen'] = 'filter' + name;
        view.furtherFilterVisible = false;
        churchInterface.loadMasterData(function () {
          view.renderFilter();
          view.renderFurtherFilter();
          view.listOffset = 0;
          view.renderList();
        });
        $(this).dialog('close');
      });
    });

    $('#cdb_filter_delete_group').off('click.cdbfilter').on('click.cdbfilter', function () {
      var selected = view.filter['filterMeine Gruppen'];
      if (typeof selected !== 'string' || selected.indexOf('filter') !== 0) return;
      if (!confirm('Wirklich die intelligente Gruppen ' + selected.substr(6, 99) + ' entfernen?')) return;
      churchInterface.deleteSetting('myFilter[' + selected.substr(6, 99) + ']');
      if (masterData.settings.myFilter) delete masterData.settings.myFilter[selected.substr(6, 99)];
      delete view.filter['filterMeine Gruppen'];
      masterData.settings.selectedMyGroup = null;
      churchInterface.deleteSetting('selectedMyGroup');
      view.resetPersonFilter();
      view.resetGroupFilter();
      view.renderFilter();
      view.renderFurtherFilter();
      view.renderList();
    });

    $('#cdb_filter_maintain_group').off('click.cdbfilter').on('click.cdbfilter', function () {
      masterData.settings.selectedGroupType = -4;
      view.renderView();
    });
  }

  /**
   * Open the property/value overlay.
   *
   * @param {Object} view ChurchDB view.
   * @param {Array<Object>} defs Definitions.
   * @returns {void}
   */
  function openOverlay(view, defs) {
    var overlay = $('#cdb_filter_overlay');
    var propertyStep = $('#cdb_filter_property_step');
    var valueStep = $('#cdb_filter_value_step');
    var valueListStep = $('#cdb_filter_value_list_step');
    var selectedValueStep = $('#cdb_filter_selected_value_step');
    var valueWrap = $('#cdb_filter_value');
    var apply = $('#cdb_filter_apply');
    var selectedLabel = $('#cdb_filter_selected_property');
    var selectedValueLabel = $('#cdb_filter_selected_value');
    var changeValue = $('#cdb_filter_change_value');
    var selectedDef = null;
    var selectedValue = null;

    function reset() {
      selectedDef = null;
      selectedValue = null;
      overlay.show();
      propertyStep.show();
      valueStep.hide();
      valueListStep.show();
      selectedValueStep.hide();
      valueWrap.empty();
      apply.prop('disabled', true);
      propertyStep.find('.cdb-filter-property').first().trigger('focus');
    }

    function selectValue(value, label) {
      selectedValue = value;
      selectedValueLabel.text(label != null ? label : value);
      valueListStep.hide();
      selectedValueStep.show();
      changeValue.toggle(selectedDef && selectedDef.type !== 'checkbox');
      apply.prop('disabled', false);
    }

    function renderValueList(def) {
      selectedValue = null;
      valueWrap.html('');
      valueListStep.show();
      selectedValueStep.hide();
      apply.prop('disabled', true);

      if (def.type === 'checkbox') {
        selectValue('', translate('cdb.filter.active', 'Aktiv'));
        changeValue.hide();
        return;
      }

      if (def.options) {
        var html = '';
        for (var i = 0; i < def.options.length; i++) {
          html += '<button type="button" class="cdb-filter-value" data-value="'
            + $('<div>').text(def.options[i].id).html() + '" data-label="'
            + $('<div>').text(def.options[i].label).html() + '">'
            + $('<div>').text(def.options[i].label).html() + '</button>';
        }
        valueWrap.html(html);
        valueWrap.find('.cdb-filter-value').off('click.cdbfilter').on('click.cdbfilter', function () {
          selectValue($(this).attr('data-value'), $(this).attr('data-label'));
        });
      }
      else {
        valueWrap.html('<input id="cdb_filter_value_text" class="cdb-filter-input" type="text">');
        $('#cdb_filter_value_text').trigger('focus');
        apply.prop('disabled', false);
      }
    }

    function selectProperty(index) {
      selectedDef = defs[index];
      if (!selectedDef) return;
      selectedLabel.text(selectedDef.label);
      propertyStep.hide();
      valueStep.show();
      renderValueList(selectedDef);
    }

    propertyStep.find('.cdb-filter-property').off('click.cdbfilter').on('click.cdbfilter', function () {
      selectProperty(parseInt($(this).attr('data-index'), 10));
    });

    $('#cdb_filter_change_property').off('click.cdbfilter').on('click.cdbfilter', function () {
      propertyStep.show();
      valueStep.hide();
      apply.prop('disabled', true);
      propertyStep.find('.cdb-filter-property').first().trigger('focus');
    });

    makeChangeValueHandler();
    function makeChangeValueHandler() {
      changeValue.off('click.cdbfilter').on('click.cdbfilter', function () {
        if (selectedDef) renderValueList(selectedDef);
      });
    }

    apply.off('click.cdbfilter').on('click.cdbfilter', function () {
      if (!selectedDef) return;
      var value = '';
      if (selectedDef.type !== 'checkbox') {
        if (selectedDef.options) {
          if (selectedValue == null) return;
          value = selectedValue;
        }
        else {
          value = $('#cdb_filter_value_text').val();
          if (value == null || String(value).trim() === '') return;
          value = String(value).trim();
        }
      }
      applyFilter(view, selectedDef, value);
    });

    $('.cdb-filter-cancel').off('click.cdbfilter').on('click.cdbfilter', function () {
      overlay.hide();
    });

    reset();
  }

  /**
   * Render the filter bar for a view.
   *
   * @param {Object} view ChurchDB view.
   * @returns {void}
   */
  function render(view) {
    var defs = definitions(view);
    var active = activeFilters(view, defs);
    var html = '<div class="cdb-filter-bar">';
    html += '<button type="button" class="btn btn-small cdb-filter-add" id="cdb_filter_add">+ ' + _('filter') + '</button>';
    html += '<div class="cdb-filter-chips">';
    each(active, function (index, entry) {
      var label = entry.def.label;
      var value = displayValue(entry.def, entry.value);
      html += '<span class="cdb-filter-chip" data-filter-key="' + $('<div>').text(entry.def.key).html() + '">';
      html += '<span>' + $('<div>').text(label + (value !== '' ? ': ' + value : '')).html() + '</span>';
      html += '<button type="button" class="cdb-filter-remove" data-filter-key="'
        + $('<div>').text(entry.def.key).html() + '" aria-label="' + translate('cdb.filter.remove', 'Filter entfernen') + '">&times;</button>';
      html += '</span>';
    });
    html += '</div>';
    html += '<div class="cdb-filter-actions">';
    if (view.name !== 'GroupView' && user_access('complex filter')) {
      html += '<button type="button" class="btn btn-small cdb-filter-action" id="cdb_filter_save">'
        + translate('cdb.filter.save', 'Filter speichern') + '</button>';
      if (typeof view.filter['filterMeine Gruppen'] === 'string'
          && view.filter['filterMeine Gruppen'].indexOf('filter') === 0) {
        html += '<button type="button" class="btn btn-small cdb-filter-action" id="cdb_filter_delete_group">'
          + translate('cdb.filter.delete.group', 'Intelligente Gruppe entfernen') + '</button>';
      }
    }
    if (view.name !== 'GroupView'
        && groupView.isPersonLeaderOfGroup(masterData.user_pid, view.filter['filterMeine Gruppen'])) {
      html += '<button type="button" class="btn btn-small cdb-filter-action" id="cdb_filter_maintain_group">'
        + translate('cdb.filter.maintain.group', 'Gruppentreffen pflegen') + '</button>';
    }
    html += '</div>';
    html += '<div class="cdb-filter-overlay" id="cdb_filter_overlay" style="display:none">';
    html += '<div id="cdb_filter_property_step">';
    html += '<label>' + translate('cdb.filter.property', 'Eigenschaft') + '</label>';
    html += '<div class="cdb-filter-properties">';
    for (var i = 0; i < defs.length; i++) {
      html += '<button type="button" class="cdb-filter-property" data-index="' + i + '">'
        + $('<div>').text(defs[i].label).html() + '</button>';
    }
    html += '</div>';
    html += '<div class="cdb-filter-overlay-actions">';
    html += '<button type="button" class="btn btn-small cdb-filter-cancel">' + _('cancel') + '</button>';
    html += '</div></div>';
    html += '<div id="cdb_filter_value_step" style="display:none">';
    html += '<div class="cdb-filter-selected-property"><span id="cdb_filter_selected_property"></span>';
    html += '<button type="button" class="cdb-filter-change" id="cdb_filter_change_property">'
      + translate('cdb.filter.change', 'ändern') + '</button></div>';
    html += '<div id="cdb_filter_value_list_step">';
    html += '<label>' + translate('cdb.filter.value', 'Wert') + '</label>';
    html += '<div id="cdb_filter_value" class="cdb-filter-properties"></div>';
    html += '</div>';
    html += '<div id="cdb_filter_selected_value_step" style="display:none">';
    html += '<div class="cdb-filter-selected-property"><span id="cdb_filter_selected_value"></span>';
    html += '<button type="button" class="cdb-filter-change" id="cdb_filter_change_value">'
      + translate('cdb.filter.change', 'ändern') + '</button></div>';
    html += '</div>';
    html += '<div class="cdb-filter-overlay-actions">';
    html += '<button type="button" class="btn btn-small cdb-filter-cancel">' + _('cancel') + '</button>';
    html += '<button type="button" class="btn btn-small btn-primary" id="cdb_filter_apply" disabled>'
      + _('add') + '</button>';
    html += '</div></div></div>';
    $('#cdb_filter').html(html);

    $('#cdb_filter_add').off('click.cdbfilter').on('click.cdbfilter', function (event) {
      event.stopPropagation();
      openOverlay(view, defs);
    });
    bindLegacyActions(view);
    $('.cdb-filter-remove').off('click.cdbfilter').on('click.cdbfilter', function (event) {
      event.stopPropagation();
      var key = $(this).attr('data-filter-key');
      var oldValue = view.filter[key];
      delete view.filter[key];
      delete masterData.settings[key];
      if (key === 'filterMeine Gruppen') masterData.settings.selectedMyGroup = null;
      if (typeof churchInterface !== 'undefined') {
        if (churchInterface.sendMessageToAllViews) {
          churchInterface.sendMessageToAllViews('filterChanged', [key, oldValue]);
        }
        if (churchInterface.deleteSetting) churchInterface.deleteSetting(key);
      }
      view.listOffset = 0;
      view.renderFilter();
      view.renderList(null, false);
    });
    $(document).off('click.cdbfilter').on('click.cdbfilter', function (event) {
      if (!$(event.target).closest('#cdb_filter_overlay, #cdb_filter_add').length) {
        $('#cdb_filter_overlay').hide();
      }
    });
  }

  window.cdbRenderFilterBar = render;
}(jQuery));
