import assert from "node:assert/strict";
import { describe, it } from "node:test";

let loaded;
globalThis.window = {
  __ModuleLoader__: {
    load(definition) {
      loaded = definition;
    },
  },
};

await import("../lib/client.js");

const ReactStub = {
  createElement: () => null,
  useCallback: (fn) => fn,
  useEffect: () => {},
  useRef: (initial) => ({ current: initial }),
  useState: (initial) => [typeof initial === "function" ? initial() : initial, () => {}],
  useSyncExternalStore: (_subscribe, snapshot) => snapshot(),
};

const plugin = loaded.factory((id) => {
  if (id === "react") return ReactStub;
  throw new Error(`unexpected require: ${id}`);
});
const { safeUrl, renderMarkdown, noteSummary, noteImages, nextListPrefix, continueListAfterNewline, formatTime, STYLE, SAVE_DELAY_MS, MAX_IMAGE_BYTES } =
  plugin.__internals;

describe("browser plugin", () => {
  it("exports the Cordis browser plugin contract", () => {
    assert.equal(loaded.id, "dsh-session-notes");
    assert.equal(typeof plugin.apply, "function");
    assert.deepEqual(plugin.inject, ["slots", "sessions"]);
  });

  it("keeps documented timing and size constants", () => {
    assert.equal(SAVE_DELAY_MS, 400);
    assert.equal(MAX_IMAGE_BYTES, 5 * 1024 * 1024);
  });

  it("keeps preview layout and thumbnail rules in the stylesheet", () => {
    assert.match(STYLE, /\.sn-preview\{[^}]*padding:8px 10px/);
    assert.match(STYLE, /\.sn-preview img\{[^}]*max-height:420px/);
    assert.match(STYLE, /\.sn-thumb\{[^}]*width:72px;height:48px/);
    assert.match(STYLE, /\.sn-dialog\[data-size="full"\]/);
    assert.match(STYLE, /\.sn-live-preview\{/);
  });

  it("accepts only safe image and link URLs", () => {
    assert.equal(safeUrl("https://example.com/a.png"), "https://example.com/a.png");
    assert.equal(safeUrl("http://example.com/a"), "http://example.com/a");
    assert.equal(safeUrl("data:image/png;base64,AAAA"), "data:image/png;base64,AAAA");
    assert.equal(safeUrl("/api/dsh-session-notes?image=image-abc.png"), "/api/dsh-session-notes?image=image-abc.png");
    assert.equal(safeUrl("javascript:alert(1)"), "");
    assert.equal(safeUrl("data:text/html;base64,PGgxPg=="), "");
    assert.equal(safeUrl("/api/other?image=x.png"), "");
    assert.equal(safeUrl(""), "");
  });

  it("renders Markdown while escaping HTML and dropping unsafe destinations", () => {
    const html = renderMarkdown(
      [
        "# Title",
        "**bold** *italic* ~~gone~~ `code`",
        "[ok](https://example.com) [bad](javascript:alert(1))",
        "![alt](/api/dsh-session-notes?image=image-a.png) ![bad](javascript:x)",
        "> quote",
        "- one",
        "- two",
        "1. first",
        "",
        "```js",
        "<script>alert(1)</script>",
        "```",
        "<img src=x onerror=alert(1)>",
      ].join("\n")
    );
    assert.match(html, /<h1>Title<\/h1>/);
    assert.match(html, /<strong>bold<\/strong> <em>italic<\/em> <del>gone<\/del> <code>code<\/code>/);
    assert.match(html, /<a href="https:\/\/example.com" target="_blank" rel="noreferrer">ok<\/a>/);
    assert.doesNotMatch(html, /href="javascript:/);
    assert.match(html, /<img alt="alt" src="\/api\/dsh-session-notes\?image=image-a\.png" \/>/);
    assert.doesNotMatch(html, /src="javascript:/);
    assert.match(html, /<blockquote>quote<\/blockquote>/);
    assert.match(html, /<ul><li>one<\/li><li>two<\/li><\/ul>/);
    assert.match(html, /<ol><li>first<\/li><\/ol>/);
    assert.doesNotMatch(html, /<script>/);
    assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
    assert.equal(renderMarkdown(""), '<p class="sn-muted">（空）</p>');
  });

  it("summarizes notes to 140 characters without markup, images or code fences", () => {
    const long = "a".repeat(200);
    assert.equal(noteSummary(long), "a".repeat(140) + "…");
    assert.equal(noteSummary("![x](/api/dsh-session-notes?image=a.png)"), "");
    assert.equal(
      noteSummary("## Title\n![img](/api/dsh-session-notes?image=a.png)\n`code`\n```js\nhidden\n```\ntext"),
      "Title code text"
    );
    assert.equal(noteSummary("short"), "short");
  });

  it("extracts only safe images from Markdown", () => {
    const text = [
      "![one](/api/dsh-session-notes?image=image-a.png)",
      "![two](<https://example.com/b.png>)",
      "![bad](javascript:alert(1))",
      "![data](data:image/png;base64,AAAA)",
    ].join("\n");
    assert.deepEqual(noteImages(text), [
      { alt: "one", src: "/api/dsh-session-notes?image=image-a.png" },
      { alt: "two", src: "https://example.com/b.png" },
      { alt: "data", src: "data:image/png;base64,AAAA" },
    ]);
  });

  it("formats timestamps defensively", () => {
    assert.equal(formatTime(0), "");
    assert.equal(formatTime(-1), "");
    assert.equal(formatTime("nope"), "");
    const date = new Date(2026, 0, 2, 3, 4);
    assert.equal(formatTime(date.getTime()), "2026-01-02 03:04");
  });

  it("continues ordered and unordered list markers", () => {
    assert.equal(nextListPrefix("1. 第一项"), "2. ");
    assert.equal(nextListPrefix("1.第一项"), "2. ");
    assert.equal(nextListPrefix("9) item"), "10) ");
    assert.equal(nextListPrefix("  - 子项"), "  - ");
    assert.equal(nextListPrefix("  + 子项"), "  + ");
    assert.equal(nextListPrefix("1. "), "");
    assert.equal(nextListPrefix("plain text"), "");
    const continued = continueListAfterNewline("1. 第一项", "1. 第一项\n");
    assert.equal(continued.value, "1. 第一项\n2. ");
    assert.equal(continued.caret, continued.value.length);
    assert.equal(continueListAfterNewline("plain", "plain\n"), null);
  });

});
