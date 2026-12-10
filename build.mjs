import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { states, eiSources } from "./content/states.js";
import { national, nationalById } from "./content/national.js";
import { texasLinks } from "./content/texas.js";
import { glossary } from "./content/glossary.js";
import { checklists } from "./content/checklists.js";
import { articles } from "./content/articles.js";
import { seedPosts } from "./content/seed-posts.js";

const root = path.dirname(fileURLToPath(import.meta.url));
const config = JSON.parse(fs.readFileSync(path.join(root, "site.config.json"), "utf8"));
const OUT = path.join(root, "docs");
const siteUrl = config.siteUrl.replace(/\/$/, "");
const board = config.sharedBoard || {};
const backendUrl = String(process.env.AM_SUPABASE_URL ?? board.supabaseUrl ?? "").trim().replace(/\/+$/, "");
const backendKey = String(process.env.AM_SUPABASE_KEY ?? board.supabasePublishableKey ?? "").trim();
checkPublicKey(backendKey);
const SHARED = Boolean(backendUrl && backendKey);

/** Refuse to build if the key could bypass row level security. */
function checkPublicKey(key) {
  if (!key) return;
  if (/^sb_secret_/.test(key)) fail("sharedBoard.supabasePublishableKey is a secret key. Use the publishable key.");
  if (/^eyJ/.test(key)) {
    let role = "";
    try {
      role = JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString("utf8")).role;
    } catch (err) {
      fail("sharedBoard.supabasePublishableKey is not a readable key.");
    }
    if (role !== "anon") fail(`sharedBoard.supabasePublishableKey has role "${role}". Only the anon or publishable key may go in the website.`);
  } else if (!/^sb_publishable_/.test(key)) {
    fail("sharedBoard.supabasePublishableKey must start with sb_publishable_ (or be the legacy anon key).");
  }
  if (backendUrl && !/^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(backendUrl) && !/^http:\/\/127\.0\.0\.1:\d+$/.test(backendUrl)) {
    fail("sharedBoard.supabaseUrl should look like https://your-project.supabase.co");
  }
}
function fail(message) {
  console.error(message);
  process.exit(1);
}
const searchPages = [];

const NAV = [
  ["community", "Community"],
  ["jobs", "Jobs"],
  ["directory", "Businesses"],
  ["resources", "State guides"],
  ["newcomer", "New here"],
  ["library", "Library"],
  ["tools", "Tools"],
  ["search", "Search"],
];

const TOOL_PATHS = new Set(["tools", "checklists", "glossary", "sensory", "siblings", "transition", "finances", "tools/emergency-card"]);

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function normalizeHref(href) {
  if (/^(https?:|mailto:|tel:|#)/.test(href)) return href;
  if (href.startsWith("/")) {
    const base = new URL(siteUrl + "/").pathname.replace(/\/$/, "");
    if (base && (href === base || href.startsWith(base + "/"))) return href;
    return base + href;
  }
  return href;
}

function inline(text) {
  const re = /\[([^\]]+)\]\(([^)]+)\)/g;
  let last = 0;
  let match;
  const parts = [];
  const source = String(text);
  while ((match = re.exec(source))) {
    parts.push(esc(source.slice(last, match.index)));
    const href = match[2].trim();
    const safe = /^(https?:\/\/|mailto:|tel:|#|\/)/.test(href) && !/^javascript:/i.test(href);
    if (safe) {
      const external = href.startsWith("http");
      parts.push(`<a href="${esc(normalizeHref(href))}"${external ? ' rel="noopener noreferrer"' : ""}>${esc(match[1])}</a>`);
    } else {
      parts.push(esc(match[1]));
    }
    last = match.index + match[0].length;
  }
  parts.push(esc(source.slice(last)));
  return parts.join("");
}

function blocks(items) {
  return items.map((block) => {
    if (block.type === "h2") return `<h2>${esc(block.text)}</h2>`;
    if (block.type === "h3") return `<h3>${esc(block.text)}</h3>`;
    if (block.type === "p") return `<p>${inline(block.text)}</p>`;
    if (block.type === "ul") return `<ul>${block.items.map((item) => `<li>${inline(item)}</li>`).join("")}</ul>`;
    if (block.type === "ol") return `<ol>${block.items.map((item) => `<li>${inline(item)}</li>`).join("")}</ol>`;
    if (block.type === "note") return `<aside class="note"><p>${inline(block.text)}</p></aside>`;
    return "";
  }).join("\n");
}

function pageHref(pagePath) {
  const url = new URL(siteUrl + "/" + (pagePath ? pagePath + "/" : ""));
  return url.pathname;
}

function asset(file) {
  const url = new URL(siteUrl + "/" + file.replace(/^\//, ""));
  return url.pathname;
}

function canonical(pagePath) {
  return siteUrl + "/" + (pagePath ? pagePath + "/" : "");
}

function telHref(phone) {
  const digits = String(phone).replace(/\D/g, "");
  if (digits.length === 10) return `tel:+1${digits}`;
  if (digits.length === 11 && digits.startsWith("1")) return `tel:+${digits}`;
  return "";
}

function jsonLd(data) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

function currentNav(pagePath, key) {
  if (key === "tools") return TOOL_PATHS.has(pagePath);
  if (key === "resources") return pagePath === "resources" || pagePath.startsWith("resources/");
  if (key === "library") return pagePath === "library" || pagePath.startsWith("library/");
  if (key === "community") return pagePath === "community" || pagePath.startsWith("community/");
  return pagePath === key;
}

function crumbsHtml(crumbs) {
  if (!crumbs || !crumbs.length) return "";
  const items = crumbs.map((crumb, index) => {
    const last = index === crumbs.length - 1;
    if (last) return `<li aria-current="page">${esc(crumb.name)}</li>`;
    return `<li><a href="${esc(pageHref(crumb.path))}">${esc(crumb.name)}</a></li>`;
  }).join("");
  return `<nav class="crumbs wrap" aria-label="Breadcrumb"><ol>${items}</ol></nav>`;
}

function breadcrumbLd(crumbs) {
  if (!crumbs || crumbs.length < 2) return null;
  return {
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.name,
      item: canonical(crumb.path),
    })),
  };
}

function faqLd(items) {
  return {
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1") },
    })),
  };
}

function layout({ pagePath, title, description, main, crumbs, scripts = [], graph = [], ogType = "website", bodyAttrs = "", robots = "index,follow", canonicalUrl }) {
  const fullTitle = title.includes("Autism Family Table") ? title : `${title} | The Autism Family Table`;
  const canon = canonicalUrl || canonical(pagePath);
  const nav = NAV.map(([key, label]) => {
    const current = currentNav(pagePath, key);
    return `<li><a href="${esc(pageHref(key))}"${current ? ' aria-current="page"' : ""}>${esc(label)}</a></li>`;
  }).join("");
  const ld = {
    "@context": "https://schema.org",
    "@graph": graph.filter(Boolean),
  };
  const backendAttrs = scripts.includes("js/backend.js") && SHARED
    ? ` data-backend-url="${esc(backendUrl)}" data-backend-key="${esc(backendKey)}"`
    : "";
  const scriptTags = ["js/main.js", ...scripts].map((file) => `<script src="${esc(asset(file))}" defer></script>`).join("");
  const image = asset("assets/og.png");
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(canon)}">
<meta name="robots" content="${esc(robots)}">
<meta name="theme-color" content="#4E1520">
<meta property="og:site_name" content="The Autism Family Table">
<meta property="og:type" content="${esc(ogType)}">
<meta property="og:title" content="${esc(fullTitle)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(canon)}">
<meta property="og:image" content="${esc(siteUrl + "/assets/og.png")}">
<meta property="og:locale" content="en_US">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(fullTitle)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${esc(siteUrl + "/assets/og.png")}">
<meta name="google-site-verification" content="ZUcVCPpRNdnIAe-2pWMegKh3qIZPLm4o3NBYJUGFMu4">
<link rel="icon" href="${esc(asset("assets/favicon.svg") + "?v=4")}" type="image/svg+xml">
<link rel="stylesheet" href="${esc(asset("css/styles.css"))}">
<noscript><style>@media (max-width:860px){.nav-toggle{display:none}.site-nav{display:block}}</style></noscript>
<script type="application/ld+json">${jsonLd(ld)}</script>
</head>
<body ${bodyAttrs}${backendAttrs} data-contact-email="${esc(config.contactEmail || "")}">
<a class="skip" href="#main">Skip to content</a>
<div class="crisis-bar"><p>If you or someone with you is in crisis, call or text <a href="https://988lifeline.org/">988</a>. If danger is immediate, call 911. I can't send help.</p></div>
<header class="site-header">
<a class="brand" href="${esc(pageHref(""))}">
<img src="${esc(asset("assets/mark.svg") + "?v=4")}" width="48" height="48" alt="">
<span><span class="brand-name">The Autism Family Table</span><span class="brand-tag">We help our own.</span></span>
</a>
<button class="nav-toggle" type="button" aria-expanded="false" aria-controls="site-nav">Menu</button>
<nav id="site-nav" class="site-nav" aria-label="Primary"><ul>${nav}</ul></nav>
</header>
${crumbsHtml(crumbs)}
<main id="main">
${main}
</main>
<footer class="site-footer">
<div class="wrap footer-grid">
<section><h2>The family</h2><ul>
<li><a href="${esc(pageHref("community"))}">Community</a></li>
<li><a href="${esc(pageHref("community/guidelines"))}">Guidelines</a></li>
<li><a href="${esc(pageHref("jobs"))}">Jobs</a></li>
<li><a href="${esc(pageHref("directory"))}">Businesses</a></li>
<li><a href="${esc(pageHref("about"))}">About</a></li>
</ul></section>
<section><h2>Learn</h2><ul>
<li><a href="${esc(pageHref("newcomer"))}">New here</a></li>
<li><a href="${esc(pageHref("library"))}">Library</a></li>
<li><a href="${esc(pageHref("glossary"))}">Glossary</a></li>
<li><a href="${esc(pageHref("resources"))}">State guides</a></li>
<li><a href="${esc(pageHref("resources/texas"))}">Texas briefing</a></li>
</ul></section>
<section><h2>Tools</h2><ul>
<li><a href="${esc(pageHref("checklists"))}">Checklists</a></li>
<li><a href="${esc(pageHref("tools/emergency-card"))}">Emergency card</a></li>
<li><a href="${esc(pageHref("sensory"))}">Sensory life</a></li>
<li><a href="${esc(pageHref("siblings"))}">Siblings</a></li>
<li><a href="${esc(pageHref("transition"))}">Turning 18</a></li>
<li><a href="${esc(pageHref("finances"))}">Money and benefits</a></li>
</ul></section>
<section><h2>Care</h2><ul>
<li><a href="${esc(pageHref("crisis"))}">Crisis help</a></li>
<li><a href="${esc(pageHref("contact"))}">Contact</a></li>
<li><a href="${esc(pageHref("privacy"))}">Privacy</a></li>
<li><a href="${esc(pageHref(WHO_I_AM))}">Who I am and who I'm not</a></li>
<li><a href="${esc(pageHref("search"))}">Search</a></li>
</ul></section>
</div>
<div class="wrap legal">
<p>The Autism Family Table was made by Stephen, a dad, not a doctor or a lawyer. It's general information and neighbor-to-neighbor support, not medical, legal, educational, or financial advice. Please talk to a doctor, a lawyer, and your child's school or IEP team about your own situation. Posts by other people aren't checked or endorsed. <a href="${esc(pageHref(WHO_I_AM))}">Who I am and who I'm not</a></p>
<p>© 2026 The Autism Family Table. Built for families like Stephen Babcock's.</p>
</div>
</footer>
${scriptTags}
</body>
</html>`;
}

/** Honeypot field for the no-account spam check. People never see it. */
function trap(id) {
  return `<div class="trap" aria-hidden="true"><label for="${id}">Leave this box empty</label><input id="${id}" name="website_confirm" type="text" tabindex="-1" autocomplete="off" data-trap></div>`;
}

const WHO_I_AM = "who-i-am";

/** Short personal note shown near the top of information pages. */
function stephenNote() {
  return `<aside class="note stephen-note"><p><strong>Note from Stephen:</strong> I'm a dad, not a doctor or a lawyer. This page is general information that may be out of date. Please check with a doctor, a lawyer, or your child's school or IEP team before you rely on it. <a href="${esc(pageHref(WHO_I_AM))}">Who I am and who I'm not</a></p></aside>`;
}

