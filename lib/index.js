/**
 * dsh-session-notes — one auto-saved Markdown note per DSH session.
 *
 * Host half: opens the `dsh-session-notes` storage domain and mounts the
 * authenticated `/api/dsh-session-notes` route used by the browser half.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import os from "node:os";
import path from "node:path";
import { defineDomain, domainTable } from "@deepseek-ai/dsh-storage-domain";

export const name = "dsh-session-notes";
export const inject = ["connection", "storageDomain"];

const DOMAIN_NAME = "dsh_session_notes";
const TABLE_NAME = "notes";
const ROUTE_PATH = "/api/dsh-session-notes";
const IMAGE_DIR = process.env.DSH_SESSION_NOTES_IMAGE_DIR || path.join(os.homedir(), ".dsh", "session-notes-images");
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const IMAGE_NAME = /^(?!.*\.\.)[A-Za-z0-9][A-Za-z0-9._-]*\.(png|jpe?g|gif|webp)$/i;
const IMAGE_MIME = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp" };

const notesDomain = defineDomain({
  name: DOMAIN_NAME,
  version: 1,
  tables: {
    [TABLE_NAME]: domainTable({
      parse(value) {
        if (typeof value !== "object" || value === null || Array.isArray(value)) {
          throw new Error("a session note must be an object");
        }
        if (typeof value.sessionId !== "string" || value.sessionId === "") {
          throw new Error("a session note needs a non-empty sessionId");
        }
        if (typeof value.text !== "string") throw new Error("a session note text must be a string");
        if (typeof value.updatedAt !== "number") throw new Error("a session note needs a numeric updatedAt");
        return { sessionId: value.sessionId, text: value.text, updatedAt: value.updatedAt };
      },
    }),
  },
});

function listNotes(table) {
  return Array.from(table.entries(), ([, value]) => value)
    .filter((note) => note && typeof note.text === "string" && note.text.trim() !== "")
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Cache-Control": "private, no-store", "Content-Type": "application/json; charset=utf-8" },
  });
}

async function saveImage(dataUrl) {
  const match = /^data:(image\/(?:png|jpeg|jpg|gif|webp));base64,([A-Za-z0-9+/=\s]+)$/i.exec(String(dataUrl || ""));
  if (!match) throw Object.assign(new Error("unsupported image data URL"), { status: 400 });
  const mime = match[1].toLowerCase() === "image/jpg" ? "image/jpeg" : match[1].toLowerCase();
  const ext = Object.keys(IMAGE_MIME).find((key) => IMAGE_MIME[key] === mime);
  if (!ext) throw Object.assign(new Error("unsupported image type"), { status: 400 });
  const bytes = Buffer.from(match[2].replace(/\s+/g, ""), "base64");
  if (bytes.length === 0 || bytes.length > MAX_IMAGE_BYTES) {
    throw Object.assign(new Error("image must be between 1 byte and 5MB"), { status: 400 });
  }
  const name = `image-${Date.now().toString(36)}-${randomBytes(4).toString("hex")}.${ext}`;
  await mkdir(IMAGE_DIR, { recursive: true });
  await writeFile(path.join(IMAGE_DIR, name), bytes);
  return { name, url: `${ROUTE_PATH}?image=${encodeURIComponent(name)}` };
}

async function serveImage(name, headOnly) {
  if (!IMAGE_NAME.test(name)) return json(400, { ok: false, error: "invalid image name" });
  try {
    const bytes = await readFile(path.join(IMAGE_DIR, name));
    const ext = name.slice(name.lastIndexOf(".") + 1).toLowerCase();
    return new Response(headOnly ? null : new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": IMAGE_MIME[ext] || "application/octet-stream",
        "Content-Length": String(bytes.length),
        "Cache-Control": "private, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (error && error.code === "ENOENT") return json(404, { ok: false, error: "image not found" });
    throw error;
  }
}

async function handleRequest(request, ready) {
  try {
    const url = new URL(request.url, "http://localhost");
    const imageName = url.searchParams.get("image");
    if ((request.method === "GET" || request.method === "HEAD") && imageName) {
      return await serveImage(imageName, request.method === "HEAD");
    }
    const table = (await ready).table(TABLE_NAME);
    if (request.method === "GET" || request.method === "HEAD") {
      return json(200, { ok: true, notes: listNotes(table) });
    }
    if (request.method !== "POST") return json(405, { ok: false, error: "method not allowed" });

    const raw = await request.text();
    let payload;
    try {
      payload = raw === "" ? {} : JSON.parse(raw);
    } catch (err) {
      return json(400, { ok: false, error: "request body is not valid JSON" });
    }
    if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
      return json(400, { ok: false, error: "request body must be a JSON object" });
    }

    const sessionId = typeof payload.sessionId === "string" ? payload.sessionId.trim() : "";
    if (sessionId === "") return json(400, { ok: false, error: "sessionId is required" });

    if (payload.action === "saveImage") {
      try {
        const saved = await saveImage(payload.dataUrl);
        return json(200, { ok: true, ...saved });
      } catch (error) {
        return json(error && error.status ? error.status : 500, {
          ok: false,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    const text = typeof payload.text === "string" ? payload.text : "";

    if (payload.action === "delete" || text.trim() === "") {
      await table.delete(sessionId);
      return json(200, { ok: true, notes: listNotes(table) });
    }
    const note = { sessionId, text, updatedAt: Date.now() };
    await table.put(sessionId, note);
    return json(200, { ok: true, note, notes: listNotes(table) });
  } catch (error) {
    return json(500, { ok: false, error: error instanceof Error ? error.message : String(error) });
  }
}

export function apply(ctx) {
  const ready = ctx.storageDomain.open(notesDomain);
  ctx.effect(
    () => async () => {
      const domain = await ready.catch(() => undefined);
      if (domain !== undefined) await domain.close().catch(() => {});
    },
    "dsh-session-notes: storage domain"
  );
  ctx.effect(
    () =>
      ctx.connection.fetch.register({
        path: ROUTE_PATH,
        methods: ["GET", "POST"],
        requestBody: "buffered",
        fetch: (request) => handleRequest(request, ready),
      }),
    "dsh-session-notes: route"
  );
}
