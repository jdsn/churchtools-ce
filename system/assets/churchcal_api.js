/**
 * Typed JSON API client for ChurchCal.
 *
 * The calendar still uses its legacy jQuery code, but read requests can now
 * use the typed ChurchCal API on hybrid pages. `read()` mirrors the legacy
 * `churchInterface.jsendRead(obj, callback)` signature so the existing
 * calendar sources only need a small wrapper.
 */
(function (window) {
  'use strict';

  var settings = window.CT || {};

  /**
   * Build the API URL.
   *
   * @param {string} resource Resource name.
   * @param {Object} params Query parameters.
   * @returns {string}
   */
  function apiUrl(resource, params) {
    var base = (settings.baseUrl || '').replace(/\/+$/, '');
    var query = new URLSearchParams();
    query.set('q', 'churchcal/api');
    query.set('v', '1');
    query.set('resource', resource);
    Object.keys(params || {}).forEach(function (key) {
      var value = params[key];
      if (value === undefined || value === null || value === '') return;
      query.set(key, String(value));
    });
    return base + '/index.php?' + query.toString();
  }

  /**
   * Turn a typed API error into a readable message.
   *
   * @param {Object} json Response body.
   * @returns {string}
   */
  function errorMessage(json) {
    if (json && json.errors && json.errors.length) {
      var messages = [];
      json.errors.forEach(function (error) {
        if (error && error.message) messages.push(error.message);
      });
      if (messages.length) return messages.join(' ');
    }
    return 'Die Kalenderdaten konnten nicht geladen werden.';
  }

  /**
   * Request one API resource.
   *
   * @param {string} resource Resource name.
   * @param {Object} params Query parameters.
   * @param {Function} success Success callback receiving the envelope.
   * @param {Function} failure Optional failure callback.
   * @returns {void}
   */
  function request(resource, params, success, failure) {
    fetch(apiUrl(resource, params), {
      method: 'GET',
      credentials: 'same-origin',
      headers: {
        'Accept': 'application/json'
      }
    }).then(function (response) {
      return response.json().then(function (json) {
        return {status: response.status, json: json};
      });
    }).then(function (result) {
      if (result.status >= 400 || !result.json || result.json.errors) {
        if (typeof failure === 'function') failure(result.json, result.status);
        return;
      }
      if (typeof success === 'function') success(result.json);
    }, function (error) {
      if (typeof failure === 'function') {
        failure({errors: [{code: 'network_error', message: error.message || String(error)}]}, 0);
      }
    }).catch(function (error) {
      // Exceptions thrown by the success/failure callbacks are application
      // bugs, not API or network errors. Re-throw them asynchronously so they
      // surface in the console/window.onerror with the real stack instead of
      // being reported as a misleading "network_error" alert.
      window.setTimeout(function () { throw error; }, 0);
    });
  }

  /**
   * Write one API resource.
   *
   * @param {string} resource Resource name.
   * @param {Object} payload JSON payload.
   * @param {Function} success Success callback receiving the envelope.
   * @param {Function} failure Optional failure callback.
   * @returns {void}
   */
  function writeRequest(resource, payload, success, failure) {
    var headers = {
      'Accept': 'application/json',
      'Content-Type': 'application/json'
    };
    if (settings.csrfToken) headers['X-CSRF-Token'] = settings.csrfToken;

    fetch(apiUrl(resource, {}), {
      method: 'POST',
      credentials: 'same-origin',
      headers: headers,
      body: JSON.stringify(payload || {})
    }).then(function (response) {
      return response.json().then(function (json) {
        return {status: response.status, json: json};
      });
    }).then(function (result) {
      if (result.status >= 400 || !result.json || result.json.errors) {
        if (typeof failure === 'function') failure(result.json, result.status);
        return;
      }
      if (typeof success === 'function') success(result.json);
    }, function (error) {
      if (typeof failure === 'function') {
        failure({errors: [{code: 'network_error', message: error.message || String(error)}]}, 0);
      }
    }).catch(function (error) {
      // See request(): do not mask callback exceptions as network errors.
      window.setTimeout(function () { throw error; }, 0);
    });
  }

  /**
   * Normalise array query parameters.
   *
   * @param {*} value Value.
   * @returns {string}
   */
  function joined(value) {
    if (Array.isArray(value)) return value.join(',');
    return value;
  }

  var resources = {
    getMasterData: 'master',
    getCalPerCategory: 'events',
    getBirthdays: 'birthdays',
    getMyServices: 'my-services',
    getAbsents: 'absents',
    getResource: 'resource',
    getShares: 'shares',
    getAllowedPeopleForCalender: 'allowed-people',
    getEventTemplates: 'event-templates',
    getAllowedGroups: 'allowed-groups',
    getAllowedPersons: 'allowed-persons'
  };

  /**
   * Legacy-compatible read helper.
   *
   * @param {Object} obj Legacy request object with a `func` key.
   * @param {Function} callback Callback receiving `(ok, data)`.
   * @returns {void}
   */
  function read(obj, callback) {
    var resource = obj && resources[obj.func];
    if (!resource) {
      // Unknown/read-not-migrated request: keep the legacy path.
      if (window.churchInterface && window.churchInterface.jsendRead) {
        window.churchInterface.jsendRead(obj, callback);
      }
      return;
    }

    var params = {};
    if (resource === 'events') {
      params.category_ids = joined(obj.category_ids);
    }
    else if (resource === 'birthdays') {
      if (obj.all) params.all = 1;
    }
    else if (resource === 'absents') {
      if (obj.cal_ids) params.cal_ids = joined(obj.cal_ids);
      if (obj.person_id) params.person_id = obj.person_id;
    }
    else if (resource === 'resource') {
      params.resource_id = joined(obj.resource_id);
    }
    else if (resource === 'shares') {
      params.cat_id = obj.cat_id;
    }
    else if (resource === 'allowed-people') {
      params.category_id = obj.category_id;
    }

    request(resource, params, function (json) {
      if (typeof callback === 'function') callback(true, json.data);
    }, function (json) {
      if (typeof callback === 'function') callback(false, errorMessage(json));
    });
  }

  var writeResources = {
    saveSetting: 'settings',
    saveCategory: 'category',
    deleteCategory: 'category-delete',
    saveShares: 'shares-save',
    createEvent: 'event-create',
    updateEvent: 'event-update',
    deleteEvent: 'event-delete',
    saveSplittedEvent: 'event-splitt',
    getEventChangeImpact: 'event-change-impact'
  };

  /**
   * Legacy-compatible write helper.
   *
   * @param {Object} obj Legacy request object with a `func` key.
   * @param {Function} callback Callback receiving `(ok, data)`.
   * @returns {void}
   */
  function write(obj, callback) {
    var resource = obj && writeResources[obj.func];
    if (!resource) {
      // Unknown/write-not-migrated request: keep the legacy path.
      if (window.churchInterface && window.churchInterface.jsendWrite) {
        window.churchInterface.jsendWrite(obj, callback);
      }
      return;
    }

    var payload = {};
    Object.keys(obj).forEach(function (key) {
      if (key !== 'func') payload[key] = obj[key];
    });
    // The legacy writer converted Date/moment values to the ChurchTools date
    // string format before posting. Keep the same wire format for the typed
    // event endpoints.
    if (typeof window.transformAllDatesToString === 'function') {
      payload = window.transformAllDatesToString(payload);
    }

    writeRequest(resource, payload, function (json) {
      if (typeof callback === 'function') callback(true, json.data);
    }, function (json) {
      if (typeof callback === 'function') callback(false, errorMessage(json));
    });
  }

  window.ChurchCalApi = {
    request: request,
    writeRequest: writeRequest,
    read: read,
    write: write,
    apiUrl: apiUrl,
    errorMessage: errorMessage
  };
}(window));