/** Note shown above the community, job, and business posting forms. */
function userPostsNote() {
  return `<aside class="note user-posts-note"><p>Posts, job openings, and business listings here are written by other families, not by Stephen. They're not checked or endorsed, and they aren't advice. Please use your own judgment and talk to the right professionals about your situation.</p></aside>`;
}

function emit(pagePath, opts) {
  const crumbs = opts.crumbs || [];
  const bodyAttrs = opts.bodyAttrs || "";
  const graph = [
    {
      "@type": "WebPage",
      "@id": canonical(pagePath) + "#webpage",
      url: canonical(pagePath),
      name: opts.title,
      description: opts.description,
      isPartOf: { "@id": siteUrl + "/#website" },
    },
    breadcrumbLd(crumbs),
    ...(opts.graph || []),
  ];
  const html = layout({ ...opts, pagePath, graph, bodyAttrs });
  const file = pagePath ? path.join(OUT, pagePath, "index.html") : path.join(OUT, "index.html");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
  searchPages.push({
    title: opts.title.includes("Autism Family Table") ? opts.title : `${opts.title} | The Autism Family Table`,
    description: opts.description,
    href: pageHref(pagePath),
    text: opts.main.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 4000),
  });
}

function homeGraph() {
  return [
    {
      "@type": "Organization",
      "@id": siteUrl + "/#organization",
      name: "The Autism Family Table",
      url: siteUrl + "/",
      slogan: "We help our own.",
      description: "A free family table for autism families: community, jobs, family businesses, state guides, and practical tools.",
      founder: { "@type": "Person", name: "Stephen Babcock" },
      logo: siteUrl + "/assets/mark.svg",
    },
    {
      "@type": "WebSite",
      "@id": siteUrl + "/#website",
      name: "The Autism Family Table",
      url: siteUrl + "/",
      publisher: { "@id": siteUrl + "/#organization" },
      potentialAction: {
        "@type": "SearchAction",
        target: { "@type": "EntryPoint", urlTemplate: siteUrl + "/search/?q={search_term_string}" },
        "query-input": "required name=search_term_string",
      },
    },
  ];
}

function linkList(items) {
  return `<ul class="link-list">${items.map((item) => `<li><a href="${esc(item.href)}" rel="noopener noreferrer">${esc(item.label)}</a><span class="link-note">${esc(item.note || "")}</span></li>`).join("")}</ul>`;
}

function stateOptions({ any = false, remote = false } = {}) {
  const head = any ? `<option value="any">Any place</option>` : `<option value="">Choose a state</option>`;
  const body = states.map((state) => `<option value="${esc(state.name)}">${esc(state.name)}</option>`).join("");
  const extra = remote ? `<option value="Remote">Remote</option><option value="More than one state">More than one state</option>` : "";
  return head + body + extra;
}

function homePage() {
  const featured = articles.slice(0, 3).map((article) => `<li><a class="article-card" href="${esc(pageHref("library/" + article.slug))}"><span class="meta">${esc(article.kicker)}</span><h3>${esc(article.title)}</h3><p>${esc(article.description)}</p></a></li>`).join("");
  const main = `<div class="wrap hero">
<div>
<p class="kicker">The family table</p>
<h1>Welcome to the table. Here for each other.</h1>
<p class="lede">The Autism Family Table is the table I wanted for parents, autistic people, siblings, and the friends who stay. Jobs, family businesses, a guide for every state, and a place to talk. Here for each other, out in the open.</p>
<div class="hero-actions"><a class="button" href="${esc(pageHref("community"))}">Pull up a chair</a><a class="button button-ghost" href="${esc(pageHref("newcomer"))}">I'm new here</a></div>
</div>
<div class="hero-seal"><img src="${esc(asset("assets/seal.svg") + "?v=4")}" width="280" height="280" alt="The Autism Family Table seal. The mark says we help our own."></div>
</div>
<div class="wrap">
<aside class="note quick-word"><p class="kicker">A quick word from Stephen</p><p>I'm Stephen, a dad, not a doctor or a lawyer. I built this free site for families like mine. Nothing here is medical, legal, or professional advice, so please see a doctor, a lawyer, and your child's school or IEP team about your own situation. <a href="${esc(pageHref(WHO_I_AM))}">Read who I am and who I'm not</a></p></aside>
<h2>What the family keeps</h2>
<ul class="doors">
<li><a class="door" href="${esc(pageHref("community"))}"><span class="door-kicker">The Table</span><h3>Community</h3><p>Ask for practical help. Keep children's full names, photos, and records off the board.</p></a></li>
<li><a class="door" href="${esc(pageHref("jobs"))}"><span class="door-kicker">Openings</span><h3>Jobs</h3><p>Share a real opening with the family. No fees to apply. No invented employers.</p></a></li>
<li><a class="door" href="${esc(pageHref("directory"))}"><span class="door-kicker">Family list</span><h3>Businesses</h3><p>A directory of businesses owned by autism families, added by the families themselves.</p></a></li>
<li><a class="door" href="${esc(pageHref("resources"))}"><span class="door-kicker">Briefings</span><h3>State guides</h3><p>Early intervention phones and official doors for all 50 states and the District of Columbia.</p></a></li>
</ul>
<section class="band"><h2>If the word autism just landed in your house</h2><p>You do not have to learn the whole system tonight. Start with one call, one folder, and one person who can sit with you. The newcomer guide is that first week, written in order.</p><p><a href="${esc(pageHref("newcomer"))}">Read the newcomer guide</a></p></section>
<section class="section"><h2>From the library</h2><ul class="article-grid">${featured}</ul><p><a href="${esc(pageHref("library"))}">All articles</a></p></section>
<section class="section"><h2>Tools that stay in your kitchen</h2><ul class="card-grid">
<li><a class="card" href="${esc(pageHref("checklists"))}"><h3>Printable checklists</h3><p>IEP or ARD prep, a new-diagnosis binder, transition, and a backup plan.</p></a></li>
<li><a class="card" href="${esc(pageHref("tools/emergency-card"))}"><h3>Emergency card</h3><p>A one-page card for nonspeaking kids. It never leaves your browser except to your printer.</p></a></li>
<li><a class="card" href="${esc(pageHref("finances"))}"><h3>Money, carefully</h3><p>ABLE accounts, trusts, and SSI, with the disclaimer up front and the official links under it.</p></a></li>
</ul></section>
<aside class="dedication"><p class="kicker">For Luke</p><h2>A dad built this for families like his</h2><p>I'm Stephen, a Texas dad. My son Luke is profoundly autistic and non-verbal. I dedicated this site to Luke. His private life stays private. The welcome is for every family that knows this road.</p><p><a href="${esc(pageHref("about"))}">Read the story of the name</a></p></aside>
</div>`;
  emit("", {
    title: "The Autism Family Table | Support for autism families",
    description: "A free family table for autism families: community, job openings, family-owned businesses, guides for all 50 states and DC, and practical tools. Dedicated to Luke.",
    main,
    graph: homeGraph(),
  });
}

function whoIAmPage() {
  const main = `<div class="wrap page-intro prose"><p class="kicker">Please read</p><h1>Please read: who I am and who I'm not</h1>
<p>Hi, I'm Stephen. I'm a dad, not a doctor and not a lawyer.</p>
<p>My son Luke is profoundly autistic and non-verbal. When autism became part of our lives, I felt how lonely and confusing the first weeks can be. I built The Autism Family Table because I wanted families like mine to have a place to find practical help and each other. I'm just a guy who found himself in this situation and is trying to be helpful.</p>
<p>I'm not a doctor, a nurse, a therapist, a lawyer, a benefits specialist, a teacher, or any other kind of professional. Nothing on this site is medical, legal, educational, financial, or benefits advice. It's general information and neighbor-to-neighbor support from one family. Some of it may be wrong or out of date.</p>
<p>Please talk to a doctor about anything medical. Please talk to a lawyer about anything legal. For school, please talk to your child's school and IEP team. For benefits and money, please talk to a qualified benefits planner or attorney. Your state's parent center and protection and advocacy agency can also help, and they're free to families. Please check with the right professional before you make any decision based on something you read here. Using this site doesn't create a doctor-patient, attorney-client, or any other professional relationship between us.</p>
<p>You use this site at your own risk.</p>
<p>Posts on the Family Table, the job board, and the business directory are written by other people. I don't write them, check them, or endorse them, and they're not my advice.</p>
<aside class="note"><p>If you or someone with you is in crisis, call or text <a href="https://988lifeline.org/" rel="noopener noreferrer">988</a>. If danger is immediate, call 911. I can't send help.</p></aside>
<h2>Why "The Autism Family Table"?</h2>
<p>I picture a family table where everyone has a seat and nobody new gets left out. That's the three people at the table in the logo. Whether you're autistic, you love someone who is, or you work alongside families every day, pull up a chair.</p>
<p>Thank you for being here. You're not alone in this.</p>
<p class="signature">Stephen</p>
<p><a href="${esc(pageHref("about"))}">More about me and why I built this</a></p>
</div>`;
  emit(WHO_I_AM, {
    title: "Please read: who I am and who I'm not",
    description: "A personal note from Stephen, a dad who built The Autism Family Table. He is not a doctor or a lawyer. Please see a doctor, a lawyer, and your child's school or IEP team about your own situation.",
    crumbs: [{ name: "Home", path: "" }, { name: "Who I am and who I'm not", path: WHO_I_AM }],
    main,
  });
}

