/**
 * Bootstrap 5 list renderer for ChurchDB person and group views.
 *
 * The data loading, filtering and entry-detail logic stays in the existing
 * view classes. This file replaces only the table/list chrome that used to
 * emit Bootstrap 2 grid and table markup.
 */
(function ($) {
  'use strict';

  if (!window.ctBootstrap5Chrome || typeof StandardTableView === 'undefined') return;

  var originalRenderList = StandardTableView.prototype.renderList;

  /**
   * Render the list with Bootstrap 5 table and pagination markup.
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

    if (t.renderListTimer != null) return;

    t.renderListTimer = window.setTimeout(function () {
      var currentId = 0;
      var listObject = t.getData(true, newSort);
      var maxRows = masterData.settings['listMaxRows' + t.name];

      if (maxRows == null) maxRows = 25;
      else maxRows = maxRows * 1;

      if ((!t.overrideMaxRows) && churchcore_handyformat()
          && churchInterface.getCurrentView().name != 'SongView'
          && churchInterface.getCurrentView().name != 'WeekView') {
        maxRows = 10;
      }
      masterData.settings['listMaxRows' + t.name] = maxRows;

      $('#cdb_content').html('<div class="ct-empty-state">' + _('load.data') + '...</div>');

      if (listObject == null || churchcore_isObjectEmpty(listObject)) {
        rows.push('<div class="ct-empty-state">'
          + (churchInterface.allDataLoaded ? _('no.entry.found') : _('load.data') + '...')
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

        t.counter = 0;
        var lastGrouping = null;

        each(listObject, function (k, item) {
          if (item == null || !t.checkFilter(item)) return;
          t.counter++;
          if (t.counter < t.listOffset
              || t.counter > masterData.settings['listMaxRows' + t.name] + t.listOffset) return;

          var itemText = t.renderListEntry(item);
          if (itemText == null) {
            t.counter--;
            return;
          }

          var grouping = t.groupingFunction(item);
          if (grouping != lastGrouping) {
            lastGrouping = grouping;
            rows.push('<tr class="ct-cdb-grouping"><td colspan="' + t.getCountCols() + '">'
              + grouping + '</td></tr>');
          }

          rows.push('<tr class="data" id="' + item.id + '">');
          if (t.showCheckboxes) {
            rows.push('<td class="ct-cdb-check"><input type="checkbox" class="form-check-input checked" id="check'
              + item.id + '"' + (item.checked ? ' checked' : '') + '></td>');
          }
          if (t.rowNumbering && lastGrouping == null) {
            rows.push('<td class="ct-cdb-index"><a href="#" id="detail' + item.id + '">'
              + t.counter + '</a></td>');
          }
          rows.push(itemText);
          rows.push('</tr>');
          currentId = item.id;
        });

        rows.push('</tbody></table></div>');

        var countText = '';
        if (t.showFoundEntries) {
          countText = t.counter >= masterData.settings['listMaxRows' + t.name]
            ? _('show.x.from.y.entries', masterData.settings['listMaxRows' + t.name], t.counter)
            : _('show.x.entries', t.counter);
        }

        var paging = '';
        if (t.showPaging) {
          paging += '<div class="btn-group btn-group-sm me-2" role="group" aria-label="' + _('number.of.rows') + '">';
          each(t.availableRowCounts, function (i, count) {
            paging += '<a href="#" class="btn btn-outline-secondary changemaxrow'
              + (masterData.settings['listMaxRows' + t.name] == count ? ' active' : '')
              + '" data-id="' + count + '">' + count + '</a>';
          });
          paging += '</div>';
          paging += '<a href="#" class="btn btn-sm btn-outline-secondary me-1" id="showAll">'
            + _('open.all') + '</a>';
          paging += '<a href="#" class="btn btn-sm btn-outline-secondary" id="hideAll">'
            + _('close.all') + '</a>';
        }

        var pagination = '';
        if (t.counter >= masterData.settings['listMaxRows' + t.name]) {
          pagination = '<nav aria-label="' + _('paging') + '"><ul class="pagination pagination-sm mb-0">'
            + '<li class="page-item"><a class="page-link" href="#" id="offset0">&laquo;</a></li>'
            + '<li class="page-item"><a class="page-link" href="#" id="offsetMinus">&lsaquo;</a></li>'
            + '<li class="page-item"><a class="page-link" href="#" id="offsetPlus">&rsaquo;</a></li>'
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
          t.listOffset = t.listOffset - masterData.settings['listMaxRows' + t.name];
          if (t.listOffset < 0) t.listOffset = 0;
          t.renderList();
        }
        else if (id == 'offsetPlus') {
          t.listOffset = t.listOffset + masterData.settings['listMaxRows' + t.name];
          t.renderList();
        }
        else if (id == 'showAll') {
          var n = 0;
          var j = 0;
          each(listObject, function (k, item) {
            n++;
            if (t.checkFilter(item)) {
              j++;
              if ((n >= t.listOffset) && (j <= masterData.settings['listMaxRows' + t.name])) {
                t.renderEntryDetail(item.id);
              }
            }
          });
        }
        else if (id == 'hideAll') {
          each(listObject, function (k, item) {
            if (item != null) item.open = false;
          });
          t.renderList();
        }
        return false;
      });

      $('#cdb_content a.changemaxrow').off('click.ctcdblist').on('click.ctcdblist', function () {
        masterData.settings['listMaxRows' + t.name] = $(this).attr('data-id');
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

      t.addTableContentCallbacks('#cdb_content');

      if (listObject != null) {
        each(listObject, function (k, item) {
          if (item != null && t.checkFilter(item)
              && (item.open || (t.counter == 1 && t.openIfOnlyOneIsAvailable))) {
            t.renderEntryDetail(item.id);
          }
        });
      }

      t.renderListTimer = null;
    }, 10);
  };

  StandardTableView.prototype.renderList = function (entry, newSort) {
    if (window.ctBootstrap5Chrome) {
      return this.renderListBootstrap5(entry, newSort);
    }
    return originalRenderList.call(this, entry, newSort);
  };
}(jQuery));
