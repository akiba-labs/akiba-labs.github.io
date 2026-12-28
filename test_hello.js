/* Format checks for the hub hello.txt.
   Run: node --test test_hello.js */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const ROOT = __dirname;
const hello = fs.readFileSync(path.join(ROOT, "hello.txt"), "utf8");
const sitemap = fs.readFileSync(path.join(ROOT, "sitemap.xml"), "utf8");
const lines = hello.split(/\n/);

function sectionNames(text) {
  return text
    .split(/\n/)
    .filter((line) => line.startsWith("# "))
    .map((line) => line.slice(2));
}

function sitemapEntries(xml) {
  const entries = [];
  const re = /<url><loc>(.*?)<\/loc>(?:<lastmod>(.*?)<\/lastmod>)?<\/url>/g;
  let match;
  while ((match = re.exec(xml))) {
    entries.push({ loc: match[1], lastmod: match[2] || "" });
  }
  return entries;
}

function mapLines(text) {
  const start = text.indexOf("\n# Map\n");
  assert.notEqual(start, -1, "Map section missing");
  return text
    .slice(start + "\n# Map\n".length)
    .split(/\n/)
    .filter((line) => line.startsWith("- "));
}

test("first line is exactly # Hello", () => {
  assert.equal(lines[0], "# Hello");
});

test("sections are Hello, Connect, Guide, Map in that order", () => {
  assert.deepEqual(sectionNames(hello), ["Hello", "Connect", "Guide", "Map"]);
});

test("Rules and Pages are omitted because the site is public", () => {
  assert.equal(hello.includes("\n# Rules\n"), false);
  assert.equal(hello.includes("\n# Pages\n"), false);
  assert.equal(hello.includes("\n# Page:"), false);
  assert.equal(hello.includes("\n# Contents\n"), false);
});

test("Hello names Akiba Labs and the educational disclaimer", () => {
  const helloBody = hello.split("\n# Connect\n")[0];
  assert.match(helloBody, /Akiba Labs/);
  assert.match(helloBody, /free, no-signup tools for visiting and living in Japan/);
  assert.match(helloBody, /founder tools and dental front-desk tools/);
  assert.match(helloBody, /not legal, tax, or medical advice/);
});

test("Connect lists the free streamable HTTP MCP server", () => {
  const connect = hello.split("\n# Connect\n")[1].split("\n# Guide\n")[0];
  assert.match(
    connect,
    /^- mcp https:\/\/free-agent-tools\.vercel\.app\/mcp Free streamable HTTP MCP server$/m
  );
  assert.equal(/down/i.test(connect), false);
});

test("Guide points at the hub, llms.txt, and llms.txt tool groups with github.io URLs", () => {
  const guide = hello.split("\n# Guide\n")[1].split("\n# Map\n")[0];
  assert.match(guide, /https:\/\/akiba-labs\.github\.io\//);
  assert.match(guide, /https:\/\/akiba-labs\.github\.io\/llms\.txt/);
  [
    "## Visiting Japan",
    "## Living and working in Japan",
    "## Hotels and short-term rentals",
    "## Founders, creators and marketers",
    "## Dental clinics",
    "## Services"
  ].forEach((heading) => {
    assert.equal(guide.includes(heading), true, heading);
  });
  const urls = [...guide.matchAll(/https?:\/\/[^\s)]+/g)].map((m) => m[0]);
  assert.ok(urls.length > 2);
  urls.forEach((url) => {
    assert.equal(url.startsWith("https://akiba-labs.github.io/"), true, url);
  });
});

test("Map lists every sitemap URL, with lastmod when the sitemap has one", () => {
  const entries = sitemapEntries(sitemap);
  const mapped = mapLines(hello);
  assert.equal(mapped.length, entries.length);
  entries.forEach((entry, i) => {
    const expected = entry.lastmod
      ? `- ${entry.loc} ${entry.lastmod} en`
      : `- ${entry.loc} en`;
    assert.equal(mapped[i], expected);
  });
});

test("no other line starts a section marker", () => {
  lines.forEach((line, i) => {
    if (i === 0) return;
    if (line.startsWith("# ")) {
      assert.ok(["Connect", "Guide", "Map"].includes(line.slice(2)), line);
    }
  });
});
