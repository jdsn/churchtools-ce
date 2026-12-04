/**
 * Typed JSON API client for ChurchDB.
 *
 * The server owns filtering, sorting and pagination. This client only builds
 * the query string, handles the typed response envelope and reports errors.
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
    query.set('q', 'churchdb/api');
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
    return 'Die Daten konnten nicht geladen werden.';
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
    }).catch(function (error) {
      if (typeof failure === 'function') {
        failure({errors: [{code: 'network_error', message: error.message || String(error)}]}, 0);
      }
    });
  }

  window.CDBApi = {
    request: request,
    apiUrl: apiUrl,
    errorMessage: errorMessage
  };
}(window));