function aboutPage() {
  const main = `<div class="wrap page-intro prose"><p class="kicker">About</p><h1>We help our own</h1>
<p>I'm Stephen, a Texas dad. I started The Autism Family Table because I wanted a place where families with autistic children could get support from other people in the same life. If there was a job, the family would pass it along. If a family owned a business, the rest of us could show up for it. There would be a guide for each state, and a plain explanation for the people who just got the news.</p>
<p>This website is that place. It's free to use. I don't sell a program, a cure, or a membership.</p>
<h2>Why "The Autism Family Table"?</h2>
<p>I picture a family table where everyone has a seat and nobody new gets left out. That's the three people at the table in the logo. Help moves sideways, from one house to another, and nobody checks your paperwork at the door. If autism is part of your life, you belong here. Whether you're autistic yourself, you love someone who is, or you work alongside families every day, pull up a chair.</p>
<h2>How we look after each other</h2>
<ol>
<li>We show up with something useful: a phone number, a ride, a shift, a straight answer.</li>
<li>We keep each other's children safe, including their privacy. No full names, no photos, no medical records on the public board.</li>
<li>We share what we actually know, and we label the rest as a guess.</li>
<li>We do not leave the newly diagnosed person to figure out the first phone call alone.</li>
<li>We ask for help before we break.</li>
</ol>
<h2>Dedicated to Luke</h2>
<p>My son Luke is profoundly autistic and non-verbal. I dedicated this site to him. That is the whole public sentence about Luke, on purpose. Families here already know that a child is not a story to spend. Honor him by helping the next house.</p>
<h2>Language</h2>
<p>Some of us say autistic person. Some of us say person with autism. Both are welcome. When a specific person has a preference, use it. Nonspeaking and nonverbal both appear in real life. Neither one means not thinking.</p>
<aside class="note"><p>Hi, I'm Stephen. I'm a dad, not a doctor and not a lawyer. I'm not a hospital, a school, a law firm, a benefits agency, or a crisis line. Please read <a href="${esc(pageHref(WHO_I_AM))}">who I am and who I'm not</a>. If you need help tonight, the <a href="${esc(pageHref("crisis"))}">crisis page</a> has the numbers to call.</p></aside>
</div>`;
  emit("about", {
    title: "About The Autism Family Table",
    description: "The Autism Family Table was started by Texas dad Stephen Babcock and is dedicated to his son Luke. The name means family: we help our own.",
    crumbs: [{ name: "Home", path: "" }, { name: "About", path: "about" }],
    main,
  });
}

function guidelinesPage() {
  const main = `<div class="wrap page-intro prose"><p class="kicker">The Table</p><h1>Community guidelines</h1>
<p>The board works because people are careful with each other. These are the house rules. The <a href="${esc(pageHref("privacy"))}">privacy page</a> explains what the browser stores.</p>
<h2>Children come first, which means they stay off display</h2>
<ul>
<li>Do not post a child's full name, date of birth, school, therapist's full name, or home address.</li>
<li>Do not post photos or videos of children.</li>
<li>Do not paste medical records, evaluation reports, Medicaid numbers, or Social Security numbers.</li>
<li>A first name or a nickname is already more than a stranger needs. Often you can skip the name and say "my 8-year-old."</li>
</ul>
<h2>How to be in the room</h2>
<ul>
<li>Ask for practical help, and give the state and the age, not the whole chart.</li>
<li>No insults toward autistic people, parents, siblings, or teachers as a class.</li>
<li>No cure pitches, no paid programs disguised as a friendly post, and no one charging families to "get to the top" of a waiver list.</li>
<li>No requests that people send you money. Asking which official program funds respite is fine. A payment link is not.</li>
<li>Job posts and business listings belong on those pages, and they have their own promises.</li>
</ul>
<h2>If you are in crisis</h2>
<p>Do not wait for a reply. Call or text <a href="https://988lifeline.org/" rel="noopener noreferrer">988</a>. Call 911 if someone is in immediate danger. This board is not watched in real time.</p>
<h2>How moderation works</h2>
${SHARED
    ? `<p>Posts, replies, jobs, and listings are shared with every visitor as soon as they are written. I take down anything that breaks these rules: child privacy, money asks, cure claims, or cruelty. There is no paid moderator watching around the clock, so use the <a href="${esc(pageHref("contact"))}">contact form</a> to report a post that should come down.</p>`
    : `<p>For now, posts you write stay on your own phone or computer, so nobody else sees them yet. I wrote the welcome notes. When shared posting opens, I will take down anything that breaks these rules: child privacy, money asks, cure claims, or cruelty.</p>`}
<p>The Hide button removes a post from your own screen only.</p>
<p>I don't collect accounts or passwords. Do not invent a back door by asking another parent for theirs.</p>
</div>`;
  emit("community/guidelines", {
    title: "Community guidelines",
    description: "House rules for the The Autism Family Table community: protect children's privacy, skip cure pitches and money asks, and use 988 in a crisis.",
    crumbs: [{ name: "Home", path: "" }, { name: "Community", path: "community" }, { name: "Guidelines", path: "community/guidelines" }],
    main,
  });
}

function communityPage() {
  const seedHtml = seedPosts.map((post) => `<article class="post"><p class="meta"><span class="badge badge-shared">From Stephen</span> ${esc(post.author)}</p><h3>${esc(post.title)}</h3>${post.body.split(/\n{2,}/).map((para) => `<p>${esc(para)}</p>`).join("")}</article>`).join("");
  const main = `<div class="wrap page-intro"><p class="kicker">The Table</p><h1>Community</h1>
<p class="lede">A place to ask for a script, a ride, a job lead, or the name of the office that answers the phone. Not a place to publish a child.</p>
<aside class="limit-box">${SHARED
    ? `<p><strong>How posting works.</strong> Posts and replies you share here can be read by every visitor, on any phone or computer. No account is needed. Use a nickname, and write as if a stranger will read it, because one will.</p>`
    : `<p><strong>How posting works.</strong> For now, posts and replies you write stay on this phone or computer. Other families cannot see them yet. I wrote the welcome notes below, so everyone sees those.</p>`}
<p>Read the <a href="${esc(pageHref("community/guidelines"))}">guidelines</a> before you write.</p></aside>
${userPostsNote()}
<form id="post-form" class="form-card no-print">
<h2>Write a post</h2>
<div class="form-row">
<div class="field"><label for="post-nickname">Nickname</label><input id="post-nickname" name="nickname" maxlength="40" autocomplete="off" required></div>
<div class="field"><label for="post-category">Topic</label><select id="post-category" name="category">
<option value="practical">Practical help</option>
<option value="school">School</option>
<option value="siblings">Siblings</option>
<option value="adults">Adult life</option>
<option value="wins">A win</option>
<option value="privacy">Privacy</option>
<option value="start-here">Start here</option>
</select></div>
</div>
<div class="field"><label for="post-title">Title</label><input id="post-title" maxlength="120" required></div>
<div class="field"><label for="post-body">Post</label><textarea id="post-body" maxlength="2000" required></textarea><p class="counter" id="post-counter">0 / 2000</p></div>
<label class="check"><input id="post-privacy" type="checkbox" required><span>I will not include a child's full name, photo, school, address, medical records, or government ID numbers.</span></label>
${trap("post-website-confirm")}
<p id="post-errors" class="errors" role="alert"></p>
<button class="primary" type="submit">${SHARED ? "Share post" : "Save post on this device"}</button>
</form>
<div class="filters no-print">
<div class="field-grow"><label for="post-search">Search posts</label><input id="post-search" type="search"></div>
<div class="field"><label for="post-filter">Topic</label><select id="post-filter">
<option value="all">All topics</option>
<option value="start-here">Start here</option>
<option value="practical">Practical help</option>
<option value="school">School</option>
<option value="siblings">Siblings</option>
<option value="adults">Adult life</option>
<option value="wins">A win</option>
<option value="privacy">Privacy</option>
</select></div>
</div>
<p id="post-count" class="fine"></p>
<div id="post-list">${seedHtml}</div>
<noscript><p>Reading the welcome posts works without JavaScript. ${SHARED ? "Reading shared posts, writing, replies, and search need JavaScript." : "Writing, replies, search, and saving need JavaScript."}</p></noscript>
</div>`;
  emit("community", {
    title: "Community",
    description: SHARED
      ? "The The Autism Family Table community table. Ask for a script, a ride, or a job lead, and read what other families share. No account needed. Children's privacy comes first."
      : "The The Autism Family Table community table. Read the welcome notes, and write posts and replies of your own. Children's privacy comes first.",
    crumbs: [{ name: "Home", path: "" }, { name: "Community", path: "community" }],
    scripts: ["js/backend.js", "js/community.js"],
    bodyAttrs: `data-community="${esc(asset("data/community.json"))}"`,
    main,
  });
}

function jobsPage() {
  const main = `<div class="wrap page-intro"><p class="kicker">Openings</p><h1>Jobs for the family</h1>
<p class="lede">When there is an opening, families pass it along to each other. Real jobs only. The board starts empty because made-up employers would be a lie.</p>
<aside class="limit-box">${SHARED
    ? `<p>A job you share here can be read by every visitor right away and shows a "Family list" badge. No account is needed. Only post contact details you are willing to make public.</p>`
    : `<p>For now, a job you add stays on this phone or computer and shows an "Only on this device" badge. Other families cannot see it yet.</p>`}</aside>
<div class="filters">
<div class="field-grow"><label for="filter-query">Search</label><input id="filter-query" type="search"></div>
<div class="field"><label for="filter-state">Place</label><select id="filter-state">${stateOptions({ any: true, remote: true })}</select></div>
<div class="field"><label for="filter-extra">Type</label><select id="filter-extra">
<option value="any">Any type</option>
<option>Full-time</option><option>Part-time</option><option>Flexible hours</option><option>Remote</option><option>Contract</option><option>Apprenticeship</option><option>Volunteer</option>
</select></div>
</div>
<div id="listing-list"></div>
${userPostsNote()}
<form id="listing-form" class="form-card">
<h2>Share an opening</h2>
<div class="form-row">
<div class="field"><label for="job-author">Your nickname</label><input id="job-author" name="author" maxlength="40" autocomplete="off" required></div>
<div class="field"><label for="job-title">Job title</label><input id="job-title" name="title" maxlength="120" required></div>
</div>
<div class="form-row">
<div class="field"><label for="job-state">State</label><select id="job-state" name="state" required>${stateOptions({ remote: true })}</select></div>
<div class="field"><label for="job-city">City</label><input id="job-city" name="city" maxlength="60" placeholder="City only, not a street"></div>
</div>
<div class="form-row">
<div class="field"><label for="job-type">Type</label><select id="job-type" name="type"><option>Full-time</option><option>Part-time</option><option>Flexible hours</option><option>Remote</option><option>Contract</option><option>Apprenticeship</option><option>Volunteer</option></select></div>
<div class="field"><label for="job-who">Who it may suit</label><select id="job-who" name="who"><option>Open to anyone</option><option>Autistic adults</option><option>Family caregivers</option><option>Siblings</option><option>Experience with autism welcome</option></select></div>
</div>
<div class="field"><label for="job-body">What the work is</label><textarea id="job-body" name="body" maxlength="2000" required></textarea></div>
<div class="field"><label for="job-contact">How to reply</label><input id="job-contact" name="contact" maxlength="160" placeholder="An email or phone you are willing to make public"></div>
<label class="check"><input name="honest" type="checkbox" required><span>This is a real opening. I will not charge a fee to apply, ask for a Social Security number, or post a child's name, photo, or home address. I understand that a shared listing is public.</span></label>
${trap("job-website-confirm")}
<p id="listing-errors" class="errors" role="alert"></p>
<button class="primary" type="submit">${SHARED ? "Share opening" : "Save opening on this device"}</button>
</form>
<h2>Questions families ask</h2>
<div class="faq prose">
<article><h3>Why don't I see jobs from other cities yet?</h3><p>${SHARED ? "Because families add them one at a time, and the board started empty." : "Because shared posting is not open yet, so each opening stays on the device where it was written."} We will not fill it with made-up employers. A fake "hiring now" board would waste a tired person's evening.</p></article>
<article><h3>Can I post a job at my family business?</h3><p>Yes, if it is a real job with real pay or a clearly labeled volunteer role. Put the business on the <a href="${esc(pageHref("directory"))}">directory</a> too if your family owns it.</p></article>
</div>
</div>`;
  const faq = [
    { q: "Why don't I see jobs from other cities yet?", a: SHARED ? "Because families add them one at a time, and the board started empty. We will not fill it with made-up employers." : "Because shared posting is not open yet, so each opening stays on the device where it was written. We will not fill it with made-up employers." },
    { q: "Can I post a job at my family business?", a: "Yes, if it is a real job with real pay or a clearly labeled volunteer role." },
  ];
  emit("jobs", {
    title: "Job board",
    description: "A job board for autism families. Post a real opening, find work that fits, and pass leads along to other families. No fees, no invented employers.",
    crumbs: [{ name: "Home", path: "" }, { name: "Jobs", path: "jobs" }],
    scripts: ["js/backend.js", "js/boards.js"],
    bodyAttrs: `data-board="jobs" data-shared="${esc(asset("data/jobs.json"))}"`,
    graph: [faqLd(faq)],
    main,
  });
}

