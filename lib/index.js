/**
 * dsh-session-notes — one auto-saved Markdown note per DSH session.
 *
 * Host half: opens the `dsh-session-notes` storage domain and mounts the
 * authenticated `/api/dsh-session-notes` route used by the browser half.
 */
import { defineDomain, domainTable } from "@deepseek-ai/dsh-storage-domain";

export const name = "dsh-session-notes";
export const inject = ["connection", "storageDomain"];

const DOMAIN_NAME = "dsh_session_notes";
const TABLE_NAME = "notes";
const ROUTE_PATH = "/api/dsh-session-notes";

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

async function handleRequest(request, ready) {
  try {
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
