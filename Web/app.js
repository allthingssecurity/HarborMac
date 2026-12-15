import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";
import { marked } from "marked";
import purify from "dompurify";
import hljs from "highlight.js/lib/common";
import {
  createElement,
  Sailboat,
  SquarePen,
  Search,
  LayoutGrid,
  Clock3,
  Blocks,
  Folder,
  FolderPlus,
  FolderOpen,
  Settings,
  PanelLeft,
  TerminalSquare,
  GitBranch,
  NotebookPen,
  Ellipsis,
  Pin,
  Archive,
  Copy,
  ArrowUp,
  ChevronDown,
  Plus,
  X,
  File,
  BookOpen,
  ScanSearch,
  Wrench,
  Square,
  Paperclip,
  RefreshCw,
  Command,
  ShieldCheck,
  CornerDownLeft,
  Play,
  GitFork,
  Download,
  MessageSquare,
  Check,
  ArrowLeft,
  Save,
  Trash2,
  ChevronsRight,
  Send,
  Info,
  FileCode,
  Timer,
  GitCommitHorizontal,
  ListChecks,
  Star,
  Layers,
  Pause,
} from "lucide";
const glyph = {
  Sailboat,
  SquarePen,
  Search,
  LayoutGrid,
  Clock3,
  Blocks,
  Folder,
  FolderPlus,
  FolderOpen,
  Settings,
  PanelLeft,
  TerminalSquare,
  GitBranch,
  NotebookPen,
  Ellipsis,
  Pin,
  Archive,
  Copy,
  ArrowUp,
  ChevronDown,
  Plus,
  X,
  File,
  BookOpen,
  ScanSearch,
  Wrench,
  Square,
  Paperclip,
  RefreshCw,
  Command,
  ShieldCheck,
  CornerDownLeft,
  Play,
  GitFork,
  Download,
  MessageSquare,
  Check,
  ArrowLeft,
  Save,
  Trash2,
  ChevronsRight,
  Send,
  Info,
  FileCode,
  Timer,
  GitCommitHorizontal,
  ListChecks,
  Star,
  Layers,
  Pause,
};
const $ = (s) => document.querySelector(s),
  el = (id) => document.getElementById(id),
  html = (id, value) => (el(id).innerHTML = value);
const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const icon = (name, size = 16) =>
  name
    ? createElement(glyph[name], {
        width: size,
        height: size,
        "stroke-width": 1.8,
      }).outerHTML
    : "";
const button = (
  action,
  img,
  label = "",
  val = "",
  cls = "",
  tip = "",
  tail = "",
) =>
  `<button data-act="${action}" data-val="${esc(val)}" class="${cls} ${label ? "" : "icon"}" title="${esc(tip || label)}" aria-label="${esc(tip || label || action)}">${icon(img)}${label ? `<span class="clip">${esc(label)}</span>` : ""}${tail}</button>`;
const btn = (id, img, tip) => button(id, img, "", "", "", tip);
const select = (id, options, value, title) =>
  `<select title="${title}" aria-label="${title}" id="${id}">${options.map(([v, l]) => `<option value="${esc(v)}" ${v === value ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
const base = (p) => p?.split("/").filter(Boolean).pop() || "Mac";
const label = (t) =>
  (t?.name || t?.preview || "New thread").replace(/\s+/g, " ").slice(0, 90);
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
const host = (cmd, a = {}) =>
  window.webkit.messageHandlers.host.postMessage({ cmd, a });
const pending = new Map(),
  sessions = new Map(),
  shells = new Map(),
  asks = [];
const comparisons = [];
let seq = 1,
  env,
  state,
  connected = false,
  account,
  models = [],
  threads = [],
  current,
  cwd,
  activePanel = "",
  editor,
  skillList = [],
  toastTimer,
  listSeq = 0,
  cursor,
  archived = false,
  showProject = false;
const send = (o) => host("rpc", o);
function rpc(method, params = {}) {
  const id = seq++;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(Error(method + " timed out"));
    }, 60000);
    pending.set(id, (o) => {
      clearTimeout(timer);
      o.error ? reject(Error(o.error.message)) : resolve(o.result);
    });
    send({ id, method, params }).catch((e) => {
      clearTimeout(timer);
      pending.delete(id);
      reject(e);
    });
  });
}
function toast(t) {
  const node = el("toast");
  node.textContent = t;
  node.hidden = false;
  clearTimeout(toastTimer);
  if ($("dialog").open) el("dialog").append(node);
  else document.body.append(node);
  toastTimer = setTimeout(() => {
    node.hidden = true;
    document.body.append(node);
  }, 4500);
}
function fail(e) {
  toast(e?.message || String(e));
  if (env?.testing)
    host("test", { text: "ERROR " + String(e) + " " + e?.stack });
}
window.onunhandledrejection = (e) => fail(e.reason);
window.onerror = (msg, src, line, col, error) => {
  if (env?.testing || !env)
    host("test", { text: msg + " " + line + ":" + col + " " + error?.stack });
  else toast(msg);
};
function persist() {
  return host("persist", state);
}
function modal(title, body) {
  document.body.append(el("toast"));
  html(
    "dialog",
    `<div class="row"><h2 class="grow">${esc(title)}</h2>${btn("close", "X", "Close")}</div>${body}`,
  );
  if (!$("dialog").open) $("dialog").showModal();
  $("#dialog input, #dialog textarea")?.focus();
}
function close() {
  document.body.append(el("toast"));
  $("dialog").close();
}
function form(title, action, key = "", value = "", description = "") {
  modal(
    title,
    `<p class="muted">${esc(description)}</p><input id="field" value="${esc(value)}">${button(action, "Check", "Continue", key, "primary")}`,
  );
}
function appearance() {
  document.documentElement.classList.toggle(
    "dark",
    state.theme === "dark" ||
      (state.theme === "system" &&
        matchMedia("(prefers-color-scheme: dark)").matches),
  );
}
function session(t = {}) {
  return {
    ...t,
    items: new Map(),
    attachments: [],
    draft: "",
    plan: [],
    loaded: false,
    busy: false,
    turn: null,
    cwd: t.cwd || cwd,
  };
}
function hydrate(s, t) {
  s.items.clear();
  if (s === current) el("feed")._s = null;
  for (const turn of t.turns || [])
    for (const i of turn.items || []) s.items.set(i.id, i);
  Object.assign(s, {
    id: t.id,
    cwd: t.cwd,
    name: t.name,
    preview: t.preview,
    loaded: true,
  });
  sessions.set(t.id, s);
}
const settings = (dir, ro = false) => ({
  cwd: dir,
  model: state.model || undefined,
  approvalPolicy: ro ? "never" : "on-request",
  sandbox: ro ? "read-only" : state.mode,
});
const policy = (ro) =>
  ro || state.mode === "read-only"
    ? { type: "readOnly", networkAccess: false }
    : {
        type: "workspaceWrite",
        writableRoots: [],
        networkAccess: false,
        excludeTmpdirEnvVar: false,
        excludeSlashTmp: false,
      };
