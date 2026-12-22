/**
 * dsh-session-notes — browser half.
 *
 * Adds a compact "笔记" button above the composer and a modal with:
 * - 当前会话: one auto-saved textarea for the session
 * - 全部会话: one card per session with its title tag + update time; click title to jump
 */
window.__ModuleLoader__.load({
  id: "dsh-session-notes",
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });

    const React = require("react");
    const h = React.createElement;
    const { useCallback, useEffect, useRef, useState, useSyncExternalStore } = React;

    const ROUTE = "/api/dsh-session-notes";
    const SAVE_DELAY_MS = 400;

    const STYLE = [
      "[data-dsh-session-notes] .sn-dock{display:flex;align-items:center;padding:0 2px 6px}",
      "[data-dsh-session-notes] .sn-pill{display:inline-flex;align-items:center;gap:6px;appearance:none;border:0.5px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));border-radius:999px;padding:5px 11px;font:inherit;font-size:12px;line-height:1.2;cursor:pointer;color:var(--dsw-alias-label-secondary,rgba(0,0,0,.65));background:var(--dsw-alias-bg-layer-1,rgba(255,255,255,.7))}",
      "[data-dsh-session-notes] .sn-pill:hover{color:var(--dsw-alias-label-primary,#1f2329);border-color:var(--dsw-alias-border-l4,rgba(0,0,0,.16))}",
      "[data-dsh-session-notes].sn-root{pointer-events:none}",
      "[data-dsh-session-notes] .sn-modal{position:fixed;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;padding:24px;background:var(--dsw-alias-bg-mask-1,rgba(0,0,0,.24));backdrop-filter:var(--dsw-mask-blur,blur(4px));box-sizing:border-box;pointer-events:auto}",
      "[data-dsh-session-notes] .sn-dialog{display:flex;flex-direction:column;width:min(720px,94vw);height:min(560px,84vh);box-sizing:border-box;padding:20px 22px 16px;border-radius:var(--dsw-radius-panel,14px);border:0;background:var(--dsw-alias-bg-layer-2,var(--dsw-alias-bg-base,#fff));color:var(--dsw-alias-label-primary,#1f2329);box-shadow:var(--dsw-elevation-prominent,0 18px 48px rgba(0,0,0,.22))}",
      "[data-dsh-session-notes] .sn-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px}",
      "[data-dsh-session-notes] .sn-title{margin:0;font-size:18px;font-weight:600;letter-spacing:-.01em}",
      "[data-dsh-session-notes] .sn-sub{margin-top:4px;font-size:12px;color:var(--dsw-alias-label-secondary,rgba(0,0,0,.55))}",
      "[data-dsh-session-notes] .sn-close{appearance:none;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary,rgba(0,0,0,.55));font-size:20px;line-height:1;padding:3px 6px;cursor:pointer}",
      "[data-dsh-session-notes] .sn-close:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.05));color:var(--dsw-alias-label-primary,#1f2329)}",
      "[data-dsh-session-notes] .sn-tabs{display:flex;align-items:center;gap:8px;margin:14px 0 10px}",
      "[data-dsh-session-notes] .sn-seg{display:inline-flex;gap:2px;padding:4px;border-radius:var(--dsw-radius-md,9px);background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.06))}",
      "[data-dsh-session-notes] .sn-tab{appearance:none;border:0;border-radius:var(--dsw-radius-sm,7px);padding:5px 12px;font:inherit;font-size:12.5px;font-weight:500;cursor:pointer;color:var(--dsw-alias-label-secondary,rgba(0,0,0,.6));background:transparent}",
      "[data-dsh-session-notes] .sn-tab[data-active=\"true\"]{background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-primary,#1f2329);font-weight:600;box-shadow:var(--dsw-elevation-soft,0 1px 2px rgba(0,0,0,.1))}",
      "[data-dsh-session-notes] .sn-count{font-size:12px;color:var(--dsw-alias-label-secondary,rgba(0,0,0,.55))}",
      "[data-dsh-session-notes] .sn-body{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;gap:10px}",
      "[data-dsh-session-notes] .sn-textarea{flex:1 1 auto;min-height:0;width:100%;resize:none;box-sizing:border-box;padding:12px 14px;border-radius:var(--dsw-radius-md,10px);border:0.5px solid var(--dsw-alias-border-l3,rgba(0,0,0,.12));outline:none;font:inherit;font-size:13.5px;line-height:1.7;color:var(--dsw-alias-label-primary,#1f2329);background:var(--dsw-alias-bg-layer-1,#fff)}",
      "[data-dsh-session-notes] .sn-textarea::placeholder{color:var(--dsw-alias-label-tertiary,rgba(0,0,0,.35))}",
      "[data-dsh-session-notes] .sn-textarea:focus{border-color:var(--dsw-alias-state-business-primary,#2c6ef2);box-shadow:0 0 0 2px color-mix(in srgb,var(--dsw-alias-state-business-primary,#2c6ef2) 18%,transparent)}",
      "[data-dsh-session-notes] .sn-foot{display:flex;align-items:center;gap:10px;font-size:11.5px;color:var(--dsw-alias-label-secondary,rgba(0,0,0,.55))}",
      "[data-dsh-session-notes] .sn-list{flex:1 1 auto;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:8px;padding-right:2px}",
      "[data-dsh-session-notes] .sn-card{display:flex;flex-direction:column;gap:6px;padding:10px 12px;border-radius:var(--dsw-radius-md,9px);border:0.5px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));background:var(--dsw-alias-bg-layer-1,#fff)}",
      "[data-dsh-session-notes] .sn-card[data-current=\"true\"]{border-color:color-mix(in srgb,var(--dsw-alias-state-business-primary,#2c6ef2) 35%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-business-primary,#2c6ef2) 5%,var(--dsw-alias-bg-layer-2,#fff))}",
      "[data-dsh-session-notes] .sn-card-head{display:flex;flex-wrap:wrap;align-items:center;gap:8px;font-size:12px;color:var(--dsw-alias-label-secondary,rgba(0,0,0,.55))}",
      "[data-dsh-session-notes] .sn-session-pill{display:inline-flex;align-items:center;gap:5px;appearance:none;border:0;border-radius:999px;padding:3px 9px;font:inherit;font-size:12px;font-weight:500;cursor:pointer;color:var(--dsw-alias-state-business-primary,#2c6ef2);background:color-mix(in srgb,var(--dsw-alias-state-business-primary,#2c6ef2) 12%,transparent)}",
      "[data-dsh-session-notes] .sn-session-pill:hover{background:color-mix(in srgb,var(--dsw-alias-state-business-primary,#2c6ef2) 18%,transparent)}",
      "[data-dsh-session-notes] .sn-note-text{margin:0;white-space:pre-wrap;word-break:break-word;font:inherit;font-size:13px;line-height:1.65;color:var(--dsw-alias-label-primary,#1f2329)}",
      "[data-dsh-session-notes] .sn-empty{padding:24px 4px;font-size:12.5px;line-height:1.7;color:var(--dsw-alias-label-secondary,rgba(0,0,0,.55))}",
      "[data-dsh-session-notes] .sn-error{color:var(--dsw-alias-state-error-primary,#d32029);font-size:12px}",
      "[data-dsh-session-notes] .sn-ok{color:var(--dsw-alias-state-success-primary,#128a3a)}",
    ].join("\n");

    function installStyle() {
      if (typeof document === "undefined") return () => {};
      const id = "dsh-session-notes/style.css";
      if (document.querySelector('style[data-plugin-css="' + id + '"]') !== null) return () => {};
      const tag = document.createElement("style");
      tag.dataset.plugin = "dsh-session-notes";
      tag.dataset.pluginCss = id;
      tag.textContent = STYLE;
      document.head.appendChild(tag);
      return () => {
        if (tag.parentNode !== null) tag.parentNode.removeChild(tag);
      };
    }

    function createStore(initial) {
      let state = initial;
      const listeners = new Set();
      return {
        getSnapshot: () => state,
        subscribe: (listener) => {
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
        set: (patch) => {
          state = Object.assign({}, state, patch);
          for (const listener of Array.from(listeners)) listener();
        },
      };
    }

    async function request(path, payload) {
      const init =
        payload === undefined
          ? { method: "GET", headers: { accept: "application/json" }, cache: "no-store", credentials: "same-origin" }
          : {
              method: "POST",
              headers: { "content-type": "application/json", accept: "application/json" },
              body: JSON.stringify(payload),
              cache: "no-store",
              credentials: "same-origin",
            };
      const response = await fetch(path, init);
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        const detail = body && typeof body.error === "string" ? body.error : "";
        throw new Error(detail || "HTTP " + response.status);
      }
      return body || {};
    }

    function formatTime(ms) {
      const n = typeof ms === "number" ? ms : Number(ms);
      if (!Number.isFinite(n) || n <= 0) return "";
      const d = new Date(n);
      const p = (x) => String(x).padStart(2, "0");
      return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + " " + p(d.getHours()) + ":" + p(d.getMinutes());
    }

    function openSession(ctx, sessionId) {
      if (!sessionId) return false;
      try {
        const workspace = typeof ctx.get === "function" ? ctx.get("uiWorkspace") : ctx.uiWorkspace;
        if (workspace && typeof workspace.openSession === "function") {
          workspace.openSession(sessionId);
          return true;
        }
        if (ctx.sessions && typeof ctx.sessions.open === "function") {
          ctx.sessions.open(sessionId);
          return true;
        }
      } catch (error) {
        console.warn("[dsh-session-notes] open session failed", error);
      }
      return false;
    }

    function NoteIcon(props) {
      const size = props && props.size ? props.size : 14;
      return h(
        "svg",
        { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true" },
        h("path", { d: "M6 3h9l4 4v14H6z" }),
        h("path", { d: "M15 3v4h4" }),
        h("path", { d: "M9 12h7M9 16h5" })
      );
    }

    function useSessions(ctx) {
      return useSyncExternalStore(
        (notify) => ctx.sessions.list.subscribe(notify),
        () => ctx.sessions.list.getSnapshot()
      );
    }

    function NotesButton(props) {
      if (!props.sessionId) return null;
      return h(
        "div",
        { "data-dsh-session-notes": "" },
        h(
          "div",
          { className: "sn-dock" },
          h(
            "button",
            { type: "button", className: "sn-pill", title: "打开会话笔记", onClick: () => props.open(props.sessionId) },
            h(NoteIcon, { size: 13 }),
            h("span", null, "笔记")
          )
        )
      );
    }

    function NotesModal({ ctx, sessionId, onClose }) {
      const [notes, setNotes] = useState([]);
      const [loading, setLoading] = useState(true);
      const [error, setError] = useState("");
      const [tab, setTab] = useState("current");
      const [text, setText] = useState("");
      const [status, setStatus] = useState("");
      const sessionSnap = useSessions(ctx);
      const textareaRef = useRef(null);
      const timerRef = useRef(null);
      const seqRef = useRef(0);
      const dirtyRef = useRef(false);
      const latestRef = useRef({ sessionId, text: "" });

      const persist = useCallback(
        async (id, value) => {
          if (!id) return;
          const seq = ++seqRef.current;
          setStatus("saving");
          try {
            const body = await request(ROUTE, { action: "save", sessionId: id, text: value });
            if (seq !== seqRef.current) return;
            if (Array.isArray(body.notes)) setNotes(body.notes);
            setStatus("saved");
            setError("");
          } catch (err) {
            if (seq !== seqRef.current) return;
            setStatus("");
            setError(String((err && err.message) || err));
          }
        },
        []
      );

      useEffect(() => {
        let alive = true;
        request(ROUTE)
          .then((body) => {
            if (!alive) return;
            const list = Array.isArray(body.notes) ? body.notes : [];
            setNotes(list);
            const current = list.find((note) => note && note.sessionId === sessionId);
            const initial = current ? current.text : "";
            setText(initial);
            latestRef.current = { sessionId, text: initial };
            dirtyRef.current = false;
            setLoading(false);
          })
          .catch((err) => {
            if (!alive) return;
            setError(String((err && err.message) || err));
            setLoading(false);
          });
        return () => {
          alive = false;
        };
      }, [sessionId]);

      useEffect(() => {
        if (loading) return;
        if (textareaRef.current) textareaRef.current.focus();
      }, [loading, tab]);

      useEffect(() => {
        const onKey = (event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            onClose();
          }
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
      }, [onClose]);

      useEffect(
        () => () => {
          if (timerRef.current) clearTimeout(timerRef.current);
          if (dirtyRef.current) {
            dirtyRef.current = false;
            const latest = latestRef.current;
            void request(ROUTE, { action: "save", sessionId: latest.sessionId, text: latest.text }).catch(() => {});
          }
        },
        []
      );

      const flush = () => {
        if (timerRef.current) {
          clearTimeout(timerRef.current);
          timerRef.current = null;
        }
        if (!dirtyRef.current) return;
        dirtyRef.current = false;
        void persist(latestRef.current.sessionId, latestRef.current.text);
      };

      const onChange = (event) => {
        const value = event.target.value;
        setText(value);
        latestRef.current = { sessionId, text: value };
        dirtyRef.current = true;
        setError("");
        setStatus("");
        setNotes((prev) => {
          const rest = prev.filter((note) => note && note.sessionId !== sessionId);
          if (value.trim() === "") return rest;
          return [{ sessionId, text: value, updatedAt: Date.now() }].concat(rest);
        });
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => {
          timerRef.current = null;
          dirtyRef.current = false;
          void persist(sessionId, value);
        }, SAVE_DELAY_MS);
      };

      const switchTab = (next) => {
        if (next === "all") flush();
        setTab(next);
      };

      const all = notes
        .filter((note) => note && typeof note.text === "string" && note.text.trim() !== "")
        .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      const byId = (sessionSnap && sessionSnap.byId) || {};
      const titleFor = (id) => {
        const row = byId[id];
        return (row && (row.displayTitle || row.title)) || id;
      };

      const closeButton = h("button", { type: "button", className: "sn-close", "aria-label": "关闭", onClick: () => { flush(); onClose(); } }, "×");

      const head = h(
        "div",
        { className: "sn-head" },
        h(
          "div",
          null,
          h("h2", { className: "sn-title" }, "会话笔记"),
          h("div", { className: "sn-sub" }, tab === "all" ? `${all.length} 个会话 · 只读总览` : "仅当前会话可见 · 输入即自动保存")
        ),
        closeButton
      );

      const tabs = h(
        "div",
        { className: "sn-tabs" },
        h(
          "div",
          { className: "sn-seg", role: "tablist" },
          h("button", { type: "button", role: "tab", className: "sn-tab", "data-active": tab === "current" ? "true" : "false", onClick: () => switchTab("current") }, "当前会话"),
          h("button", { type: "button", role: "tab", className: "sn-tab", "data-active": tab === "all" ? "true" : "false", onClick: () => switchTab("all") }, "全部会话")
        ),
        h("span", { className: "sn-count" }, tab === "all" ? "点会话标题跳转" : status === "saving" ? "保存中…" : status === "saved" ? "已保存" : "自动保存")
      );

      let body;
      if (tab === "all") {
        body = h(
          "div",
          { className: "sn-list" },
          all.length === 0
            ? h("div", { className: "sn-empty" }, "还没有任何会话的笔记。回到「当前会话」写一条吧。")
            : all.map((note) => {
                const same = note.sessionId === sessionId;
                return h(
                  "div",
                  { key: note.sessionId, className: "sn-card", "data-current": same ? "true" : undefined },
                  h(
                    "div",
                    { className: "sn-card-head" },
                    h(
                      "button",
                      {
                        type: "button",
                        className: "sn-session-pill",
                        title: "打开对应会话",
                        onClick: () => {
                          flush();
                          if (openSession(ctx, note.sessionId)) onClose();
                          else setError("无法打开该会话");
                        },
                      },
                      h(NoteIcon, { size: 12 }),
                      h("span", null, titleFor(note.sessionId))
                    ),
                    h("span", null, formatTime(note.updatedAt)),
                    same ? h("span", null, "当前会话") : null
                  ),
                  h("pre", { className: "sn-note-text" }, note.text)
                );
              })
        );
      } else {
        body = h(
          "div",
          { className: "sn-body" },
          h("textarea", {
            ref: textareaRef,
            className: "sn-textarea",
            value: text,
            disabled: loading,
            spellCheck: false,
            placeholder: "记下待追问的问题… 输入即自动保存",
            onChange,
          }),
          error ? h("div", { className: "sn-error" }, error) : null,
          h("div", { className: "sn-foot" }, h("span", null, loading ? "加载中…" : status === "saving" ? "保存中…" : status === "saved" ? "已保存" : "输入即自动保存"))
        );
      }

      return h(
        "div",
        { className: "sn-root", "data-dsh-session-notes": "" },
        h(
          "div",
          {
            className: "sn-modal",
            onMouseDown: (event) => {
              if (event.target === event.currentTarget) {
                flush();
                onClose();
              }
            },
          },
          h("div", { className: "sn-dialog", role: "dialog", "aria-modal": "true", "aria-label": "会话笔记" }, head, tabs, body)
        )
      );
    }

    function NotesOverlay({ ctx, store }) {
      const state = useSyncExternalStore(store.subscribe, store.getSnapshot);
      if (!state.open || !state.sessionId) return null;
      return h(NotesModal, {
        ctx,
        sessionId: state.sessionId,
        onClose: () => store.set({ open: false }),
      });
    }

    function apply(ctx) {
      const disposeStyle = installStyle();
      ctx.effect(() => () => disposeStyle(), "dsh-session-notes: styles");
      const store = createStore({ open: false, sessionId: "" });
      const open = (sessionId) => store.set({ open: true, sessionId });

      ctx.slots.inject("conversation.input.dock", () =>
        ctx.slots.register(
          { name: "conversation.input.dock", id: "dsh-session-notes", order: 20, registrant: "dsh-session-notes" },
          (props) => h(NotesButton, { sessionId: props && props.session && props.session.sessionId, open })
        )
      );

      ctx.slots.inject("shell.overlay", () =>
        ctx.slots.register(
          { name: "shell.overlay", id: "dsh-session-notes", order: 20, registrant: "dsh-session-notes" },
          () => h(NotesOverlay, { ctx, store })
        )
      );
    }

    exports.apply = apply;
    exports.inject = ["slots", "sessions"];
    return module.exports;
  },
});
