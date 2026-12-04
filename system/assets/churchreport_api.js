/**
 * Typed JSON API client for ChurchReport.
 */
(function (window) {
  'use strict';

  var settings = window.CT || {};

  /**
   * Build an API URL.
   *
   * @param {string} resource Resource name.
   * @param {Object} params Query parameters.
   * @returns {string}
   */
  function apiUrl(resource, params) {
    var base = (settings.baseUrl || '').replace(/\/+$/, '');
    var query = new URLSearchParams();
    query.set('q', 'churchreport/api');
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
   * Request one API resource.
   *
   * @param {string} resource Resource name.
   * @param {Object} params Query parameters.
   * @param {Function} success Success callback.
   * @param {Function} failure Failure callback.
   * @returns {void}
   */
  function request(resource, params, success, failure) {
    fetch(apiUrl(resource, params), {
      method: 'GET',
      credentials: 'same-origin',
      headers: {'Accept': 'application/json'}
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

  window.ChurchReportApi = {
    apiUrl: apiUrl,
    request: request,
    master: function (success, failure) {
      request('master', {}, success, failure);
    },
    query: function (id, success, failure) {
      request('query', {id: id}, success, failure);
    }
  };
}(window));