async function connect(s) {
  if (s.resumed) return;
  if (s.connecting) return s.connecting;
  s.connecting = (async () => {
    const opts = settings(s.cwd, s.auto);
    if (s.runModel) opts.model = s.runModel;
    const r = await (s.id
      ? rpc("thread/resume", { threadId: s.id, ...opts })
      : rpc("thread/start", { ...opts, ephemeral: env.testing }));
    const preview = s.preview;
    hydrate(s, r.thread);
    s.preview ||= preview;
    if (s.runModel) s.name = s.runModel + " · " + preview;
    s.resumed = true;
    if (!s.auto || !current.id) sidebar();
  })();
  try {
    await s.connecting;
  } finally {
    s.connecting = null;
  }
}
async function submit(s = current, review = false) {
  const text = s.draft.trim(),
    attachments = s.attachments.slice();
  if (s.loading) throw Error("Wait for the conversation to finish loading.");
  if (!review && !text && !attachments.length) return;
  if (!connected)
    throw Error("The app server is offline. Reopen Harbor to reconnect.");
  if (s.sending || (s.busy && !s.turn)) throw Error("Still starting the task.");
  const input = [
    {
      type: "text",
      text:
        text +
        attachments
          .filter((f) => f.type === "file")
          .map((f) => "\nReferenced file: " + f.path)
          .join(""),
      text_elements: [],
    },
    ...attachments.filter((f) => f.type !== "file"),
  ];
  const steer = s.busy,
    options = settings(s.cwd, s.auto),
    effort = state.effort;
  s.sending = true;
  if (!steer) {
    s.busy = true;
    s.error = "";
    s.plan = [];
    s.preview ||= text;
    s.started = Date.now();
  }
  if (s === current) {
    showChat();
    controls();
    draw(true);
  }
  busy();
  try {
    await connect(s);
    const threadId = s.id;
    threads = [s, ...threads.filter((t) => t.id !== s.id)];
    if (steer)
      await rpc("turn/steer", { threadId, expectedTurnId: s.turn, input });
    else {
      const r = await (review
        ? rpc("review/start", {
            threadId,
            target: { type: "uncommittedChanges" },
          })
        : rpc("turn/start", {
            threadId,
            input,
            model: s.runModel || options.model,
            effort: s.runModel ? undefined : effort || undefined,
            approvalPolicy: options.approvalPolicy,
            sandboxPolicy: policy(options.sandbox === "read-only"),
          }));
      if (s.busy) s.turn = r.turn.id;
    }
    if (!review && s.draft.trim() === text) {
      s.draft = "";
      s.attachments = [];
      if (s === current) {
        el("prompt").value = "";
        adjust();
      }
    }
  } catch (e) {
    if (!steer) {
      s.busy = false;
      s.error = e.message;
    }
    throw e;
  } finally {
    s.sending = false;
    busy();
    sidebar();
    if (s === current) {
      showChat();
      controls();
      draw(true);
    }
  }
}
function busy() {
  const n = new Set([...sessions.values(), current].filter((s) => s?.busy))
    .size;
  host("busy", { busy: Boolean(n || editor?.dirty) });
  host("badge", { text: asks.length ? "!" : n ? String(n) : "" });
}
function receive(o) {
  if (o.event === "action") {
    act(o.name).catch(fail);
    return;
  }
  if (o.event === "shell") {
    const sh = shells.get(o.cwd);
    if (!sh) return;
    if (o.data) {
      sh.term.write(Uint8Array.from(atob(o.data), (c) => c.charCodeAt(0)));
    } else {
      sh.term.writeln("\r\n[Session ended]");
      sh.ended = true;
    }
    return;
  }
  if (o.event === "disconnect") {
    connected = false;
    for (const s of sessions.values())
      if (s.busy) {
        s.busy = false;
        s.error = "App server disconnected.";
      }
    for (const cb of pending.values())
      cb({ error: { message: "Disconnected" } });
    pending.clear();
    busy();
    sidebar();
    draw();
    toast("App server disconnected. Reopen Harbor.");
    return;
  }
  if (o.id != null) {
    if (!o.method) {
      pending.get(o.id)?.(o);
      pending.delete(o.id);
      return;
    }
    if (
      [
        "item/commandExecution/requestApproval",
        "item/fileChange/requestApproval",
        "item/permissions/requestApproval",
        "item/tool/requestUserInput",
      ].includes(o.method)
    ) {
      asks.push(o);
      busy();
      sidebar();
      if (!$("dialog").open) approval();
    } else
      send({
        id: o.id,
        error: { code: -32601, message: "Request unsupported in Harbor" },
      });
    return;
  }
  const m = o.method,
    p = o.params || {},
    s = sessions.get(p.threadId);
  if (m === "account/login/completed") {
    loadAccount();
    return;
  }
  if (m === "serverRequest/resolved") {
    dropAsk(p.requestId);
    return;
  }
  if (!s) return;
  switch (m) {
    case "thread/goal/updated":
      s.goal = p.goal;
      break;
    case "thread/goal/cleared":
      s.goal = null;
      break;
    case "turn/started":
      s.busy = true;
      s.turn = p.turn.id;
      break;
    case "turn/completed":
      s.turn = null;
      s.busy = false;
      s.error =
        p.turn.error?.message ||
        (p.turn.status === "interrupted" ? "Task stopped." : "");
      s.plan = [];
      s.finished = Date.now();
      if (s !== current) {
        s.unread = true;
        toast("Finished · " + label(s));
      }
      if (s === current && activePanel === "changes") panel("changes");
      break;
    case "turn/diff/updated":
      s.diff = p.diff;
      return;
    case "thread/tokenUsage/updated":
      s.tokens = p.tokenUsage?.total?.totalTokens;
      break;
    case "turn/plan/updated":
      s.plan = p.plan || [];
      break;
    case "item/started":
    case "item/completed":
      s.items.set(p.item.id, p.item);
      if (s === current) queueDraw();
      if (el("pair")) renderPair();
      return;
    case "item/agentMessage/delta":
    case "item/commandExecution/outputDelta":
    case "item/plan/delta": {
      const item = s.items.get(p.itemId) || {
        id: p.itemId,
        type: "agentMessage",
      };
      const key = m.includes("commandExecution") ? "aggregatedOutput" : "text";
      item[key] = (item[key] || "") + p.delta;
      s.items.set(p.itemId, item);
      if (s === current) queueDraw();
      if (el("pair")) renderPair();
      return;
    }
    case "error":
      if (!p.willRetry) s.error = p.error?.message;
      break;
    default:
      return;
  }
  busy();
  sidebar();
  if (s === current) {
    showChat();
    controls();
    draw();
  }
  if (el("board") && $("dialog").open) board();
  if (el("pair")) renderPair();
}
window.receive = receive;
function approval() {
  const o = asks[0];
  if (!o) return;
  const p = o.params,
    q = p.questions,
    s = sessions.get(p.threadId),
    i = s?.items.get(p.itemId);
  let body = `<p>${esc(label(s))}</p><small>${esc(p.cwd || s?.cwd)}</small>`;
  if (q)
    body += q
      .map(
        (v, j) =>
          `<h3>${esc(v.header)}</h3>${esc(v.question)}${(v.options || []).map((opt) => button("answer", null, opt.label, j, "full", opt.description)).join("")}<input id="answer${j}" type="${v.isSecret ? "password" : "text"}">`,
      )
      .join("");
  else
    body += `<p>${esc(p.reason)}</p><pre>${esc(JSON.stringify({ command: p.command, permissions: p.permissions, changes: i?.changes, grantRoot: p.grantRoot, network: p.networkApprovalContext, kind: p.kind }, null, 2))}</pre>`;
  modal(
    q ? "Input needed" : o.method.split("/")[1] + " approval",
    body +
      `<div class="row">${button("decline", "X", "Decline")}${button("accept", "Check", q ? "Submit" : p.permissions ? "Allow for turn" : "Allow once", "", "primary")}</div>`,
  );
}
function dropAsk(id) {
  const idx = asks.findIndex((o) => o.id === id);
  if (idx < 0) return;
  asks.splice(idx, 1);
  if (idx === 0 && $('#dialog [data-act="accept"]')) {
    close();
    approval();
  }
  busy();
  sidebar();
}
function decide(ok) {
  const o = asks[0],
    p = o.params;
  let result = { decision: ok ? "accept" : "decline" };
  if (p.questions)
    result = {
      answers: Object.fromEntries(
        p.questions.map((q, j) => [
          q.id,
          { answers: ok ? [el("answer" + j).value] : [] },
        ]),
      ),
    };
  if (o.method.includes("permissions"))
    result = { permissions: ok ? p.permissions : {}, scope: "turn" };
  send({ id: o.id, result });
  dropAsk(o.id);
}
function markdown(text) {
  const raw = marked.parse(text || "", { gfm: true });
  const root = purify.sanitize(raw, {
    RETURN_DOM_FRAGMENT: true,
    ALLOWED_TAGS: [
      "p",
      "a",
      "ul",
      "ol",
      "li",
      "strong",
      "em",
      "code",
      "pre",
      "h1",
      "h2",
      "h3",
      "h4",
      "table",
      "thead",
      "th",
      "td",
      "tbody",
      "tr",
      "blockquote",
      "del",
      "hr",
      "br",
    ],
    ALLOWED_ATTR: ["href", "class"],
    ALLOW_DATA_ATTR: false,
  });
  root.querySelectorAll("pre code").forEach((c) => {
    const lang = c.className.split("language-")[1];
    if (lang && hljs.getLanguage(lang) && c.textContent.length < 50000)
      c.innerHTML = hljs.highlight(c.textContent, { language: lang }).value;
    c.parentNode.insertAdjacentHTML(
      "beforebegin",
      btn("copyCode", "Copy", "Copy code"),
    );
  });
  const div = document.createElement("div");
  div.append(root);
  return div.innerHTML;
}
function content(i) {
  if (i.type === "userMessage")
    return (i.content || [])
      .map((c) => c.text || c.path || "[attachment]")
      .join("\n");
  return i.text || i.command || i.tool || i.query || i.type;
}
function renderItem(i) {
  if (i.type === "userMessage")
    return `<div class="user">${esc(content(i))}</div>`;
  if (["agentMessage", "plan"].includes(i.type))
    return `<div class="reply">${markdown(i.text)}${button("copy", "Copy", "", i.id, "", "Copy response")}</div>`;
  if (i.type === "reasoning" || i.type === "hookPrompt") return "";
  const title =
    i.command ||
    i.tool ||
    i.query ||
    (i.changes
      ? "Changed " + i.changes.map((c) => base(c.path)).join(", ")
      : i.type);
  const data =
    i.aggregatedOutput ||
    i.changes?.map((c) => c.diff).join("\n") ||
    JSON.stringify(i.error || i.result || i.arguments || i, null, 2);
  return `<details data-key="${esc(i.id)}"><summary>${esc(title)} · ${esc(i.status || "")}</summary><pre>${esc(data.slice(0, 50000))}</pre></details>`;
}
let queued = false;
function queueDraw() {
  if (!queued) {
    queued = true;
    setTimeout(() => {
      queued = false;
      draw();
    }, 75);
  }
}
const cache = new WeakMap();
function draw(force = false) {
  const s = current,
    feed = el("feed"),
    box = el("messages"),
    bottom = force || box.scrollHeight - box.scrollTop - box.clientHeight < 95;
  const items = [...s.items.values()],
    limit = s.limit || 80;
  if (
    feed._s !== s ||
    feed._limit !== limit ||
    feed._skip !== Math.max(0, items.length - limit)
  ) {
    feed.innerHTML =
      items.length > limit
        ? button("earlier", "ArrowUp", "Earlier activity")
        : "";
    feed._s = s;
    feed._limit = limit;
    feed._skip = Math.max(0, items.length - limit);
  }
  for (const item of items.slice(-limit)) {
    let entry = cache.get(item);
    const key =
      (item.text || "").length + ":" + (item.aggregatedOutput || "").length;
    if (!entry || entry.key !== key) {
      const node = document.createElement("div");
      node.innerHTML = renderItem(item);
      entry = { node, key };
      cache.set(item, entry);
    }
    if (entry.node.parentNode !== feed) {
      const old = Array.from(feed.children).find((c) => c._id === item.id);
      entry.node._id = item.id;
      if (old) old.replaceWith(entry.node);
      else feed.append(entry.node);
    }
  }
  el("working")?.remove();
  if (s.busy || s.error || s.loading)
    feed.insertAdjacentHTML(
      "beforeend",
      `<div id="working" class="${s.error ? "bad" : "muted"}">${s.error ? esc(s.error) : '<span class="dot work"></span> ' + (s.loading ? "Opening thread…" : "Working…")}</div>`,
    );
  html(
    "plan",
    (s.goal
      ? button(
          "goal",
          "ListChecks",
          s.goal.status + " · " + s.goal.objective,
          "",
          "full active",
        )
      : "") +
      s.plan
        .map(
          (v) =>
            `<div>${v.status === "completed" ? "✓" : v.status === "inProgress" ? "◉" : "○"} ${esc(v.step)}</div>`,
        )
        .join(""),
  );
  if (bottom) box.scrollTop = box.scrollHeight;
}

