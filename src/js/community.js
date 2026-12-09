(function () {
  var KEY = "am-community-v1";
  var HIDE = "am-community-hidden-v1";
  var SUPPORT = "am-community-support-v1";
  var list = document.getElementById("post-list");
  var form = document.getElementById("post-form");
  if (!list || !form) return;

  var sharedUrl = document.body.getAttribute("data-community");
  var errors = document.getElementById("post-errors");
  var count = document.getElementById("post-count");
  var search = document.getElementById("post-search");
  var filter = document.getElementById("post-filter");
  var counter = document.getElementById("post-counter");

  function load(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (err) {
      return fallback;
    }
  }
  function save(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  var localPosts = load(KEY, []);
  var hidden = load(HIDE, []);
  var supported = load(SUPPORT, []);
  var sharedPosts = [];
  var tablePosts = [];
  var backend = window.AMBackend && window.AMBackend.enabled ? window.AMBackend : null;

  function allPosts() {
    var ids = {};
    var merged = [];
    localPosts.concat(tablePosts, sharedPosts).forEach(function (post) {
      if (!post || !post.id || ids[post.id] || hidden.indexOf(post.id) !== -1) return;
      ids[post.id] = true;
      merged.push(post);
    });
    merged.sort(function (a, b) {
      return String(b.createdAt).localeCompare(String(a.createdAt));
    });
    return merged;
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function render() {
    var q = (search && search.value || "").trim().toLowerCase();
    var cat = filter ? filter.value : "all";
    var posts = allPosts().filter(function (post) {
      if (cat !== "all" && post.category !== cat) return false;
      if (!q) return true;
      var blob = (post.title + " " + post.body + " " + post.author).toLowerCase();
      return blob.indexOf(q) !== -1;
    });
    list.textContent = "";
    if (!posts.length) {
      list.appendChild(el("p", "", "No posts in this view. Write one, or clear the search."));
    }
    posts.forEach(function (post) {
      list.appendChild(renderPost(post));
    });
    if (count) count.textContent = posts.length + (posts.length === 1 ? " post" : " posts");
  }

  function renderPost(post) {
    var article = el("article", "post");
    article.id = "post-" + post.id;
    var meta = el("p", "meta");
    var badgeText = post.kind === "orientation" ? "From the site" : post.kind === "shared" ? "Family table" : "Only on this device";
    meta.appendChild(el("span", post.kind === "local" ? "badge" : "badge badge-shared", badgeText));
    meta.appendChild(document.createTextNode(" " + post.author + " · " + formatDate(post.createdAt) + " · " + label(post.category)));
    article.appendChild(meta);
    article.appendChild(el("h3", "", post.title));
    String(post.body || "").split(/\n{2,}/).forEach(function (para) {
      article.appendChild(el("p", "", para));
    });
    var actions = el("div", "post-actions");
    var support = el("button", "secondary", supported.indexOf(post.id) === -1 ? "I'm with you" : "You're with them");
    support.type = "button";
    support.addEventListener("click", function () {
      if (supported.indexOf(post.id) === -1) {
        supported.push(post.id);
        save(SUPPORT, supported);
        support.textContent = "You're with them";
      }
    });
    var hide = el("button", "secondary", "Hide on this device");
    hide.type = "button";
    hide.addEventListener("click", function () {
      hidden.push(post.id);
      save(HIDE, hidden);
      render();
    });
    actions.appendChild(support);
    actions.appendChild(hide);
    article.appendChild(actions);

    var replies = el("div", "replies");
    (post.replies || []).forEach(function (reply) {
      var block = el("div", "reply");
      block.appendChild(el("p", "meta", reply.author + " · " + formatDate(reply.createdAt)));
      block.appendChild(el("p", "", reply.body));
      replies.appendChild(block);
    });
    if (post.kind !== "orientation") {
      var replyForm = document.createElement("form");
      replyForm.className = "form-row";
      var nick = document.createElement("input");
      nick.type = "text";
      nick.maxLength = 40;
      nick.required = true;
      nick.placeholder = "Nickname";
      nick.setAttribute("aria-label", "Nickname for your reply");
      nick.className = "field";
      var body = document.createElement("input");
      body.type = "text";
      body.maxLength = 600;
      body.required = true;
      body.placeholder = "Reply. No full names of children.";
      body.setAttribute("aria-label", "Reply");
      body.className = "field-grow";
      var go = el("button", "secondary", "Reply");
      go.type = "submit";
      if (post.kind === "shared") {
        var trap = document.createElement("input");
        trap.type = "text";
        trap.tabIndex = -1;
        trap.autocomplete = "off";
        trap.className = "trap";
        trap.setAttribute("aria-hidden", "true");
        trap.setAttribute("data-trap", "");
        trap.name = "website_confirm";
        replyForm.appendChild(trap);
      }
      replyForm.appendChild(nick);
      replyForm.appendChild(body);
      replyForm.appendChild(go);
      replyForm.addEventListener("submit", function (event) {
        event.preventDefault();
        if (!privacyOk(body.value)) {
          errors.textContent = "That reply looks like a Social Security number or another long ID. Take it out.";
          return;
        }
        if (nick.value.trim().length < 2 || body.value.trim().length < 2) {
          errors.textContent = "Add a nickname and a reply.";
          return;
        }
        if (post.kind === "shared") {
          if (backend.spamCheck(replyForm) === "trap") { replyForm.reset(); return; }
          go.disabled = true;
          backend.insert("replies", { post_id: post.id, author: nick.value.trim(), body: body.value.trim() }, false).then(function () {
            errors.textContent = "";
            return loadTable();
          }).catch(function (err) {
            errors.textContent = err.message;
            go.disabled = false;
          });
          return;
        }
        var target = localPosts.find(function (item) { return item.id === post.id; });
        if (!target) return;
        target.replies = target.replies || [];
        target.replies.push({
          id: uid(),
          author: nick.value.trim(),
          body: body.value.trim(),
          createdAt: new Date().toISOString()
        });
        save(KEY, localPosts);
        render();
      });
      replies.appendChild(replyForm);
    } else {
      replies.appendChild(el("p", "fine", "Orientation notes stay as written. Reply by starting your own post."));
    }
    article.appendChild(replies);
    return article;
  }

  function label(category) {
    var map = {
      "start-here": "Start here",
      privacy: "Privacy",
      practical: "Practical help",
      school: "School",
      wins: "A win",
      siblings: "Siblings",
      adults: "Adult life"
    };
    return map[category] || category;
  }

  function formatDate(iso) {
    var date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
  }

  function uid() {
    return "p-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7);
  }

  function privacyOk(text) {
    if (/\b\d{3}-\d{2}-\d{4}\b/.test(text)) return false;
    if (/\b\d{13,16}\b/.test(text)) return false;
    return true;
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var nickname = document.getElementById("post-nickname").value.trim();
    var title = document.getElementById("post-title").value.trim();
    var body = document.getElementById("post-body").value.trim();
    var category = document.getElementById("post-category").value;
    var privacy = document.getElementById("post-privacy").checked;
    var problems = [];
    if (nickname.length < 2) problems.push("Add a nickname of at least 2 characters. Not a child's full name.");
    if (title.length < 8) problems.push("Give the post a title of at least 8 characters.");
    if (body.length < 20) problems.push("Write at least 20 characters so people can actually help.");
    if (body.length > 2000) problems.push("Keep the post under 2,000 characters.");
    if (!privacy) problems.push("Confirm the privacy promise before posting.");
    if (!privacyOk(body) || !privacyOk(title)) problems.push("Take out Social Security numbers and long ID numbers.");
    if (problems.length) {
      errors.textContent = problems.join(" ");
      return;
    }
    errors.textContent = "";
    if (backend) {
      var spam = backend.spamCheck(form);
      if (spam === "trap") { form.reset(); return; }
      if (spam === "fast") { errors.textContent = "That was quick. Take a breath, then press Share again."; return; }
      var button = form.querySelector("button[type=submit]");
      button.disabled = true;
      backend.insert("posts", { author: nickname, title: title, category: category, body: body }, true).then(function () {
        form.reset();
        if (filter) filter.value = "all";
        if (search) search.value = "";
        if (counter) counter.textContent = "0 / 2000";
        return loadTable();
      }).then(function () {
        var first = list.querySelector(".post");
        if (first) { first.setAttribute("tabindex", "-1"); first.focus(); }
      }).catch(function (err) {
        errors.textContent = err.message;
      }).then(function () { button.disabled = false; });
      return;
    }
    localPosts.push({
      id: uid(),
      kind: "local",
      author: nickname,
      title: title,
      category: category,
      body: body,
      createdAt: new Date().toISOString(),
      replies: []
    });
    try {
      save(KEY, localPosts);
    } catch (err) {
      errors.textContent = "This browser would not store the post. It may be out of space.";
      localPosts.pop();
      return;
    }
    form.reset();
    if (filter) filter.value = "all";
    if (search) search.value = "";
    render();
    var first = list.querySelector(".post");
    if (first) {
      first.setAttribute("tabindex", "-1");
      first.focus();
    }
  });

  ["input", "change"].forEach(function (name) {
    if (search) search.addEventListener(name, render);
    if (filter) filter.addEventListener(name, render);
  });

  var bodyField = document.getElementById("post-body");
  if (bodyField && counter) {
    bodyField.addEventListener("input", function () {
      counter.textContent = bodyField.value.length + " / 2000";
    });
  }

  function loadTable() {
    if (!backend) return Promise.resolve();
    var query = "select=id,created_at,author,title,category,body,replies(id,created_at,author,body)" +
      "&order=created_at.desc&limit=200&replies.order=created_at.asc";
    return backend.list("posts", query).then(function (rows) {
      tablePosts = (rows || []).map(function (row) {
        return {
          id: row.id,
          kind: "shared",
          author: row.author,
          title: row.title,
          category: row.category,
          body: row.body,
          createdAt: row.created_at,
          replies: (row.replies || []).map(function (reply) {
            return { id: reply.id, author: reply.author, body: reply.body, createdAt: reply.created_at };
          })
        };
      });
      render();
    }).catch(function () {
      errors.textContent = "The shared board could not be reached right now. The welcome notes still work. Please try again later.";
    });
  }
  loadTable();

  fetch(sharedUrl).then(function (response) {
    if (!response.ok) throw new Error("no shared");
    return response.json();
  }).then(function (data) {
    sharedPosts = Array.isArray(data.posts) ? data.posts : [];
    render();
  }).catch(function () {
    render();
  });
})();