function directoryPage() {
  const main = `<div class="wrap page-intro"><p class="kicker">Family list</p><h1>Businesses owned by autism families</h1>
<p class="lede">Hire the family. Eat at the family place. Call the family electrician. Listings are self-submitted by people who say an autistic person owns the business or helps run it. I don't verify ownership and I don't certify quality.</p>
<aside class="limit-box"><p>There is no starter list of pretend shops. ${SHARED ? "A business you add here can be read by every visitor right away." : "For now, a business you add stays on this phone or computer. Other families cannot see it yet."} Do not claim a business is family-owned unless you know that it is.</p></aside>
<div class="filters">
<div class="field-grow"><label for="filter-query">Search</label><input id="filter-query" type="search"></div>
<div class="field"><label for="filter-state">State</label><select id="filter-state">${stateOptions({ any: true, remote: true })}</select></div>
<div class="field"><label for="filter-extra">Category</label><select id="filter-extra">
<option value="any">Any category</option>
<option>Food</option><option>Trades</option><option>Home services</option><option>Professional services</option><option>Health and therapy</option><option>Child care</option><option>Recreation</option><option>Retail</option><option>Technology</option><option>Other</option>
</select></div>
</div>
<div id="listing-list"></div>
${userPostsNote()}
<form id="listing-form" class="form-card">
<h2>Add a family business</h2>
<div class="form-row">
<div class="field"><label for="biz-author">Your nickname</label><input id="biz-author" name="author" maxlength="40" autocomplete="off" required></div>
<div class="field"><label for="biz-name">Business name</label><input id="biz-name" name="name" maxlength="120" required></div>
</div>
<div class="form-row">
<div class="field"><label for="biz-category">Category</label><select id="biz-category" name="category">
<option>Food</option><option>Trades</option><option>Home services</option><option>Professional services</option><option>Health and therapy</option><option>Child care</option><option>Recreation</option><option>Retail</option><option>Technology</option><option>Other</option>
</select></div>
<div class="field"><label for="biz-state">State</label><select id="biz-state" name="state" required>${stateOptions({ remote: true })}</select></div>
<div class="field"><label for="biz-city">City</label><input id="biz-city" name="city" maxlength="60"></div>
</div>
<div class="form-row">
<div class="field"><label for="biz-website">Website, if you want it public</label><input id="biz-website" name="website" type="url" placeholder="https://"></div>
<div class="field"><label for="biz-phone">Phone, if you want it public</label><input id="biz-phone" name="phone" maxlength="40"></div>
</div>
<div class="field"><label for="biz-body">What you do</label><textarea id="biz-body" name="body" maxlength="2000" required></textarea></div>
<div class="field"><label for="biz-contact">How a customer should start</label><input id="biz-contact" name="contact" maxlength="160"></div>
<label class="check"><input name="honest" type="checkbox" required><span>An autistic person owns this business or helps run it, or I am that person. I will not claim this business cures autism. I will not post a child's full name, photo, or home address. I understand a shared listing is public, and that Stephen doesn't check my claim.</span></label>
${trap("biz-website-confirm")}
<p id="listing-errors" class="errors" role="alert"></p>
<button class="primary" type="submit">${SHARED ? "Share listing" : "Save listing on this device"}</button>
</form>
</div>`;
  emit("directory", {
    title: "Family business directory",
    description: "A directory of businesses owned or run by autism families. Hire the family, and add your own listing. Nothing is invented, and nothing is certified.",
    crumbs: [{ name: "Home", path: "" }, { name: "Businesses", path: "directory" }],
    scripts: ["js/backend.js", "js/boards.js"],
    bodyAttrs: `data-board="directory" data-shared="${esc(asset("data/businesses.json"))}"`,
    main,
  });
}

function resourcesPage() {
  const cards = states.map((state) => `<li data-name="${esc((state.name + " " + state.abbr).toLowerCase())}"><a class="state-card" href="${esc(pageHref("resources/" + state.slug))}"><h2>${esc(state.name)}</h2><p>${esc(state.eiProgram)}</p></a></li>`).join("");
  const main = `<div class="wrap page-intro"><p class="kicker">Briefings</p><h1>State-by-state guides</h1>
${stephenNote()}
<p class="lede">Fifty states and the District of Columbia. Each page names the early intervention program, the public phone from CDC, and the official website from the ECTA Center, then points you to parent centers, protection and advocacy, vocational rehabilitation, and Medicaid waivers.</p>
<aside class="note"><p>Phones: CDC Learn the Signs. Act Early., reviewed ${esc(eiSources.cdcReviewed)}. Websites: ECTA Center Part C list, current as of ${esc(eiSources.ectaCurrent)}. Agencies move pages. If a link fails, start from the <a href="${esc(eiSources.cdc)}" rel="noopener noreferrer">CDC list</a> or the <a href="${esc(eiSources.ecta)}" rel="noopener noreferrer">ECTA list</a>. Texas is written out further because my family lives there.</p></aside>
<h2>What to do first</h2>
<div class="age-picks">
<button type="button" data-age="age-under-3" aria-pressed="true">Under age 3</button>
<button type="button" data-age="age-school" aria-pressed="false">Ages 3 to 21</button>
<button type="button" data-age="age-adult" aria-pressed="false">Adult life</button>
</div>
<div class="age-panel prose" id="age-under-3"><p>Call your state's early intervention program and ask for an evaluation. You do not need a doctor's note to ask. Pick the state below for the program name and phone. <a href="${esc(nationalById("cdc-concerned").href)}" rel="noopener noreferrer">CDC explains the call</a>.</p></div>
<div class="age-panel prose hidden" id="age-school"><p>Contact your local public school district and ask for a special education evaluation, even if the child is not enrolled there. That duty is called Child Find, under IDEA. Then open your state page and call the parent center.</p></div>
<div class="age-panel prose hidden" id="age-adult"><p>Ask the state vocational rehabilitation agency about work, and ask the state Medicaid or disability agency whether a waiver interest list applies. Do both in writing when you can, and keep the dates. The <a href="${esc(pageHref("transition"))}">turning 18 guide</a> is the longer version.</p></div>
<div class="field" style="max-width:420px"><label for="state-filter">Find a state</label><input id="state-filter" type="search" placeholder="Type a state name"></div>
<p id="state-empty" class="hidden">No state matched. Try "Texas" or "New".</p>
<ul class="state-grid" id="state-grid">${cards}</ul>
</div>`;
  emit("resources", {
    title: "Autism resources by state",
    description: "Early intervention, school evaluation, parent centers, and disability agencies for every U.S. state and the District of Columbia. Official links only. Texas is covered in depth.",
    crumbs: [{ name: "Home", path: "" }, { name: "State guides", path: "resources" }],
    main,
  });
}

