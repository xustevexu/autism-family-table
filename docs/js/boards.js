(function () {
  var board = document.body.getAttribute("data-board");
  if (board !== "jobs" && board !== "directory") return;
  var KEY = board === "jobs" ? "am-jobs-v1" : "am-businesses-v1";
  var list = document.getElementById("listing-list");
  var form = document.getElementById("listing-form");
  if (!list || !form) return;
  var errors = document.getElementById("listing-errors");
  var sharedUrl = document.body.getAttribute("data-shared");
  var localItems = [];
  var sharedItems = [];

  try {
    localItems = JSON.parse(localStorage.getItem(KEY) || "[]");
    if (!Array.isArray(localItems)) localItems = [];
  } catch (err) {
    localItems = [];
  }

  function save() {
    localStorage.setItem(KEY, JSON.stringify(localItems));
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function badSecrets(text) {
    return /\b\d{3}-\d{2}-\d{4}\b/.test(text) || /\b\d{13,16}\b/.test(text);
  }

  function cureTalk(text) {
    return /cure autism|autism cure|recover your child/i.test(text);
  }

  function safeLink(url) {
    if (!url) return "";
    try {
      var parsed = new URL(url);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") return parsed.href;
    } catch (err) {
      return "";
    }
    return "";
  }

  function merged() {
    var ids = {};
    var items = [];
    localItems.concat(sharedItems).forEach(function (item) {
      if (!item || !item.id || ids[item.id]) return;
      ids[item.id] = true;
      items.push(item);
    });
    items.sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); });
    return items;
  }

  function filtersMatch(item) {
    var q = (document.getElementById("filter-query").value || "").trim().toLowerCase();
    var state = document.getElementById("filter-state").value;
    var extra = document.getElementById("filter-extra").value;
    if (state && state !== "any" && item.state !== state) return false;
    if (extra && extra !== "any") {
      var field = board === "jobs" ? item.type : item.category;
      if (field !== extra) return false;
    }
    if (!q) return true;
    return JSON.stringify(item).toLowerCase().indexOf(q) !== -1;
  }

  function render() {
    var items = merged().filter(filtersMatch);
    list.textContent = "";
    if (!items.length) {
      var empty = el("div", "note");
      empty.appendChild(el("p", "", board === "jobs"
        ? "No openings in this view. If you know of a real job, add it. It stays on this device until a person publishes it to the family list."
        : "No businesses in this view. Family-owned listings are added by families, not invented by the site. Add yours if it belongs here."));
      list.appendChild(empty);
      return;
    }
    items.forEach(function (item) {
      var card = el("article", "listing");
      var meta = el("p", "meta");
      meta.appendChild(el("span", item.source === "shared" ? "badge badge-shared" : "badge", item.source === "shared" ? "Family list" : "On this device"));
      meta.appendChild(document.createTextNode(" " + (item.state || "") + (item.city ? ", " + item.city : "")));
      card.appendChild(meta);
      card.appendChild(el("h3", "", item.title || item.name));
      if (board === "jobs") {
        card.appendChild(el("p", "", [item.type, item.who].filter(Boolean).join(" · ")));
      } else {
        card.appendChild(el("p", "", item.category || ""));
      }
      String(item.body || "").split(/\n{2,}/).forEach(function (para) {
        card.appendChild(el("p", "", para));
      });
      if (item.contact) card.appendChild(el("p", "", "How to reply: " + item.contact));
      if (item.phone) card.appendChild(el("p", "", "Phone: " + item.phone));
      var href = safeLink(item.website);
      if (href) {
        var p = el("p");
        var a = el("a", "", href);
        a.href = href;
        a.rel = "noopener noreferrer";
        p.appendChild(document.createTextNode("Website: "));
        p.appendChild(a);
        card.appendChild(p);
      } else if (item.website) {
        card.appendChild(el("p", "", "Website was not a usable http(s) link, so it is not clickable."));
      }
      card.appendChild(el("p", "fine", "Posted by " + (item.author || "a family") + ". Self-submitted. Autism Mafia does not certify employers or ownership."));
      if (item.source !== "shared") {
        var remove = el("button", "secondary", "Remove from this device");
        remove.type = "button";
        remove.addEventListener("click", function () {
          localItems = localItems.filter(function (row) { return row.id !== item.id; });
          save();
          render();
        });
        card.appendChild(remove);
      }
      list.appendChild(card);
    });
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var data = new FormData(form);
    var record = {
      id: board.slice(0, 1) + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6),
      source: "local",
      createdAt: new Date().toISOString(),
      author: String(data.get("author") || "").trim(),
      state: String(data.get("state") || ""),
      city: String(data.get("city") || "").trim(),
      body: String(data.get("body") || "").trim(),
      contact: String(data.get("contact") || "").trim()
    };
    if (board === "jobs") {
      record.title = String(data.get("title") || "").trim();
      record.type = String(data.get("type") || "");
      record.who = String(data.get("who") || "");
    } else {
      record.name = String(data.get("name") || "").trim();
      record.title = record.name;
      record.category = String(data.get("category") || "");
      record.website = String(data.get("website") || "").trim();
      record.phone = String(data.get("phone") || "").trim();
    }
    var problems = [];
    if (record.author.length < 2) problems.push("Add a nickname.");
    if ((record.title || "").length < 3) problems.push(board === "jobs" ? "Add a job title." : "Add the business name.");
    if (!record.state) problems.push("Choose a state, or Remote if the work is not tied to a place.");
    if (record.body.length < 20) problems.push("Describe it in at least 20 characters.");
    if (!form.querySelector("[name=honest]").checked) problems.push("Confirm the listing promise.");
    var blob = JSON.stringify(record);
    if (badSecrets(blob)) problems.push("Take out Social Security numbers and long account numbers.");
    if (cureTalk(blob)) problems.push("Listings may not claim to cure autism.");
    if (problems.length) {
      errors.textContent = problems.join(" ");
      return;
    }
    errors.textContent = "Saved on this device only. Export it if you want the site keeper to publish it for everyone.";
    localItems.push(record);
    try { save(); } catch (err) {
      errors.textContent = "This browser could not store the listing.";
      localItems.pop();
      return;
    }
    form.reset();
    render();
  });

  ["filter-query", "filter-state", "filter-extra"].forEach(function (id) {
    var node = document.getElementById(id);
    if (node) node.addEventListener("input", render);
    if (node) node.addEventListener("change", render);
  });

  document.getElementById("export-listings").addEventListener("click", function () {
    var blob = new Blob([JSON.stringify(localItems, null, 2)], { type: "application/json" });
    var link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = board === "jobs" ? "autism-mafia-jobs.json" : "autism-mafia-businesses.json";
    link.click();
    URL.revokeObjectURL(link.href);
  });

  document.getElementById("import-listings").addEventListener("change", function (event) {
    var file = event.target.files && event.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(String(reader.result));
        var incoming = Array.isArray(data) ? data : data.items;
        if (!Array.isArray(incoming)) throw new Error("bad");
        var known = {};
        localItems.forEach(function (item) { known[item.id] = true; });
        incoming.forEach(function (item) {
          if (!item || !item.id || known[item.id]) return;
          item.source = "local";
          localItems.push(item);
        });
        save();
        errors.textContent = "Imported onto this device. Still not public until someone publishes the file.";
        render();
      } catch (err) {
        errors.textContent = "That file could not be read as listings.";
      }
    };
    reader.readAsText(file);
  });

  fetch(sharedUrl).then(function (response) {
    if (!response.ok) throw new Error("none");
    return response.json();
  }).then(function (data) {
    var items = Array.isArray(data) ? data : data.items;
    sharedItems = (items || []).map(function (item) {
      item.source = "shared";
      return item;
    });
    render();
  }).catch(function () { render(); });
})();
