import assert from "node:assert/strict";
import { mkdtempSync, readdirSync } from "node:fs";
import { register } from "node:module";
import os from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";

register(new URL("./fixtures/loader.mjs", import.meta.url).href);

const imageDir = mkdtempSync(path.join(os.tmpdir(), "dsh-session-notes-images-"));
process.env.DSH_SESSION_NOTES_IMAGE_DIR = imageDir;

const { apply, inject, name } = await import("../lib/index.js");

const ROUTE = "/api/dsh-session-notes";
const PNG_1X1 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

class FakeTable {
  constructor(parse) {
    this.parse = parse;
    this.map = new Map();
  }
  entries() {
    return this.map.entries();
  }
  async put(key, value) {
    this.map.set(key, this.parse(value));
  }
  async delete(key) {
    this.map.delete(key);
  }
  get(key) {
    return this.map.get(key);
  }
}

function createContext() {
  const tables = new Map();
  const domainDefinitionRef = { current: null };
  const routeRef = { current: null };
  const disposers = [];

  const domain = {
    table(tableName) {
      if (!tables.has(tableName)) {
        const parse = domainDefinitionRef.current.tables[tableName].parse;
        tables.set(tableName, new FakeTable(parse));
      }
      return tables.get(tableName);
    },
    async close() {},
  };

  const ctx = {
    connection: {
      fetch: {
        register(route) {
          routeRef.current = route;
          return () => {
            routeRef.current = null;
          };
        },
      },
    },
    storageDomain: {
      open(definition) {
        domainDefinitionRef.current = definition;
        return Promise.resolve(domain);
      },
    },
    effect(fn) {
      disposers.push(fn());
    },
  };

  apply(ctx);
  return { ctx, routeRef, disposers, tables, domainDefinitionRef };
}

const { routeRef, disposers, domainDefinitionRef } = createContext();

function request(method, { body, url = ROUTE } = {}) {
  const init = { method };
  if (body !== undefined) {
    init.body = typeof body === "string" ? body : JSON.stringify(body);
  }
  return routeRef.current.fetch(new Request(`http://localhost${url}`, init));
}

async function json(response) {
  return { status: response.status, body: await response.json() };
}