function statePage(state) {
  const tel = telHref(state.eiPhone);
  const phone = tel ? `<a href="${esc(tel)}">${esc(state.eiPhone)}</a>` : esc(state.eiPhone);
  const shared = ["pti", "ndrn", "rsa", "acl", "medicaid", "idea", "ada", "ecta", "cdc-ei"].map((id) => nationalById(id));
  const faq = [
    { q: `How do I ask for early intervention in ${state.name}?`, a: `Call ${state.eiProgram} at ${state.eiPhone}. You can say you have concerns about your child's development and want an evaluation. A doctor's referral is not required to ask. This phone was listed by CDC on ${eiSources.cdcReviewed}.` },
    { q: `What if the person in ${state.name} is already 3 or older?`, a: "Contact the local public school and ask for a special education evaluation under IDEA Child Find. Also find your Parent Training and Information Center on the Parent Center Hub map." },
  ];
  let texas = "";
  if (state.slug === "texas") {
    const groups = [...new Set(texasLinks.map((item) => item.group))];
    texas = `<h2>Texas, in detail</h2><p>Stephen Babcock and his son Luke live in Texas, so this page goes further than the others. These are official or publicly listed organizations. Programs change. Read the page, then call and write down the date.</p>` + groups.map((group) => {
      const items = texasLinks.filter((item) => item.group === group);
      return `<h3>${esc(group)}</h3>${linkList(items)}`;
    }).join("");
    texas += `<h3>Waiver names you will hear</h3><p>CLASS, HCS, TxHmL, DBMD, MDCP, and YES are real Texas Medicaid waiver programs. They are not the same benefit. A name on an interest list is not an approval, and waits can be long. For intellectual and developmental disability waivers, start with your local LIDDA. Confirm the current rule on the HHS pages above before you plan a year around a rumor.</p><p>You can also dial 211 from most phones for local health and human service referrals. The old 211texas.org address was not responding when this page was built, so it is not linked. Confirm whatever 211 tells you on an official site.</p><p>Texas Education Freedom Accounts are a state education savings account program run by the Comptroller. Whether a family should apply is a decision about school, disability services, and money. I can't make that decision for you. The official pages are in the list above, including TEA's letter about IEPs.</p>`;
  }
  const main = `<div class="wrap page-intro prose"><p class="kicker">${esc(state.name)} briefing</p><h1>${esc(state.name)} family briefing</h1>
<p class="lede">${esc(state.eiProgram)} is the early intervention program ${esc(state.name)} families call for a child under age 3. The phone below is the public contact CDC listed. The website is the one the ECTA Center listed for the lead agency.</p>
${stephenNote()}
<aside class="note"><p><strong>Call ${phone}</strong>${state.eiPhoneNote ? " " + esc(state.eiPhoneNote) : ""}</p><p><a href="${esc(state.eiWebsite)}" rel="noopener noreferrer">Official early intervention website</a></p><p>Phone source: <a href="${esc(eiSources.cdc)}" rel="noopener noreferrer">CDC</a>, reviewed ${esc(eiSources.cdcReviewed)}. Website source: <a href="${esc(eiSources.ecta)}" rel="noopener noreferrer">ECTA Center</a>, list current as of ${esc(eiSources.ectaCurrent)}. If a number or page has moved, use those two lists. Do not pay a stranger for a "secret" number.</p></aside>
<p class="no-print"><button class="secondary js-print" type="button">Print this briefing</button></p>
<h2>If the person is under 3</h2>
<p>Call ${esc(state.eiProgram)} and say: I have concerns about my child's development and I would like an evaluation for early intervention. Give the child's age and your city. Ask what happens next, and write down the name of the person you spoke with. You do not need a diagnosis in hand to ask. <a href="${esc(nationalById("cdc-concerned").href)}" rel="noopener noreferrer">CDC's concerned-about-development page</a> says the same thing.</p>
<h2>If the person is ages 3 through 21</h2>
<p>Call any local public school in ${esc(state.name)}, even if the child does not go there, and ask for an evaluation for special education. If the person who answers does not know that process, ask for the special education director. This is Child Find, part of the <a href="${esc(nationalById("idea").href)}" rel="noopener noreferrer">Individuals with Disabilities Education Act</a>. In Texas the meeting is called an ARD. In other states it is usually an IEP meeting. The <a href="${esc(pageHref("library/ard-iep-meeting"))}">meeting guide</a> and the <a href="${esc(pageHref("checklists"))}">checklist</a> are the same homework either way.</p>
<p>Then find the Parent Training and Information Center for ${esc(state.name)} on the national map. Those centers teach families how the paperwork works, at no cost.</p>
<h2>Work, waivers, and rights</h2>
<ul>
<li>Vocational rehabilitation helps with employment for people with disabilities who qualify. Use the RSA state list and ask ${esc(state.name)}'s agency directly.</li>
<li>Medicaid home and community-based waivers may have interest lists. Ask the state Medicaid or disability agency, in writing, and keep the date. A spot on a list is not a promise of services. Read <a href="${esc(pageHref("library/interest-lists"))}">why families ask early</a>.</li>
<li>Every state has a protection and advocacy agency for disability legal rights. The NDRN directory is the finder. They do not take every case.</li>
<li>The State Council on Developmental Disabilities advocates and sometimes funds projects. It is not the waiver enrollment office.</li>
<li>You can dial 211 in most of the United States for local referrals. Confirm anything important on an official page.</li>
</ul>
<h2>Official doors that cover ${esc(state.name)}</h2>
${linkList(shared)}
${texas}
<h2>Keep a record</h2>
<p>Date, name, what they said, what you asked. Put it in the <a href="${esc(pageHref("checklists"))}">binder checklist</a>. If you need the words for the first week, use the <a href="${esc(pageHref("newcomer"))}">newcomer guide</a>.</p>
<h2>Questions</h2>
<div class="faq">${faq.map((item) => `<article><h3>${esc(item.q)}</h3><p>${esc(item.a)}</p></article>`).join("")}</div>
<aside class="note"><p>This page is general information, not legal, medical, or benefits advice. Eligibility rules belong to the agency. Please check with a doctor, a lawyer, or your child's school or IEP team before you rely on it.</p></aside>
</div>`;
  emit("resources/" + state.slug, {
    title: `${state.name} autism resources`,
    description: `Early intervention, school evaluation, parent centers, and disability agencies for ${state.name} families. ${state.eiProgram}: ${state.eiPhone}.`,
    crumbs: [{ name: "Home", path: "" }, { name: "State guides", path: "resources" }, { name: state.name, path: "resources/" + state.slug }],
    graph: [faqLd(faq)],
    main,
  });
}

function newcomerPage() {
  const faq = [
    { q: "What should I do the day after a diagnosis?", a: "Start a folder, call early intervention if the child is under 3 or the school district if they are older, and tell one steady person. You do not have to announce it publicly." },
    { q: "Do I have to pick person-first or identity-first language?", a: "No. Both autistic person and person with autism are welcome here. Follow an individual person's preference when you know it." },
    { q: "Where is the first phone number?", a: "Open your state guide. The early intervention phone is at the top, with the date it was checked." },
  ];
  const main = `<div class="wrap page-intro prose"><p class="kicker">New here</p><h1>You do not have to learn all of this tonight</h1>
${stephenNote()}
<p class="lede">A diagnosis, or a strong suspicion, is a lot of paper and a lot of feeling. This is a path for the first stretch. Skip around if you are past the beginning. Come back when a new age shows up.</p>
<h2>A path for the first month</h2>
<ol>
<li><strong>Make one folder.</strong> Evaluations, a page of questions, names, and dates. The <a href="${esc(pageHref("checklists"))}">binder checklist</a> is the printable version. Leave Social Security numbers out of any copy that travels.</li>
<li><strong>Make the age-based call.</strong> Under 3: early intervention, no doctor's permission required to ask. Age 3 or older: the local public school, and ask for a special education evaluation. The number for your state is on the <a href="${esc(pageHref("resources"))}">state guides</a>.</li>
<li><strong>Write down the promise.</strong> Who you talked to, what they said would happen, and when. If the date passes with silence, call again and note that too.</li>
<li><strong>Find your parent center.</strong> Parent Training and Information Centers are federally funded and free to families. The <a href="https://www.parentcenterhub.org/find-your-center/" rel="noopener noreferrer">map is here</a>. In Texas, <a href="https://prntexas.org/" rel="noopener noreferrer">Partners Resource Network</a> runs them.</li>
<li><strong>Protect the story.</strong> You can tell grandparents. You do not have to post the child's full name and photo. The <a href="${esc(pageHref("community/guidelines"))}">guidelines</a> are short.</li>
<li><strong>If speech is not the main voice, do not wait on speech to count as communication.</strong> Read <a href="${esc(pageHref("library/when-speech-is-not-the-voice"))}">when speech is not the voice</a> and build the <a href="${esc(pageHref("tools/emergency-card"))}">emergency card</a> when you have a quiet hour.</li>
<li><strong>Ask about interest lists before you think you need them.</strong> Waiver waits can be long. Asking is not the same as being approved. The <a href="${esc(pageHref("library/interest-lists"))}">interest list article</a> explains the difference.</li>
<li><strong>Put yourself on the plan.</strong> One specific ask to one specific person this week. The <a href="${esc(pageHref("library/caregiver"))}">caregiver article</a> is permission, not a lecture.</li>
</ol>
<h2>What you can ignore for now</h2>
<ul>
<li>Any ad that says it will recover or cure your child.</li>
<li>Any stranger who wants payment to get you moved up a public wait list.</li>
<li>Anyone who needs your child's full legal name before they will point you to a public phone number.</li>
<li>The argument about which word is the most correct word. You can learn the language later. The call is today.</li>
</ul>
<h2>A sentence you can borrow</h2>
<p>Hello. I am calling about my child, who is [age]. I have concerns about development and I would like an evaluation. We live in [city]. What do you need from me, and when will someone call back?</p>
<h2>Where people go next</h2>
<ul>
<li><a href="${esc(pageHref("library/first-weeks"))}">The first weeks after someone says autism</a></li>
<li><a href="${esc(pageHref("glossary"))}">Glossary</a>, for the initials that show up in the mail</li>
<li><a href="${esc(pageHref("community"))}">The Table</a>, when you have a practical question</li>
<li><a href="${esc(pageHref("crisis"))}">Crisis help</a>, if the night is bigger than paperwork</li>
</ul>
<h2>Questions</h2>
<div class="faq">${faq.map((item) => `<article><h3>${esc(item.q)}</h3><p>${esc(item.a)}</p></article>`).join("")}</div>
<aside class="note"><p>This guide is not a medical evaluation and not legal advice. If a child is sick, hurt, or in danger, call the doctor or emergency services.</p></aside>
</div>`;
  emit("newcomer", {
    title: "New to autism",
    description: "A first-month path after an autism diagnosis: the folder, the phone call, the parent center, and what you can ignore. Written for families who just got the news.",
    crumbs: [{ name: "Home", path: "" }, { name: "New here", path: "newcomer" }],
    graph: [faqLd(faq)],
    main,
  });
}

function libraryPage() {
  const cards = articles.map((article) => `<li><a class="article-card" href="${esc(pageHref("library/" + article.slug))}"><span class="meta">${esc(article.kicker)} · ${esc(article.date)}</span><h2>${esc(article.title)}</h2><p>${esc(article.description)}</p></a></li>`).join("");
  const main = `<div class="wrap page-intro"><p class="kicker">The library</p><h1>Articles for the long middle</h1>
${stephenNote()}
<p class="lede">Original pieces for families. Not copied from an agency, and not a substitute for one. When a fact belongs to a law or a program, the article links to the office that owns it.</p>
<ul class="article-grid">${cards}</ul></div>`;
  emit("library", {
    title: "Library",
    description: "Practical articles for autism families: the first weeks, IEP and ARD meetings, communication, sensory life, siblings, turning 18, waiver lists, and caregiver support.",
    crumbs: [{ name: "Home", path: "" }, { name: "Library", path: "library" }],
    main,
  });
}

function articlePage(article) {
  const words = article.sections.map((section) => [section.text, ...(section.items || [])].join(" ")).join(" ").split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(3, Math.round(words / 220));
  const faq = article.faq || [];
  const main = `<div class="wrap page-intro prose"><p class="kicker">${esc(article.kicker)}</p><h1>${esc(article.title)}</h1>
<p class="meta">${esc(article.date)} · ${minutes} minute read · The Autism Family Table</p>
${stephenNote()}
${blocks(article.sections)}
${faq.length ? `<h2>Questions</h2><div class="faq">${faq.map((item) => `<article><h3>${esc(item.q)}</h3><p>${inline(item.a)}</p></article>`).join("")}</div>` : ""}
<p><a href="${esc(pageHref("library"))}">Back to the library</a></p>
</div>`;
  emit("library/" + article.slug, {
    title: article.title,
    description: article.description,
    ogType: "article",
    crumbs: [{ name: "Home", path: "" }, { name: "Library", path: "library" }, { name: article.title, path: "library/" + article.slug }],
    graph: [
      {
        "@type": "Article",
        headline: article.title,
        description: article.description,
        datePublished: article.date,
        dateModified: article.date,
        author: { "@type": "Organization", name: "The Autism Family Table", url: siteUrl + "/" },
        publisher: { "@type": "Organization", name: "The Autism Family Table", url: siteUrl + "/" },
        mainEntityOfPage: canonical("library/" + article.slug),
      },
      faq.length ? faqLd(faq) : null,
    ],
    main,
  });
}

