import fs from "fs";
import path from "path";
import puppeteer from "/tmp/am-tools/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js";

const base = process.env.BASE || "http://127.0.0.1:8765/autism-family-table/";
// SHARED=1 when the build was made with a shared board address and key.
const shared = process.env.SHARED === "1";
const settle = () => new Promise((resolve) => setTimeout(resolve, shared ? 3200 : 0));
const outDir = path.resolve("artifacts/screenshots");
fs.mkdirSync(outDir, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || "/usr/bin/google-chrome-stable",
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--hide-scrollbars"],
});

const failures = [];
function check(cond, message) {
  if (!cond) failures.push(message);
}

async function shoot(page, name) {
  await page.screenshot({ path: path.join(outDir, name), fullPage: true });
}

async function quietPage(width, height) {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  await page.setViewport({ width, height, deviceScaleFactor: 1 });
  return { page, errors };
}

try {
  const desktop = await quietPage(1440, 900);
  await desktop.page.goto(base, { waitUntil: "networkidle0" });
  check(await desktop.page.$eval("h1", (el) => el.textContent.includes("Born into it")), "home h1");
  await shoot(desktop.page, "home-desktop.png");

  const hrefs = await desktop.page.$$eval("a[href]", (nodes) => nodes.map((a) => a.href));
  const internal = [...new Set(hrefs.filter((href) => href.startsWith(base) && !href.includes("#")))];
  for (const href of internal) {
    const response = await desktop.page.goto(href, { waitUntil: "domcontentloaded" });
    if (!response || response.status() >= 400) failures.push(`bad ${response && response.status()} ${href}`);
  }
  check(internal.length > 15, "home has internal links");

  await desktop.page.goto(base + "resources/", { waitUntil: "networkidle0" });
  const stateCount = await desktop.page.$$eval("#state-grid a", (nodes) => nodes.length);
  check(stateCount === 51, `state count ${stateCount}`);
  await desktop.page.type("#state-filter", "district");
  const visibleStates = await desktop.page.$$eval("#state-grid li:not(.hidden) a", (nodes) => nodes.map((a) => a.textContent));
  check(visibleStates.length === 1 && /District of Columbia/.test(visibleStates[0]), "state filter " + visibleStates.join(","));
  await desktop.page.click('[data-age="age-adult"]');
  const adultHidden = await desktop.page.$eval("#age-adult", (el) => el.classList.contains("hidden"));
  check(adultHidden === false, "age panel");
  await shoot(desktop.page, "resources-desktop.png");

  await desktop.page.goto(base + "resources/texas/", { waitUntil: "networkidle0" });
  const texasText = await desktop.page.$eval("main", (el) => el.innerText);
  check(texasText.includes("(877) 787-8999"), "texas phone");
  check(texasText.includes("Education Freedom"), "texas TEFA");
  check(texasText.includes("LIDDA"), "texas LIDDA");
  check(texasText.includes("Early Childhood Intervention"), "texas ECI");
  await shoot(desktop.page, "texas-desktop.png");

  await desktop.page.goto(base + "newcomer/", { waitUntil: "networkidle0" });
  await shoot(desktop.page, "newcomer-desktop.png");

  await desktop.page.goto(base + "community/", { waitUntil: "networkidle0" });
  await desktop.page.waitForFunction(() => document.querySelectorAll("#post-list article").length >= 4);
  const communityText = await desktop.page.$eval("main", (el) => el.innerText);
  check(!/localStorage|site keeper|docs\/data|JSON|export/i.test(communityText), "community has no developer wording");
  check(!(await desktop.page.$("#export-posts")) && !(await desktop.page.$("#import-posts")), "export controls removed");
  const limitText = await desktop.page.$eval(".limit-box", (el) => el.innerText);
  check(shared === /every visitor/.test(limitText), "community wording matches shared mode");
  await settle();
  await desktop.page.type("#post-nickname", "River");
  await desktop.page.type("#post-title", "Short");
  await desktop.page.type("#post-body", "We are in Texas and want the sentence to use when we call about an interest list. No names of children in this note.");
  await desktop.page.click("#post-privacy");
  await desktop.page.click("#post-form button.primary");
  await desktop.page.waitForFunction(() => /at least 8 characters/.test(document.querySelector("#post-errors").textContent));
  await desktop.page.$eval("#post-title", (el) => { el.value = ""; });
  await desktop.page.type("#post-title", "Need a LIDDA call script");
  await desktop.page.click("#post-form button.primary");
  await desktop.page.waitForFunction(() => document.body.innerText.includes("Need a LIDDA call script"));
  const replyInputs = await desktop.page.$$(".replies form input:not([data-trap])");
  check(replyInputs.length >= 2, "reply form");
  await replyInputs[0].type("Juniper");
  await replyInputs[1].type("Ask them to read back the date your name was added.");
  await desktop.page.click(".replies form button");
  await desktop.page.waitForFunction(() => document.body.innerText.includes("Ask them to read back"));
  await desktop.page.type("#post-search", "LIDDA call script");
  await desktop.page.waitForFunction(() => document.querySelectorAll("#post-list article").length === 1);
  await desktop.page.click("#post-list button.secondary");
  await shoot(desktop.page, "community-desktop.png");

  await desktop.page.goto(base + "jobs/", { waitUntil: "networkidle0" });
  await settle();
  await desktop.page.type("#job-author", "River");
  await desktop.page.type("#job-title", "Saturday bakery counter");
  await desktop.page.select("#job-state", "Texas");
  await desktop.page.type("#job-city", "Dallas");
  await desktop.page.type("#job-body", "Family bakery needs a Saturday counter person. Pay is hourly. No fee to apply. Experience with autism is welcome.");
  await desktop.page.type("#job-contact", "jobs@example.com");
  await desktop.page.click('#listing-form input[name="honest"]');
  await desktop.page.click('#listing-form button.primary');
  await desktop.page.waitForFunction(() => document.body.innerText.includes("Saturday bakery counter"));
  await desktop.page.select("#filter-state", "Oregon");
  await desktop.page.waitForFunction(() => !document.body.innerText.includes("Saturday bakery counter"));
  await desktop.page.select("#filter-state", "any");
  await desktop.page.waitForFunction(() => document.body.innerText.includes("Saturday bakery counter"));

  await desktop.page.goto(base + "directory/", { waitUntil: "networkidle0" });
  await settle();
  await desktop.page.type("#biz-author", "River");
  await desktop.page.type("#biz-name", "Table Light Bakery");
  await desktop.page.select("#biz-state", "Texas");
  await desktop.page.type("#biz-city", "Dallas");
  await desktop.page.type("#biz-body", "We bake bread and the shop is owned by our family, which includes an autistic son. Come hungry.");
  await desktop.page.click('#listing-form input[name="honest"]');
  await desktop.page.click('#listing-form button.primary');
  await desktop.page.waitForFunction(() => document.body.innerText.includes("Table Light Bakery"));
  await desktop.page.select("#filter-extra", "Food");
  await desktop.page.waitForFunction(() => document.body.innerText.includes("Table Light Bakery"));

  await desktop.page.goto(base + "tools/emergency-card/", { waitUntil: "networkidle0" });
  await desktop.page.type("#card-nickname", "Scout");
  await desktop.page.waitForFunction(() => document.querySelector('[data-out="nickname"]').textContent === "Scout");
  await desktop.page.click("#save-card");
  await desktop.page.waitForFunction(() => /not uploaded/.test(document.querySelector("#card-status").textContent));
  await desktop.page.reload({ waitUntil: "networkidle0" });
  const nick = await desktop.page.$eval("#card-nickname", (el) => el.value);
  check(nick === "Scout", "card persisted " + nick);
  await shoot(desktop.page, "emergency-card-desktop.png");

  await desktop.page.goto(base + "checklists/", { waitUntil: "networkidle0" });
  await desktop.page.click('[data-check="binder:0"]');
  await desktop.page.reload({ waitUntil: "networkidle0" });
  const checked = await desktop.page.$eval('[data-check="binder:0"]', (el) => el.checked);
  check(checked, "checklist persisted");

  await desktop.page.goto(base + "glossary/", { waitUntil: "networkidle0" });
  await desktop.page.type("#glossary-q", "waiver");
  const glossaryVisible = await desktop.page.$$eval(".glossary-term:not(.hidden)", (nodes) => nodes.length);
  const glossaryAll = await desktop.page.$$eval(".glossary-term", (nodes) => nodes.length);
  check(glossaryVisible > 0 && glossaryVisible < glossaryAll, `glossary filter ${glossaryVisible}/${glossaryAll}`);

  await desktop.page.goto(base + "search/?q=sibling", { waitUntil: "networkidle0" });
  await desktop.page.waitForFunction(() => /pages/.test(document.querySelector("#search-status").textContent));
  const searchText = await desktop.page.$eval("#search-results", (el) => el.innerText);
  check(/sibling/i.test(searchText), "search results");

  await desktop.page.goto(base + "contact/", { waitUntil: "networkidle0" });
  await desktop.page.type("#contact-name", "River");
  await desktop.page.type("#contact-message", "The Texas ECI link should stay the official HHS page.");
  await settle();
  await desktop.page.click('#contact-form button.primary');
  if (shared) {
    await desktop.page.waitForFunction(() => /message was sent/.test(document.querySelector("#contact-status").textContent));
  } else {
    await desktop.page.waitForFunction(() => /not been sent/.test(document.querySelector("#contact-status").textContent));
    const ready = await desktop.page.$eval("#contact-ready", (el) => el.value);
    check(ready.includes("official HHS page"), "contact note");
  }

  await desktop.page.goto(base + "community/", { waitUntil: "networkidle0" });
  if (shared) {
    // Shared posts written earlier are visible after a fresh load.
    await desktop.page.waitForFunction(() => document.body.innerText.includes("Need a LIDDA call script") && document.body.innerText.includes("Ask them to read back"));
  }
  await desktop.page.type("#post-nickname", "River");
  await desktop.page.type("#post-title", "Please do not store this number");
  await desktop.page.type("#post-body", "Someone asked me to paste 123-45-6789 and I should be stopped before this saves.");
  await desktop.page.click("#post-privacy");
  await desktop.page.click("#post-form button.primary");
  await desktop.page.waitForFunction(() => /Social Security/.test(document.querySelector("#post-errors").textContent));

  check(desktop.errors.filter((line) => !/favicon/i.test(line)).length === 0, "console " + desktop.errors.join(" | "));
  await desktop.page.close();

  const mobile = await quietPage(390, 844);
  await mobile.page.goto(base, { waitUntil: "networkidle0" });
  await shoot(mobile.page, "home-mobile.png");
  const toggle = await mobile.page.$(".nav-toggle");
  const toggleVisible = await toggle.evaluate((el) => getComputedStyle(el).display !== "none");
  check(toggleVisible, "mobile menu button visible");
  await toggle.click();
  const navOpen = await mobile.page.$eval("#site-nav", (el) => el.classList.contains("is-open"));
  check(navOpen, "mobile nav opens");
  await mobile.page.keyboard.press("Escape");
  const navClosed = await mobile.page.$eval("#site-nav", (el) => el.classList.contains("is-open"));
  check(!navClosed, "escape closes nav");
  await mobile.page.goto(base + "community/", { waitUntil: "networkidle0" });
  await shoot(mobile.page, "community-mobile.png");
  check(mobile.errors.filter((line) => !/favicon/i.test(line)).length === 0, "mobile console " + mobile.errors.join(" | "));
  await mobile.page.close();
} finally {
  await browser.close();
}

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("Browser checks passed");
console.log("Screenshots in artifacts/screenshots");
