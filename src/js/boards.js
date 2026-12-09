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
  var tableItems = [];
  var backend = window.AMBackend && window.AMBackend.enabled ? window.AMBackend : null;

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
    localItems.concat(tableItems, sharedItems).forEach(function (item) {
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
        ? (backend ? "No openings in this view yet. If you know of a real job, add it below and every family will see it." : "No openings in this view. If you know of a real job, add it below.")
        : "No businesses in this view. Family-owned listings are added by families, not invented by the site. Add yours if it belongs here."));
      list.appendChild(empty);
      return;
    }
    items.forEach(function (item) {
      var card = el("article", "listing");
      var meta = el("p", "meta");
      meta.appendChild(el("span", item.source === "shared" ? "badge badge-shared" : "badge", item.source === "shared" ? "Family list" : "Only on this device"));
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
    if (record.website && !safeLink(record.website)) problems.push("Start the website with http:// or https://, or leave it blank.");
    var blob = JSON.stringify(record);
    if (badSecrets(blob)) problems.push("Take out Social Security numbers and long account numbers.");
    if (cureTalk(blob)) problems.push("Listings may not claim to cure autism.");
    if (problems.length) {
      errors.textContent = problems.join(" ");
      return;
    }
    if (backend) {
      var spam = backend.spamCheck(form);
      if (spam === "trap") { form.reset(); return; }
      if (spam === "fast") { errors.textContent = "That was quick. Take a breath, then press the button again."; return; }
      var row = board === "jobs"
        ? { author: record.author, title: record.title, state: record.state, city: record.city, job_type: record.type, who: record.who, body: record.body, contact: record.contact }
        : { author: record.author, name: record.name, state: record.state, city: record.city, category: record.category, body: record.body, contact: record.contact, website: record.website, phone: record.phone };
      var button = form.querySelector("button[type=submit]");
      button.disabled = true;
      backend.insert(board === "jobs" ? "jobs" : "businesses", row, false).then(function () {
        form.reset();
        errors.textContent = "Shared. Every visitor can now see it.";
        return loadTable();
      }).catch(function (err) {
        errors.textContent = err.message;
      }).then(function () { button.disabled = false; });
      return;
    }
    errors.textContent = "Saved on this phone or computer only. Other families cannot see it yet.";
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

  function loadTable() {
    if (!backend) return Promise.resolve();
    var table = board === "jobs" ? "jobs" : "businesses";
    var cols = board === "jobs"
      ? "id,created_at,author,title,state,city,job_type,who,body,contact"
      : "id,created_at,author,name,state,city,category,body,contact,website,phone";
    return backend.list(table, "select=" + cols + "&order=created_at.desc&limit=300").then(function (rows) {
      tableItems = (rows || []).map(function (row) {
        var item = {
          id: row.id,
          source: "shared",
          createdAt: row.created_at,
          author: row.author,
          state: row.state,
          city: row.city,
          body: row.body,
          contact: row.contact
        };
        if (board === "jobs") {
          item.title = row.title;
          item.type = row.job_type;
          item.who = row.who;
        } else {
          item.name = row.name;
          item.title = row.name;
          item.category = row.category;
          item.website = row.website;
          item.phone = row.phone;
        }
        return item;
      });
      render();
    }).catch(function () {
      if (errors) errors.textContent = "The shared list could not be reached right now. Please try again later.";
    });
  }
  loadTable();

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