function glossaryPage() {
  const letters = {};
  glossary.forEach((entry) => {
    const letter = entry.term[0].toUpperCase();
    letters[letter] = letters[letter] || [];
    letters[letter].push(entry);
  });
  const keys = Object.keys(letters).sort();
  const jump = `<ul class="letters">${keys.map((letter) => `<li><a href="#letter-${letter.toLowerCase()}">${letter}</a></li>`).join("")}</ul>`;
  const body = keys.map((letter) => `<section class="letter-block" id="letter-${letter.toLowerCase()}"><h2>${letter}</h2>${letters[letter].map((entry) => `<article class="glossary-term" id="${esc(entry.term.toLowerCase().replace(/[^a-z0-9]+/g, "-"))}"><h3>${esc(entry.term)}</h3>${entry.aka ? `<p class="aka">${esc(entry.aka)}</p>` : ""}<p>${esc(entry.definition)}</p></article>`).join("")}</section>`).join("");
  const main = `<div class="wrap page-intro"><p class="kicker">Tools</p><h1>Glossary</h1>
${stephenNote()}
<p class="lede">The initials in the mail, in plain language. Definitions here are starting points. Your state's rule can be narrower than the everyday word.</p>
<div class="field" style="max-width:420px"><label for="glossary-q">Search the glossary</label><input id="glossary-q" type="search"></div>
${jump}
<div class="prose">${body}</div>
<aside class="note"><p>Not legal or clinical definitions. For the law, read IDEA, your state agency, or ask your parent center.</p></aside>
</div>`;
  emit("glossary", {
    title: "Autism and special education glossary",
    description: "Plain-language glossary for autism families: IEP, ARD, IDEA, AAC, waivers, SSI, ABLE accounts, FAPE, and the rest of the initials.",
    crumbs: [{ name: "Home", path: "" }, { name: "Glossary", path: "glossary" }],
    main,
  });
}

function toolsPage() {
  const main = `<div class="wrap page-intro"><p class="kicker">The kit</p><h1>Family tools</h1>
${stephenNote()}
<p class="lede">Paper you can use this week. Checklists and the emergency card stay on your device. Nothing in this kit asks for a password or a government ID.</p>
<ul class="card-grid">
<li><a class="card" href="${esc(pageHref("checklists"))}"><h2>Checklists</h2><p>Binder, ARD or IEP meeting, transition, emergency bag, and a backup caregiver plan. Checkboxes save in this browser.</p></a></li>
<li><a class="card" href="${esc(pageHref("tools/emergency-card"))}"><h2>Emergency card</h2><p>Fill it in, read the preview, print it. Built for nonspeaking kids and the adults who meet them in a bad hour.</p></a></li>
<li><a class="card" href="${esc(pageHref("sensory"))}"><h2>Sensory life</h2><p>Home, school, and the store. Logistics, not a lecture.</p></a></li>
<li><a class="card" href="${esc(pageHref("siblings"))}"><h2>Siblings</h2><p>Brothers and sisters are in the family. They are not junior therapists.</p></a></li>
<li><a class="card" href="${esc(pageHref("transition"))}"><h2>Turning 18</h2><p>School transition, decision-making, and the questions to ask before a birthday becomes a courthouse.</p></a></li>
<li><a class="card" href="${esc(pageHref("finances"))}"><h2>Money and benefits</h2><p>ABLE accounts, special needs trusts, and SSI, with the warning in the first paragraph.</p></a></li>
<li><a class="card" href="${esc(pageHref("glossary"))}"><h2>Glossary</h2><p>What the letters mean before you are in the meeting.</p></a></li>
<li><a class="card" href="${esc(pageHref("crisis"))}"><h2>Crisis</h2><p>988, 911, and a reminder that this website is not the hotline.</p></a></li>
</ul></div>`;
  emit("tools", {
    title: "Family tools",
    description: "Free tools for autism families: checklists, a printable emergency card, sensory and sibling guides, transition planning, and a careful money page.",
    crumbs: [{ name: "Home", path: "" }, { name: "Tools", path: "tools" }],
    main,
  });
}

function checklistsPage() {
  const sections = checklists.map((list) => `<section><h2>${esc(list.title)}</h2><p>${esc(list.intro)}</p><ul class="check-list">${list.items.map((item, index) => `<li><label><input type="checkbox" data-check="${esc(list.id + ":" + index)}"><span>${esc(item)}</span></label></li>`).join("")}</ul></section>`).join("");
  const main = `<div class="wrap page-intro"><p class="kicker">The kit</p><h1>Checklists you can print</h1>
${stephenNote()}
<p class="lede">Tick a box and this browser remembers it. Clearing the browser clears the ticks. Printing uses your printer, not our server. There is no account.</p>
<p class="no-print"><button class="secondary js-print" type="button">Print checklists</button> <button class="secondary" id="clear-checks" type="button">Clear saved checks</button></p>
<div class="prose">${sections}</div>
<aside class="note"><p>A checklist is a reminder, not an IEP, a doctor's order, or a legal filing. For the meeting itself, read <a href="${esc(pageHref("library/ard-iep-meeting"))}">how to walk into an ARD or IEP meeting</a>.</p></aside>
</div>`;
  emit("checklists", {
    title: "Printable family checklists",
    description: "Printable checklists for autism families: a new-diagnosis binder, ARD or IEP meetings, transition to adulthood, an emergency bag, and a backup caregiver plan.",
    crumbs: [{ name: "Home", path: "" }, { name: "Tools", path: "tools" }, { name: "Checklists", path: "checklists" }],
    scripts: ["js/tools.js"],
    main,
  });
}

function emergencyPage() {
  const fields = [
    ["nickname", "What should helpers call them?", "A nickname is safer than a full legal name on a card strangers may see."],
    ["communication", "How do they communicate?", "Pictures, device, signs, sounds, leading you by the hand."],
    ["yesno", "How do they say yes and no?", ""],
    ["pain", "How do they show pain or illness?", ""],
    ["stop", "What does stop or fear look like?", ""],
    ["sensory", "What helps, and what overwhelms?", "Touch, noise, lights, waiting."],
    ["allergies", "Allergies and serious medical conditions", "Only what a clinician needs in the first minutes."],
    ["meds", "Medications already prescribed", "Names your doctor already set. Do not write dose changes."],
    ["contact", "Who to call, in order", "First names and phone numbers are enough."],
    ["doctor", "Doctor or clinic", ""],
    ["notes", "One more thing a stranger must not get wrong", "No Social Security number. No full insurance member ID if you can avoid it."],
  ];
  const inputs = fields.map(([id, label, hint]) => `<div class="field"><label for="card-${id}">${esc(label)}</label><textarea id="card-${id}" maxlength="400"></textarea>${hint ? `<p class="fine">${esc(hint)}</p>` : ""}</div>`).join("");
  const outs = fields.map(([id, label]) => `<div><dt>${esc(label)}</dt><dd data-out="${id}">Not filled in</dd></div>`).join("");
  const main = `<div class="wrap page-intro"><p class="kicker">The kit</p><h1>Emergency card</h1>
${stephenNote()}
<p class="lede">For a nonspeaking or minimally speaking person, so the first stranger in a loud room knows how to help. The card is built in your browser. Save keeps it on this device. Print sends it to your printer. I never receive it.</p>
<aside class="note"><p>Do not put a Social Security number, a full date of birth, or a home address on a card that might be photographed. Use a nickname. If you save the card, anyone who uses this browser profile can see it. Clear it on a shared computer.</p></aside>
<div class="form-row">
<form id="card-form" class="form-card no-print" style="flex:1 1 320px">${inputs}
<p id="card-status" class="status" role="status"></p>
<button id="save-card" class="primary" type="button">Save on this device</button>
<button id="clear-card" class="secondary" type="button">Clear</button>
<button id="print-card" class="secondary js-print" type="button">Print the card</button>
</form>
<article class="card-sheet" id="card-sheet" style="flex:1 1 280px">
<p class="kicker">Emergency information</p>
<h2>Show this page first</h2>
<p>This person may not answer in speech. Talk to them anyway. Ask the familiar adult before you touch, if that adult is present and it is safe.</p>
<dl class="card-grid-inner">${outs}</dl>
<p class="fine">Printed from The Autism Family Table. Not a medical record. Not uploaded.</p>
</article>
</div>
</div>`;
  emit("tools/emergency-card", {
    title: "Emergency card for nonspeaking kids",
    description: "Build a printable emergency card for a nonspeaking autistic child. Communication, pain, sensory needs, and who to call. The card stays on your device.",
    crumbs: [{ name: "Home", path: "" }, { name: "Tools", path: "tools" }, { name: "Emergency card", path: "tools/emergency-card" }],
    scripts: ["js/tools.js"],
    main,
  });
}

function simplePage(pagePath, opts, bodyBlocks) {
  const main = `<div class="wrap page-intro prose"><p class="kicker">${esc(opts.kicker)}</p><h1>${esc(opts.h1)}</h1>${opts.skipNote ? "" : stephenNote()}${blocks(bodyBlocks)}${opts.faq ? `<h2>Questions</h2><div class="faq">${opts.faq.map((item) => `<article><h3>${esc(item.q)}</h3><p>${inline(item.a)}</p></article>`).join("")}</div>` : ""}</div>`;
  emit(pagePath, {
    title: opts.title,
    description: opts.description,
    crumbs: opts.crumbs,
    graph: opts.faq ? [faqLd(opts.faq)] : [],
    main,
  });
}

function sensoryPage() {
  simplePage("sensory", {
    kicker: "The day",
    h1: "Sensory life, as logistics",
    title: "Sensory-friendly tips for autism families",
    description: "Practical sensory tips for home, school, and outings: clothing, noise, transitions, stimming, and when a change might be medical.",
    crumbs: [{ name: "Home", path: "" }, { name: "Sensory life", path: "sensory" }],
    faq: [
      { q: "Do we need a sensory diagnosis before we change the environment?", a: "No. Taking tags out of shirts, offering ear protection, and warning before transitions are ordinary accommodations. An occupational therapist can help with a fuller plan." },
      { q: "Should harmless stimming be stopped in public?", a: "No. If nobody is getting hurt, leave it. Move to a safer place if the setting is dangerous." },
    ],
  }, [
    { type: "p", text: "The longer essay is [A practical guide to sensory life](/library/sensory-life/). This page is the field card." },
    { type: "h2", text: "Home" },
    { type: "ul", items: ["One corner that stays dim and quiet.", "A warning before the next activity, with a picture if words do not land.", "Clothes the person will actually wear.", "One reliable food in the house, and no speeches at the plate.", "Movement before a task that requires sitting."] },
    { type: "h2", text: "Out" },
    { type: "ul", items: ["Pick the dull hour.", "Call ahead for haircuts, dentists, and ID photos.", "Ear protection is a tool.", "Know the door. Leave while leaving is still a choice.", "You can say, We need a quieter place, and skip the diagnosis."] },
    { type: "h2", text: "School" },
    { type: "p", text: "Ask for supports that a substitute could follow: ear defenders at assembly, a pass to a quiet room, a seat away from the slamming door. Vague words like sensory supports as needed fall apart on a Tuesday. Bring notes to the [IEP or ARD meeting](/library/ard-iep-meeting/)." },
    { type: "h2", text: "When to call a clinician" },
    { type: "p", text: "A new or sharp change, especially with illness, can be pain the person cannot point to: ears, teeth, stomach, head, seizures. Do not let a sensory story talk you out of a medical one." },
    { type: "note", text: "Not occupational therapy and not a diagnosis. Use emergency care for injury, breathing trouble, or a medical emergency." },
  ]);
}

