(function () {
  var checks = document.querySelectorAll("[data-check]");
  if (checks.length) {
    var KEY = "am-checks-v1";
    var saved = {};
    try { saved = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (err) { saved = {}; }
    checks.forEach(function (box) {
      var id = box.getAttribute("data-check");
      box.checked = Boolean(saved[id]);
      box.addEventListener("change", function () {
        saved[id] = box.checked;
        try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (err) { /* ignore */ }
      });
    });
    var clear = document.getElementById("clear-checks");
    if (clear) {
      clear.addEventListener("click", function () {
        saved = {};
        localStorage.removeItem(KEY);
        checks.forEach(function (box) { box.checked = false; });
      });
    }
  }

  var cardForm = document.getElementById("card-form");
  if (!cardForm) return;
  var KEYC = "am-card-v1";
  var fields = ["nickname", "communication", "yesno", "pain", "stop", "sensory", "allergies", "meds", "contact", "doctor", "notes"];
  function readSaved() {
    try { return JSON.parse(localStorage.getItem(KEYC) || "{}"); } catch (err) { return {}; }
  }
  var data = readSaved();
  function paint() {
    fields.forEach(function (name) {
      var input = document.getElementById("card-" + name);
      var output = document.querySelector('[data-out="' + name + '"]');
      if (!input || !output) return;
      var value = input.value.trim();
      output.textContent = value || "Not filled in";
    });
  }
  fields.forEach(function (name) {
    var input = document.getElementById("card-" + name);
    if (!input) return;
    if (data[name]) input.value = data[name];
    input.addEventListener("input", paint);
  });
  paint();
  document.getElementById("save-card").addEventListener("click", function () {
    var next = {};
    fields.forEach(function (name) {
      next[name] = document.getElementById("card-" + name).value;
    });
    try {
      localStorage.setItem(KEYC, JSON.stringify(next));
      document.getElementById("card-status").textContent = "Saved on this device only. It is not uploaded.";
    } catch (err) {
      document.getElementById("card-status").textContent = "Could not save in this browser. You can still print.";
    }
  });
  document.getElementById("clear-card").addEventListener("click", function () {
    localStorage.removeItem(KEYC);
    fields.forEach(function (name) {
      document.getElementById("card-" + name).value = "";
    });
    paint();
    document.getElementById("card-status").textContent = "Cleared on this device.";
  });
})();
