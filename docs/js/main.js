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
      var backend = window.AMBackend && window.AMBackend.enabled ? window.AMBackend : null;
      if (backend) {
        var spam = backend.spamCheck(contactForm);
        if (spam === "trap") { contactForm.reset(); status.textContent = "Thank you. Your message was sent."; return; }
        if (spam === "fast") { status.textContent = "That was quick. Take a breath, then press Send again."; return; }
        if (/\b\d{3}-\d{2}-\d{4}\b/.test(message) || /\b\d{13,16}\b/.test(message)) {
          status.textContent = "Take out Social Security numbers and long ID or card numbers, then send.";
          return;
        }
        var sendButton = contactForm.querySelector("button[type=submit]");
        sendButton.disabled = true;
        status.textContent = "Sending...";
        backend.insert("contact_messages", {
          name: document.getElementById("contact-name").value.trim(),
          email: document.getElementById("contact-email").value.trim(),
          topic: document.getElementById("contact-topic").value,
          message: message
        }, false).then(function () {
          contactForm.reset();
          status.textContent = "Thank you. Your message was sent. Only the people who run Autism Mafia can read it.";
        }).catch(function (err) {
          status.textContent = err.message + " You can also copy the note and keep it.";
        }).then(function () { sendButton.disabled = false; });
        return;
      }
      var text = buildMessage();
      ready.value = text;
      ready.classList.remove("hidden");
      status.textContent = "Your note is ready in the box below. It has not been sent. Copy it" + (emailTo ? ", or open it in your email app." : " and keep it for now.");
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
            status.textContent = "Copied. It has not been sent.";
          }).catch(function () {
            ready.focus();
            ready.select();
            status.textContent = "Select the note and copy it. It has not been sent.";
          });
        } else {
          ready.focus();
          ready.select();
          status.textContent = "Select the note and copy it. It has not been sent.";
        }
      });
    }
  }
})();