function siblingsPage() {
  simplePage("siblings", {
    kicker: "The rest of the house",
    h1: "Siblings are in the family",
    title: "Sibling support",
    description: "Support for brothers and sisters of autistic children: honest words, ordinary time, and why they should not be junior parents.",
    crumbs: [{ name: "Home", path: "" }, { name: "Siblings", path: "siblings" }],
    faq: [
      { q: "Should I hide the disability from my other children?", a: "No. Give them a true sentence that fits their age. Secrets make them invent a worse story." },
      { q: "Where can siblings meet other siblings?", a: "The Sibling Support Project runs Sibshops and publishes parent guidance. Look for a group near you, and keep using their ideas if there is not one." },
    ],
  }, [
    { type: "p", text: "The essay version is [Brothers, sisters, and the long middle](/library/siblings/). Use this page when you need the short list." },
    { type: "ul", items: ["Tell the truth in a size they can hold. It is not their job to fix, and it is not their fault.", "Do not make them the backup parent. Kindness is not the same as responsibility.", "Schedule ordinary time that is not about autism: a hardware store, a dumb movie, a walk.", "Let them be angry about a canceled plan without a speech about gratitude.", "Teach privacy: we do not post a sibling's hard day. That rule is for the adults too.", "If a sibling is depressed, self-harming, or afraid at home, get them their own clinician. In a crisis, call or text 988."] },
    { type: "p", text: "The [Sibling Support Project](https://siblingsupport.org/) is the long-running home of Sibshops." },
    { type: "note", text: "Not family therapy. If a child is in danger, use emergency services or 988." },
  ]);
}

function transitionPage() {
  simplePage("transition", {
    kicker: "Adult life",
    h1: "Before the 18th birthday",
    title: "Transition and adult life",
    description: "Transition planning, supported decision-making, guardianship cautions, vocational rehabilitation, and the Texas age-14 rule. Not legal advice.",
    crumbs: [{ name: "Home", path: "" }, { name: "Turning 18", path: "transition" }],
    faq: [
      { q: "Does every autistic adult need a guardian?", a: "No. Guardianship removes rights. Supported decision-making and other tools exist. Talk to a lawyer or your protection and advocacy agency before you file a case." },
      { q: "When does school transition planning start?", a: "IDEA requires transition services in the IEP by age 16. Texas requires the ARD committee to address transition by age 14. Ask your state if you live elsewhere." },
    ],
  }, [
    { type: "p", text: "Read [The year someone turns 18](/library/turning-eighteen/) for the full walk-through. This is the working list. The [transition checklist](/checklists/) is the printable one." },
    { type: "h2", text: "School" },
    { type: "p", text: "Ask, in writing, when transition planning starts. Ask what assessment was used. Ask whether vocational rehabilitation was invited, with consent. National finder: [RSA state agencies](https://rsa.ed.gov/about/states). Texas: [TWC Vocational Rehabilitation](https://www.twc.texas.gov/programs/vocational-rehabilitation/adults) and [TEA transition guidance](https://tea.texas.gov/special-populations-and-support/special-education/programs-and-services/state-guidance/secondary-transition-guidance)." },
    { type: "h2", text: "Decisions" },
    { type: "p", text: "At 18, rights generally sit with the person, unless a court says otherwise. Do not sign them away because a stranger at a party said you must. Texas law includes supported decision-making agreements in Estates Code Chapter 1357, which TEA's transition guidance points to. Other states differ. [Disability Rights Texas](https://disabilityrightstx.org/) can explain rights. They have also said they do not help families obtain guardianships. A lawyer handles the court process. The [TCDD resource library](https://tcdd.texas.gov/resources/) has plain-language material on supported decision-making." },
    { type: "h2", text: "Benefits and work" },
    { type: "p", text: "SSI rules change around adulthood. Read them on [SSA.gov](https://www.ssa.gov/ssi/) the year you need them. Waiver lists do not speed up for a birthday. Ask now if you have not. Money tools, with the disclaimer, are on the [finances page](/finances/)." },
    { type: "note", text: "Not legal advice and not a benefits determination. Get a qualified professional before you file for guardianship, sign a trust, or decline a right." },
  ]);
}

function financesPage() {
  const faq = [
    { q: "Who can open an ABLE account in 2026?", a: "SSA and the IRS say the blindness or disability must have begun before age 46, starting January 1, 2026. Before that, the age was 26. Other rules apply. Read the SSA ABLE spotlight. I can't decide eligibility for you." },
    { q: "Will a special needs trust protect SSI?", a: "Some trusts are built for that purpose and some are not. The wrong trust can cause harm. SSA explains trusts in a spotlight. A lawyer who does this work should draft the document." },
    { q: "What is the SSI resource limit this year?", a: "Look it up on SSA.gov when you need the number. I won't print a dollar figure that goes stale." },
  ];
  simplePage("finances", {
    kicker: "Money",
    h1: "Money, without the folklore",
    title: "ABLE accounts, trusts, and SSI",
    description: "A careful introduction to ABLE accounts, special needs trusts, and SSI for disability families, with official links and a clear disclaimer.",
    crumbs: [{ name: "Home", path: "" }, { name: "Money and benefits", path: "finances" }],
    faq,
  }, [
    { type: "note", text: "This page is not financial, tax, or legal advice, and it is not a benefits decision. Dollar limits and program rules change. Read the agency page, then talk with a qualified advisor before you move money or sign a trust." },
    { type: "h2", text: "ABLE accounts" },
    { type: "p", text: "An ABLE account is a tax-advantaged savings account for an eligible person with a disability. The person is the owner. Money can be used for qualified disability expenses. SSA's [2026 ABLE spotlight](https://www.ssa.gov/ssi/spotlights/spot-able.html) says that, as of January 1, 2026, the disability must have begun before age 46. Before that date, the age was 26. The [IRS ABLE page](https://www.irs.gov/government-entities/federal-state-local-governments/able-accounts-tax-benefit-for-people-with-disabilities) says the same age change. A person may have only one ABLE account. SSA does not decide ABLE eligibility." },
    { type: "p", text: "State programs differ in fees and investment choices. Compare them at the [ABLE National Resource Center](https://www.ablenrc.org/). I don't rank programs and I don't tell you how much to contribute. Contribution limits are in the IRS and program rules, not in a group chat." },
    { type: "h2", text: "Special needs trusts" },
    { type: "p", text: "A special needs trust, sometimes called a supplemental needs trust, is a legal tool some families use so that money set aside for a disabled person does not automatically end SSI or Medicaid. There is more than one kind. The details decide whether it helps or hurts. Read SSA's [spotlight on trusts](https://www.ssa.gov/ssi/spotlights/spot-trusts.htm) so you can ask better questions, then hire a lawyer who drafts these for a living. The [Special Needs Alliance](https://www.specialneedsalliance.org/) is a nonprofit of lawyers in that field. Naming it is not a recommendation of any one member." },
    { type: "p", text: "In Texas, The Arc of Texas offers a master pooled trust and describes it on [its site](https://www.thearcoftexas.org/). A pooled trust is still a financial and legal product. Read the documents with an advisor. Do not treat this paragraph as an endorsement." },
    { type: "h2", text: "SSI and the rest" },
    { type: "p", text: "SSI is a Social Security program with income and resource rules that change. Start at [SSA's SSI page](https://www.ssa.gov/ssi/) and use the year's numbers from there. Childhood and adult standards are not identical. Medicaid often follows disability decisions, and it also has its own state rules. Your state briefing has the waiver door. Do not type a Social Security number into The Autism Family Table. Use the official site." },
    { type: "h2", text: "A sane order of operations" },
    { type: "ol", items: ["Read the official page for the tool you are considering.", "Write your questions down, including what happens to SSI and Medicaid.", "Ask a lawyer, a certified benefits planner, or the protection and advocacy agency which questions they can answer.", "Keep the confirmation. Skip anyone who rushes you to pay tonight."] },
  ]);
}

function crisisPage() {
  const faq = [
    { q: "What number do I call in a mental health crisis in the United States?", a: "Call or text 988 to reach the 988 Suicide and Crisis Lifeline. If someone is in immediate danger, call 911." },
    { q: "Can Stephen or The Autism Family Table respond to an emergency?", a: "No. I don't monitor this site as a crisis service. Posts are not a way to get an ambulance." },
  ];
  simplePage("crisis", {
    kicker: "Care",
    h1: "If tonight is an emergency",
    title: "Crisis resources",
    description: "Call or text 988 for the Suicide and Crisis Lifeline. Call 911 if danger is immediate. The Autism Family Table is not a crisis service.",
    crumbs: [{ name: "Home", path: "" }, { name: "Crisis", path: "crisis" }],
    faq,
  }, [
    { type: "p", text: "If you are thinking about suicide, or you are afraid someone will be hurt, call or text 988 in the United States. The [988 Lifeline](https://988lifeline.org/) answers. If the danger is happening now, call 911." },
    { type: "h2", text: "If an autistic person is part of the emergency" },
    { type: "ul", items: ["Say they may not answer in speech.", "Ask for a calmer approach if you can: fewer sudden hands, a familiar person close, lights and noise lowered when that is possible.", "Hand over the printed emergency card if you have one.", "You can build that card on the [emergency card page](/tools/emergency-card/). Do it before the bad night, not during it."] },
    { type: "h2", text: "Caregivers count" },
    { type: "p", text: "If you are the one who is not safe, 988 is for you too. You do not have to be the strong one for the whole call. Tell them you care for a disabled person and what will happen in the house if you cannot. There is a longer note in [The caregiver is part of the plan](/library/caregiver/)." },
    { type: "h2", text: "What I can't do from here" },
    { type: "p", text: "I won't see your post in time. I can't send a person to your address. I don't offer therapy. If you are outside the United States, use your local emergency number. 988 is a U.S. service." },
    { type: "note", text: "If you are safe enough to read a guide later, the newcomer page and your state briefing will still be here in the morning." },
  ]);
}

