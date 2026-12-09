(function () {
  var form = document.getElementById("search-form");
  var input = document.getElementById("q");
  var results = document.getElementById("search-results");
  var status = document.getElementById("search-status");
  if (!form || !input || !results) return;
  var indexUrl = document.body.getAttribute("data-index");
  var pages = [];

  function run(query) {
    var q = query.trim().toLowerCase();
    results.textContent = "";
    if (!q) {
      status.textContent = "Type a word to search the guides, articles, glossary, and state pages.";
      return;
    }
    var hits = pages.filter(function (page) {
      return (page.title + " " + page.text).toLowerCase().indexOf(q) !== -1;
    }).slice(0, 30);
    status.textContent = hits.length ? hits.length + " pages" : "No pages matched. Try a shorter word, like waiver, sibling, or Texas.";
    hits.forEach(function (page) {
      var item = document.createElement("article");
      item.className = "card";
      var h2 = document.createElement("h2");
      var a = document.createElement("a");
      a.href = page.href;
      a.textContent = page.title;
      h2.appendChild(a);
      item.appendChild(h2);
      var p = document.createElement("p");
      p.textContent = page.description || "";
      item.appendChild(p);
      results.appendChild(item);
    });
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var url = new URL(window.location.href);
    url.searchParams.set("q", input.value.trim());
    window.history.replaceState({}, "", url);
    run(input.value);
  });

  fetch(indexUrl).then(function (response) { return response.json(); }).then(function (data) {
    pages = data.pages || [];
    var params = new URLSearchParams(window.location.search);
    var initial = params.get("q") || "";
    if (initial) {
      input.value = initial;
      run(initial);
    }
  }).catch(function () {
    status.textContent = "The search index did not load.";
  });
})();