describe("host plugin", () => {
  it("exports the Cordis plugin identity and registers the authenticated route", () => {
    assert.equal(name, "dsh-session-notes");
    assert.deepEqual(inject, ["connection", "storageDomain"]);
    assert.equal(routeRef.current.path, ROUTE);
    assert.deepEqual(routeRef.current.methods, ["GET", "POST"]);
    assert.equal(routeRef.current.requestBody, "buffered");
  });

  it("keeps GET and HEAD responses private and uncached", async () => {
    const listed = await request("GET");
    assert.equal(listed.status, 200);
    assert.equal(listed.headers.get("cache-control"), "private, no-store");
    const head = await request("HEAD");
    assert.equal(head.status, 200);
  });

  it("saves, lists and sorts notes by newest updatedAt", async () => {
    const first = await json(await request("POST", { body: { action: "save", sessionId: "s1", text: "first" } }));
    assert.equal(first.status, 200);
    assert.equal(first.body.ok, true);
    assert.equal(first.body.note.text, "first");

    await new Promise((resolve) => setTimeout(resolve, 5));
    const second = await json(await request("POST", { body: { action: "save", sessionId: "s2", text: "second" } }));
    assert.equal(second.body.notes.length, 2);
    assert.deepEqual(
      second.body.notes.map((note) => note.sessionId),
      ["s2", "s1"]
    );

    const listed = await json(await request("GET"));
    assert.deepEqual(listed.body.notes, second.body.notes);
  });

  it("deletes a note when text is blank or action is delete", async () => {
    await request("POST", { body: { sessionId: "s3", text: "keep" } });
    await request("POST", { body: { sessionId: "s4", text: "delete-me" } });
    const byBlank = await json(await request("POST", { body: { sessionId: "s3", text: "   \n" } }));
    assert.equal(byBlank.status, 200);
    assert.equal(byBlank.body.notes.some((note) => note.sessionId === "s3"), false);

    const byAction = await json(await request("POST", { body: { action: "delete", sessionId: "s4" } }));
    assert.equal(byAction.status, 200);
    assert.equal(byAction.body.notes.some((note) => note.sessionId === "s4"), false);
  });

  it("rejects invalid requests with 400 and unknown methods with 405", async () => {
    assert.equal((await request("POST", { body: "{not json" })).status, 400);
    assert.equal((await request("POST", { body: "[]" })).status, 400);
    assert.equal((await request("POST", { body: { text: "no session" } })).status, 400);
    assert.equal((await request("POST", { body: { sessionId: "   ", text: "x" } })).status, 400);
    assert.equal((await request("PUT")).status, 405);
  });

  it("saves images from data URLs and serves them back through the same route", async () => {
    const saved = await json(
      await request("POST", {
        body: { action: "saveImage", sessionId: "s1", dataUrl: `data:image/png;base64,${PNG_1X1}` },
      })
    );
    assert.equal(saved.status, 200);
    assert.equal(saved.body.ok, true);
    assert.match(saved.body.name, /^image-[a-z0-9]+-[a-f0-9]+\.png$/);
    assert.equal(saved.body.url, `${ROUTE}?image=${encodeURIComponent(saved.body.name)}`);
    assert.ok(readdirSync(imageDir).includes(saved.body.name));

    const fetched = await request("GET", { url: saved.body.url });
    assert.equal(fetched.status, 200);
    assert.equal(fetched.headers.get("content-type"), "image/png");
    assert.equal(fetched.headers.get("x-content-type-options"), "nosniff");
    const fetchedBytes = Buffer.from(await fetched.arrayBuffer());
    const pngBytes = Buffer.from(PNG_1X1, "base64");
    assert.ok(fetchedBytes.equals(pngBytes));

    const head = await request("HEAD", { url: saved.body.url });
    assert.equal(head.status, 200);
    assert.equal(head.body, null);
    assert.equal(head.headers.get("content-length"), String(Buffer.from(PNG_1X1, "base64").length));
  });

  it("rejects unsupported, empty and oversized images with 400", async () => {
    const cases = [
      "data:text/html;base64,PGgxPmhpPC9oMT4=",
      "data:image/bmp;base64,AAAA",
      "not-a-data-url",
      "data:image/png;base64,====",
      `data:image/png;base64,${Buffer.alloc(5 * 1024 * 1024 + 1, 1).toString("base64")}`,
    ];
    for (const dataUrl of cases) {
      const result = await json(
        await request("POST", { body: { action: "saveImage", sessionId: "s1", dataUrl } })
      );
      assert.equal(result.status, 400, dataUrl.slice(0, 40));
      assert.equal(result.body.ok, false);
    }
  });

  it("rejects path traversal and reports missing images as 404", async () => {
    assert.equal((await json(await request("GET", { url: `${ROUTE}?image=../secret.png` }))).status, 400);
    assert.equal((await json(await request("GET", { url: `${ROUTE}?image=image-missing.png` }))).status, 404);
  });

  it("validates persisted note records through the storage domain parser", () => {
    const parse = domainDefinitionRef.current.tables.notes.parse;
    assert.deepEqual(parse({ sessionId: "s", text: "t", updatedAt: 1 }), {
      sessionId: "s",
      text: "t",
      updatedAt: 1,
    });
    assert.throws(() => parse(null));
    assert.throws(() => parse({ sessionId: "", text: "t", updatedAt: 1 }));
    assert.throws(() => parse({ sessionId: "s", text: 1, updatedAt: 1 }));
    assert.throws(() => parse({ sessionId: "s", text: "t", updatedAt: "now" }));
  });
});

after(() => {
  for (const dispose of disposers) {
    if (typeof dispose === "function") dispose();
  }
});