function contactPage() {
  const hasEmail = Boolean(config.contactEmail);
  const intro = SHARED
    ? "Send a note to me, Stephen. Only I can read it. Add your email if you would like a reply."
    : `This form does not send messages yet. It writes your note into a box on this page so you can copy it and keep it.${hasEmail ? " You can also open it in your email app." : ""}`;
  const main = `<div class="wrap page-intro prose"><p class="kicker">Care</p><h1>Contact</h1>
<p class="lede">${intro}</p>
<form id="contact-form" class="form-card">
<div class="field"><label for="contact-name">Your name</label><input id="contact-name" autocomplete="name" maxlength="80"></div>
<div class="field"><label for="contact-email">Your email, if you want a reply</label><input id="contact-email" type="email" autocomplete="email" maxlength="120"></div>
<div class="field"><label for="contact-topic">Topic</label><select id="contact-topic">
<option>A correction to a link</option>
<option>A resource to add</option>
<option>Report a post or listing</option>
<option>A question about a job or business listing</option>
<option>Something else</option>
</select></div>
<div class="field"><label for="contact-message">Message</label><textarea id="contact-message" required minlength="10" maxlength="4000"></textarea></div>
${trap("contact-website-confirm")}
<button class="primary" type="submit">${SHARED ? "Send message" : "Prepare the note"}</button>
${SHARED ? "" : `<button class="secondary" id="contact-copy" type="button">Copy the note</button>`}
<p id="contact-status" class="status" role="status"></p>
${SHARED ? "" : `<label for="contact-ready">Note, ready to copy. Not sent.</label>
<textarea id="contact-ready" class="hidden" readonly></textarea>
<p><a id="contact-mailto" class="button hidden" href="#">Open in your email app</a></p>`}
</form>
<aside class="note"><p>Do not send Social Security numbers, medical records, photos of children, or payment information. For a correction, name the page and the official link you think we should use. To report a post, give its title. For a crisis, use <a href="${esc(pageHref("crisis"))}">988 or 911</a>, not this form.</p></aside>
</div>`;
  emit("contact", {
    title: "Contact",
    description: SHARED
      ? "Send a note to Stephen: a correction, a resource to add, or a post to report."
      : "Write a note to Stephen: a correction, a resource to add, or a question.",
    crumbs: [{ name: "Home", path: "" }, { name: "Contact", path: "contact" }],
    scripts: ["js/backend.js"],
    main,
  });
}

function privacyPage() {
  const main = `<div class="wrap page-intro prose"><p class="kicker">Care</p><h1>Privacy</h1>
<p>I don't use user accounts or passwords on this site. I don't ask for payment details, Social Security numbers, Medicaid numbers, or photos of children. Please do not put those in a post anyway. The forms try to stop Social Security numbers and long ID numbers before they are saved.</p>
${SHARED ? `<h2>What other people can see</h2>
<p>Pages, articles, and state guides are public, like any website. Community posts, replies, job openings, and business listings you share are public too: every visitor can read the nickname and the words you wrote. Read your own words as if a stranger will, because one will. You cannot edit or delete a shared post yourself. Use the <a href="${esc(pageHref("contact"))}">contact form</a> to ask for one to be taken down.</p>
<h2>Where shared posts are kept</h2>
<p>Shared posts, listings, and contact messages are stored with Supabase, a database service, under rules that let visitors read posts and add new ones but never change or delete anyone else's. Like any web service, it can see ordinary request details such as IP addresses.</p>
<h2>What the contact form does</h2>
<p>The contact form sends your name, the email you choose to give, the topic, and your message to me, Stephen. Other visitors cannot read it. Leave the email box empty if you do not want a reply.</p>
<h2>What stays on your device</h2>
<ul>
<li>Checklist ticks and the emergency card stay on your phone or computer, if you save them. They are never uploaded.</li>
<li>The posts you choose to hide, and the posts you marked "I'm with you," are remembered on your device only.</li>
<li>Clearing your browser's site data, using a private window, or switching devices removes those saved items.</li>
</ul>` : `<h2>What stays on your device</h2>
<ul>
<li>Community posts and replies you write, and the posts you choose to hide, stay on your phone or computer. They are not uploaded.</li>
<li>Job and business listings you add stay on your device the same way.</li>
<li>Checklist ticks and the emergency card stay on your device too, if you save them.</li>
<li>Clearing your browser's site data, using a private window, or switching devices removes those saved items.</li>
</ul>
<h2>What other people can see</h2>
<p>Pages, articles, and state guides are public, like any website. The welcome notes on the community page are public because I wrote them as part of the site. Shared posting is not open yet, so other families cannot see the posts and listings you write. If that changes, this page will say so first.</p>
<h2>What the contact form does</h2>
<p>The contact form does not send your message yet. It shows the text so you can copy it.</p>`}
<h2>Hosting</h2>
<p>The site is hosted on GitHub Pages, which can see ordinary server logs, such as IP addresses, the way any website host does. I don't add trackers, ads, or third-party analytics. Fonts are files on the site, not a call to a font service.</p>
<h2>Children</h2>
<p>Do not use this site to publish a child's identity. The emergency card is for your printer and your refrigerator, not for a feed. The guidelines are the house rule.</p>
<h2>External links</h2>
<p>State agencies, CDC, SSA, and the other offices I link to have their own privacy rules. Once you leave this site, you are on theirs. That is where applications and ID numbers belong, if they belong anywhere.</p>
</div>`;
  emit("privacy", {
    title: "Privacy",
    description: "The Autism Family Table stores posts and checklists in your browser, does not collect passwords or government IDs, and does not run trackers.",
    crumbs: [{ name: "Home", path: "" }, { name: "Privacy", path: "privacy" }],
    main,
  });
}

function searchPage() {
  const main = `<div class="wrap page-intro"><p class="kicker">Search</p><h1>Search the family library</h1>
<p class="lede">Search articles, state pages, the glossary, and the guides. Community posts saved only on your device are not in this index.</p>
<form id="search-form" class="filters" role="search">
<div class="field-grow"><label for="q">Search words</label><input id="q" name="q" type="search"></div>
<button class="primary" type="submit">Search</button>
</form>
<p id="search-status" role="status">Type a word to search the guides, articles, glossary, and state pages.</p>
<div id="search-results" class="card-grid"></div>
<noscript><p>Search on this page needs JavaScript. You can still open the <a href="${esc(pageHref("library"))}">library</a>, the <a href="${esc(pageHref("resources"))}">state guides</a>, and the <a href="${esc(pageHref("glossary"))}">glossary</a> directly.</p></noscript>
</div>`;
  emit("search", {
    title: "Search",
    description: "Search The Autism Family Table articles, state guides, glossary terms, and family tools.",
    crumbs: [{ name: "Home", path: "" }, { name: "Search", path: "search" }],
    scripts: ["js/search.js"],
    bodyAttrs: `data-index="${esc(asset("data/search-index.json"))}"`,
    main,
  });
}

function write404() {
  const html = layout({
    pagePath: "404",
    title: "Page not found | The Autism Family Table",
    description: "That page is not on The Autism Family Table. Try the state guides, the library, or the home page.",
    crumbs: [],
    graph: [],
    robots: "noindex",
    canonicalUrl: siteUrl + "/404.html",
    main: `<div class="wrap page-intro prose"><h1>That page is not at the table</h1><p>The link may be old, or the address may be mistyped. Try one of these.</p><ul>
<li><a href="${esc(pageHref(""))}">Home</a></li>
<li><a href="${esc(pageHref("resources"))}">State guides</a></li>
<li><a href="${esc(pageHref("newcomer"))}">New here</a></li>
<li><a href="${esc(pageHref("library"))}">Library</a></li>
<li><a href="${esc(pageHref("crisis"))}">Crisis help</a></li>
<li><a href="${esc(pageHref("search"))}">Search</a></li>
</ul></div>`,
  });
  fs.writeFileSync(path.join(OUT, "404.html"), html);
}

function writeData() {
  fs.mkdirSync(path.join(OUT, "data"), { recursive: true });
  fs.writeFileSync(path.join(OUT, "data", "community.json"), JSON.stringify({ posts: seedPosts }, null, 2));
  fs.writeFileSync(path.join(OUT, "data", "jobs.json"), "[]\n");
  fs.writeFileSync(path.join(OUT, "data", "businesses.json"), "[]\n");
  fs.writeFileSync(path.join(OUT, "data", "search-index.json"), JSON.stringify({ pages: searchPages }, null, 2));
}

function writeSitemap() {
  const urls = searchPages.map((page) => {
    const loc = new URL(siteUrl + "/");
    loc.pathname = page.href;
    return `  <url><loc>${esc(loc.href)}</loc><lastmod>${config.contentDate}</lastmod></url>`;
  });
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
  fs.writeFileSync(path.join(OUT, "sitemap.xml"), xml);
  fs.writeFileSync(path.join(OUT, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`);
  fs.writeFileSync(path.join(OUT, ".nojekyll"), "");
}

function copyStatic() {
  fs.cpSync(path.join(root, "src", "css"), path.join(OUT, "css"), { recursive: true });
  fs.cpSync(path.join(root, "src", "js"), path.join(OUT, "js"), { recursive: true });
  fs.cpSync(path.join(root, "src", "assets"), path.join(OUT, "assets"), { recursive: true });
  const cssPath = path.join(OUT, "css", "styles.css");
  let css = fs.readFileSync(cssPath, "utf8");
  css = css.replace(/url\("\.\.\/assets\/fonts\/([^"]+)"\)/g, (full, file) => {
    const bytes = fs.readFileSync(path.join(root, "src", "assets", "fonts", file));
    return `url("data:font/woff2;base64,${bytes.toString("base64")}")`;
  });
  fs.writeFileSync(cssPath, css);
}

function guard() {
  const bad = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith(".html")) {
        const text = fs.readFileSync(full, "utf8");
        if (text.includes("\u2014") || text.includes("\u2013")) bad.push("dash " + full);
        if (/lorem ipsum/i.test(text)) bad.push("lorem " + full);
        if (new RegExp(["Austin","Rare","Coins"].join(" "), "i").test(text)) bad.push("forbidden name " + full);
        if (new RegExp("\\b" + ["AR","CB"].join("") + "\\b").test(text)) bad.push("forbidden acronym " + full);
        if ((text.match(/<h1[\s>]/g) || []).length !== 1) bad.push("h1 count " + full);
        if (!text.includes('id="main"')) bad.push("main " + full);
      }
    }
  }
  walk(OUT);
  if (bad.length) {
    console.error(bad.join("\n"));
    process.exit(1);
  }
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
copyStatic();
homePage();
aboutPage();
whoIAmPage();
guidelinesPage();
communityPage();
jobsPage();
directoryPage();
resourcesPage();
states.forEach(statePage);
newcomerPage();
libraryPage();
articles.forEach(articlePage);
glossaryPage();
toolsPage();
checklistsPage();
emergencyPage();
sensoryPage();
siblingsPage();
transitionPage();
financesPage();
crisisPage();
contactPage();
privacyPage();
searchPage();
write404();
writeData();
writeSitemap();
guard();

const htmlCount = searchPages.length + 1;
console.log(`Built ${htmlCount} HTML files into docs/`);
console.log(`Canonical root: ${siteUrl}/`);
