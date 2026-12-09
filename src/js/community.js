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

  function allPosts() {
    var ids = {};
    var merged = [];
    localPosts.concat(sharedPosts).forEach(function (post) {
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
    meta.appendChild(el("span", post.kind === "orientation" ? "badge badge-shared" : "badge", post.kind === "orientation" ? "From the site" : "On this device"));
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
      replyForm.appendChild(nick);
      replyForm.appendChild(body);
      replyForm.appendChild(go);
      replyForm.addEventListener("submit", function (event) {
        event.preventDefault();
        if (!privacyOk(body.value)) {
          errors.textContent = "That reply looks like a Social Security number or another long ID. Take it out.";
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
  var counter = document.getElementById("post-counter");
  if (bodyField && counter) {
    bodyField.addEventListener("input", function () {
      counter.textContent = bodyField.value.length + " / 2000";
    });
  }

  document.getElementById("export-posts").addEventListener("click", function () {
    var blob = new Blob([JSON.stringify({ posts: localPosts }, null, 2)], { type: "application/json" });
    var link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "autism-mafia-community.json";
    link.click();
    URL.revokeObjectURL(link.href);
  });

  document.getElementById("import-posts").addEventListener("change", function (event) {
    var file = event.target.files && event.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(String(reader.result));
        var incoming = Array.isArray(data) ? data : data.posts;
        if (!Array.isArray(incoming)) throw new Error("bad");
        var known = {};
        localPosts.forEach(function (post) { known[post.id] = true; });
        incoming.forEach(function (post) {
          if (!post || !post.id || !post.title || !post.body || known[post.id]) return;
          if (post.kind === "orientation") return;
          localPosts.push({
            id: String(post.id),
            kind: "local",
            author: String(post.author || "Family").slice(0, 40),
            title: String(post.title).slice(0, 120),
            category: String(post.category || "practical"),
            body: String(post.body).slice(0, 2000),
            createdAt: post.createdAt || new Date().toISOString(),
            replies: Array.isArray(post.replies) ? post.replies.slice(0, 50).map(function (reply) {
              return {
                id: String(reply.id || uid()),
                author: String(reply.author || "Family").slice(0, 40),
                body: String(reply.body || "").slice(0, 600),
                createdAt: reply.createdAt || new Date().toISOString()
              };
            }) : []
          });
        });
        save(KEY, localPosts);
        errors.textContent = "Imported posts onto this device. They are still not public.";
        render();
      } catch (err) {
        errors.textContent = "That file was not a community export this site understands.";
      }
    };
    reader.readAsText(file);
  });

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