function age(t) {
  const d = Math.floor(Date.now() / 1000 - t);
  return d < 60
    ? "now"
    : d < 3600
      ? Math.floor(d / 60) + "m"
      : d < 86400
        ? Math.floor(d / 3600) + "h"
        : Math.floor(d / 86400) + "d";
}
const projects = () =>
  [...new Set([...state.folders, cwd, ...threads.map((t) => t.cwd)])].filter(
    Boolean,
  );
const projectBtn = (p) =>
  button(
    "project",
    "Folder",
    base(p),
    p,
    "full " + (p === cwd ? "active" : ""),
    p,
  );
function threadBtn(t) {
  const s = sessions.get(t.id);
  return button(
    "open",
    state.pins.includes(t.id) ? "Pin" : null,
    label(t),
    t.id,
    "full " + (t.id === current.id ? "selected" : ""),
    t.cwd + " · " + label(t),
    s?.busy
      ? '<i class="dot work"></i>'
      : s?.unread
        ? '<i class="dot"></i>'
        : `<small>${age(t.updatedAt || Date.now() / 1000)}</small>`,
  );
}
function sidebar() {
  const nav = [
    ["new", "SquarePen", "New thread", "⌘N"],
    ["search", "Search", "Search", "⌘F"],
    ["board", "LayoutGrid", "Activity", "⌘4"],
    ["jobs", "Clock3", "Automations"],
    ["library", "Blocks", "Library"],
  ];
  html(
    "nav",
    nav
      .map(([a, i, l, k]) =>
        button(
          a,
          i,
          l,
          "",
          a === "new" && !current.id ? "active" : "",
          "",
          k ? `<kbd>${k}</kbd>` : "",
        ),
      )
      .join("") +
      (asks.length
        ? button(
            "approval",
            "ShieldCheck",
            asks.length + " waiting for you",
            "",
            "primary",
          )
        : ""),
  );
  html(
    "projects",
    `<div class="label">Projects ${btn("folder", "FolderPlus", "Open project  ⌘O")}</div>` +
      [cwd, ...projects().filter((p) => p !== cwd)]
        .slice(0, 3)
        .map(projectBtn)
        .join("") +
      (projects().length > 3
        ? button("projects", "Ellipsis", "All projects", "", "full")
        : ""),
  );
  const all = threads
    .slice()
    .sort(
      (a, b) =>
        Number(state.pins.includes(b.id)) - Number(state.pins.includes(a.id)),
    );
  html(
    "history",
    `<div class="label">${archived ? "Archived" : showProject ? "In this project" : "Recent threads"}<div class="row">${btn("scope", "Folder", "Toggle project filter")}${btn("archiveList", "Archive", "Toggle archived threads")}</div></div>` +
      all.map(threadBtn).join("") +
      (cursor ? button("more", null, "Load more", "", "full") : "") +
      (!all.length
        ? '<p class="muted" style="padding:0 10px">No threads here yet</p>'
        : ""),
  );
  $("footer").innerHTML =
    button("settings", "Settings", "Settings", "", "grow", "Settings  ⌘,") +
    `<small class="row"><i class="dot ${connected ? "" : "off"}"></i>${connected ? "Connected" : "Offline"}</small>`;
}
async function list(more = false) {
  const id = ++listSeq;
  const r = await rpc("thread/list", {
    limit: 50,
    sortKey: "updated_at",
    archived,
    cursor: more ? cursor : null,
    cwd: showProject || env.testing ? cwd : undefined,
  });
  if (id !== listSeq) return;
  threads = more ? threads.concat(r.data) : r.data;
  cursor = r.nextCursor;
  sidebar();
}
function showChat() {
  const s = current;
  $("header").innerHTML =
    btn("sidebar", "PanelLeft", "Sidebar  ⌘B") +
    button("projects", "Folder", base(cwd), "", "", cwd, "<small>⌄</small>") +
    '<b class="clip">' +
    esc(label(s)) +
    "</b>" +
    btn("palette", "Command", "Commands  ⌘K") +
    btn("terminal", "TerminalSquare", "Terminal  ⌘J") +
    btn("files", "FolderOpen", "Files  ⌘1") +
    btn("changes", "GitBranch", "Git changes  ⌘2") +
    btn("notes", "NotebookPen", "Project notes  ⌘3") +
    btn("options", "Ellipsis", "Thread options");
  el("chat").classList.toggle("empty", !s.id && !s.busy && !s.error);
  html(
    "place",
    button(
      "projects",
      "Folder",
      base(cwd),
      "",
      "",
      cwd,
      icon("ChevronDown", 15),
    ),
  );
  html(
    "ideas",
    button("idea", "BookOpen", "Explain this project", "0") +
      button("idea", "ScanSearch", "Review changes", "1") +
      button("idea", "Wrench", "Add tests", "2"),
  );
}
function controls() {
  const s = current,
    m = models.find((m) => m.model === (s.runModel || state.model));
  const efforts =
    m?.supportedReasoningEfforts?.map((v) => [
      v.reasoningEffort,
      v.reasoningEffort,
    ]) || [];
  if (!s.runModel && !efforts.some(([v]) => v === state.effort))
    state.effort = m?.defaultReasoningEffort;
  html(
    "controls",
    btn("attach", "Paperclip", "Attach images or reference files") +
      btn("library", "Plus", "Skills and templates") +
      select(
        "model",
        models.map((v) => [v.model, v.displayName || v.model]),
        s.runModel || state.model,
        "Model",
      ) +
      select(
        "effort",
        efforts,
        s.runModel ? m?.defaultReasoningEffort : state.effort,
        "Reasoning effort",
      ) +
      '<div class="grow"></div>' +
      select(
        "mode",
        [
          ["read-only", "Read only"],
          ["workspace-write", "Workspace write"],
        ],
        s.auto ? "read-only" : state.mode,
        "Agent file access",
      ) +
      (s.busy ? btn("stop", "Square", "Stop task") : "") +
      button(
        "send",
        s.busy ? "Send" : "ArrowUp",
        "",
        "",
        "primary",
        s.busy ? "Steer active task" : "Send  ↵",
      ),
  );
  html(
    "attachments",
    s.attachments
      .map((f, i) => button("remove", "X", base(f.path), i, "", f.path))
      .join(""),
  );
  html(
    "meta",
    `<span>${s.busy ? "Send to steer the running task" : "Shift ↵ for a new line"}</span><span>${s.tokens ? s.tokens.toLocaleString() + " total tokens" : ""}</span>`,
  );
  for (const id of ["model", "effort", "mode"])
    el(id).disabled = !!s.busy || (!!s.auto && (id === "mode" || !!s.runModel));
}
function adjust() {
  const p = el("prompt");
  p.style.height = "auto";
  p.style.height = Math.min(p.scrollHeight, innerHeight * 0.19) + "px";
}
function draft(text) {
  current.draft = text;
  el("prompt").value = text;
  el("prompt").focus();
  adjust();
}
function switchTo(s) {
  const changed = s.cwd !== cwd;
  if (changed && editor?.dirty)
    throw Error("Save or discard the open file first.");
  cwd = s.cwd;
  state.cwd = cwd;
  current = s;
  s.unread = false;
  if (changed) {
    hidePanel();
    if (!el("console").hidden) terminal(true).catch(fail);
    if (showProject) list().catch(fail);
  }
  showChat();
  controls();
  draw(true);
  sidebar();
  draft(s.draft);
  persist();
}
async function openThread(t) {
  let s = sessions.get(t.id);
  if (!s) {
    s = session(t);
    sessions.set(t.id, s);
  }
  switchTo(s);
  if (s.loaded || s.loading) return;
  s.loading = true;
  s.error = "";
  draw();
  try {
    const r = await rpc("thread/read", { threadId: s.id, includeTurns: true });
    if (!s.resumed) hydrate(s, r.thread);
    s.goal = (
      await rpc("thread/goal/get", { threadId: s.id }).catch(() => ({}))
    ).goal;
  } catch (e) {
    s.error = e.message;
  } finally {
    s.loading = false;
    if (current === s) {
      showChat();
      draw(true);
    }
  }
}
async function loadAccount() {
  const r = await rpc("account/read");
  account = r.account;
  models = (await rpc("model/list")).data;
  if (!models.some((v) => v.model === state.model))
    state.model = (models.find((v) => v.isDefault) || models[0])?.model;
  controls();
  sidebar();
}
async function settingsPage() {
  modal(
    "Settings",
    `<div class="line"><b class="grow">Appearance</b>${select(
      "theme",
      [
        ["system", "System"],
        ["light", "Light"],
        ["dark", "Dark"],
      ],
      state.theme,
      "Appearance",
    )}</div>
 <div class="line"><b class="grow">Account</b>${esc(account?.email || account?.type || "Signed out")} ${esc(account?.planType)}${!account ? button("login", "ArrowUp", "Sign in") : ""}</div>
 <div id="limits"></div><h3>Local engine</h3><pre>${esc(env.cli)}</pre><p class="muted">Harbor uses your local Codex sign-in and configuration. Agent file access applies to Codex commands. The terminal and Git actions run as your Mac user.</p>
 <div class="tools">${button("library", "Blocks", "Skills & plugins")}${button("palette", "Command", "Commands")}${button("refresh", "RefreshCw", "Refresh")}</div>`,
  );
  try {
    const r = (await rpc("account/rateLimits/read")).rateLimits;
    if (el("limits"))
      html(
        "limits",
        [r?.primary, r?.secondary]
          .filter(Boolean)
          .map(
            (x) =>
              `<div class="line">${esc(x.windowDurationMins / 60)}h window <span class="grow">${100 - x.usedPercent}% remaining</span><small>Resets ${esc(new Date(x.resetsAt * 1000).toLocaleString())}</small></div>`,
          )
          .join(""),
      );
  } catch {}
}
function compareView(pair) {
  modal(
    "Model comparison",
    `<p>${esc(pair.text)}</p><div id="pair" data-index="${pair.index}">Starting both threads…</div>`,
  );
  renderPair();
}
function renderPair() {
  const node = el("pair");
  if (!node || !$("dialog").open) return;
  const pair = comparisons[+node.dataset.index];
  if (!pair?.sessions.length) return;
  for (const [idx, s] of pair.sessions.entries()) {
    const text = [...s.items.values()]
      .filter((x) => x.type === "agentMessage")
      .map((x) => x.text)
      .join("\n\n");
    if (!idx && !node.children.length) node.textContent = "";
    if (!node.children[idx]) node.append(document.createElement("div"));
    const col = node.children[idx];
    if (col._text === text && col._busy === s.busy && col._error === s.error)
      continue;
    col._text = text;
    col._busy = s.busy;
    col._error = s.error;
    col.innerHTML = `<div class="line">${button("open", "MessageSquare", s.runModel, s.id, "grow")}${s.busy ? '<i class="dot work"></i>' : ""}</div><div class="output">${s.error ? esc(s.error) : markdown(text) || "Waiting for response…"}</div>`;
  }
}
function board() {
  const tasks = [...sessions.values()]
    .filter((s) => s.busy || s.started || s.finished)
    .sort((a, b) => b.started - a.started);
  modal(
    "Activity",
    `<div id="board">${comparisons
      .slice()
      .reverse()
      .map((pair) => button("pair", "Layers", pair.text, pair.index, "full"))
      .join(
        "",
      )}${asks.length ? button("approval", "ShieldCheck", "Review requests", "", "primary") : ""}${tasks.map((s) => `<div class="line">${button("open", s.busy ? "Timer" : "MessageSquare", label(s), s.id, "grow")}<small>${esc(base(s.cwd))} · ${s.busy ? "Running" : s.error ? "Stopped" : "Done"}</small>${s.busy ? button("stop", "Square", "", s.id, "", "Stop") : ""}</div>`).join("") || "<p>Tasks started in Harbor appear here. Start another thread to work in parallel.</p>"}</div><div class="tools">${button("new", "SquarePen", "New thread")}${button("compare", "Layers", "Compare two models")}${button("worktree", "GitBranch", "New worktree")}</div>`,
  );
}
const ideas = [
  "Explain how this project is organized. Trace one important code path and point me to the files I should read first.",
  "Review the uncommitted changes. Focus on regressions and missing tests. Cite files and lines.",
  "Identify an important behavior with missing test coverage. Add a focused regression test and run it.",
];
async function library() {
  modal(
    "Library",
    `<div class="row">${button("template", "Plus", "Save current prompt")}${button("addons", "Blocks", "Plugins & MCP")}</div><h3>Prompt templates</h3>${state.templates.map((t, i) => `<div class="row">${button("use", null, t, i, "grow")}${button("forget", "Trash2", "", i, "", "Delete")}</div>`).join("") || "<small>Save a prompt to reuse across projects.</small>"}<h3>Skills</h3><input id="skillSearch" placeholder="Filter installed skills"><div id="skills">Loading…</div>`,
  );
  skillList = (await rpc("skills/list", { cwds: [cwd] })).data
    .flatMap((x) => x.skills)
    .filter((x) => x.enabled !== false);
  filterSkills();
}
function filterSkills() {
  if (el("skills"))
    html(
      "skills",
      skillList
        .map((s, i) =>
          s.name.toLowerCase().includes(el("skillSearch").value.toLowerCase())
            ? button("skill", "Plus", s.name, i, "full", s.description)
            : "",
        )
        .join("") || "No matching skills",
    );
}
async function addons() {
  modal("Plugins & MCP", '<div id="addons">Loading…</div>');
  const [plugins, mcp] = await Promise.all([
    rpc("plugin/installed"),
    rpc("mcpServerStatus/list"),
  ]);
  if (el("addons"))
    html(
      "addons",
      "<h3>Installed plugins</h3>" +
        plugins.marketplaces
          .flatMap((m) => m.plugins)
          .map(
            (p) =>
              `<div class="line">${esc(p.name || p.id)} <small>${p.enabled ? "Enabled" : "Disabled"}</small></div>`,
          )
          .join("") +
        "<h3>MCP servers</h3>" +
        mcp.data
          .map(
            (m) =>
              `<details><summary>${esc(m.name)} · ${Object.keys(m.tools || {}).length} tools</summary><pre>${esc(Object.keys(m.tools || {}).join("\n"))}</pre></details>`,
          )
          .join(""),
    );
}
function jobs() {
  modal(
    "Automations",
    `<p>Run a read-only prompt while Harbor is open. Tasks use your account quota. Each run starts a new thread.</p>${state.jobs.map((j, i) => `<div class="line"><div class="grow">${esc(j.text)}<br><small>${esc(base(j.cwd))} · ${j.paused ? "Paused" : new Date(j.next).toLocaleString()}</small></div>${button("pause", j.paused ? "Play" : "Pause", "", i, "", "Toggle schedule")}${button("deleteJob", "Trash2", "", i, "", "Delete schedule")}</div>`).join("")}<h3>New task in ${esc(base(cwd))}</h3><textarea class="field" id="job" rows="3" placeholder="Summarize changes since yesterday"></textarea><div class="row">${select(
      "interval",
      [
        [1, "Hourly"],
        [24, "Daily"],
        [168, "Weekly"],
      ],
      24,
      "Interval",
    )}${button("schedule", "Clock3", "Schedule", "", "primary")}</div>`,
  );
}
async function background(text, dir, model, schedule) {
  const s = session({ cwd: dir });
  s.auto = true;
  s.schedule = schedule;
  s.draft = text;
  s.runModel = model;
  s.name = model ? model + " · " + text : undefined;
  await submit(s);
  return s;
}
function tick() {
  if (!connected || !state) return;
  for (const j of state.jobs)
    if (
      !j.paused &&
      j.next <= Date.now() &&
      ![...sessions.values()].some((s) => s.busy && s.schedule === j)
    ) {
      j.next = Date.now() + j.hours * 3600000;
      persist();
      background(j.text, j.cwd, undefined, j).catch(fail);
    }
}
function palette() {
  modal(
    "Commands",
    `<input id="commands" placeholder="Type a command"><div id="choices">${[
      ["new", "New thread", "⌘N"],
      ["search", "Search threads", "⌘F"],
      ["folder", "Open project", "⌘O"],
      ["terminal", "Toggle terminal", "⌘J"],
      ["files", "Browse files", "⌘1"],
      ["changes", "Git changes", "⌘2"],
      ["notes", "Project notes", "⌘3"],
      ["board", "Activity", "⌘4"],
      ["library", "Skills and templates"],
      ["compare", "Compare two models"],
      ["jobs", "Automations"],
      ["review", "Review uncommitted changes"],
      ["worktree", "Create worktree"],
      ["export", "Export conversation"],
      ["settings", "Settings", "⌘,"],
    ]
      .map(([a, t, k]) =>
        button(a, null, t, "", "full", "", k ? `<kbd>${k}</kbd>` : ""),
      )
      .join("")}</div>`,
  );
}
let results = [],
  searchTimer;
