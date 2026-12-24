/**
 * dsh-session-notes — browser half.
 *
 * Composer "笔记" chip beside the mode picker; modal with one auto-saved
 * Markdown note per session, formatting toolbar, preview, image paste/pick,
 * and an all-sessions list whose session titles jump back to that session.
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
    const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
    const MOD_LABEL = (() => {
      try {
        const platform = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || "";
        return /mac/i.test(String(platform)) ? "⌘" : "Ctrl";
      } catch (err) {
        return "Ctrl";
      }
    })();

    const STYLE = [
      "[data-dsh-session-notes] .sn-dock{display:inline-flex;align-items:center}",
      "[data-dsh-session-notes] .sn-pill{display:inline-flex;align-items:center;gap:5px;height:28px;padding:0 8px;border:0;border-radius:var(--dsw-radius-sm,7px);background:transparent;font:inherit;font-size:13px;line-height:20px;font-weight:500;white-space:nowrap;cursor:pointer;color:var(--dsw-alias-label-secondary,rgba(0,0,0,.62))}",
      "[data-dsh-session-notes] .sn-pill:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.05));color:var(--dsw-alias-label-primary,#1f2329)}",
      "[data-dsh-session-notes].sn-root{pointer-events:none}",
      "[data-dsh-session-notes] .sn-modal{position:fixed;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;padding:24px;background:var(--dsw-alias-bg-mask-1,rgba(0,0,0,.24));backdrop-filter:var(--dsw-mask-blur,blur(4px));box-sizing:border-box;pointer-events:auto}",
      "[data-dsh-session-notes] .sn-dialog{position:relative;overflow:hidden;display:flex;flex-direction:column;width:min(720px,94vw);height:min(560px,84vh);box-sizing:border-box;padding:20px 22px 16px;border-radius:var(--dsw-radius-panel,14px);border:0;background:var(--dsw-alias-bg-layer-2,var(--dsw-alias-bg-base,#fff));color:var(--dsw-alias-label-primary,#1f2329);box-shadow:var(--dsw-elevation-prominent,0 18px 48px rgba(0,0,0,.22))}",
      "[data-dsh-session-notes] .sn-dialog[data-size=\"full\"]{width:min(1120px,96vw);height:min(860px,90vh)}",
      "[data-dsh-session-notes] .sn-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px}",
      "[data-dsh-session-notes] .sn-head-actions{display:flex;align-items:center;gap:2px;flex:0 0 auto}",
      "[data-dsh-session-notes] .sn-title{margin:0;font-size:18px;font-weight:600;letter-spacing:-.01em}",
      "[data-dsh-session-notes] .sn-sub{margin-top:4px;font-size:12px;color:var(--dsw-alias-label-secondary,rgba(0,0,0,.55))}",
      "[data-dsh-session-notes] .sn-close{appearance:none;display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary,rgba(0,0,0,.55));font-size:20px;line-height:1;padding:0;cursor:pointer}",
      "[data-dsh-session-notes] .sn-close:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.05));color:var(--dsw-alias-label-primary,#1f2329)}",
      "[data-dsh-session-notes] .sn-tabs{display:flex;align-items:center;gap:8px;margin:14px 0 10px}",
      "[data-dsh-session-notes] .sn-seg{display:inline-flex;gap:2px;padding:4px;border-radius:var(--dsw-radius-md,9px);background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.06))}",
      "[data-dsh-session-notes] .sn-tab{appearance:none;border:0;border-radius:var(--dsw-radius-sm,7px);padding:5px 12px;font:inherit;font-size:12.5px;font-weight:500;cursor:pointer;color:var(--dsw-alias-label-secondary,rgba(0,0,0,.6));background:transparent}",
      "[data-dsh-session-notes] .sn-tab[data-active=\"true\"]{background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-primary,#1f2329);font-weight:600;box-shadow:var(--dsw-elevation-soft,0 1px 2px rgba(0,0,0,.1))}",
      "[data-dsh-session-notes] .sn-count{font-size:12px;color:var(--dsw-alias-label-secondary,rgba(0,0,0,.55))}",
      "[data-dsh-session-notes] .sn-body{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;gap:8px}",
      "[data-dsh-session-notes] .sn-toolbar{display:flex;flex-wrap:wrap;gap:4px}",
      "[data-dsh-session-notes] .sn-tool{appearance:none;border:0;border-radius:6px;min-width:28px;height:28px;padding:0 8px;font:inherit;font-size:12.5px;color:var(--dsw-alias-label-secondary,rgba(0,0,0,.6));background:transparent;cursor:pointer}",
      "[data-dsh-session-notes] .sn-tool:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.05));color:var(--dsw-alias-label-primary,#1f2329)}",
      "[data-dsh-session-notes] .sn-textarea{flex:1 1 auto;min-height:0;width:100%;resize:none;box-sizing:border-box;padding:12px 14px;border-radius:var(--dsw-radius-md,10px);border:0.5px solid var(--dsw-alias-border-l3,rgba(0,0,0,.12));outline:none;font:inherit;font-size:13.5px;line-height:1.7;color:var(--dsw-alias-label-primary,#1f2329);background:var(--dsw-alias-bg-layer-1,#fff)}",
      "[data-dsh-session-notes] .sn-textarea::placeholder{color:var(--dsw-alias-label-tertiary,rgba(0,0,0,.35))}",
      "[data-dsh-session-notes] .sn-textarea:focus{border-color:var(--dsw-alias-state-business-primary,#2c6ef2);box-shadow:0 0 0 2px color-mix(in srgb,var(--dsw-alias-state-business-primary,#2c6ef2) 18%,transparent)}",
      "[data-dsh-session-notes] .sn-preview{flex:1 1 auto;min-height:0;overflow:auto;box-sizing:border-box;padding:8px 10px;border-radius:var(--dsw-radius-md,10px);border:0.5px solid var(--dsw-alias-border-l3,rgba(0,0,0,.12));background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-primary,#1f2329);font-size:13.5px;line-height:1.7}",
      "[data-dsh-session-notes] .sn-preview h1,[data-dsh-session-notes] .sn-preview h2,[data-dsh-session-notes] .sn-preview h3,[data-dsh-session-notes] .sn-preview h4{margin:10px 0 6px;line-height:1.35;font-weight:600}",
      "[data-dsh-session-notes] .sn-preview h1{font-size:20px}[data-dsh-session-notes] .sn-preview h2{font-size:17px}[data-dsh-session-notes] .sn-preview h3{font-size:15px}",
      "[data-dsh-session-notes] .sn-preview p{margin:0 0 6px}",
      "[data-dsh-session-notes] .sn-preview ul,[data-dsh-session-notes] .sn-preview ol{margin:0 0 8px;padding-left:20px}",
      "[data-dsh-session-notes] .sn-preview blockquote{margin:0 0 8px;padding:2px 10px;border-left:2px solid var(--dsw-alias-border-l4,rgba(0,0,0,.2));color:var(--dsw-alias-label-secondary,rgba(0,0,0,.62))}",
      "[data-dsh-session-notes] .sn-preview code{padding:1px 4px;border-radius:4px;background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.06));font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px}",
      "[data-dsh-session-notes] .sn-preview pre{margin:0 0 8px;padding:10px 12px;border-radius:8px;background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.06));overflow:auto}",
      "[data-dsh-session-notes] .sn-preview pre code{padding:0;background:transparent;white-space:pre-wrap;word-break:break-word}",
      "[data-dsh-session-notes] .sn-preview img{display:block;max-width:100%;max-height:420px;width:auto;height:auto;margin:6px auto;border-radius:8px;border:0.5px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));cursor:zoom-in}",
      "[data-dsh-session-notes] .sn-preview a{color:var(--dsw-alias-state-business-primary,#2c6ef2)}",
      "[data-dsh-session-notes] .sn-lightbox{position:fixed;inset:0;z-index:2000;display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box;background:rgba(0,0,0,.32)}",
      "[data-dsh-session-notes] .sn-lightbox-panel{width:min(1200px,100%);height:100%;display:flex;flex-direction:column;gap:8px;box-sizing:border-box;padding:12px 14px 14px;border-radius:12px;background:var(--dsw-alias-bg-layer-2,#fff);color:var(--dsw-alias-label-primary,#1f2329);box-shadow:var(--dsw-elevation-prominent,0 18px 48px rgba(0,0,0,.28))}",
      "[data-dsh-session-notes] .sn-lightbox-bar{flex:0 0 auto;display:flex;align-items:center;gap:6px}",
      "[data-dsh-session-notes] .sn-lightbox-title{flex:1 1 auto;min-width:0;font-size:12px;line-height:18px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--dsw-alias-label-secondary,rgba(0,0,0,.62))}",
      "[data-dsh-session-notes] .sn-lightbox-pct{min-width:38px;text-align:center;font-size:12px;color:var(--dsw-alias-label-secondary,rgba(0,0,0,.62))}",
      "[data-dsh-session-notes] .sn-lightbox-hint{flex:0 0 auto;font-size:11.5px;line-height:16px;color:var(--dsw-alias-label-secondary,rgba(0,0,0,.62))}",
      "[data-dsh-session-notes] .sn-lightbox-stage{flex:1 1 auto;min-height:0;display:flex;align-items:center;justify-content:center;overflow:auto;padding:8px;border-radius:8px;background:var(--dsw-alias-bg-layer-1,#fff);border:0.5px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));box-sizing:border-box}",
      "[data-dsh-session-notes] .sn-lightbox-stage[data-zoomed=\"true\"]{display:block}",
      "[data-dsh-session-notes] .sn-lightbox-img{display:block;margin:0 auto;height:auto;border-radius:6px}",
      "[data-dsh-session-notes] .sn-all-summary{display:flex;flex-direction:column;gap:6px;min-width:0}",
      "[data-dsh-session-notes] .sn-all-text{font-size:12px;line-height:1.65;color:var(--dsw-alias-label-secondary,rgba(0,0,0,.62));word-break:break-word}",
      "[data-dsh-session-notes] .sn-all-thumbs{display:flex;align-items:center;gap:6px;flex-wrap:wrap}",
      "[data-dsh-session-notes] .sn-thumb{appearance:none;border:0;padding:0;width:72px;height:48px;border-radius:5px;overflow:hidden;background:var(--dsw-alias-bg-layer-2,#fff);box-shadow:inset 0 0 0 0.5px var(--dsw-alias-border-l2,rgba(0,0,0,.1));cursor:zoom-in;flex:0 0 auto;display:block}",
      "[data-dsh-session-notes] .sn-thumb img{width:100%;height:100%;object-fit:contain;display:block}",
      "[data-dsh-session-notes] .sn-all-count{font-size:12px;color:var(--dsw-alias-label-secondary,rgba(0,0,0,.55))}",
      "[data-dsh-session-notes] .sn-all-preview{flex:0 0 auto;max-height:420px;overflow:auto}",
      "[data-dsh-session-notes] .sn-live-preview{flex:0 0 150px;height:150px;min-height:0}",
      "[data-dsh-session-notes] .sn-foot{display:flex;align-items:center;gap:10px;font-size:11.5px;color:var(--dsw-alias-label-secondary,rgba(0,0,0,.55))}",
      "[data-dsh-session-notes] .sn-btn{appearance:none;border:0.5px solid var(--dsw-alias-border-l2,rgba(0,0,0,.12));border-radius:8px;padding:4px 10px;font:inherit;font-size:12px;font-weight:500;cursor:pointer;color:var(--dsw-alias-label-primary,#1f2329);background:var(--dsw-alias-bg-layer-1,#fff)}",
      "[data-dsh-session-notes] .sn-btn:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.05))}",
      "[data-dsh-session-notes] .sn-list{flex:1 1 auto;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:8px;padding-right:2px}",
      "[data-dsh-session-notes] .sn-card{display:flex;flex-direction:column;gap:6px;padding:10px 12px;border-radius:var(--dsw-radius-md,9px);border:0.5px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));background:var(--dsw-alias-bg-layer-1,#fff)}",
      "[data-dsh-session-notes] .sn-card[data-current=\"true\"]{border-color:color-mix(in srgb,var(--dsw-alias-state-business-primary,#2c6ef2) 35%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-business-primary,#2c6ef2) 5%,var(--dsw-alias-bg-layer-2,#fff))}",
      "[data-dsh-session-notes] .sn-card-head{display:flex;flex-wrap:wrap;align-items:center;gap:8px;font-size:12px;color:var(--dsw-alias-label-secondary,rgba(0,0,0,.55))}",
      "[data-dsh-session-notes] .sn-session-pill{display:inline-flex;align-items:center;gap:5px;appearance:none;border:0;border-radius:999px;padding:3px 9px;font:inherit;font-size:12px;font-weight:500;cursor:pointer;color:var(--dsw-alias-state-business-primary,#2c6ef2);background:color-mix(in srgb,var(--dsw-alias-state-business-primary,#2c6ef2) 12%,transparent)}",
      "[data-dsh-session-notes] .sn-session-pill:hover{background:color-mix(in srgb,var(--dsw-alias-state-business-primary,#2c6ef2) 18%,transparent)}",
      "[data-dsh-session-notes] .sn-note-text{margin:0;white-space:pre-wrap;word-break:break-word;font:inherit;font-size:13px;line-height:1.65;color:var(--dsw-alias-label-primary,#1f2329)}",
      "[data-dsh-session-notes] .sn-empty{padding:24px 4px;font-size:12.5px;line-height:1.7;color:var(--dsw-alias-label-secondary,rgba(0,0,0,.55))}",
      "[data-dsh-session-notes] .sn-error{color:var(--dsw-alias-state-error-primary,#d32029);font-size:12px}",
      "[data-dsh-session-notes] .sn-muted{color:var(--dsw-alias-label-secondary,rgba(0,0,0,.55))}",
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

    const escHtml = (s) =>
      String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

    function safeUrl(url) {
      const raw = String(url || "").trim();
      if (/^https?:\/\//i.test(raw)) return raw;
      if (/^data:image\/(png|jpe?g|gif|webp|svg\+xml);base64,/i.test(raw)) return raw;
      if (/^\/api\/dsh-session-notes\?image=[A-Za-z0-9._%-]+$/i.test(raw)) return raw;
      return "";
    }

    function inlineMarkdown(text) {
      const codes = [];
      let s = escHtml(text);
      s = s.replace(/`([^`]+)`/g, (_, code) => {
        codes.push("<code>" + code + "</code>");
        return "\u0000" + (codes.length - 1) + "\u0000";
      });
      s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (whole, alt, url) => {
        const u = safeUrl(url.replace(/&amp;/g, "&"));
        return u ? '<img alt="' + alt + '" src="' + escHtml(u) + '" />' : escHtml(whole);
      });
      s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (whole, label, url) => {
        const u = safeUrl(url.replace(/&amp;/g, "&"));
        return u ? '<a href="' + escHtml(u) + '" target="_blank" rel="noreferrer">' + label + "</a>" : label;
      });
      s = s
        .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
        .replace(/~~([^~]+)~~/g, "<del>$1</del>")
        .replace(/(^|[^*])\*([^*]+)\*/g, "$1<em>$2</em>");
      return s.replace(/\u0000(\d+)\u0000/g, (_, idx) => codes[Number(idx)] || "");
    }

    function renderMarkdown(source) {
      const lines = String(source || "").replace(/\r\n?/g, "\n").split("\n");
      const out = [];
      let i = 0;
      while (i < lines.length) {
        const line = lines[i];
        if (/^```/.test(line.trim())) {
          const lang = line.trim().slice(3).trim();
          const buf = [];
          i += 1;
          while (i < lines.length && !/^```/.test(lines[i].trim())) {
            buf.push(lines[i]);
            i += 1;
          }
          i += 1;
          out.push("<pre" + (lang ? ' data-lang="' + escHtml(lang) + '"' : "") + "><code>" + escHtml(buf.join("\n")) + "</code></pre>");
          continue;
        }
        const heading = line.match(/^(#{1,6})\s+(.*)$/);
        if (heading) {
          const n = heading[1].length;
          out.push("<h" + n + ">" + inlineMarkdown(heading[2]) + "</h" + n + ">");
          i += 1;
          continue;
        }
        if (/^\s*>\s?/.test(line)) {
          const buf = [];
          while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
            buf.push(lines[i].replace(/^\s*>\s?/, ""));
            i += 1;
          }
          out.push("<blockquote>" + inlineMarkdown(buf.join("\n")).replace(/\n/g, "<br>") + "</blockquote>");
          continue;
        }
        if (/^\s*[-*+]\s+/.test(line)) {
          const buf = [];
          while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
            buf.push(lines[i].replace(/^\s*[-*+]\s+/, ""));
            i += 1;
          }
          out.push("<ul>" + buf.map((x) => "<li>" + inlineMarkdown(x) + "</li>").join("") + "</ul>");
          continue;
        }
        if (/^\s*\d+[.)]\s+/.test(line)) {
          const buf = [];
          while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
            buf.push(lines[i].replace(/^\s*\d+[.)]\s+/, ""));
            i += 1;
          }
          out.push("<ol>" + buf.map((x) => "<li>" + inlineMarkdown(x) + "</li>").join("") + "</ol>");
          continue;
        }
        if (line.trim() === "") {
          i += 1;
          continue;
        }
        const buf = [];
        while (i < lines.length && lines[i].trim() !== "" && !/^(#{1,6}\s|```|\s*>|\s*[-*+]\s|\s*\d+[.)]\s)/.test(lines[i])) {
          buf.push(lines[i]);
          i += 1;
        }
        out.push("<p>" + inlineMarkdown(buf.join("\n")).replace(/\n/g, "<br>") + "</p>");
      }
      return out.join("") || '<p class="sn-muted">（空）</p>';
    }

    function noteSummary(source) {
      const raw = String(source || "")
        .replace(/!\[[^\]]*\]\((?:<[^>]+>|[^)\s]+)\)/g, " ")
        .replace(/```[\s\S]*?```/g, " ")
        .replace(/[#>*_`~-]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
      return raw.length > 140 ? raw.slice(0, 140).trimEnd() + "…" : raw;
    }

    function nextListPrefix(line) {
      const bullet = /^(\s*)([-*+])\s+(.*)$/.exec(line);
      if (bullet) return bullet[3].trim() ? bullet[1] + bullet[2] + " " : "";
      const ordered = /^(\s*)(\d+)([.)、）．])\s*(.*)$/.exec(line);
      if (!ordered || !ordered[4].trim()) return "";
      return ordered[1] + (parseInt(ordered[2], 10) + 1) + ordered[3] + " ";
    }

    function insertedNewlineIndex(prev, next) {
      const a = String(prev || "");
      const b = String(next || "");
      if (b.length !== a.length + 1) return -1;
      let p = 0;
      while (p < a.length && a[p] === b[p]) p++;
      if (b[p] !== "\n" || b.slice(p + 1) !== a.slice(p)) return -1;
      return p;
    }

    function continueListAfterNewline(prev, next) {
      const at = insertedNewlineIndex(prev, next);
      if (at < 0) return null;
      const a = String(prev || "");
      const lineStart = a.lastIndexOf("\n", at - 1) + 1;
      const prefix = nextListPrefix(a.slice(lineStart, at));
      if (!prefix) return null;
      const value = next.slice(0, at + 1) + prefix + next.slice(at + 1);
      return { value, caret: at + 1 + prefix.length };
    }

    function noteImages(source) {
      const out = [];
      const re = /!\[([^\]]*)\]\((?:<([^>]+)>|([^)\s]+))\)/g;
      let m;
      while ((m = re.exec(String(source || ""))) !== null) {
        const src = safeUrl((m[2] || m[3] || "").replace(/&amp;/g, "&"));
        if (src) out.push({ alt: m[1] || "图片", src });
      }
      return out;
    }

    function readImageFile(file) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("读取图片失败"));
        reader.readAsDataURL(file);
      });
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

    function SizeIcon(props) {
      const full = !!(props && props.full);
      return h(
        "svg",
        { width: 16, height: 16, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true" },
        h("path", { d: full ? "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" : "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" })
      );
    }

    function useSessions(ctx) {
      return useSyncExternalStore(
        (notify) => ctx.sessions.list.subscribe(notify),
        () => ctx.sessions.list.getSnapshot()
      );
    }

    function NotesButton(props) {
      const sessionId = props.sessionId || (props.session && props.session.sessionId) || "";
      if (!sessionId) return null;
      return h(
        "div",
        { "data-dsh-session-notes": "" },
        h(
          "div",
          { className: "sn-dock" },
          h(
            "button",
            { type: "button", className: "sn-pill", title: "打开会话笔记", onClick: () => props.open(sessionId) },
            h(NoteIcon, { size: 14 }),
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
      const [preview, setPreview] = useState(false);
      const [livePreview, setLivePreview] = useState(true);
      const [dialogFull, setDialogFull] = useState(false);
      const [lightbox, setLightbox] = useState(null);
      const [expandedAll, setExpandedAll] = useState(() => new Set());
      const sessionSnap = useSessions(ctx);
      const textareaRef = useRef(null);
      const lightboxStageRef = useRef(null);
      const lightboxAnchorRef = useRef(null);
      const fileInputRef = useRef(null);
      const timerRef = useRef(null);
      const seqRef = useRef(0);
      const dirtyRef = useRef(false);
      const latestRef = useRef({ sessionId, text: "" });

      const persist = useCallback(async (id, value) => {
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
      }, []);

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
        if (loading || preview || tab !== "current") return;
        if (textareaRef.current) textareaRef.current.focus();
      }, [loading, preview, tab]);

      useEffect(() => {
        const onKey = (event) => {
          if (event.key !== "Escape") return;
          event.preventDefault();
          if (lightbox) setLightbox(null);
          else onClose();
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
      }, [onClose, lightbox]);

      useEffect(() => {
        const anchor = lightboxAnchorRef.current;
        const stage = lightboxStageRef.current;
        if (!anchor || !stage || !lightbox) return;
        lightboxAnchorRef.current = null;
        const img = stage.querySelector("img");
        if (!img) return;
        const sr = stage.getBoundingClientRect();
        const ir = img.getBoundingClientRect();
        const pointX = ir.left - sr.left + stage.scrollLeft + anchor.nx * ir.width;
        const pointY = ir.top - sr.top + stage.scrollTop + anchor.ny * ir.height;
        stage.scrollLeft = Math.max(0, pointX - anchor.offsetX);
        stage.scrollTop = Math.max(0, pointY - anchor.offsetY);
      }, [lightbox ? lightbox.zoom : null]);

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

      const scheduleSave = (value) => {
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => {
          timerRef.current = null;
          dirtyRef.current = false;
          void persist(sessionId, value);
        }, SAVE_DELAY_MS);
      };

      const changeText = (value, selStart, selEnd) => {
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
        scheduleSave(value);
        if (typeof selStart === "number") {
          const start = selStart;
          const end = typeof selEnd === "number" ? selEnd : start;
          setTimeout(() => {
            const el = textareaRef.current;
            if (!el) return;
            el.focus();
            el.setSelectionRange(start, end);
          }, 0);
        }
      };

      const onChange = (event) => {
        const nextValue = event.target.value;
        const prevValue =
          latestRef.current && latestRef.current.sessionId === sessionId ? String(latestRef.current.text || "") : text;
        const continued = continueListAfterNewline(prevValue, nextValue);
        if (continued) {
          changeText(continued.value, continued.caret, continued.caret);
          return;
        }
        changeText(nextValue);
      };

      const onKeyDown = (event) => {
        if (event.key !== "Enter" || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) return;
        if (event.nativeEvent && event.nativeEvent.isComposing) return;
        const el = event.currentTarget || event.target;
        if (!el) return;
        const start = typeof el.selectionStart === "number" ? el.selectionStart : null;
        const end = typeof el.selectionEnd === "number" ? el.selectionEnd : null;
        if (start === null || end === null || start !== end) return;
        const value = String(el.value || "");
        const lineStart = value.lastIndexOf("\n", start - 1) + 1;
        const prefix = nextListPrefix(value.slice(lineStart, start));
        if (!prefix) return;
        event.preventDefault();
        const caret = start + 1 + prefix.length;
        changeText(value.slice(0, start) + "\n" + prefix + value.slice(end), caret, caret);
      };

      const currentValue = () => {
        const el = textareaRef.current;
        return el ? el.value : text;
      };
      const currentSelection = () => {
        const el = textareaRef.current;
        const value = el ? el.value : text;
        const a = el && typeof el.selectionStart === "number" ? el.selectionStart : value.length;
        const b = el && typeof el.selectionEnd === "number" ? el.selectionEnd : a;
        return [value, a, b];
      };

      const insertSnippet = (snippet) => {
        const [value, a, b] = currentSelection();
        changeText(value.slice(0, a) + snippet + value.slice(b), a + snippet.length, a + snippet.length);
      };

      const wrapSelection = (before, after, placeholder) => {
        const [value, a, b] = currentSelection();
        const picked = value.slice(a, b) || placeholder;
        changeText(value.slice(0, a) + before + picked + after + value.slice(b), a + before.length, a + before.length + picked.length);
      };

      const prefixLines = (prefix) => {
        const [value, a, b] = currentSelection();
        const start = a === 0 ? 0 : value.lastIndexOf("\n", a - 1) + 1;
        const next = value.indexOf("\n", b);
        const end = next >= 0 ? next : value.length;
        const block = value.slice(start, end).split("\n").map((line) => prefix + line).join("\n");
        changeText(value.slice(0, start) + block + value.slice(end), start + block.length, start + block.length);
      };

      const insertImageFiles = async (files) => {
        const list = Array.from(files || []).filter((file) => file && file.type && file.type.indexOf("image/") === 0);
        if (list.length === 0) return;
        try {
          const parts = [];
          for (const file of list) {
            if (file.size > MAX_IMAGE_BYTES) {
              setError("单张图片不能超过 5MB");
              continue;
            }
            const dataUrl = await readImageFile(file);
            const saved = await request(ROUTE, { action: "saveImage", sessionId, dataUrl });
            if (!saved || typeof saved.url !== "string") throw new Error("图片保存失败");
            const name = String(file.name || "图片").replace(/[\[\]]/g, "");
            parts.push("![" + name + "](" + saved.url + ")");
          }
          if (parts.length === 0) return;
          const [value, a, b] = currentSelection();
          const before = a > 0 && value.slice(0, a).slice(-1) !== "\n" ? "\n" : "";
          const snippet = before + parts.join("\n") + "\n";
          changeText(value.slice(0, a) + snippet + value.slice(b), a + snippet.length, a + snippet.length);
        } catch (err) {
          setError(String((err && err.message) || err));
        }
      };

      const onPaste = (event) => {
        const data = event.clipboardData;
        if (!data || !data.items) return;
        const files = [];
        for (const item of Array.from(data.items)) {
          if (item.type && item.type.indexOf("image/") === 0) {
            const file = item.getAsFile();
            if (file) files.push(file);
          }
        }
        if (files.length > 0) {
          event.preventDefault();
          void insertImageFiles(files);
        }
      };

      const onDrop = (event) => {
        const files = event.dataTransfer && event.dataTransfer.files;
        if (files && files.length > 0) {
          event.preventDefault();
          void insertImageFiles(files);
        }
      };

      const switchTab = (next) => {
        if (next === "all") flush();
        setLightbox(null);
        setPreview(false);
        setTab(next);
      };

      const centerLightboxAnchor = () => {
        const stage = lightboxStageRef.current;
        if (!stage) return;
        const img = stage.querySelector("img");
        if (!img) return;
        const ir = img.getBoundingClientRect();
        const sr = stage.getBoundingClientRect();
        const offsetX = stage.clientWidth / 2;
        const offsetY = stage.clientHeight / 2;
        const nx = (sr.left + offsetX - ir.left) / Math.max(1, ir.width);
        const ny = (sr.top + offsetY - ir.top) / Math.max(1, ir.height);
        if (nx >= 0 && nx <= 1 && ny >= 0 && ny <= 1) {
          lightboxAnchorRef.current = { nx, ny, offsetX, offsetY };
        }
      };

      const zoomLightboxTo = (next) => {
        centerLightboxAnchor();
        setLightbox((prev) => (prev ? { ...prev, zoom: Math.min(4, Math.max(0.5, Math.round(next * 1000) / 1000)) } : prev));
      };

      const zoomLightboxBy = (factor) => {
        centerLightboxAnchor();
        setLightbox((prev) =>
          prev ? { ...prev, zoom: Math.min(4, Math.max(0.5, Math.round((prev.zoom || 1) * factor * 1000) / 1000)) } : prev
        );
      };

      const toggleAllExpanded = (id) => {
        setExpandedAll((prev) => {
          const next = new Set(prev);
          if (next.has(id)) next.delete(id);
          else next.add(id);
          return next;
        });
      };

      const onPreviewClick = (event) => {
        const el = event.target;
        if (el && el.tagName === "IMG") {
          const src = el.getAttribute("src") || "";
          if (src) setLightbox({ src, alt: el.getAttribute("alt") || "图片", zoom: 1 });
        }
      };

      const zoomLightboxAt = (factor, clientX, clientY) => {
        const stage = lightboxStageRef.current;
        if (stage && Number.isFinite(clientX) && Number.isFinite(clientY)) {
          const img = stage.querySelector("img");
          if (img) {
            const ir = img.getBoundingClientRect();
            const sr = stage.getBoundingClientRect();
            const nx = (clientX - ir.left) / Math.max(1, ir.width);
            const ny = (clientY - ir.top) / Math.max(1, ir.height);
            if (nx >= 0 && nx <= 1 && ny >= 0 && ny <= 1) {
              lightboxAnchorRef.current = { nx, ny, offsetX: clientX - sr.left, offsetY: clientY - sr.top };
            }
          }
        }
        setLightbox((prev) =>
          prev ? { ...prev, zoom: Math.min(4, Math.max(0.5, Math.round((prev.zoom || 1) * factor * 1000) / 1000)) } : prev
        );
      };

      const all = notes
        .filter((note) => note && typeof note.text === "string" && note.text.trim() !== "")
        .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      const byId = (sessionSnap && sessionSnap.byId) || {};
      const titleFor = (id) => {
        const row = byId[id];
        return (row && (row.displayTitle || row.title)) || id;
      };

      const closeButton = h(
        "button",
        {
          type: "button",
          className: "sn-close",
          "aria-label": "关闭",
          onClick: () => {
            flush();
            onClose();
          },
        },
        "×"
      );

      const sizeButton = h(
        "button",
        {
          type: "button",
          className: "sn-close",
          title: dialogFull ? "还原弹框大小" : "放大弹框",
          "aria-label": dialogFull ? "还原弹框大小" : "放大弹框",
          "aria-pressed": dialogFull ? "true" : "false",
          onClick: () => setDialogFull((value) => !value),
        },
        h(SizeIcon, { full: dialogFull })
      );

      const head = h(
        "div",
        { className: "sn-head" },
        h(
          "div",
          null,
          h("h2", { className: "sn-title" }, "会话笔记"),
          h("div", { className: "sn-sub" }, tab === "all" ? all.length + " 个会话 · 只读总览" : "仅当前会话可见 · 输入即自动保存")
        ),
        h("div", { className: "sn-head-actions" }, sizeButton, closeButton)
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

      const tools = [
        ["B", "加粗", () => wrapSelection("**", "**", "文本")],
        ["I", "斜体", () => wrapSelection("*", "*", "文本")],
        ["S", "删除线", () => wrapSelection("~~", "~~", "文本")],
        ["H", "标题", () => prefixLines("## ")],
        ["•", "列表", () => prefixLines("- ")],
        ["1.", "有序列表", () => prefixLines("1. ")],
        [">", "引用", () => prefixLines("> ")],
        ["<>", "行内代码", () => wrapSelection("`", "`", "代码")],
        ["🔗", "链接", () => wrapSelection("[", "](https://)", "文本")],
        ["🖼", "插入图片", () => { if (fileInputRef.current) fileInputRef.current.click(); }],
      ];

      let body;
      if (tab === "all") {
        body = h(
          "div",
          { className: "sn-list" },
          all.length === 0
            ? h("div", { className: "sn-empty" }, "还没有任何会话的笔记。回到「当前会话」写一条吧。")
            : all.map((note) => {
                const same = note.sessionId === sessionId;
                const expanded = expandedAll.has(note.sessionId);
                const summary = noteSummary(note.text);
                const images = noteImages(note.text);
                const collapsed = h(
                  "div",
                  { className: "sn-all-summary" },
                  h("div", { className: "sn-all-text" }, summary || "（无文字内容）"),
                  images.length > 0
                    ? h(
                        "div",
                        { className: "sn-all-thumbs" },
                        ...images.slice(0, 3).map((img, i) =>
                          h(
                            "button",
                            {
                              key: "thumb-" + i,
                              type: "button",
                              className: "sn-thumb",
                              title: img.alt,
                              onClick: () => setLightbox({ src: img.src, alt: img.alt, zoom: 1 }),
                            },
                            h("img", { src: img.src, alt: img.alt, loading: "lazy", decoding: "async" })
                          )
                        ),
                        h("span", { className: "sn-all-count" }, images.length + " 张图片" + (images.length > 3 ? "（另有 " + (images.length - 3) + " 张）" : ""))
                      )
                    : null
                );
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
                    same ? h("span", null, "当前会话") : null,
                    h("span", { style: { flex: "1 1 auto" } }),
                    h(
                      "button",
                      { type: "button", className: "sn-tool", title: expanded ? "收起全文" : "展开全文", onClick: () => toggleAllExpanded(note.sessionId) },
                      expanded ? "收起" : "展开"
                    )
                  ),
                  expanded
                    ? h("div", {
                        className: "sn-preview sn-all-preview",
                        onClick: onPreviewClick,
                        dangerouslySetInnerHTML: { __html: renderMarkdown(note.text) },
                      })
                    : collapsed
                );
              })
        );
      } else {
        const statusText = loading ? "加载中…" : status === "saving" ? "保存中…" : status === "saved" ? "已保存" : "输入即自动保存";
        const live = !preview && livePreview;
        body = h(
          "div",
          { className: "sn-body" },
          preview
            ? h("div", {
                className: "sn-preview",
                onClick: onPreviewClick,
                dangerouslySetInnerHTML: { __html: renderMarkdown(text) },
              })
            : h("textarea", {
                ref: textareaRef,
                className: "sn-textarea",
                value: text,
                disabled: loading,
                spellCheck: false,
                placeholder: "记下待追问的问题… 输入即自动保存，支持直接粘贴/拖入图片",
                onChange,
                onKeyDown,
                onPaste,
                onDrop,
                onDragOver: (event) => {
                  const types = event.dataTransfer && event.dataTransfer.types;
                  if (types && Array.from(types).indexOf("Files") >= 0) event.preventDefault();
                },
              }),
          !preview && !loading
            ? h(
                "div",
                { className: "sn-toolbar" },
                tools.map(([label, tip, action]) =>
                  h("button", { key: label, type: "button", className: "sn-tool", title: tip, "aria-label": tip, onClick: action }, label)
                ),
                h("input", {
                  ref: fileInputRef,
                  type: "file",
                  accept: "image/*",
                  multiple: true,
                  style: { display: "none" },
                  onChange: (event) => {
                    const files = event.target.files;
                    event.target.value = "";
                    void insertImageFiles(files);
                  },
                })
              )
            : null,
          live
            ? h("div", {
                className: "sn-preview sn-live-preview",
                onClick: onPreviewClick,
                dangerouslySetInnerHTML: { __html: renderMarkdown(text) },
              })
            : null,
          error ? h("div", { className: "sn-error" }, error) : null,
          h(
            "div",
            { className: "sn-foot" },
            h(
              "button",
              {
                type: "button",
                className: "sn-btn",
                onClick: () => {
                  if (preview) {
                    setLightbox(null);
                    setPreview(false);
                    setTimeout(() => {
                      if (textareaRef.current) textareaRef.current.focus();
                    }, 0);
                  } else {
                    flush();
                    setPreview(true);
                  }
                },
              },
              preview ? "返回编辑" : "预览"
            ),
            !preview
              ? h(
                  "button",
                  {
                    type: "button",
                    className: "sn-btn",
                    title: "边编辑边查看 Markdown 渲染效果",
                    "aria-pressed": livePreview ? "true" : "false",
                    onClick: () => setLivePreview((value) => !value),
                  },
                  livePreview ? "实时预览：开" : "实时预览：关"
                )
              : null,
            h("span", null, live ? "实时预览 · " + statusText : statusText)
          )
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
          h(
            "div",
            { className: "sn-dialog", "data-size": dialogFull ? "full" : "normal", role: "dialog", "aria-modal": "true", "aria-label": "会话笔记" },
            head,
            tabs,
            body,
            lightbox
              ? h(
                  "div",
                  {
                    className: "sn-lightbox",
                    onMouseDown: (event) => {
                      if (event.target === event.currentTarget) setLightbox(null);
                    },
                  },
                  h(
                    "div",
                    { className: "sn-lightbox-panel", role: "dialog", "aria-label": "图片预览" },
                    h(
                      "div",
                      { className: "sn-lightbox-bar" },
                      h("div", { className: "sn-lightbox-title" }, lightbox.alt || "图片预览"),
                      h(
                        "button",
                        {
                          type: "button",
                          className: "sn-tool",
                          title: "缩小",
                          "aria-label": "缩小",
                          onClick: () => setLightbox((prev) => (prev ? { ...prev, zoom: Math.max(0.5, Math.round((prev.zoom || 1) / 1.25 * 100) / 100) } : prev)),
                        },
                        "−"
                      ),
                      h("span", { className: "sn-lightbox-pct" }, Math.round((lightbox.zoom || 1) * 100) + "%"),
                      h(
                        "button",
                        {
                          type: "button",
                          className: "sn-tool",
                          title: "放大",
                          "aria-label": "放大",
                          onClick: () => zoomLightboxBy(1.25),
                        },
                        "+"
                      ),
                      h(
                        "button",
                        {
                          type: "button",
                          className: "sn-tool",
                          title: "放大镜：点击放大到 200%，再点还原 100%",
                          "aria-label": "放大镜",
                          onClick: () => zoomLightboxTo((lightbox.zoom || 1) < 2 ? 2 : 1),
                        },
                        "🔍"
                      ),
                      h(
                        "button",
                        {
                          type: "button",
                          className: "sn-tool",
                          title: "适应窗口",
                          "aria-label": "适应窗口",
                          onClick: () => zoomLightboxTo(1),
                        },
                        "适应"
                      ),
                      h("button", { type: "button", className: "sn-tool", title: "关闭图片预览", "aria-label": "关闭图片预览", onClick: () => setLightbox(null) }, "关闭")
                    ),
                    h("div", { className: "sn-lightbox-hint" }, MOD_LABEL + "+右键点击处放大 / " + MOD_LABEL + "+左键缩小 · 🔍 切换 200% · 双指滑动平移"),
                    h(
                      "div",
                      {
                        ref: lightboxStageRef,
                        className: "sn-lightbox-stage",
                        "data-zoomed": (lightbox.zoom || 1) > 1 ? "true" : "false",
                        onClick: (event) => {
                          if (event.metaKey || event.ctrlKey) {
                            event.preventDefault();
                            event.stopPropagation();
                            zoomLightboxAt(1 / 1.5, event.clientX, event.clientY);
                          }
                        },
                        onContextMenu: (event) => {
                          if (event.metaKey || event.ctrlKey) {
                            event.preventDefault();
                            event.stopPropagation();
                            zoomLightboxAt(1.5, event.clientX, event.clientY);
                          }
                        },
                      },
                      h("img", {
                        className: "sn-lightbox-img",
                        src: lightbox.src,
                        alt: lightbox.alt || "图片",
                        style:
                          (lightbox.zoom || 1) === 1
                            ? { maxWidth: "100%", maxHeight: "100%", width: "auto", height: "auto" }
                            : { width: Math.round((lightbox.zoom || 1) * 100) + "%", maxWidth: "none", maxHeight: "none" },
                      })
                    )
                  )
                )
              : null
          )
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

      ctx.slots.inject("conversation.input.left", () =>
        ctx.slots.register(
          { name: "conversation.input.left", id: "dsh-session-notes", order: 10, registrant: "dsh-session-notes" },
          (props) => h(NotesButton, { sessionId: props && (props.sessionId || (props.session && props.session.sessionId)), open })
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
    exports.__internals = {
      safeUrl,
      renderMarkdown,
      noteSummary,
      noteImages,
      nextListPrefix,
      continueListAfterNewline,
      formatTime,
      STYLE,
      SAVE_DELAY_MS,
      MAX_IMAGE_BYTES,
      MOD_LABEL,
    };
    return module.exports;
  },
});
