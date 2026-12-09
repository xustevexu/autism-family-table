(function () {
  document.documentElement.classList.add("js");

  var toggle = document.querySelector(".nav-toggle");
  var nav = document.getElementById("site-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && nav.classList.contains("is-open")) {
        nav.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
        toggle.focus();
      }
    });
  }

  document.querySelectorAll(".js-print").forEach(function (button) {
    button.addEventListener("click", function () {
      window.print();
    });
  });

  var stateFilter = document.getElementById("state-filter");
  var stateGrid = document.getElementById("state-grid");
  if (stateFilter && stateGrid) {
    var cards = Array.prototype.slice.call(stateGrid.querySelectorAll("[data-name]"));
    var empty = document.getElementById("state-empty");
    function applyStateFilter() {
      var q = stateFilter.value.trim().toLowerCase();
      var shown = 0;
      cards.forEach(function (card) {
        var name = card.getAttribute("data-name") || "";
        var match = !q || name.indexOf(q) !== -1;
        card.classList.toggle("hidden", !match);
        if (match) shown += 1;
      });
      if (empty) empty.classList.toggle("hidden", shown !== 0);
    }
    stateFilter.addEventListener("input", applyStateFilter);
  }

  document.querySelectorAll("[data-age]").forEach(function (button) {
    button.addEventListener("click", function () {
      var id = button.getAttribute("data-age");
      document.querySelectorAll(".age-panel").forEach(function (panel) {
        panel.classList.toggle("hidden", panel.id !== id);
      });
      document.querySelectorAll("[data-age]").forEach(function (other) {
        other.setAttribute("aria-pressed", other === button ? "true" : "false");
      });
    });
  });

  var glossaryQuery = document.getElementById("glossary-q");
  if (glossaryQuery) {
    var terms = Array.prototype.slice.call(document.querySelectorAll(".glossary-term"));
    glossaryQuery.addEventListener("input", function () {
      var q = glossaryQuery.value.trim().toLowerCase();
      terms.forEach(function (term) {
        var text = term.textContent.toLowerCase();
        term.classList.toggle("hidden", q && text.indexOf(q) === -1);
      });
      document.querySelectorAll(".letter-block").forEach(function (block) {
        var visible = block.querySelectorAll(".glossary-term:not(.hidden)").length;
        block.classList.toggle("hidden", visible === 0);
      });
    });
  }

  var contactForm = document.getElementById("contact-form");
  if (contactForm) {
    var ready = document.getElementById("contact-ready");
    var status = document.getElementById("contact-status");
    var mailto = document.getElementById("contact-mailto");
    var emailTo = document.body.getAttribute("data-contact-email") || "";

    function buildMessage() {
      var name = document.getElementById("contact-name").value.trim();
      var email = document.getElementById("contact-email").value.trim();
      var topic = document.getElementById("contact-topic").value;
      var message = document.getElementById("contact-message").value.trim();
      return [
        "Topic: " + topic,
        "Name: " + (name || "(none)"),
        "Reply email: " + (email || "(none)"),
        "",
        message
      ].join("\n");
    }

    contactForm.addEventListener("submit", function (event) {
      event.preventDefault();
      var message = document.getElementById("contact-message").value.trim();
      if (message.length < 10) {
        status.textContent = "Write at least a sentence so the note is useful.";
        return;
      }
      var text = buildMessage();
      ready.value = text;
      ready.classList.remove("hidden");
      status.textContent = "Nothing was sent to a server. Your note is in the box below. Copy it, or open it in your email app if an address is published.";
      if (mailto) {
        if (emailTo) {
          var subject = document.getElementById("contact-topic").value;
          mailto.href = "mailto:" + encodeURIComponent(emailTo) + "?subject=" + encodeURIComponent("Autism Mafia: " + subject) + "&body=" + encodeURIComponent(text);
          mailto.classList.remove("hidden");
        } else {
          mailto.classList.add("hidden");
        }
      }
    });

    var copyButton = document.getElementById("contact-copy");
    if (copyButton) {
      copyButton.addEventListener("click", function () {
        var text = ready.value || buildMessage();
        ready.value = text;
        ready.classList.remove("hidden");
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () {
            status.textContent = "Copied. Still nothing was sent to a server.";
          }).catch(function () {
            ready.focus();
            ready.select();
            status.textContent = "Select the note and copy it. Nothing was sent to a server.";
          });
        } else {
          ready.focus();
          ready.select();
          status.textContent = "Select the note and copy it. Nothing was sent to a server.";
        }
      });
    }
  }
})();