async function search() {
  const field = el("query");
  if (!field) return;
  const term = field.value.trim();
  const r = await rpc("thread/list", {
    limit: 50,
    searchTerm: term || undefined,
    archived,
    cwd: env.testing ? cwd : undefined,
  });
  if (field !== el("query") || field.value.trim() !== term) return;
  results = r.data;
  html("results", results.map(threadBtn).join("") || "No matching threads");
}

let panelSeq = 0,
  folderPath = "";
function hidePanel() {
  if (editor?.dirty) throw Error("Save or discard your edits first.");
  editor = null;
  activePanel = "";
  panelSeq++;
  el("panel").hidden = true;
  html("panel", "");
}
async function panel(name, file = "") {
  if (editor?.dirty) throw Error("Save or discard your edits first.");
  const id = ++panelSeq;
  editor = null;
  activePanel = name;
  el("panel").hidden = false;
  const tabs = [
    ["files", "FolderOpen", "Files"],
    ["changes", "GitBranch", "Git"],
    ["notes", "NotebookPen", "Notes"],
  ];
  html(
    "panel",
    `<div class="row">${tabs.map(([a, i, t]) => button(a, i, t, "", a === name ? "active" : "")).join("")}<span class="grow"></span>${btn("hidePanel", "X", "Close")}</div><div class="scroll" id="pane">Loading…</div>`,
  );
  function show(text) {
    if (id === panelSeq) html("pane", text);
  }
  try {
    if (name === "files") {
      folderPath = file;
      const files = await host("files", { cwd, file });
      const parent = file.split("/").slice(0, -1).join("/");
      show(
        `<div class="row">${file ? button("dir", "ArrowLeft", "Up", parent) : ""}<b class="clip">${esc(file || base(cwd))}</b>${btn("reveal", "FolderOpen", "Show in Finder")}</div><input id="filterFiles" placeholder="Filter folder"><div id="fileList">${files
          .sort((a, b) => b.dir - a.dir || a.name.localeCompare(b.name))
          .map((f) =>
            button(
              f.dir ? "dir" : "edit",
              f.dir ? "Folder" : "FileCode",
              f.name,
              (file ? file + "/" : "") + f.name,
              "full",
            ),
          )
          .join("")}</div>`,
      );
    } else if (name === "notes") {
      show(
        `<div class="row"><b class="clip">${esc(base(cwd))}</b>${button("include", "Plus", "Insert in chat")}</div><p class="muted">Saved locally for this project</p><textarea class="field" id="notepad" placeholder="Decisions, next steps, useful commands…" style="height:75%">${esc(state.notes[cwd])}</textarea>`,
      );
    } else if (name === "changes") {
      const records = (await host("status", { cwd })).split("\0"),
        branch = records.shift().slice(3);
      let rows = "",
        count = 0;
      for (const record of records) {
        if (!record) continue;
        const file = record.slice(3),
          x = record[0],
          y = record[1];
        if (/[RC]/.test(x + y)) records.shift();
        for (const cached of [false, true]) {
          const status = cached ? x : y;
          if (status === " " || (cached && status === "?")) continue;
          count++;
          rows += `<div class="row">${button(status === "?" ? "edit" : cached ? "cached" : "diff", null, (cached ? "✓ " : "") + status + "  " + file, file, "grow", file)}${button(cached ? "unstage" : "stage", cached ? "X" : "Plus", "", file, "", cached ? "Unstage" : "Stage")}</div>`;
        }
      }
      show(
        `<div class="row">${icon("GitBranch")}<b class="clip">${esc(branch)}</b>${btn("changes", "RefreshCw", "Refresh")}</div><div class="tools">${button("trees", "Layers", "Worktrees")}${button("log", "GitCommitHorizontal", "History")}${button("review", "ScanSearch", "Review")}</div>${rows || "<p>Working tree clean</p>"}${count ? '<input id="commitText" placeholder="Commit message">' + button("commit", "Check", "Commit staged changes", "", "primary") : ""}<div id="diff"></div>`,
      );
    }
  } catch (e) {
    show(`<p>${esc(e.message)}</p>`);
  }
}
async function edit(file) {
  if (editor?.dirty) throw Error("Save your edits first.");
  const token = ++panelSeq,
    original = await host("read", { cwd, file });
  if (token !== panelSeq) return;
  editor = { file, original, dirty: false };
  html(
    "pane",
    `<div class="row">${btn("back", "ArrowLeft", "Back")}<b class="clip">${esc(file)}</b>${btn("reference", "Paperclip", "Reference in chat")}${button("save", "Save", "Save")}</div><textarea id="source" class="field mono" spellcheck="false" style="height:calc(100% - 50px)"></textarea>`,
  );
  el("source").value = original;
}
async function terminal(force = false) {
  const panel = el("console");
  if (!force && !panel.hidden) {
    panel.hidden = true;
    el("prompt").focus();
    return;
  }
  const dir = cwd;
  panel.hidden = false;
  html(
    "termhead",
    icon("TerminalSquare") +
      `<span class="clip">zsh · ${esc(dir)}</span>` +
      btn("end", "Trash2", "End terminal") +
      btn("terminal", "X", "Hide"),
  );
  for (const sh of shells.values()) sh.node.hidden = true;
  let sh = shells.get(dir);
  if (sh?.ended) {
    sh.term.dispose();
    sh.node.remove();
    shells.delete(dir);
    sh = null;
  }
  if (!sh) {
    const node = document.createElement("div");
    el("shells").append(node);
    const term = new Terminal({
      cursorBlink: true,
      fontSize: 13,
      fontFamily: "Menlo",
      theme: { background: "#112127", foreground: "#dfedeb" },
      scrollback: 5000,
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.open(node);
    sh = { node, term, fit };
    shells.set(dir, sh);
    term.onData((text) => host("input", { cwd: dir, text }));
    term.onResize(({ cols, rows }) => host("size", { cwd: dir, cols, rows }));
    try {
      await host("shell", { cwd: dir });
    } catch (e) {
      sh.ended = true;
      throw e;
    }
  }
  sh.node.hidden = false;
  sh.fit.fit();
  sh.term.focus();
}
new ResizeObserver(() => {
  if (!el("console").hidden) shells.get(cwd)?.fit.fit();
}).observe(el("shells"));
function options() {
  const id = current.id;
  const opts = [
    ["reveal", "FolderOpen", "Show project in Finder"],
    ["worktree", "GitBranch", "New worktree"],
    ["review", "ScanSearch", "Review changes"],
  ];
  if (id)
    opts.push(
      ["goal", "ListChecks", "Thread goal"],
      ["pin", "Pin", state.pins.includes(id) ? "Unpin" : "Pin thread"],
      ["rename", "SquarePen", "Rename"],
      ["fork", "GitFork", "Fork thread"],
      ["compact", "ChevronsRight", "Compact context"],
      ["export", "Download", "Export Markdown"],
      ["turnDiff", "FileCode", "Latest turn diff"],
      [
        archived ? "restore" : "archive",
        "Archive",
        archived ? "Restore thread" : "Archive thread",
      ],
    );
  modal(
    label(current),
    opts.map(([a, i, t]) => button(a, i, t, id, "full")).join(""),
  );
}
async function act(a, v = "", node) {
  const s = current,
    id = s.id;
  if (!state) return;
  if (
    ![
      "accept",
      "decline",
      "answer",
      "renameNow",
      "branch",
      "schedule",
      "pause",
      "deleteJob",
      "forget",
      "runCompare",
      "commit",
      "setGoal",
      "pauseGoal",
      "clearGoal",
      "close",
    ].includes(a)
  )
    close();
  switch (a) {
    case "close":
      return close();
    case "new":
      return switchTo(session());
    case "sidebar":
      $("aside").hidden = !$("aside").hidden;
      return;
    case "refresh":
      await Promise.all([list(), loadAccount()]);
      if (activePanel === "changes") await panel("changes");
      return toast("Refreshed");
    case "settings":
      return settingsPage();
    case "login":
      return host("external", {
        text: (await rpc("account/login/start", { type: "chatgpt" })).authUrl,
      });
    case "projects":
      return modal(
        "Choose project",
        button("folder", "FolderPlus", "Open folder…", "", "full") +
          projects()
            .map((p) => button("project", "Folder", p, p, "full"))
            .join(""),
      );
    case "folder": {
      const [p] = await host("folder", { cwd });
      if (p) return act("project", p);
      return;
    }
    case "project":
      switchTo(session({ cwd: v }));
      state.folders = [v, ...state.folders.filter((f) => f !== v)];
      persist();
      sidebar();
      return;
    case "scope":
      showProject = !showProject;
      return list();
    case "archiveList":
      archived = !archived;
      return list();
    case "more":
      return list(true);
    case "search":
      modal(
        archived ? "Search archive" : "Search threads",
        '<input id="query" placeholder="Search thread titles"><div id="results"></div>',
      );
      return search();
    case "open": {
      const t =
        sessions.get(v) || [...threads, ...results].find((t) => t.id === v);
      if (t) return openThread(t);
      return;
    }
    case "options":
      return options();
    case "pin":
      state.pins = state.pins.includes(id)
        ? state.pins.filter((k) => k !== id)
        : [id, ...state.pins];
      persist();
      return sidebar();
    case "rename":
      return form("Rename thread", "renameNow", id, label(s));
    case "renameNow": {
      const name = el("field").value.trim();
      if (!name) return;
      await rpc("thread/name/set", { threadId: v, name });
      s.name = name;
      close();
      showChat();
      return list();
    }
    case "archive":
    case "restore": {
      if (s.busy) throw Error("Wait for the task to finish first.");
      await rpc(a === "archive" ? "thread/archive" : "thread/unarchive", {
        threadId: id,
      });
      sessions.delete(id);
      switchTo(session());
      return list();
    }
    case "fork": {
      const r = await rpc("thread/fork", { ...settings(cwd), threadId: id });
      const next = session(r.thread);
      hydrate(next, r.thread);
      next.resumed = true;
      switchTo(next);
      return list();
    }
    case "compact":
      if (s.busy) throw Error("Task active");
      await connect(s);
      await rpc("thread/compact/start", { threadId: id });
      return toast("Compacting context…");
    case "export":
      if (!s.items.size) throw Error("Open a conversation to export.");
      return host("export", {
        text:
          "# " +
          label(s) +
          "\n\n" +
          [...s.items.values()]
            .filter((i) => ["agentMessage", "userMessage"].includes(i.type))
            .map(
              (i) =>
                "## " +
                (i.type === "userMessage" ? "You" : "Harbor") +
                "\n\n" +
                content(i),
            )
            .join("\n\n"),
      });
    case "turnDiff":
      return modal(
        "Latest turn diff",
        "<pre>" + esc(s.diff || "No diff received in this session.") + "</pre>",
      );
    case "approval":
      return approval();
    case "answer":
      el("answer" + v).value = node.textContent;
      return;
    case "accept":
    case "decline":
      return decide(a === "accept");
    case "send":
      return submit();
    case "stop": {
      const t = v ? sessions.get(v) : current;
      if (t.turn)
        return rpc("turn/interrupt", { threadId: t.id, turnId: t.turn });
      return toast("Waiting for the task to start.");
    }
    case "idea":
      return draft(ideas[v]);
    case "earlier":
      s.limit = (s.limit || 80) + 80;
      return draw();
    case "copy":
    case "copyCode":
      await host("copy", {
        text:
          a === "copy"
            ? s.items.get(v).text
            : node.nextElementSibling.textContent,
      });
      return toast("Copied");
    case "attach":
      for (const path of await host("attach", { cwd }))
        s.attachments.push({
          type: /\.(png|jpe?g|gif|webp)$/i.test(path) ? "localImage" : "file",
          path,
        });
      return controls();
    case "remove":
      s.attachments.splice(+v, 1);
      return controls();
    case "palette":
      return palette();
    case "board":
      return board();
    case "library":
      return library();
    case "addons":
      return addons();
    case "skill": {
      const { name, path } = skillList[v];
      s.attachments.push({ type: "skill", name, path });
      draft(s.draft + " $" + name + " ");
      return controls();
    }
    case "template":
      if (!s.draft.trim()) throw Error("Type a prompt in the composer first.");
      state.templates.unshift(s.draft);
      persist();
      return library();
    case "forget":
      state.templates.splice(+v, 1);
      persist();
      return library();
    case "use":
      return draft(state.templates[v]);
    case "jobs":
      return jobs();
    case "schedule": {
      const text = el("job").value.trim(),
        hours = Number(el("interval").value);
      if (!text) return;
      state.jobs.push({ text, hours, cwd, next: Date.now() + hours * 3600000 });
      persist();
      return jobs();
    }
    case "pause":
    case "deleteJob": {
      const j = state.jobs[v];
      if (a === "pause") {
        j.paused = !j.paused;
        j.next = Date.now() + j.hours * 3600000;
      } else state.jobs.splice(+v, 1);
      persist();
      return jobs();
    }
    case "pair":
      return compareView(comparisons[+v]);
    case "goal": {
      if (!s.id) return;
      await connect(s);
      const g = (await rpc("thread/goal/get", { threadId: s.id })).goal;
      s.goal = g;
      modal(
        "Thread goal",
        `<p>${g ? esc(g.status) + " · " + g.tokensUsed + " tokens used" : "Set an objective for this thread. An active goal may trigger further turns that use your quota."}</p><textarea class="field" id="objective" rows="4" placeholder="Objective">${esc(g?.objective)}</textarea><input type="number" min="1" id="budget" placeholder="Optional token budget" value="${esc(g?.tokenBudget)}"><div class="tools">${button("setGoal", "Check", "Set active goal", "", "primary")}${g ? button("pauseGoal", "Pause", "Pause") + button("clearGoal", "Trash2", "Clear") : ""}</div>`,
      );
      return;
    }
    case "setGoal":
    case "pauseGoal":
    case "clearGoal": {
      const threadId = s.id,
        origin = "user";
      if (a === "clearGoal") {
        await rpc("thread/goal/clear", { threadId, origin });
        s.goal = null;
      } else {
        const change =
          a === "pauseGoal"
            ? { status: "paused" }
            : {
                objective: el("objective").value.trim(),
                tokenBudget: Number(el("budget").value) || null,
                status: "active",
              };
        if (a === "setGoal" && !change.objective)
          throw Error("Add an objective.");
        s.goal = (
          await rpc("thread/goal/set", { threadId, origin, ...change })
        ).goal;
      }
      close();
      draw();
      return;
    }
    case "compare": {
      const opts = models.map((m) => [m.model, m.displayName || m.model]);
      return modal(
        "Compare two models",
        `<p>Two read-only tasks in ${esc(base(cwd))}. Each uses your account quota.</p><div class="row">${select("leftModel", opts, state.model, "First model")}${select("rightModel", opts, opts.find((o) => o[0] !== state.model)?.[0], "Second model")}</div><textarea class="field" rows="4" id="compareText" placeholder="Which approach would you take?">${esc(s.draft)}</textarea>${button("runCompare", "Play", "Run both", "", "primary")}`,
      );
    }
    case "runCompare": {
      const text = el("compareText").value.trim(),
        names = [el("leftModel").value, el("rightModel").value];
      if (!text || names[0] === names[1])
        throw Error("Enter a prompt and choose two different models.");
      close();
      const tasks = names.map((m) => background(text, cwd, m));
      const pair = { text, sessions: [], index: comparisons.length };
      comparisons.push(pair);
      compareView(pair);
      const finished = await Promise.allSettled(tasks);
      pair.sessions = finished.map((r, i) =>
        r.status === "fulfilled"
          ? r.value
          : { runModel: names[i], error: r.reason?.message, items: new Map() },
      );
      renderPair();
      return;
    }
    case "files":
    case "changes":
    case "notes":
      return panel(a);
    case "hidePanel":
      return hidePanel();
    case "dir":
      return panel("files", v);
    case "edit":
      return edit(v);
    case "back":
      if (editor?.dirty)
        return modal(
          "Discard unsaved edits?",
          button("discard", "Trash2", "Discard edits", "", "bad"),
        );
      return panel(activePanel, folderPath);
    case "discard":
      editor.dirty = false;
      busy();
      return panel(activePanel, folderPath);
    case "save": {
      if (!editor) return;
      const ed = editor,
        text = el("source").value;
      await host("save", { cwd, file: ed.file, text, original: ed.original });
      ed.original = text;
      ed.dirty = el("source")?.value !== text;
      busy();
      return toast("Saved");
    }
    case "reference":
      s.attachments.push({ type: "file", path: cwd + "/" + editor.file });
      return controls();
    case "include":
      return draft(s.draft + "\n" + (state.notes[cwd] || ""));
    case "reveal":
      return host("reveal", { cwd });
    case "terminal":
      return terminal();
    case "end":
      await host("end", { cwd });
      shells.get(cwd)?.term.dispose();
      shells.get(cwd)?.node.remove();
      shells.delete(cwd);
      el("console").hidden = true;
      return;
    case "diff":
    case "cached": {
      const diff = await host("diff", { cwd, file: v, staged: a === "cached" });
      if (el("diff"))
        html(
          "diff",
          "<pre>" +
            diff
              .split("\n")
              .map(
                (l) =>
                  `<span class="${l.startsWith("+") ? "tint" : l.startsWith("-") ? "bad" : ""}">${esc(l)}</span>`,
              )
              .join("\n") +
            "</pre>",
        );
      return;
    }
    case "stage":
    case "unstage":
      await host(a, { cwd, file: v });
      return panel("changes");
    case "commit": {
      const text = el("commitText").value.trim();
      if (!text) return;
      await host("commit", { cwd, text });
      await panel("changes");
      return toast("Changes committed");
    }
    case "review":
      if (s.busy) throw Error("Task active");
      return submit(s, true);
    case "log":
      return modal(
        "Commit history",
        "<pre>" + esc(await host("log", { cwd })) + "</pre>",
      );
    case "trees":
      return modal(
        "Git worktrees",
        button("worktree", "Plus", "New worktree") +
          (await host("worktrees", { cwd }))
            .split("\n")
            .filter((l) => l.startsWith("worktree "))
            .map((l) =>
              button("project", "GitBranch", l.slice(9), l.slice(9), "full"),
            )
            .join(""),
      );
    case "worktree":
      return form(
        "New worktree",
        "branch",
        "",
        "",
        "Enter a new branch name. Harbor will create a sibling directory from HEAD.",
      );
    case "branch": {
      const text = el("field").value.trim();
      const path = await host("worktree", { cwd, text });
      return act("project", path);
    }
  }
}
document.addEventListener("click", (e) => {
  const link = e.target.closest("a");
  if (link) {
    e.preventDefault();
    host("external", { text: link.getAttribute("href") }).catch(fail);
    return;
  }
  const b = e.target.closest("button[data-act]");
  if (b) act(b.dataset.act, b.dataset.val, b).catch(fail);
});
document.addEventListener("input", (e) => {
  const { id, value } = e.target;
  if (id === "prompt") {
    current.draft = value;
    adjust();
    if (value === "/") {
      draft("");
      palette();
    }
  }
  if (id === "source") {
    editor.dirty = value !== editor.original;
    busy();
  }
  if (id === "notepad") {
    state.notes[cwd] = value;
    persist();
  }
  if (id === "query") {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => search().catch(fail), 230);
  }
  if (id === "skillSearch") filterSkills();
  if (id === "commands" || id === "filterFiles")
    for (const b of e.target.nextElementSibling.children)
      b.hidden = !b.textContent.toLowerCase().includes(value.toLowerCase());
});
document.addEventListener("change", (e) => {
  const { id, value } = e.target;
  if (["model", "mode", "effort", "theme"].includes(id)) {
    state[id] = value;
    controls();
    appearance();
    persist();
  }
});
document.addEventListener("keydown", (e) => {
  if (e.isComposing || e.key !== "Enter" || e.shiftKey) return;
  if (e.target.id === "prompt") {
    e.preventDefault();
    act("send").catch(fail);
  } else if (["commands", "query", "field"].includes(e.target.id)) {
    e.preventDefault();
    $("#dialog button:not(.icon):not([hidden])")?.click();
  }
});
async function init() {
  env = await host("boot");
  state = {
    theme: "system",
    mode: "read-only",
    pins: [],
    templates: [],
    folders: [],
    notes: {},
    jobs: [],
    ...env.state,
  };
  cwd = state.cwd || env.home;
  current = session();
  appearance();
  matchMedia("(prefers-color-scheme: dark)").onchange = appearance;
  html(
    "brand",
    icon("Sailboat", 25) +
      "Harbor" +
      btn("refresh", "RefreshCw", "Refresh  ⌘R"),
  );
  showChat();
  sidebar();
  controls();
  el("prompt").focus();
  await rpc("initialize", {
    clientInfo: { name: "harbor", title: "Harbor", version: "1.0.0" },
    capabilities: { experimentalApi: true },
  });
  await send({ method: "initialized" });
  connected = true;
  await Promise.all([loadAccount(), list()]);
  if (!state.cwd && !env.testing && !current.id && !current.busy) {
    cwd = threads.find((t) => t.cwd && t.cwd !== env.home)?.cwd || env.home;
    current.cwd = cwd;
    sidebar();
    showChat();
  }
  setInterval(tick, 30000);
  if (env.testing) await smoke();
  else if (!account) await settingsPage();
}
init().catch((e) => {
  fail(e);
  if (env?.testing) host("test", { text: "FAIL " + e + " " + e.stack, end: 1 });
  else
    modal(
      "Harbor couldn’t start",
      "<pre>" +
        esc(e.message) +
        "</pre><p>Check that the Codex CLI is installed and reopen Harbor.</p>",
    );
});

async function smoke() {
  const log = (text) => host("test", { text });
  function check(ok, msg) {
    if (!ok) throw Error(msg);
  }
  await log("Ready · " + models.length + " models");
  check(models.length > 0, "no models");
  await delay(600);
  await host("snapshot");
  await panel("files");
  await edit("demo.txt");
  check(el("source").value === "hello", "file read");
  el("source").value = "test";
  await act("save");
  check((await host("read", { cwd, file: "demo.txt" })) === "test", "write");
  await panel("changes");
  await act("stage", "demo.txt");
  check(
    (await host("diff", { cwd, file: "demo.txt", staged: true })).includes(
      "+test",
    ),
    "git stage",
  );
  await log("Files and git passed");
  await act("notes");
  el("notepad").value = "Repository note";
  el("notepad").dispatchEvent(new Event("input", { bubbles: true }));
  check(state.notes[cwd] === "Repository note", "note persistence");
  await act("compare");
  check(el("leftModel").value !== el("rightModel").value, "model selections");
  close();
  const fake = session();
  fake.runModel = "Demo";
  fake.items.set("r", { id: "r", type: "agentMessage", text: "**Reply**" });
  comparisons.push({ text: "Demo task", sessions: [fake, fake], index: 0 });
  compareView(comparisons[0]);
  check(
    document.querySelectorAll("#pair strong").length === 2,
    "comparison columns",
  );
  close();
  comparisons.length = 0;
  receive({
    id: 9000001,
    method: "item/commandExecution/requestApproval",
    params: { command: "test", cwd },
  });
  check(asks.length === 1 && $("dialog").open, "approval UI");
  dropAsk(9000001);
  await log("Notes, comparison rendering and approval UI passed");
  await library();
  check(skillList.length > 0, "no skills");
  await addons();
  close();
  await log("Skills and plugins passed");
  await terminal();
  await delay(600);
  await host("input", { cwd, text: 'printf "Harbor-%s\\n" "$((20+22))"\r' });
  const buffer = shells.get(cwd).term.buffer.active;
  for (let j = 0; j < 45; j++) {
    if (
      Array.from({ length: buffer.length }, (_, n) =>
        buffer.getLine(n)?.translateToString(),
      )
        .join("")
        .includes("Harbor-42")
    )
      break;
    if (j === 44) throw Error("terminal failed");
    await delay(200);
  }
  await act("end");
  await log("Terminal passed");
  hidePanel();
  check(
    !markdown(
      '<button data-act="send">a</button><script>alert(1)</script>',
    ).includes("data-act"),
    "injection",
  );
  if (env.live) {
    draft("Reply only with HARBOR_READY. Do not use tools.");
    await submit();
    await log("Turn started");
    for (let i = 0; i < 240 && current.busy; i++) await delay(250);
    const answer = [...current.items.values()]
      .filter((i) => i.type === "agentMessage")
      .map((i) => i.text)
      .join("");
    check(
      !current.busy && answer.includes("HARBOR_READY"),
      "No live response. " + (current.error || "timeout"),
    );
    check(el("feed").textContent.includes("HARBOR_READY"), "reply rendered");
    await log("Live model returned HARBOR_READY");
  } else await connect(current);
  await host("test", { text: "PASS", end: 0 });
}
