/**/
(function () {
  'use strict';
  window.DS_PAY = {
    start: function (order) {
      return Promise.reject(new Error('PROVIDER_NOT_CONFIGURED'));
    }
  };
})();
