/* Shared board connection. Uses only the public (publishable/anon) key.
 * If the page has no project address or key, AMBackend.enabled is false and
 * every board keeps working on this device only. */
(function () {
  var body = document.body;
  var url = (body.getAttribute("data-backend-url") || "").replace(/\/+$/, "");
  var key = body.getAttribute("data-backend-key") || "";
  var enabled = (/^https:\/\/[^\s]+$/.test(url) || /^http:\/\/127\.0\.0\.1:\d+$/.test(url)) && key.length > 20 && !/^sb_secret_/.test(key);
  var loadedAt = Date.now();

  function headers(extra) {
    var h = { apikey: key, "Content-Type": "application/json", Accept: "application/json" };
    // Legacy anon keys are JWTs and also go in Authorization. Publishable keys do not.
    if (/^eyJ/.test(key)) h.Authorization = "Bearer " + key;
    if (extra) Object.keys(extra).forEach(function (k) { h[k] = extra[k]; });
    return h;
  }

  function friendly(response) {
    return response.json().catch(function () { return {}; }).then(function (data) {
      var msg = data && (data.message || data.hint) || "";
      if (/busy|already sent/i.test(msg)) throw new Error(msg);
      if (/check constraint|violates/i.test(msg)) throw new Error("The board did not accept that. Check the length of each field and take out ID numbers.");
      throw new Error("The board could not be reached. Please try again in a minute.");
    });
  }

  function list(table, query) {
    return fetch(url + "/rest/v1/" + table + "?" + query, { headers: headers(), credentials: "omit" })
      .then(function (response) {
        if (!response.ok) return friendly(response);
        return response.json();
      });
  }

  function insert(table, row, wantRow) {
    return fetch(url + "/rest/v1/" + table, {
      method: "POST",
      headers: headers({ Prefer: wantRow ? "return=representation" : "return=minimal" }),
      body: JSON.stringify(row),
      credentials: "omit"
    }).then(function (response) {
      if (!response.ok) return friendly(response);
      if (!wantRow) return null;
      return response.json().then(function (rows) { return rows && rows[0]; });
    });
  }

  /* No-account spam check: a hidden field people never see, and a short
   * minimum time on the page. Returns a reason string, or "" if fine. */
  function spamCheck(form) {
    var trap = form && form.querySelector("[data-trap]");
    if (trap && trap.value) return "trap";
    if (Date.now() - loadedAt < 3000) return "fast";
    return "";
  }

  window.AMBackend = { enabled: enabled, list: list, insert: insert, spamCheck: spamCheck };
})();
