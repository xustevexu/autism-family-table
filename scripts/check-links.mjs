import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const docs = path.join(root, "docs");
const config = JSON.parse(fs.readFileSync(path.join(root, "site.config.json"), "utf8"));
const siteUrl = config.siteUrl.replace(/\/$/, "");
const basePath = new URL(siteUrl + "/").pathname.replace(/\/$/, "");

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.name.endsWith(".html")) out.push(full);
  }
  return out;
}

function fileForPathname(pathname) {
  let rel = pathname;
  if (basePath && rel.startsWith(basePath)) rel = rel.slice(basePath.length);
  rel = rel.replace(/^\//, "");
  if (rel === "" || rel.endsWith("/")) return path.join(docs, rel, "index.html");
  return path.join(docs, rel);
}

const files = walk(docs);
const missing = [];
const badAnchors = [];
const labelProblems = [];
const external = new Set();

for (const file of files) {
  const html = fs.readFileSync(file, "utf8");
  const ids = new Set();
  for (const match of html.matchAll(/\sid="([^"]+)"/g)) {
    if (ids.has(match[1])) badAnchors.push(`${file} duplicate id ${match[1]}`);
    ids.add(match[1]);
  }
  const attrRe = /(?:href|src)="([^"]+)"/g;
  let match;
  while ((match = attrRe.exec(html))) {
    let url = match[1];
    if (url.startsWith("mailto:") || url.startsWith("tel:") || url.startsWith("data:")) continue;
    let hash = "";
    const hashAt = url.indexOf("#");
    if (hashAt !== -1) {
      hash = url.slice(hashAt + 1);
      url = url.slice(0, hashAt);
    }
    if (!url) {
      if (hash && !ids.has(hash)) badAnchors.push(`${file} missing #${hash}`);
      continue;
    }
    if (url.startsWith("http://") || url.startsWith("https://")) {
      if (url.startsWith(siteUrl)) {
        const pathname = new URL(url).pathname;
        const target = fileForPathname(pathname);
        if (!fs.existsSync(target)) missing.push(`${file} -> ${url}`);
      } else {
        external.add(url.split("#")[0]);
      }
      continue;
    }
    if (!url.startsWith("/")) continue;
    const target = fileForPathname(url);
    if (!fs.existsSync(target)) missing.push(`${path.relative(docs, file)} -> ${url}`);
    if (hash) {
      const targetHtml = fs.existsSync(target) ? fs.readFileSync(target, "utf8") : "";
      if (!targetHtml.includes(`id="${hash}"`)) badAnchors.push(`${file} -> ${url}#${hash}`);
    }
  }
  for (const tag of html.matchAll(/<(input|select|textarea)\b([^>]*)>/g)) {
    const attrs = tag[2];
    if (/\btype="hidden"/.test(attrs)) continue;
    const id = (attrs.match(/\bid="([^"]+)"/) || [])[1];
    const aria = /\baria-label=/.test(attrs);
    const wrapped = id && html.includes(`<label for="${id}"`);
    const parentLabel = false;
    if (!aria && !wrapped) {
      const index = tag.index;
      const before = html.slice(Math.max(0, index - 80), index);
      if (!before.includes("<label")) labelProblems.push(`${path.relative(docs, file)} unlabeled ${tag[1]} ${id || ""}`);
    }
  }
  if (!/<title>[^<]+<\/title>/.test(html)) missing.push(file + " missing title");
  if (!html.includes('name="description"')) missing.push(file + " missing description");
}

const sitemap = fs.readFileSync(path.join(docs, "sitemap.xml"), "utf8");
for (const loc of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) {
  const pathname = new URL(loc[1]).pathname;
  const target = fileForPathname(pathname);
  if (!fs.existsSync(target)) missing.push(`sitemap -> ${loc[1]}`);
}

console.log(`Pages: ${files.length}`);
console.log(`External URLs: ${external.size}`);
console.log(`Missing: ${missing.length}`);
console.log(`Anchors: ${badAnchors.length}`);
console.log(`Labels: ${labelProblems.length}`);
if (missing.length) console.log(missing.slice(0, 40).join("\n"));
if (badAnchors.length) console.log(badAnchors.slice(0, 20).join("\n"));
if (labelProblems.length) console.log(labelProblems.slice(0, 30).join("\n"));
fs.writeFileSync("/tmp/am-external-urls.txt", [...external].sort().join("\n") + "\n");
if (missing.length || badAnchors.length || labelProblems.length) process.exit(1);
