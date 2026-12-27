"use strict";
const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)];
const E = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const btn = (op, ic, label, cls = "", tip = "", attrs = "") =>
  `<button type="button" class="${cls}" data-op="${op}" ${tip ? 'aria-label="' + E(tip) + '" title="' + E(tip) + '"' : ""} ${attrs}>${ic ? icon(ic) : ""}${label || ""}</button>`;
const mini = (op, ic, tip, extra = "") => btn(op, ic, "", "mini", tip, extra);
const field = (
  label,
  name,
  v = "",
  multi = false,
  max = 1200,
  ph = "",
  req = true,
) =>
  `<label class="field">${label}${multi ? `<textarea name="${name}" placeholder="${E(ph)}" maxlength="${max}" ${req ? "required" : ""}>${E(v)}</textarea>` : `<input name="${name}" value="${E(v)}" maxlength="${max}" placeholder="${E(ph)}" ${req ? "required" : ""}>`}</label>`;
const trialInputs = [
  {
    title: "仓库交班与临时改址",
    task: "仓库每天分两班出库，客服可能临时改地址，主管要尽快发出已经准备好的订单。",
    groups: ["business", "flow"],
  },
  {
    title: "按钮改色让转化提高了 33%？",
    task: "改版汇报写道“新版注册页把按钮改成蓝色，转化率从 12% 上升到 16%，所以这个改动使转化提高了 33%，建议全量上线。”两组分别来自上月自然流量和本月大促广告流量，只有这句话和两组比例。",
    groups: ["metrics", "research"],
  },
];
const projects = [...scenarios],
  dlg = $("#dialog");
let p = projects[0],
  active = 0,
  filter = "全部",
  zoom = 100,
  pins = true,
  after = false,
  big = false,
  placing = false,
  selectedGroup = "",
  query = "",
  timer,
  dirty = false,
  edit = -1,
  replaceReport = null;
const sev = (s) => ["red", "amber", "blue"][Ink.levels.indexOf(s)];
const known = (code) => rules.find((r) => r.code === code);
const isLibrary = () => location.hash === "#rules";
function toast(s) {
  clearTimeout(timer);
  (dlg.open ? dlg : document.body).append($("#notice"));
  $("#notice").textContent = s;
  $("#notice").classList.add("on");
  timer = setTimeout(() => $("#notice").classList.remove("on"), 2500);
}
function download(content, name, type = "text/plain") {
  const url = URL.createObjectURL(
      content instanceof Blob ? content : new Blob([content], { type }),
    ),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
async function copy(s) {
  try {
    await navigator.clipboard.writeText(s);
    toast("已复制到剪贴板");
    return true;
  } catch {
    let t = document.createElement("textarea");
    t.value = s;
    (dlg.open ? dlg : document.body).append(t);
    t.select();
    const ok = document.execCommand("copy");
    t.remove();
    if (ok) {
      toast("已复制到剪贴板");
      return true;
    }
    modal(
      "手动复制",
      '<p>浏览器限制了自动复制。请复制下方文字。</p><textarea readonly class="long">' +
        E(s) +
        "</textarea>",
    );
    $("#dialog textarea").select();
    return false;
  }
}
function modal(title, content, cls = "") {
  if (dlg.contains($("#notice"))) document.body.append($("#notice"));
  dlg.className = cls;
  dlg.innerHTML = `<div class="modalHead"><h2 id="modalTitle">${title}</h2>${mini("close", "close", "关闭")}</div><div class="modalBody">${content}<p class="error" role="alert"></p></div>`;
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
  dlg.querySelector(".modalHead .mini").focus({ preventScroll: true });
}
function fail(msg) {
  if (dlg.open) $("#dialog .error").textContent = msg;
  else if (creating && errorLine()) {
    errorLine().textContent = msg;
  } else toast(msg);
}
const desktopSession = document.querySelector('meta[name="ink-session"]');
const webEdition =
  !desktopSession &&
  (location.protocol === "https:" ||
    (location.protocol === "http:" &&
      ["localhost", "127.0.0.1"].includes(location.hostname)));
const live = !!desktopSession || webEdition;
document.body.classList.toggle("webAI", webEdition);
const tokens = new Map();
let creating = false,
  workspaceDraft = null,
  userChoice = false,
  returnDraft = false;
const presetName = (c) => presetFor(c)?.name + " " + presetFor(c)?.variant;
const cloudReady = (c) => !!tokens.get(c.kind);
const badge = (c) =>
  brandSVG[c.kind] ||
  (c.kind === "codex"
    ? brandSVG.openai
    : c.kind === "anthropic"
      ? brandSVG.claude
      : c.id.toLowerCase().includes("qwen")
        ? brandSVG.qwen
        : icon("chip", 18));
const errorLine = () => (dlg.open ? $("#dialog .error") : $("#brief .error"));
function clearEditor() {
  const pane = $(".modelEdit");
  if (pane) {
    pane.hidden = true;
    pane.innerHTML = "";
  }
  if (errorLine()) errorLine().textContent = "";
}
function selectPreset(c) {
  selectModel(c);
  clearEditor();
  paintModelSelect();
  if (!cloudReady(c)) credential(c);
}
function prepareSelection(image) {
  const pane = $(".modelEdit");
  if (!pane.hidden) {
    if ($("#protocol")) throw Error("请先保存自定义模型或点取消。");
    if ($("#modelSecret").value.trim() || !cloudReady(provider)) {
      pane.querySelector("[data-op=saveKey]").click();
      if (!pane.hidden)
        throw Error("请填写有效的 " + presetFor(provider).name + " API Key。");
    }
  }
  if (presetFor(provider) && !cloudReady(provider)) credential(provider);
  else if (provider.base && !localOnly(provider) && !provider.key)
    modelEditor(provider);
  checkReady(image);
}
function credential(c, focus = true) {
  userChoice = true;
  const pane = $(".modelEdit"),
    choice = presetFor(c);
  pane.hidden = false;
  pane.innerHTML =
    webEdition && creating && !cloudReady(c)
      ? `<div class="webSecret">
 <div class="keyHeader"><label for="modelSecret">API Key <small>仅本页有效</small></label><a href="${choice.console}" target="_blank" rel="noopener noreferrer">获取密钥 ${icon("external", 14)}</a></div>
 <div class="keyInput"><input id="modelSecret" type="password" autocomplete="off" spellcheck="false" maxlength="4096" placeholder="粘贴${E(choice.name)} API Key">${btn("saveKey", "check", "使用", "link")}</div>
 </div>`
      : `<div class="keyHeader"><strong>${E(choice.owner)}</strong><a href="${choice.console}" target="_blank" rel="noopener noreferrer">获取密钥 ${icon("external", 14)}</a></div>
 <label class="field"><span>${E(choice.name)} API Key</span><input type="password" id="modelSecret" placeholder="粘贴 API Key，仅本页使用" autocomplete="off" maxlength="4096"></label>
 <div class="editActions">${cloudReady(c) ? btn("forget", "", "清除密钥", "link") : ""}${btn("hideModel", "", "取消", "ghost")}${btn("saveKey", "check", "使用此密钥", "primary")}</div>`;
  const secret = $("#modelSecret");
  const commit = () => {
    const key = secret.value.trim();
    if (!/^[\x21-\x7e]{1,4096}$/.test(key)) {
      fail("请粘贴有效的 API Key。");
      secret.focus();
      return;
    }
    tokens.set(c.kind, key);
    clearEditor();
    paintModelSelect();
    $("#modelChoice").focus();
  };
  pane.onkeydown = (e) => {
    if (e.key === "Enter" && e.target === secret) {
      e.stopPropagation();
      e.preventDefault();
      commit();
    }
  };
  pane.querySelector("[data-op=saveKey]").onclick = commit;
  const forget = pane.querySelector("[data-op=forget]");
  if (forget)
    forget.onclick = () => {
      tokens.delete(c.kind);
      clearEditor();
      paintModelSelect();
    };
  if (focus) secret.focus();
}
function connectProfile(c) {
  return presetFor(c) ? { kind: c.kind, id: c.id, key: tokens.get(c.kind) } : c;
}

const codexProfile = { kind: "codex", id: "Codex" };
let installed = [],
  custom = [],
  provider = catalog[0],
  localMessage = "";
const localOnly = (c) =>
  c.kind === "ollama" || c.base?.startsWith("http://127.0.0.1:");
const displayModel = (c) =>
  presetFor(c) ? presetName(c) : (localOnly(c) ? "本机 · " : "联网 · ") + c.id;
const destination = (c) =>
  presetFor(c)
    ? presetFor(c).owner
    : c.kind === "ollama"
      ? "本机 Ollama"
      : c.kind === "codex"
        ? "Codex（联网）"
        : new URL(c.base).host;
const modelKey = (c) => JSON.stringify([c.kind, c.id, c.base]);
const configured = () =>
  webEdition
    ? [...catalog, ...custom]
    : [codexProfile, ...installed, ...custom, ...catalog];
const startNotice = () =>
  webEdition
    ? "浏览器直连 " +
      E(destination(provider)) +
      "。密钥仅本页有效。请先脱敏，调用可能计费。"
    : "点击「AI 评审」后，稿件、任务与规则将交给 " +
      E(destination(provider)) +
      "。请先遮盖敏感信息。";
function checkProfile(row) {
  if (
    !["anthropic", "compatible"].includes(row.kind) ||
    !/^[-\w./:@+]{1,160}$/.test(row.id)
  )
    throw Error("请填写服务商提供的模型 ID。");
  if (webEdition) WebAI.endpoint(row.base, row.kind);
  let url;
  try {
    url = new URL(row.base);
  } catch {
    throw Error("请填写服务商的完整 API 地址。");
  }
  if (
    url.username ||
    url.password ||
    url.hash ||
    url.search ||
    !/^\/[a-z0-9._~/-]*$/i.test(url.pathname) ||
    (url.protocol !== "https:" &&
      !(
        url.protocol === "http:" &&
        url.hostname === "127.0.0.1" &&
        +url.port >= 1024 &&
        url.port !== "4871"
      ))
  )
    throw Error(
      "请用 HTTPS 地址或本机 http://127.0.0.1:端口/v1。密钥请单独填写。",
    );
  return {
    kind: row.kind,
    id: row.id,
    base: url.href.replace(/\/+$/, ""),
    key: "",
  };
}
function rememberModel() {
  if (!desktopSession) return;
  try {
    localStorage.setItem(
      "ink.models",
      JSON.stringify(custom.map(({ kind, id, base }) => ({ kind, id, base }))),
    );
    localStorage.setItem("ink.selected", modelKey(provider));
  } catch {}
}
function selectModel(c) {
  userChoice = true;
  if ($("#dual")) $("#dual").checked = false;
  provider = c;
  rememberModel();
  if (!creating && !isLibrary() && !big) render();
}
function checkReady(image, target = provider) {
  if (image && target.vision === false)
    throw Error("所选模型仅支持文字。评审图片可选千问 VL 或 DeepSeek Flash。");
  if (presetFor(target) && !cloudReady(target) && !target.key)
    throw Error("请先填写 " + presetFor(target).name + " 的 API Key。");
  if (target.base && !localOnly(target) && !target.key)
    throw Error("请先为此模型填写本页使用的 API 密钥。");
  if (target.kind === "ollama" && !installed.some((m) => m.id === target.id))
    throw Error("所选本机模型不可用，请启动 Ollama 后刷新或手动切换。");
}
async function refreshModels() {
  if (!desktopSession) return;
  try {
    const res = await fetch("/api/models", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Ink-Session": desktopSession.content,
      },
      body: "{}",
    });
    const data = await res.json();
    if (!res.ok) throw Error(data.error);
    installed = data.models;
    if (
      !userChoice &&
      !running &&
      creating &&
      $(".modelEdit")?.hidden &&
      !dlg.open
    ) {
      const local = installed.find((m) => m.vision && m.id.includes("qwen"));
      if (local) provider = local;
    }
    localMessage = installed.length
      ? "已找到 " + installed.length + " 个本机模型"
      : "未找到已安装的本机模型";
    if (provider.kind === "ollama")
      provider = installed.find((c) => c.id === provider.id) || provider;
  } catch (e) {
    localMessage = e instanceof TypeError ? "本机服务未连接" : e.message;
  }
  if ((dlg.open || creating) && $("#modelArea")) paintModelSelect();
}
if (webEdition)
  addEventListener("pagehide", () => {
    tokens.clear();
    for (const c of custom) c.key = "";
    document
      .querySelectorAll('input[type="password"]')
      .forEach((el) => (el.value = ""));
    if ($("#modelChoice")) {
      clearEditor();
      paintModelSelect();
    }
  });
function initModels() {
  if (!desktopSession) return;
  try {
    custom = JSON.parse(localStorage.getItem("ink.models") || "[]").map(
      checkProfile,
    );
    const key = localStorage.getItem("ink.selected");
    userChoice = !!key;
    const [kind, id] = JSON.parse(key || "[]");
    if (kind === "ollama" && typeof id === "string") provider = { kind, id };
    else provider = configured().find((m) => modelKey(m) === key) || catalog[0];
  } catch {}
}
let discovered = false;
function discoverModels() {
  if (!desktopSession || discovered) return;
  discovered = true;
  refreshModels();
}
function modelPicker() {
  return `<div id="modelArea"><div class="modelLine"><label for="modelChoice">评审模型</label>${btn("addModel", "plus", "自定义", "link")}</div>
 <div class="brandPicks"></div><div class="selectFrame"><span class="modelIcon"></span><select id="modelChoice"></select>${icon("down", 15)}</div>
 <div class="modelInfo"></div><div class="modelEdit" hidden></div></div>`;
}
function paintModelSelect() {
  const sel = $("#modelChoice");
  if (!sel) return;
  const options = configured();
  if (!options.some((c) => modelKey(c) === modelKey(provider)))
    options.push(provider);
  sel.innerHTML = options
    .map(
      (c, i) =>
        `<option value="${i}" ${modelKey(c) === modelKey(provider) ? "selected" : ""}>${E(displayModel(c))}${c.vision === false ? " · 仅文字" : ""}${c.base ? " · " + E(destination(c)) : ""}</option>`,
    )
    .join("");
  sel.onchange = () => {
    const next = options[+sel.value];
    if (presetFor(next)) return selectPreset(next);
    selectModel(next);
    clearEditor();
    paintModelSelect();
    if (provider.base && !localOnly(provider) && !provider.key)
      modelEditor(provider);
  };
  const local =
    installed.find((c) => c.vision !== false && c.id.includes("qwen")) ||
    installed[0];
  $(".brandPicks").innerHTML = [
    catalog[0],
    catalog[1],
    ...(local ? [local] : []),
  ]
    .map((c, i) => {
      const title = ["通义千问", "DeepSeek", "本机"][i],
        on = c.kind === provider.kind;
      return btn(
        "quick-" + i,
        "",
        (i === 2 ? icon("chip", 16) : badge(c)) + "<span>" + title + "</span>",
        "brandPick" + (on ? " selected" : ""),
        "",
        'aria-pressed="' + on + '"',
      );
    })
    .join("");
  $(".brandPicks")
    .querySelectorAll("button")
    .forEach(
      (el, i) =>
        (el.onclick = () => {
          if (i < 2) selectPreset(catalog[i]);
          else {
            selectModel(local);
            clearEditor();
            paintModelSelect();
          }
        }),
    );
  $(".modelIcon").innerHTML = badge(provider);
  const ready = cloudReady(provider);
  $(".modelInfo").innerHTML = presetFor(provider)
    ? `<span>${provider.vision ? "支持图片与文字" : "仅支持文字"} · ${ready ? "已填密钥" : "未填密钥"}</span>${btn("apiKey", "", ready ? "管理密钥" : "填写密钥", "link")}`
    : provider.base
      ? btn("editModel", "", "编辑 / 密钥", "link") +
        btn("removeModel", "", "移除", "link")
      : `<span>${E(localMessage || "正在查找本机模型…")}</span>${btn("refreshModels", "", "刷新本机", "link")}`;
  if ($("#dataUse"))
    $("#dataUse").innerHTML = webEdition
      ? icon("lock", 14) +
        "<span>提交后发送至 " +
        E(destination(provider)) +
        " · 请先脱敏，可能计费</span>"
      : $(".compareForm")
        ? "点击「开始复核」后发送至 " + E(destination(provider)) + "。"
        : creating
          ? icon(localOnly(provider) ? "shield" : "lock", 14) +
            "<span>" +
            (localOnly(provider)
              ? "由 " + E(destination(provider)) + " 处理，提交前可更换模型"
              : "提交后将发送至 " + E(destination(provider)) + "，请先脱敏") +
            "</span>"
          : startNotice();
}
function bindModels() {
  discoverModels();
  if (creating && !userChoice && !running) {
    const local = installed.find((m) => m.vision && m.id.includes("qwen"));
    if (local) provider = local;
  }
  paintModelSelect();
  if ((webEdition || !creating) && presetFor(provider) && !cloudReady(provider))
    credential(provider, !creating);
  if (!creating && provider.base && !localOnly(provider) && !provider.key)
    modelEditor(provider);
}
function modelEditor(old) {
  userChoice = true;
  const pane = $(".modelEdit");
  pane.hidden = false;
  pane.innerHTML = `<label class="field">接口类型<select id="protocol"><option value="compatible">OpenAI 兼容 · Chat Completions</option><option value="anthropic">Anthropic · Messages</option></select></label>
  <label class="field">API 地址<input id="modelBase" maxlength="360" autocomplete="off" placeholder="https://服务商域名/v1" value="${E(old?.base)}"></label>
  <label class="field">模型 ID<input id="modelId" maxlength="160" autocomplete="off" placeholder="填写服务商列出的模型名称" value="${E(old?.id)}"></label>
  <label class="field">API 密钥<input id="modelSecret" type="password" autocomplete="off" maxlength="4096" placeholder="${webEdition ? "仅在当前页面有效" : "只在当前页有效，本机接口可留空"}"></label>
  <p class="fine">${webEdition ? "请使用可信的 HTTPS 接口，需允许本站跨域访问（CORS）。配置仅在本页有效。上传设计稿请选择视觉模型。" : "地址与模型 ID 会保存在此浏览器。仅填写可信地址，发送图片请选支持视觉的模型。所有模型共用内置评审规则。"}</p>
  <div class="editActions">${btn("hideModel", "", "取消", "ghost")}${btn("persistModel", "", "保存并选用", "outline")}</div>`;
  const kind = $("#protocol"),
    base = $("#modelBase"),
    secret = $("#modelSecret");
  kind.value = old?.kind || "compatible";
  secret.value = old?.key || "";
  base.oninput = () => {
    secret.value = "";
  };
  kind.onchange = () => {
    secret.value = "";
    base.value =
      kind.value === "anthropic" ? "https://api.anthropic.com/v1" : "";
  };
  pane.onkeydown = (e) => {
    if (e.key === "Enter" && e.target.matches("input")) {
      e.stopPropagation();
      e.preventDefault();
      pane.querySelector("[data-op=persistModel]").click();
    }
  };
  pane.querySelector("[data-op=persistModel]").onclick = () => {
    try {
      const next = checkProfile({
        kind: kind.value,
        id: $("#modelId").value.trim(),
        base: base.value.trim(),
      });
      next.key = secret.value.trim();
      if (!localOnly(next) && !next.key) throw Error("请填写 API 密钥。");
      if (
        webEdition &&
        (!/^[\x21-\x7e]{1,4096}$/.test(next.key) ||
          (next.key.length >= 8 &&
            (next.id.includes(next.key) || next.base.includes(next.key))))
      )
        throw Error("请只在密钥栏填写有效的 API Key。");
      custom = custom
        .filter((c) => c !== old && modelKey(c) !== modelKey(next))
        .concat(next);
      selectModel(next);
      pane.hidden = true;
      pane.innerHTML = "";
      paintModelSelect();
      if (errorLine()) errorLine().textContent = "";
      $("#modelChoice").focus();
    } catch (e) {
      fail(e.message);
    }
  };
  (old ? secret : base).focus();
}
function modelsBox() {
  modal(
    "选择评审模型",
    modelPicker() +
      '<p id="dataUse" class="fine"></p><div class="end">' +
      btn("close", "", "完成", "primary") +
      "</div>",
  );
  bindModels();
}
function modelButton() {
  return btn(
    "models",
    "",
    badge(provider) +
      "<span>" +
      E(displayModel(provider)) +
      "</span>" +
      icon("down", 15),
    "outline modelBtn",
    "选择评审模型 · " + displayModel(provider) + " · " + destination(provider),
    running ? "disabled" : "",
  );
}
let running = null;
const liveButton = (q) =>
  running?.project === q
    ? btn("cancelAI", "close", "取消评审", "outline")
    : btn(
        "review",
        "spark",
        q.demo && compare
          ? "评审原稿"
          : q.aiError
            ? q.retryImage
              ? "重试复核"
              : "重试评审"
            : q.aiDone
              ? "重新评审"
              : "AI 评审",
        "primary",
        "",
        "" + (running ? "disabled" : ""),
      );
function statusPanel() {
  if (running?.project === p)
    return `<div class="reviewState" role="status"><span class="orbit">${icon("spark", 26)}</span><h3>${E(running.model)} 正在${running.comparing ? "复核改稿" : "评审"}</h3><p>${running.comparing ? "正按原发现逐条比对，原稿和处理进度会保留。" : p.image ? "已提交设计稿与任务，正在核对界面证据。" : "已提交文字材料，正在检查判断依据。"}结果会自动显示在这里。</p><span class="elapsed">已等待 0 秒</span>${btn("cancelAI", "", "取消评审", "outline")}</div>`;
  if (p.aiError)
    return `<div class="reviewState" role="alert">${icon("info", 28)}<h3>${p.aiError === "cancelled" ? "评审已取消" : "本次评审未完成"}</h3><p>${p.aiError === "cancelled" ? "稿件和上次结果已保留。" : E(p.aiError)}</p>${liveButton(p)}${!p.fresh ? btn("previous", "", "查看原报告", "link") : ""}</div>`;
  return "";
}
function blankReport() {
  if (live)
    return `<div class="empty"><span class="orbit still">${icon("spark", 24)}</span><h3>${p.fresh ? "可以开始评审了" : "没有足够证据确认问题"}</h3><p>${p.fresh ? startNotice() : E(p.report.summary)}</p>${liveButton(p)}${p.fresh ? btn("add", "plus", "手动添加", "outline") : btn("plan", "file", "查看验证计划", "outline")}</div>`;
  return `<div class="empty">${icon("spark", 30)}<h3>${p.fresh ? "手动评审" : "暂无发现"}</h3><p>${p.fresh ? "这是离线版。请在网页版或本机应用中使用 AI 评审。" : E(p.report.summary)}</p>${btn("prompt", "copy", "获取评审指令", "primary")}${btn("import", "upload", "导入结果", "outline")}</div>`;
}
function dataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(Error("读取设计稿失败。"));
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(blob);
  });
}
async function sendReview(input, signal) {
  if (webEdition) return WebAI.review(input, signal);
  if (!desktopSession) throw Error("离线文件无法调用模型。");
  const response = await fetch("/api/review", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Ink-Session": desktopSession.content,
    },
    body: JSON.stringify(input),
    signal: signal,
  });
  const body = await response.json();
  if (!response.ok) {
    if (response.status === 403) {
      const page = await (
        await fetch("/", { cache: "no-store", signal: signal })
      ).text();
      const token = page.match(/name="ink-session" content="([a-f0-9]{64})"/);
      if (token) desktopSession.content = token[1];
    }
    throw Error(body.error || "评审未完成。请稍后重试。");
  }
  return body.report;
}
async function startReview(revisionImage = "", dual = false) {
  if (!live || running) return;
  try {
    checkReady(p.demo || p.image);
  } catch (e) {
    modelsBox();
    fail(e.message);
    return;
  }
  const connection = connectProfile(provider);
  let target = p;
  if (p.demo) {
    const sample = p,
      optimized = after,
      img = await dataUrl(await imageBlob(sample.id, optimized));
    if (p !== sample || running || !$(".reviewDesk")) return;
    target = {
      title: sample.title + (optimized ? " · 优化稿" : " · 原稿"),
      image: img,
      task: sample.task,
      groups: sample.groups,
      done: [],
      fresh: true,
      report: {
        summary: "尚未形成评审结论。",
        findings: [],
        verify: "结论待核实。",
      },
    };
    addProject(target);
  }
  const ctrl = new AbortController(),
    since = Date.now(),
    job = {
      project: target,
      ctrl,
      model: displayModel(connection),
      comparing: !!revisionImage,
    };
  running = job;
  target.aiError = "";
  if (big) full();
  placing = false;
  render();
  if (innerWidth < 900 && !isLibrary())
    $(".report").scrollIntoView({ block: "nearest" });
  const tick = setInterval(() => {
    const el = $(".elapsed");
    if (el && running === job)
      el.textContent =
        "已等待 " + Math.floor((Date.now() - since) / 1000) + " 秒";
  }, 1000);
  const { title, task, groups, image } = target;
  try {
    const body = {
      report: await sendReview(
        {
          title,
          task,
          groups,
          image: revisionImage || image,
          provider: connection,
          ...(revisionImage ? { prior: target.report.findings } : {}),
          ...(revisionImage && dual ? { original: image } : {}),
        },
        ctrl.signal,
      ),
    };
    if (revisionImage) {
      if (ctrl.signal.aborted) throw Error();
      const result = Ink.comparison(body.report, target.report.findings.length);
      if (target.revision)
        projects.push({
          ...target,
          title:
            title.slice(0, 57) +
            " · 复核历史 " +
            new Date().toLocaleTimeString("zh-CN"),
          id: "local" + projects.length,
          report: structuredClone(target.report),
        });
      target.revision = {
        result,
        model: job.model,
        image: revisionImage,
        dual,
      };
      target.saved = false;
      delete target.retryImage;
      dirty = true;
      if (p === target && !creating && !isLibrary() && !isCover() && !dlg.open)
        viewRevision();
      return;
    }
    const result = Ink.parse(JSON.stringify(body.report));
    if (ctrl.signal.aborted) throw Error();
    if (!target.fresh || target.sheets) {
      const snapshot = {
        ...target,
        title:
          title.slice(0, 58) +
          " · 历史 " +
          new Date().toLocaleTimeString("zh-CN"),
        trial: undefined,
        id: "local" + projects.length,
        saved: true,
        aiError: "",
      };
      projects.push(snapshot);
    }
    Object.assign(target, {
      design: undefined,
      sheets: undefined,
      revision: undefined,
      retryImage: undefined,
      report: result,
      model: job.model,
      done: [],
      aiDone: true,
      fresh: false,
      saved: false,
      aiError: "",
    });
    dirty = true;
    if (p === target) {
      active = result.findings.length ? 0 : -1;
      filter = "全部";
      pins = true;
      zoom = 100;
    }
  } catch (err) {
    target.retryImage = revisionImage;
    target.retryDual = dual;
    target.aiError = ctrl.signal.aborted
      ? "cancelled"
      : err instanceof TypeError
        ? webEdition
          ? "未能处理模型响应，请检查接口和返回格式。"
          : "本机服务未连接。请双击 Ink Design Skills.app 启动后，回到这里重试。"
        : err.message || "未收到完整报告，请重试。";
  } finally {
    clearInterval(tick);
    running = null;
    if (creating) {
      $("#brief [value=review]").disabled = false;
    } else if (!isLibrary() && !isCover()) {
      if (big) full();
      render();
      if (p === target && !dlg.open && !target.aiError && innerWidth < 900)
        $(".report").scrollIntoView({ block: "start" });
    }
    if (creating || p !== target || isLibrary() || isCover())
      toast(
        target.title +
          (target.aiError
            ? " · 未完成，请返回项目查看"
            : " · 评审完成，请从项目列表查看"),
      );
    else if (!target.aiError)
      toast(
        revisionImage
          ? "改稿复核完成"
          : "评审完成 · " + target.report.findings.length + " 条发现",
      );
  }
}
const presets = [
  ["auto", "自动匹配", []],
  ["work", "B 端工作台", ["business", "tables", "search", "architecture"]],
  ["consumer", "C 端体验", ["mobile", "trust", "membership", "search"]],
  ["entry", "表单与流程", ["forms", "flow", "writing", "business"]],
  ["ads", "运营活动", ["campaign", "rewards", "psychology", "print"]],
  ["identity", "品牌与海报", ["identity", "print", "campaign", "visual"]],
  ["mind", "设计心理", ["psychology", "writing", "visual", "trust"]],
  ["analysis", "数据与研究", ["metrics", "research", "visual", "tables"]],
  ["system", "组件与动效", ["system", "motion", "visual", "writing"]],
];
const shortNames = [
  "业务与权限",
  "操作与恢复",
  "视觉与可达性",
  "消费与信任",
  "数据与度量",
  "研究与验证",
  "表格与批量",
  "录入与表单",
  "搜索与筛选",
  "移动与引导",
  "会员与权益",
  "运营与广告",
  "任务与激励",
  "品牌识别",
  "海报与版式",
  "设计心理",
  "文案与情绪",
  "反馈与动效",
  "信息架构",
  "组件与交付",
];
function scopeField(selected = []) {
  return `<fieldset class="scope"><legend>评审场景<span class="scopeHint"></span></legend>
 <div class="scopeLine"><label>${icon("layers", 16)}<select id="scene" aria-label="评审场景">${presets.map(([id, name]) => '<option value="' + id + '">' + name + "</option>").join("")}<option value="custom" disabled>自选专题</option></select>${icon("down", 15)}</label>
 ${btn("expandFocus", "gear", "全部专题", "outline", "", "aria-expanded=false")}</div>
 <div class="checks">${groups.map(([id, t, ic], i) => `<label title="${t}"><input type="checkbox" name="group" value="${id}" ${selected.includes(id) ? "checked" : ""}>${icon(ic, 15)}<span>${shortNames[i]}</span>${icon("check", 12)}</label>`).join("")}</div></fieldset>`;
}
function bindScope() {
  const select = $("#scene"),
    tray = $(".scope .checks"),
    toggle = $("[data-op=expandFocus]");
  const inputs = [...tray.querySelectorAll("input")];
  function sync() {
    const chosen = inputs.filter((c) => c.checked).map((c) => c.value);
    const matching = presets.find(
      (x) =>
        x[2].length === chosen.length &&
        x[2].every((id) => chosen.includes(id)),
    );
    select.value = matching?.[0] || "custom";
    const order =
      matching && matching[2].length
        ? matching[2]
        : chosen.length
          ? chosen
          : ["business", "visual", "metrics", "trust"];
    const expanded = tray.classList.contains("expanded");
    inputs.forEach((c) => {
      c.parentElement.hidden = !expanded && !order.includes(c.value);
    });
    const count = rules.filter((r) => chosen.includes(r.id)).length;
    $(".scopeHint").innerHTML = chosen.length
      ? btn(
          "clearScope",
          "",
          chosen.length + " 个专题 · " + Math.min(36, count) + " 条候选 · 清空",
          "link",
        )
      : `从 ${rules.length} 条中匹配`;
    toggle.setAttribute("aria-expanded", String(expanded));
    toggle.innerHTML = icon("gear", 15) + (expanded ? "收起专题" : "全部专题");
  }
  select.onchange = () => {
    const ids = presets.find((p) => p[0] === select.value)?.[2] || [];
    inputs.forEach((c) => (c.checked = ids.includes(c.value)));
    tray.classList.remove("expanded");
    sync();
  };
  tray.onchange = () => {
    if (!tray.classList.contains("expanded")) tray.classList.add("expanded");
    sync();
  };
  toggle.onclick = () => {
    tray.classList.toggle("expanded");
    sync();
  };
  sync();
}
let sceneTab = "auto";
function sceneMatches(r) {
  const scene = presets.find((x) => x[0] === sceneTab);
  return !scene?.[2].length || scene[2].includes(r.id);
}
function holdDraft() {
  const form = $("#main #brief");
  if (!creating || !form) return;
  imageSerial++;
  const fd = new FormData(form);
  workspaceDraft = {
    image: draftImage,
    auto: form.elements.title.dataset.auto,
    title: fd.get("title"),
    task: fd.get("task"),
    groups: fd.getAll("group"),
  };
}
const inkIllustration = "assets/ink-review.webp";
function objectMark(i) {
  return `<span aria-hidden="true" class="objectMark obj${i}"><img src="assets/ink-objects.webp" alt=""></span>`;
}
function emptyCanvas() {
  return (
    `<span class="inspectMini" aria-hidden="true" style="background-image:url(assets/ink-upload.webp)"></span>` +
    '<strong>拖入你的设计稿</strong><span class="sub">支持 PNG、JPG、WebP，单张最大 12 MB</span><span class="uploadButton">' +
    icon("upload", 17) +
    '选择设计稿</span><span class="pasteTip">或按 <kbd>⌘</kbd><kbd>V</kbd> 粘贴截图</span>'
  );
}
function picture(src) {
  const side = $(".sourceBoard");
  if (!side) return;
  side.classList.toggle("hasImage", !!src);
  $("#dropLabel").innerHTML = src
    ? '<img alt="待评审的设计稿" src="' + src + '">'
    : emptyCanvas();
  const thumb = $("#dropLabel img");
  $(".dimensions").textContent = "";
  if (thumb)
    thumb.onload = () => {
      if (thumb.isConnected)
        $(".dimensions").textContent =
          thumb.naturalWidth + " × " + thumb.naturalHeight;
    };
}
function compose(q) {
  returnDraft = false;
  creating = true;
  big = false;
  placing = false;
  document.body.classList.remove("big");
  document.body.classList.add("onHome");
  dlg.close();
  if (dlg.contains($("#notice"))) document.body.append($("#notice"));
  dlg.innerHTML = "";
  locationFor("#new");
  head();
  $("#main").innerHTML = `<form id="brief" class="workForm">
 <section class="sourceBoard" aria-label="设计稿">
 <div class="boardHead"><span>${icon("image", 17)}设计稿<span class="dimensions"></span></span>
 ${btn("settings", "down", "评审设置", "mobileSettings")}<div class="imageCommands">${btn("enlarge", "expand", "放大", "outline")}${btn("change", "replace", "替换", "outline")}${mini("discard", "trash", "移除图片")}</div></div>
 <label id="drop" class="drop"><input type="file" id="image" class="visuallyHidden" accept="image/png,image/jpeg,image/webp"><div id="dropLabel"></div></label>
 <div class="fromImage">${btn("redraw", "wand", "直接改稿", "black", "使用当前设计稿创建高保真方案")}<span>无需先生成报告</span></div>
 <section class="gallery"><div class="galleryTitle"><h2>从示例开始${webEdition ? " · 无需密钥" : ""}</h2>${btn("trials", "", "查看 AI 试评" + icon("right", 14), "link")}</div>
 <div class="previews">${[scenarios[0], scenarios[2], scenarios[1]].map((s, i) => `<button type="button" data-op="pick-${s.id}" class="sampleCard art${i}">${objectMark(i)}<span><strong>${s.title}</strong><small>${["数据看板", "移动端", "业务流程"][i]} · ${s.report.findings.length} 条发现</small></span>${icon("external", 15)}</button>`).join("")}</div></section></section>
 <aside class="setup"><div class="setupBody"><div class="setupTitle"><h1>新建评审<span class="miniSpark">${icon("spark", 23)}</span></h1>${btn("resetForm", "restore", "重置", "ghost")}</div>
 <label class="field">项目名称<input name="title" autocomplete="off" value="${E(q.title)}" maxlength="80" placeholder="选择设计稿后自动命名"></label>
 <label class="field"><span>用户任务与限制 <small>选填</small></span><textarea name="task" maxlength="5000" placeholder="谁在什么场景下，想完成什么？&#10;也可以只输入文字需求进行评审。">${E(q.task)}</textarea></label>
 ${scopeField(q.groups)}
 ${modelPicker()}</div>
 <div class="formBottom"><p class="error" role="alert"></p><div class="end"><button type="submit" class="outline">仅预览</button><button type="submit" value="review" class="primary" ${running ? "disabled" : ""}>${icon("spark")}开始 AI 评审<kbd>⌘ ↵</kbd></button></div><p id="dataUse" class="fine"></p></div></aside></form>`;
  if (q.auto) $("#brief [name=title]").dataset.auto = q.auto;
  picture(draftImage);
  $("#drop").onclick = (e) => {
    if (draftImage && e.target !== $("#image")) {
      e.preventDefault();
      act("enlarge");
    }
  };
  $("#brief").oninput = () => {
    if (errorLine()) errorLine().textContent = "";
  };
  $("#open").onchange = (e) => restore(e.target.files[0]);
  scrollTo(0, 0);
}
function isCover() {
  return !location.hash || location.hash === "#home";
}
function locationFor(hash) {
  if (location.hash !== hash) history.pushState(null, "", hash);
}
const hasDraft = () =>
  live &&
  !!(
    workspaceDraft?.image ||
    workspaceDraft?.task ||
    workspaceDraft?.title ||
    workspaceDraft?.groups?.length
  );
let showcase = 0,
  visitedDesk = false;
const exhibits = [
  ["评审标注", "查看评审报告"],
  ["改稿对照", "对照原稿与优化稿"],
  ["交互原型", "试用两版原型"],
  ["高保真稿", "查看两版高保真改稿"],
];
const displayOrder = [0, 2, 1];
function exhibitArt(sample) {
  if (showcase === 3) return art(sample.id, "study");
  if (showcase === 2) {
    const { a } = sample.design?.spec || Drafts.seed(sample);
    return `<span class="draftPeek"><span>A</span>${E(a.heading)}<span>B</span></span>
     <span class="draftList">${a.items.map((item) => `<span><i></i>${E(item.label)}<b>${E(item.value)}</b></span>`).join("")}<span>${E(a.action)} ${icon("arrow", 12)}</span></span>`;
  }
  // Preview only the original artwork embedded with each demo. Keep SVG ids distinct in the split view.
  if (showcase === 1)
    return `<span class="splitOld">${art(sample.id).replaceAll('id="', 'id="old-').replaceAll("url(#", "url(#old-")}</span>${art(sample.id, true)}<i class="splitKnob">${icon("swap", 14)}</i>`;
  const idx = sample.id === "case2" ? 2 : 0;
  const pin = sample.report.findings[idx].pin;
  return `${art(sample.id)}<i class="coverPin ${sev(sample.report.findings[idx].severity)}" style="left:${pin[0]}%;top:${pin[1]}%">${idx + 1}</i>`;
}
function exhibitsHTML() {
  const questions = [
    [
      "销售额里包含退款订单吗？",
      "给销售额补上统计口径",
      "选择指标，核对导出范围",
      "突出净销售额与渠道贡献",
    ],
    [
      "免费试用 7 天，第 8 天扣多少？",
      "在开通前说清续费条件",
      "选择套餐，核对扣款日期",
      "用时间线说明扣款日",
    ],
    [
      "全选包含其他页的订单吗？",
      "显示已选范围与异常订单",
      "勾选订单，核对发货范围",
      "用侧栏核对本次发货单",
    ],
  ];
  return displayOrder
    .map((index, i) => {
      const s = scenarios[index],
        n = s.report.findings.length;
      return `<button class="piece cover${i}" type="button" data-op="exhibit-${index}" aria-label="${s.title} · ${exhibits[showcase][1]}">
     <span class="plate" aria-hidden="true">
      <span class="device mode${showcase}">${exhibitArt(s)}</span>
      <span class="prop"><img src="assets/ink-objects.webp" alt=""></span>
      <span class="cornerAction">${icon("external", 20)}</span>
     </span>
     <span class="pieceName"><strong>${s.title}</strong><small>${[n + " 条发现", "前后对照", "A / B 两版", "A / B 两版"][showcase]}</small></span>
     <span class="question">${questions[i][showcase]}</span>
    </button>`;
    })
    .join("");
}
function showCover() {
  const variants = exhibits
    .map(([label], i) =>
      btn("mode-" + i, "", label, "", "", `aria-pressed="${i === showcase}"`),
    )
    .join("");
  $("#main").innerHTML = `<div class="folioPage">
  <section class="coverHero" aria-label="产品介绍">
   <div class="pitch">
    <div class="byline">${icon("spark", 19)}${live ? "AI 设计评审助手" : "设计评审助手 · 离线版"}</div>
    <h1>从一张设计稿，<br>到两版<span>${live ? "高保真稿" : "交互原型"}<svg width="301" height="22" viewBox="0 0 301 22" fill="none" preserveAspectRatio="none" aria-hidden="true"><path d="M4 16C63 3 198 -3 297 11C217 6 94 9 5 21C1 22 -2 18 4 16Z" fill="currentColor"/><path d="M142 16Q238 3 284 14Q205 10 142 16Z" fill="currentColor"/></svg></span>。</h1>
    ${webEdition ? `
    <p class="caseLead"><strong>会员免费试用 7 天，第 8 天扣多少？</strong><br>看看原稿漏了什么，再对比两种写清费用的改法。</p>
    <div class="heroActions">
      <a class="studyAction" href="#study-2">看两版改稿${icon("arrow", 19)}</a>
      ${btn("new", "", hasDraft() ? "继续草稿" : "评我的设计稿", "goReview")}
    </div>
    <div class="coverTerms">看示例无需密钥。评自己的稿请先脱敏并自备 API Key。<br>提交的材料会发给所选模型，调用可能计费。</div>` : `
    <p>${live ? "AI 在原稿上标出问题，解释原因和改法。<br>对比两版高保真改稿，导出图片与评审报告。" : "打开示例，体验问题标注、改稿对照和原型导出。离线版支持手动评审，自动评审请使用本机应用。"}</p>
    <div class="heroActions">${btn("new", "", (hasDraft() ? "继续草稿" : "开始评审") + icon("arrow", 21), "goReview")}${btn("example", "", '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9.5" stroke="currentColor" stroke-width="1.7"/><path d="M10 8.7v6.6l5.4-3.3z" fill="currentColor" stroke="currentColor" stroke-linejoin="round"/></svg>体验示例', "tryExample")}</div>`}
   </div>
   <div class="heroArt"><div class="heroFigure"><img fetchpriority="high" src="${inkIllustration}" width="1536" height="1024" alt="蓝色小助手用放大镜查看设计稿上的图表"></div><button type="button" class="inspectHero" aria-label="用放大镜检查设计稿" aria-expanded="false"><span class="shine"></span><span class="beam"></span><span class="glint">✦</span><span class="scanner"></span></button><div class="heroTip" hidden>${btn("example", "", "<b>1</b>销售额里包含退款吗？" + icon("arrow", 16))}</div></div>
  </section>
  <section class="showcase" aria-label="评审案例">
   <div class="caseBar"><h2>评审案例</h2><div role="group" class="outputSwitch" aria-label="选择查看的成果">${variants}</div></div>
   <div class="pieces">${exhibitsHTML()}</div>
  </section>
  <section class="ruleShelf" aria-label="按场景浏览规则">
    <div><h2>设计评审规则库</h2><p>${rules.length} 条规则，覆盖 ${groups.length} 个专题。选择场景，查看案例与验证方法。</p></div>
    <div>${presets
      .slice(1)
      .map(([id, t]) => btn("browse-" + id, "", t + icon("external", 16)))
      .join("")}</div>
  </section>
  <footer class="coverFoot">${webEdition ? '<a class="link" href="https://github.com/ink110/ink-design-skills" target="_blank" rel="noopener noreferrer">Ink Design Skills · GitHub ↗</a>' : "<span>Ink Design Skills</span>"}<div>${btn("trials", "", "AI 试评记录")}${btn("install", "", "安装 Skill")}${btn("help", "", "使用指南")}</div></footer>
  </div>`;
  const area = $(".heroArt"),
    explore = $(".inspectHero"),
    tip = $(".heroTip");
  const track = (e) => {
    const box = area.getBoundingClientRect();
    area.style.setProperty(
      "--dx",
      ((e.clientX - box.left) / box.width - 0.5) * 100 + "%",
    );
    area.style.setProperty(
      "--dy",
      ((e.clientY - box.top) / box.height - 0.5) * 100 + "%",
    );
  };
  area.onpointermove = track;
  area.onpointerleave = () => {
    area.style.removeProperty("--dx");
    area.style.removeProperty("--dy");
  };
  const reveal = (on) => {
    tip.hidden = !on;
    explore.setAttribute("aria-expanded", on);
  };
  explore.onclick = () => reveal(tip.hidden);
  area.onkeydown = (e) => {
    if (e.key === "Escape" && !tip.hidden) {
      reveal(false);
      explore.focus();
    }
  };
}
function head() {
  const cover = isCover(),
    library = isLibrary();
  document.body.classList.toggle("atCover", cover);
  document.body.classList.toggle("atLibrary", library);
  document.title =
    (cover
      ? live
        ? "AI 设计评审"
        : "离线设计评审"
      : library
        ? "评审规则库"
        : creating
          ? "新建评审"
          : "评审工作台") + " · Ink Design Skills";
  $("#head").inert = false;
  $("#head").innerHTML =
    `<div class="wrap nav"><a class="brand" href="#home" aria-label="Ink Design Skills 首页"><img src="assets/mark.svg" alt=""><span><img src="assets/wordmark.svg" alt="Ink Design Skills"></span></a>
 <nav aria-label="主导航"><a class="homeLink" href="#home" ${cover ? 'aria-current="page"' : ""}>首页</a>
 <a href="#desk" ${!cover && !library ? 'aria-current="page"' : ""} ${creating || (live && (!visitedDesk || returnDraft)) ? 'data-op="new"' : ""}>评审工作台</a>
 <a href="#rules" ${library ? 'aria-current="page"' : ""}>规则库</a>
 ${btn("projects", "", "项目列表", "navProjects")}${live || cover ? "" : btn("trials", "", "AI 试评", "trialNav")}</nav>
 <div class="actions">${btn("install", "terminal", "<span>安装 Skill</span>", "ghost", "安装 Skill")}${mini("help", "question", "使用指南")}${btn("more", "menu", "更多", "moreActions", "更多功能")}<i></i>
 ${creating ? `<label class="openFile">${icon("folder", 17)}打开项目<input type="file" id="open" class="visuallyHidden" accept=".json"></label>` : btn("new", "plus", hasDraft() ? "继续草稿" : "新建评审", "primary")}</div></div>`;
}
function render() {
  if (creating) {
    holdDraft();
    creating = false;
  }
  document.body.classList.remove("onHome");
  document.body.classList.toggle("big", big);
  head();
  if (isCover()) {
    showCover();
    return;
  }
  if (isLibrary()) {
    library();
    return;
  }
  discoverModels();
  $("#main").innerHTML =
    `<div class="wrap reviewDesk"><div class="intro">${p.demo ? objectMark(displayOrder.indexOf(Number(p.id.slice(-1)))) : p.image ? '<span class="objectMark projectImage" aria-hidden="true"><img alt="" src="' + E(p.image) + '"></span>' : ""}<div class="introText"><div class="line"><h1>${btn("projects", "", E(p.title) + icon("down", 22), "project", "切换评审 · " + p.title)}</h1>${p.demo ? '<span class="sample">示例</span>' : p.trial ? '<span class="sample">AI 试评</span>' : mini("brief", "edit", "编辑项目")}</div>
 <div class="desc">${icon(p.type.startsWith("C") ? "phone" : "screen", 16)}<span>${E(p.type)}</span><i></i><span class="task" title="${E(p.task)}">${p.image ? E(p.task) : p.groups.length ? p.groups.map((g) => groups.find((v) => v[0] === g)[1]).join(" · ") : "按任务自动匹配"}</span></div></div>
 <div class="actions">${live ? modelButton() + liveButton(p) : btn("prompt", "spark", "AI 评审指令", "outline") + (!p.demo ? btn("import", "upload", "导入结果", "outline") : "")}${live && running?.project === p ? "" : btn("export", "download", live && p.fresh ? "保存项目" : "导出报告", live ? "outline" : "black")}</div></div>
 <section class="desk"><div class="viewer panel"><div class="tools"></div><div class="stage" tabindex="0" role="region" aria-label="设计稿画布"><div class="artboard"></div></div><div class="foot"></div></div>
 <section class="report panel" aria-label="评审发现"></section></section>
 <div class="below"><span>${icon("lock", 14)} ${live ? "评审时发送至 " + E(destination(provider)) + (p.model ? " · 本报告由 " + E(p.model) + " 生成" : " · 可拖入或粘贴设计稿") : "离线版 · 手动评审"}${p.demo ? " · 模拟数据" : " · 刷新前请导出项目"}</span><div>${!live ? '<a class="link" href="http://127.0.0.1:4871/#new" target="_blank" rel="noopener noreferrer">打开本机 AI 版 ↗</a>' : ""}${btn("examples", "layers", "切换示例", "link")}${btn("help", "info", "如何评审自己的设计稿？", "link")}</div></div></div>`;
  tools();
  stageActions();
  draw();
  list();
  foot();
}
let compare = false;
function tools() {
  const visible = running?.project === p;
  $(".tools").innerHTML = `<div class="seg">${
    p.demo
      ? [
          ["before", "原稿", !after && !compare],
          ["after", "优化稿", after && !compare],
          ["compare", "对照", compare],
        ]
          .map(([op, label, on]) =>
            btn(
              op,
              "",
              label,
              on ? "sel" : "",
              "",
              'aria-pressed="' + on + '"',
            ),
          )
          .join("")
      : visible
        ? '<span class="liveTitle">正在评审</span>'
        : btn("add", "plus", "添加发现", "sel") +
          (live
            ? btn("brief", "edit", "任务")
            : btn("prompt", "spark", "手动指令"))
  }</div>
 <div class="option">${btn("pins", pins ? "eye" : "hide", "<span>标注</span>", "ghost", "显示或隐藏标注", `aria-pressed="${pins}"${compare || after || !p.image ? " disabled" : ""}`)}<i></i>${mini("out", "minus", "缩小", zoom <= 50 ? "disabled" : "")}${btn("fit", "", zoom + "%", "zoom", "适应画布")}${mini("in", "plus", "放大", zoom >= 300 ? "disabled" : "")}<i></i>${mini("big", big ? "shrink" : "expand", big ? "退出大图" : "放大画布")}</div>`;
}
function wipe(
  board,
  oldArt = art(p.id, false),
  newArt = art(p.id, true),
  title = "优化稿",
) {
  board.innerHTML = `<div class="wipeNew">${newArt}</div><div class="wipeOld">${oldArt}</div><span class="barHandle">${icon("swap", 17)}</span><input type="range" aria-label="拖动分隔线对照原稿与${title}" class="wipeSlide" min="0" max="100" value="50"><b class="wipeTag">原稿</b><b class="wipeTag other">${title}</b>`;
  board.style.setProperty("--split", "50%");
  const range = board.querySelector("input");
  range.oninput = () => board.style.setProperty("--split", range.value + "%");
}
function stageActions() {
  const stage = $(".stage");
  let pan = null;
  stage.onpointerdown = (e) => {
    if (
      e.button !== 0 ||
      e.pointerType === "touch" ||
      e.target.closest("button,input") ||
      placing ||
      compare ||
      zoom <= 100
    )
      return;
    e.preventDefault();
    stage.setPointerCapture(e.pointerId);
    pan = [e.clientX + stage.scrollLeft, e.clientY + stage.scrollTop];
    stage.classList.add("moving");
  };
  stage.onpointermove = (e) => {
    if (pan) {
      stage.scrollLeft = pan[0] - e.clientX;
      stage.scrollTop = pan[1] - e.clientY;
    }
  };
  stage.onlostpointercapture =
    stage.onpointerup =
    stage.onpointercancel =
      () => {
        pan = null;
        stage.classList.remove("moving");
      };
  function magnify(e, n) {
    const a = $(".artboard"),
      r = a.getBoundingClientRect(),
      x = (e.clientX - r.left) / r.width,
      y = (e.clientY - r.top) / r.height;
    zoom = Math.min(300, Math.max(50, n));
    tools();
    resize();
    const next = a.getBoundingClientRect();
    stage.scrollBy(
      next.left + x * next.width - e.clientX,
      next.top + y * next.height - e.clientY,
    );
  }
  stage.ondblclick = (e) => {
    if (p.image && !placing && !compare && !e.target.closest("button"))
      magnify(e, zoom > 100 ? 100 : 175);
  };
  stage.addEventListener(
    "wheel",
    (e) => {
      if (!p.image || !(e.ctrlKey || e.metaKey) || placing || compare) return;
      e.preventDefault();
      magnify(e, zoom + (e.deltaY > 0 ? -10 : 10));
    },
    { passive: false },
  );
}
function indices() {
  return p.report.findings
    .map((_, i) => i)
    .filter(
      (i) =>
        filter === "全部" ||
        p.report.findings[i].severity === filter ||
        (filter === "未处理" && !p.done.includes(i)) ||
        (filter === "已处理" && p.done.includes(i)),
    );
}
function draw() {
  const artboard = $(".artboard");
  artboard.className = "artboard" + (placing ? " placing" : "");
  if (compare && p.demo) {
    wipe(artboard);
    resize();
    return;
  }
  artboard.innerHTML = p.demo
    ? art(p.id, after)
    : p.image
      ? `<img alt="本次评审设计稿" src="${p.image}">`
      : `<article class="spec"><span>文字材料</span><h2>${E(p.title)}</h2><p>${E(p.task)}</p></article>`;
  if (p.demo) {
    let svg = artboard.querySelector("svg");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", p.title + (after ? "优化示例" : "原始设计"));
  }
  if (p.image && !p.demo)
    $(".artboard img").onload = () => {
      resize();
      locate();
    };
  marks();
  resize();
}
function resize() {
  let s = $(".stage"),
    a = $(".artboard");
  if (!a || !s) return;
  s.classList.toggle("canPan", zoom > 100 && !placing && !compare);
  if (!p.image) {
    a.style.width = (Math.min(s.clientWidth - 50, 540) * zoom) / 100 + "px";
    a.style.fontSize = (14 * zoom) / 100 + "px";
    return;
  }
  const img = $(".artboard img"),
    ratio = p.demo
      ? p.id === "case2"
        ? 412 / 812
        : 1.5
      : img.naturalWidth / img.naturalHeight;
  if (!ratio) return;
  const insets = getComputedStyle(s);
  const gap = Math.max(
    s.clientWidth > 550 ? 52 : 36,
    2 * Math.ceil(parseFloat(insets.paddingLeft)),
  );
  const w =
    (Math.max(
      1,
      Math.min(s.clientWidth - gap, (s.clientHeight - gap) * ratio),
    ) *
      zoom) /
    100;
  a.style.width = w + "px";
  a.style.height = w / ratio + "px";
}
function marks() {
  const a = $(".artboard");
  a.querySelectorAll(".pin,.outlineMark").forEach((el) => el.remove());
  if (placing) {
    a.insertAdjacentHTML(
      "beforeend",
      '<span aria-hidden="true" class="cursor" style="left:' +
        cursor[0] +
        "%;top:" +
        cursor[1] +
        '%"></span>',
    );
    return;
  }
  if (!p.image || compare || after || !pins) return;
  for (const i of indices()) {
    const f = p.report.findings[i];
    if (!f.pin) continue;
    const [x, y] = f.pin,
      sel = i === active,
      col = p.done.includes(i) ? "green" : sev(f.severity);
    if (sel && f.rect) {
      const [l, t, w, h] = f.rect;
      a.insertAdjacentHTML(
        "beforeend",
        `<div class="outlineMark ${col}" style="left:${l}%;top:${t}%;width:${w}%;height:${h}%"></div>`,
      );
    }
    a.insertAdjacentHTML(
      "beforeend",
      btn(
        "issue-" + i,
        "",
        i + 1 + "",
        "pin " +
          col +
          (sel ? " focus" : "") +
          (p.demo
            ? ""
            : " leader" +
              (x > 67 ? " reverse" : "") +
              (y < 25 ? " belowPin" : "")),
        "标注 " + (i + 1) + " · " + f.title,
        `style="left:${x}%;top:${y}%;--x:${x}%;--y:${y}%" aria-pressed="${sel}"`,
      ),
    );
  }
}
function locate() {
  const s = $(".stage"),
    a = $(".artboard"),
    pt = p.report.findings[active]?.pin;
  if (!s || !pt || !p.image || after || compare) return;
  const ar = a.getBoundingClientRect(),
    sr = s.getBoundingClientRect(),
    x = ar.left - sr.left + (ar.width * pt[0]) / 100,
    y = ar.top - sr.top + (ar.height * pt[1]) / 100;
  if (x < 45 || x > s.clientWidth - 45 || y < 45 || y > s.clientHeight - 45)
    s.scrollBy(x - s.clientWidth / 2, y - s.clientHeight / 2);
}
function foot() {
  let ids = indices(),
    ix = ids.indexOf(active),
    f = p.report.findings[active];
  $(".foot").innerHTML = compare
    ? '<span class="caption">' +
      icon("swap", 16) +
      "拖动分隔线查看前后变化</span>" +
      btn("before", "", "退出对照", "link")
    : placing
      ? `<span role="status">放置标注 ${active + 1} · ${cursor.join("%, ")}%</span>${btn("cancelPin", "", "取消", "link")}`
      : !f
        ? `<span class="caption">${icon("info", 16)} ${p.report.findings.length ? "请选择一条发现" : p.demo ? "当前没有发现" : live ? (running?.project === p ? "正在评审，请保留此页面" : p.image ? "设计稿已就绪" : "文字材料已就绪") : "可复制指令给 AI，或手动添加发现"}</span>`
        : `<span class="caption">${after ? icon("spark", 16) : icon("pin", 16)}<span>${after ? "优化示例" : E(f.location)}<b>·</b>${E(f.title)}</span></span><div>${mini("prev", "left", "上一条发现")}<span class="mono">${ix + 1} / ${ids.length}</span>${mini("next", "right", "下一条发现")}</div>`;
}
function revisionButton() {
  if (p.revision) return btn("revision", "layers", "查看改稿复核", "link");
  if (live && p.image && p.report.findings.length && !p.demo)
    return btn(
      "revision",
      "layers",
      "验证改稿",
      "link",
      "按原发现验证改稿",
      running ? "disabled" : "",
    );
  return btn("add", "plus", "添加发现", "ghost");
}
function clearRevision() {
  if (!p.revision) return;
  projects.push({
    ...p,
    id: "local" + projects.length,
    title:
      p.title.slice(0, 57) +
      " · 复核历史 " +
      new Date().toLocaleTimeString("zh-CN"),
    report: structuredClone(p.report),
    saved: p.saved,
  });
  delete p.revision;
  toast("原复核已保留在项目历史中");
}
function reviewNote(i) {
  const note = p.revision.notes?.[i];
  return `<details class="reviewNote"><summary>${note?.verdict || note?.reason ? "我的判断 · " + E(note.verdict || "有备注") : "补充我的判断"}</summary><div><label class="field">我的结论<select aria-label="第 ${i + 1} 条人工判断"><option value="">暂不判断</option>${Ink.verdicts.map((v) => "<option " + (v === note?.verdict ? "selected" : "") + ">" + v + "</option>").join("")}</select></label><label class="field">补充证据<input maxlength="500" aria-label="第 ${i + 1} 条补充证据" value="${E(note?.reason)}" placeholder="仅保留在本页及导出文件中"></label></div></details>`;
}
function viewRevision() {
  const { result, model, image } = p.revision;
  modal(
    "改稿复核 · " + result.checks.length + " 条",
    `<div class="compareHead"><p>${E(result.summary)}</p><small>${E(model)} · ${p.revision.dual ? "双图对照" : "改稿与原发现对照"} · 仅核对图面变化，实际行为待验证</small></div>
    <div class="compareModes" hidden><div class="seg">${btn("parallel", "", "并排查看", "sel", "", "aria-pressed=true")}${btn("overlay", "", "滑动对照", "", "", "aria-pressed=false")}</div><small>两张图片尺寸相同，可拖动分隔线</small></div>
    <div class="overlayStage" hidden><div class="sideBySide"></div></div>
    <div class="compareImages"><figure><figcaption>原稿</figcaption><button type="button" data-op="inspect" aria-label="放大原稿" aria-pressed="false"><img alt="原稿" src="${p.image}"></button></figure><figure><figcaption>改稿</figcaption><button type="button" data-op="inspect" aria-label="放大改稿" aria-pressed="false"><img alt="改稿" src="${image}"></button></figure></div>
    <div class="comparisonRows">${result.checks.map(({ id, verdict, evidence, next }, i) => `<article class="reviewPair"><h3><span>${id}. ${E(p.report.findings[i].title)}</span><b class="outcome v${Ink.verdicts.indexOf(verdict)}">${verdict}</b></h3><p><strong>原稿</strong>${E(p.report.findings[i].fact)}</p><p><strong>改稿</strong>${E(evidence)}</p><p><strong>下一步</strong>${E(next)}</p>${reviewNote(i)}</article>`).join("")}</div>
    <h3>还需实测</h3><p>${E(result.verify)}</p><p class="advice">${E(Ink.measure)}</p><div class="end">${live ? btn("newRevision", "upload", "上传另一版", "outline", "", "" + (running ? "disabled" : "")) : ""}${btn("export", "download", "导出报告", "primary")}</div>`,
    "compareDialog",
  );
  const modes = $(".compareModes"),
    pair = $(".compareImages"),
    overlay = $(".overlayStage"),
    [old, newer] = pair.querySelectorAll("img");
  const activate = () => {
    if (
      !modes.isConnected ||
      !old.naturalWidth ||
      old.naturalWidth !== newer.naturalWidth ||
      old.naturalHeight !== newer.naturalHeight
    )
      return;
    modes.hidden = false;
    modes.onclick = (e) => {
      const which = e.target.closest("button");
      if (!which) return;
      for (const button of modes.querySelectorAll("button")) {
        button.classList.toggle("sel", which === button);
        button.setAttribute("aria-pressed", String(which === button));
      }
      pair.hidden = which.dataset.op === "overlay";
      overlay.hidden = !pair.hidden;
      if (pair.hidden && !overlay.querySelector("input")) {
        const board = overlay.firstElementChild;
        board.style.aspectRatio = old.naturalWidth + "/" + old.naturalHeight;
        board.style.width =
          "min(100%, " + (old.naturalWidth / old.naturalHeight) * 56 + "svh)";
        wipe(board, old.outerHTML, newer.outerHTML, "改稿");
      }
    };
  };
  old.onload = newer.onload = activate;
  activate();
  $$(".reviewNote").forEach((el, i) => {
    const revision = p.revision,
      target = p;
    el.oninput = () => {
      const verdict = el.querySelector("select").value,
        reason = el.querySelector("input").value;
      (revision.notes ??= [])[i] = { verdict, reason };
      el.querySelector("summary").textContent =
        verdict || reason
          ? "我的判断 · " + (verdict || "有备注")
          : "补充我的判断";
      target.saved = false;
      dirty = true;
    };
  });
}
function revisionForm(retry = "", fromSheet = "") {
  if (!live || !p.image || running || !p.report.findings.length) return;
  draftImage = retry;
  invalidImage = false;
  imageSerial++;
  modal(
    "验证改稿",
    `<form id="brief" class="compareForm">
    <p class="compareGuide">对照「${E(p.title)}」的 ${p.report.findings.length} 条发现，复核同一任务、相同页面上的变化。请保留对应区域。</p>
    <label class="drop" id="drop"><input class="visuallyHidden" type="file" accept="image/png,image/jpeg,image/webp" id="image"><div id="dropLabel">${icon("image", 26)}<strong>选择、粘贴或拖入改稿</strong><small>PNG / JPEG / WebP，最大 12 MB</small></div></label>
    ${modelPicker()}
    <label class="twoImages"><input type="checkbox" id="dual">双图对照 · 同时发送原稿和改稿</label>
    <p class="fine">需要比较位置、面积或入口移动时勾选，模型需支持多图。不勾选时原图留在本页。</p>
    <p id="dataUse" class="fine"></p><p class="fine">会发送改稿、原发现文字、项目名、任务与规则。长报告分批复核，不会自动标记已处理。</p>
    <div class="end">${btn("close", "", "取消", "outline")}<button type="submit" value="review" class="primary">${icon("spark")}开始复核</button></div></form>`,
  );
  bindModels();
  bindDrop();
  $("#modelChoice").addEventListener(
    "change",
    () => ($("#dual").checked = false),
  );
  if (retry)
    $("#dropLabel").innerHTML =
      '<img alt="改稿预览" src="' +
      retry +
      '"><small>' +
      (fromSheet
        ? "已带入方案 " + E(fromSheet) + "，确认模型后再开始复核"
        : "已保留上次改稿，如需双图对照请重新勾选") +
      "</small>";
  $("#brief").onsubmit = (e) => {
    e.preventDefault();
    try {
      if (!draftImage || invalidImage) throw Error("请先选择清晰的改稿。");
      if (draftImage === p.image)
        throw Error("这张图片与原稿完全相同，请选择另一张改稿。");
      prepareSelection(true);
      dlg.close();
      startReview(draftImage, $("#dual").checked).catch((err) =>
        fail(err.message),
      );
    } catch (err) {
      fail(err.message);
    }
  };
}
function bindDrop() {
  $("#image").onchange = (e) => readImage(e.target.files[0]);
  $("#drop").ondragover = (e) => {
    e.preventDefault();
    $("#drop").classList.add("drag");
  };
  $("#drop").ondragleave = () => $("#drop").classList.remove("drag");
  $("#drop").ondrop = (e) => {
    e.preventDefault();
    $("#drop").classList.remove("drag");
    const file = e.dataTransfer.files[0];
    if (creating && file?.name.endsWith(".ink.json")) restore(file);
    else readImage(file);
  };
}
function list() {
  if (live && statusPanel()) {
    $(".report").innerHTML = statusPanel();
    return;
  }
  let items = p.report.findings,
    ids = indices();
  let opts = ["全部", "高", "中", "低", "未处理", "已处理"]
    .map(
      (v) =>
        `<option value="${v}" ${filter === v ? "selected" : ""}>${v === "全部" ? "全部风险" : v.length === 1 ? v + "风险" : v}</option>`,
    )
    .join("");
  $(".report").innerHTML =
    `<div class="reportHead"><h2>评审发现 <span class="count">${items.length}</span></h2><label class="filter">${icon("filter", 16)}<select aria-label="筛选评审发现">${opts}</select>${icon("down", 14)}</label></div>
 <div class="stats">${Ink.levels.map((l) => btn("risk-" + l, "", "<i></i>" + l + "风险 <strong>" + items.filter((f) => f.severity === l).length + "</strong>", "risk " + sev(l) + (filter === l ? " chosen" : ""))).join("")}<span>已处理 ${p.done.length}/${items.length}</span></div>
 <div class="reviewProgress" aria-hidden="true"><i style="width:${(p.done.length / Math.max(items.length, 1)) * 100}%"></i></div><div class="rows">${ids.map((i) => row(items[i], i)).join("") || (!items.length && !p.demo ? blankReport() : '<div class="empty">没有符合条件的发现' + btn("all", "", "查看全部", "link") + "</div>")}</div>
 <div class="reportFoot">${btn("plan", "file", "结论与验证", "link", "评审结论与验证计划")}${!p.demo && p.image && items.length ? revisionButton() : ""}${items.length || (p.image && (live || p.sheets)) ? btn("design", "wand", "优化方案", "primary", items.length ? "生成优化方案与交互原型" : "打开高保真改稿") : p.demo ? btn("copy", "copy", "复制报告", "ghost") : ""}</div>`;
}
function row(f, i) {
  const is = i === active,
    done = p.done.includes(i),
    r = known(f.rule);
  return `<article class="finding ${sev(f.severity)}${is ? " active" : ""}${done ? " resolved" : ""}" data-id="${i}">
 <button class="toggle" data-op="issue-${i}" aria-expanded="${is}"><span class="index">${i + 1}</span><strong>${E(f.title)}</strong><span class="level">${done ? "已处理" : f.severity + "风险"}</span>${icon(is ? "up" : "down", 16)}</button>
 ${
   is
     ? `<div class="details"><div class="location">${icon("pin", 14)}<span>${E(f.location)}</span></div><p>${!p.demo ? '<b class="source">' + E(f.evidence) + "</b> " : ""}${E(f.fact)}${/[。？！.?!]$/.test(f.fact) ? "" : "。"}${E(f.impact)}</p><section class="fix"><h3>${icon("spark", 15)}修改建议</h3><p>${E(f.fix)}</p></section>${p.model && Ink.guidance(f) ? '<details class="advice"><summary>规则提示 · ' + E(f.rule) + icon("down", 14) + "</summary><p>" + E(Ink.guidance(f)) + "</p></details>" : ""}
 <details><summary>${icon("done", 16)}验收标准${icon("down", 14)}</summary><p>${E(f.test)}</p></details>
 <div class="handle"><span class="rowMeta">${r ? btn("rule-" + r.code, "", r.code + (p.demo ? " · " + r.group : ""), "link", "评审依据 · " + r.title) : "情境判断"}</span>${btn("done", done ? "done" : "dot", done ? "已处理" : "标记已处理", done ? "link" : "ghost")}${!p.demo ? mini("edit", "edit", "编辑发现") + (p.image ? mini("place", "pin", "在图上重新定位") : "") : ""}${mini("copyOne", "copy", "复制此条发现")}</div></div>`
     : ""
 }</article>`;
}
function show(i, focus = false) {
  active = i;
  placing = false;
  if (!after) pins = true;
  tools();
  marks();
  list();
  foot();
  locate();
  const el = $(".finding.active .toggle");
  if (el) {
    const rows = $(".rows"),
      card = $(".finding.active");
    if (
      rows.scrollHeight > rows.clientHeight &&
      (card.offsetTop < rows.scrollTop ||
        card.offsetTop + card.offsetHeight > rows.scrollTop + rows.clientHeight)
    )
      rows.scrollTop = card.offsetTop - 3;
    if (focus) {
      el.focus({ preventScroll: true });
      if (innerWidth < 900 && !big) el.scrollIntoView({ block: "nearest" });
    }
  }
}
function choose(item, mode = 0) {
  visitedDesk = true;
  returnDraft = false;
  if (creating) {
    holdDraft();
    creating = false;
  }
  p = item;
  zoom = 100;
  filter = "全部";
  active = p.report.findings.length ? 0 : -1;
  after = false;
  compare = false;
  pins = true;
  big = false;
  placing = false;
  dlg.close();
  if (mode === 1) compare = true;
  if (/^#study-[012]$/.test(location.hash))
    history.replaceState(null, "", "#desk");
  else locationFor("#desk");
  render();
  if (mode === 2 || mode === 3) {
    if (running) toast("请先等待当前评审完成或取消评审。");
    else {
      $('.report [data-op="design"]')?.focus({ preventScroll: true });
      if (mode === 3) sheetStudio(p);
      else studio(p);
    }
  }
  scrollTo(0, 0);
}
let compactRules = false;
function library() {
  $("#main").innerHTML =
    `<div class="wrap library"><div class="intro"><div class="bookTitle"><img src="assets/ink-book.webp" width="103" height="103" alt=""><div><h1>评审规则库</h1><p>${rules.length} 条规则 · ${groups.length} 个专题 · ${presets.length - 1} 个评审场景</p></div></div><label class="search">${icon("search", 17)}<input type="search" aria-label="搜索规则" placeholder="搜索规则、案例或编号" value="${E(query)}"></label></div><div class="sceneTabs" aria-label="按评审场景筛选"></div><div class="libraryBody"><aside class="ruleAside" aria-label="专题筛选"><h2>专题</h2><div id="categories"></div><label class="topicSelect">选择专题<select id="pickTopic"></select></label></aside>
  <section class="ruleResults" aria-label="规则列表">
  <div class="resultsHead"><h2 aria-live="polite" id="hitTitle"></h2><div class="viewSwitch"><span id="scopeAction"></span>${mini("layoutGrid", "grid", "卡片视图")}${mini("layoutList", "list", "列表视图")}</div></div>
  <div id="cards"></div></section></div></div>`;
  $("#pickTopic").onchange = (e) => {
    selectedGroup = e.target.value;
    cards();
  };
  $(".search input").oninput = (e) => {
    query = e.target.value;
    cards();
  };
  cards();
}
function cards() {
  $(".sceneTabs").innerHTML = presets
    .map(([id, name]) =>
      btn(
        "scene-" + id,
        "",
        id === "auto" ? "全部场景" : name,
        id === sceneTab ? "picked" : "",
        "",
        'aria-pressed="' + (id === sceneTab) + '"',
      ),
    )
    .join("");
  const matches = rules.filter(
    (r) =>
      sceneMatches(r) &&
      [
        r.code,
        r.title,
        r.group,
        r.check,
        r.test,
        r.boundary,
        r.reference?.name,
        r.reference?.example,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const topics = [
    ["", "全部规则", "grid"],
    ...groups.filter((g) => sceneMatches({ id: g[0] })),
  ];
  $("#pickTopic").innerHTML = topics
    .map(
      ([id, name]) =>
        `<option value="${id}">${name} (${matches.filter((r) => !id || r.id === id).length})</option>`,
    )
    .join("");
  $("#pickTopic").value = selectedGroup;
  $("#categories").innerHTML = topics
    .map(([id, t, ic]) =>
      btn(
        "cat-" + id,
        ic,
        t +
          "<small>" +
          matches.filter((r) => !id || r.id === id).length +
          "</small>",
        id === selectedGroup ? "current" : "",
        "",
        `aria-pressed="${id === selectedGroup}"`,
      ),
    )
    .join("");
  const visible = matches.filter(
    (r) => !selectedGroup || selectedGroup === r.id,
  );
  const scene = presets.find((x) => x[0] === sceneTab);
  const label = selectedGroup
    ? groups.find((x) => x[0] === selectedGroup)[1]
    : sceneTab === "auto"
      ? "全部规则"
      : scene[1];
  $("#hitTitle").innerHTML = E(label) + `<small>${visible.length} 条</small>`;
  $("#scopeAction").innerHTML = selectedGroup
    ? btn(
        "useTopic-" + selectedGroup,
        "",
        "用此专题评审" + icon("arrow", 15),
        "link",
      )
    : sceneTab !== "auto"
      ? btn("useScene", "", "用此场景评审" + icon("arrow", 15), "link")
      : "";
  setLayout(compactRules);
  $("#cards").innerHTML =
    visible
      .sort((a, b) => {
        const ids = presets.find((x) => x[0] === sceneTab)[2];
        return ids.indexOf(a.id) - ids.indexOf(b.id);
      })
      .map(
        (r) =>
          `<button data-op="rule-${r.code}" class="card panel" data-category="${r.id}"><span><i>${icon(r.icon, 16)}</i>${r.group}<em>${r.code}</em></span><strong>${r.title}</strong><p>${r.check}</p><b>${r.reference ? "案例与验证" : "查看验证方法"} ${icon("arrow", 15)}</b></button>`,
      )
      .join("") ||
    '<div class="empty">没有匹配的规则' +
      btn("clean", "", "清空筛选", "link") +
      "</div>";
}
function setLayout(list) {
  compactRules = list;
  $("#cards").classList.toggle("compact", list);
  $('[data-op="layoutList"]').setAttribute("aria-pressed", String(list));
  $('[data-op="layoutGrid"]').setAttribute("aria-pressed", String(!list));
}
function ruleText(r) {
  return [
    r.code + " " + r.title,
    r.check,
    "验证方法　" + r.test,
    "判断边界　" + r.boundary,
    ...(r.reference
      ? ["案例启发 · " + r.reference.name + "　" + r.reference.example]
      : []),
  ].join("\n\n");
}
function previewRule(r) {
  modal(
    r.code + " · " + r.title,
    `<p>${r.check}</p>${r.reference ? `<div class="caseSource"><small>案例启发</small><h3>${E(r.reference.name)}</h3><p>${E(r.reference.example)}</p></div>` : ""}<h3>验证方法</h3><p>${r.test}</p><h3>什么会改变建议？</h3><p>${r.boundary}</p><div class="end">${btn("copyRule-" + r.code, "copy", "复制规则", "outline")}${btn("useTopic-" + r.id, "plus", "用此专题评审", "primary")}</div>`,
  );
}
function switcher(only = false) {
  const entries = projects.filter((q) => !only || q.demo);
  modal(
    only ? "切换示例" : "项目列表",
    (!only && live
      ? '<p class="projectHint">当前标签页中的项目。关闭前可在「导出报告」中保存到本机。</p>'
      : "") +
      '<div class="choices projectCards">' +
      entries
        .map((q) => {
          const status =
            running?.project === q
              ? "评审中"
              : q.aiError
                ? "未完成"
                : q.fresh
                  ? "待评审"
                  : q.revision
                    ? "已复核 · " + q.report.findings.length + " 条发现"
                    : q.done.length
                      ? "已处理 " +
                        q.done.length +
                        " / " +
                        q.report.findings.length
                      : q.report.findings.length + " 条发现";
          const thumb = q.demo
            ? art(q.id)
            : q.image
              ? '<img loading="lazy" alt="" src="' + q.image + '">'
              : icon("file", 22);
          const current = q === p && !creating && !isCover();
          return `<button data-op="pick-${q.id}" ${current ? 'aria-current="true"' : ""}><span class="thumb">${thumb}</span><span><strong>${E(q.title)}</strong><small>${q.demo ? "示例 · " : ""}${E(q.type)} · ${status}</small></span>${icon(current ? "done" : "right")}</button>`;
        })
        .join("") +
      '</div><div class="end">' +
      btn(
        "new",
        creating ? "right" : "plus",
        creating
          ? "返回新建评审"
          : live &&
              workspaceDraft &&
              (workspaceDraft.image ||
                workspaceDraft.title ||
                workspaceDraft.task ||
                workspaceDraft.groups.length)
            ? "继续草稿"
            : "新建评审",
        "primary",
      ) +
      "</div>",
  );
}
function help() {
  if (live) {
    modal(
      "直接在工作台评审",
      `<ol><li><h3>选一张设计稿</h3><p>点「新建评审」，拖入或粘贴图片。可以补充角色和业务限制，也可只用图片。选图不会提交。</p></li><li><h3>点「AI 评审」</h3><p>${startNotice()}${webEdition ? "建议使用限额或临时密钥。仅在点击评审、复核或生成时，向所选模型服务发送材料。自定义接口需要支持跨域访问。" : "可选通义千问、DeepSeek、本机 Ollama、已登录的 Codex 或其他服务。"}千问 VL 与 DeepSeek Flash 都能看图。首次使用云端预设请在本页填写对应平台的 API Key。联网可能使用相应账号额度。所有模型共用工作台内置规则。取消可停止等待，已发送的材料无法撤回。</p></li><li><h3>核对结论与图上位置</h3><p>结果会直接显示。点击数字核对证据。再次评审会将旧报告保留在项目列表中，点击项目标题可切换。改完后点「验证改稿」，逐条查看原问题在新稿中的变化。点击图片可放大。</p></li><li><h3>离开前保存</h3><p>工作台只在本页保留评审，关闭前可导出报告或保存含原图的项目。${webEdition ? "下次可在「新建评审」打开已保存的项目。" : "下次双击 Ink Design Skills.app 启动。"}</p></li></ol><div class="end">${btn("new", "plus", "新建评审", "primary")}</div>`,
    );
    return;
  }
  modal(
    "如何评审自己的设计稿？",
    `<ol><li><h3>新建评审</h3><p>从本机选一张设计稿，或填写文字需求。描述谁要完成什么、哪些错误不可接受。工作台不会联网，也不会自动运行模型。</p></li><li><h3>将评审指令交给 AI</h3><p>复制指令，确认脱敏后与原图一起发给你选择的 AI。可安装 Skill，也可直接使用完整指令。模型和数据处理方式由所用服务决定。</p></li><li><h3>导入结果，逐条核验</h3><p>粘贴 AI 返回的 JSON。点数字标注查看依据，必要时修改位置和内容。用「已处理」记录进度，示例中的优化稿仅作对照。</p></li><li><h3>导出留存</h3><p>Markdown 只含文字。工作台不会自动保存，离开前请下载项目文件，下次在「新建评审」中重新打开。</p></li></ol><div class="end">${btn("install", "terminal", "安装 Skill", "outline")}${btn("new", "plus", "新建评审", "primary")}</div>`,
  );
}
function install() {
  modal(
    "安装 Ink Design Skills",
    `<p>把评审方法带到你的项目中。技能包含 ${groups.length} 个主题、${rules.length} 条规则和工作台回填格式，模型由你使用的 AI 工具提供。</p>
 <h3>在 Codex 项目中使用</h3><p>下载并解压，把整个 <code>ink-design-review</code> 文件夹放进项目的 <code>.agents/skills/</code> 下。新开对话，附上脱敏截图并试试下面这句。</p>
 <div class="quote" id="try">用 $ink-design-review 评审这张界面，重点检查错误操作和恢复路径。请给我可导入 Ink Design Skills 工作台的 JSON。</div>
 <p>也可以把技能放入 Claude Code 项目的 <code>.claude/skills/</code> 或 Cursor 项目的 <code>.cursor/skills/</code>。若工具不支持技能，可直接复制工作台的完整指令。</p>
 <div class="copyHint">${btn("installPrompt", "copy", "复制给 Codex 的安装说明", "link")}</div><div class="end">${btn("try", "copy", "复制示例", "outline")}<a class="primary" href="ink-design-review.zip" download>${icon("download")}下载 Skill 安装包</a></div>`,
  );
}
let draftImage = "",
  imageSerial = 0,
  invalidImage = false;
function brief(isEdit = false, seed = {}) {
  if (live && !isEdit && creating) {
    if (dlg.open) dlg.close();
    scrollTo(0, 0);
    $(".setupBody").scrollTop = 0;
    return;
  }
  let q = isEdit
      ? p
      : live && !Object.keys(seed).length && workspaceDraft
        ? workspaceDraft
        : seed,
    selected = q.groups || [];
  draftImage = q.image || "";
  invalidImage = false;
  imageSerial++;
  if (live && !isEdit) {
    compose(q);
  } else
    modal(
      isEdit ? "编辑评审任务" : "新建评审",
      `<form id="brief">
 ${!isEdit ? `<label class="drop" id="drop"><input class="visuallyHidden" type="file" accept="image/png,image/jpeg,image/webp" id="image"><div id="dropLabel">${icon("image", 26)}<strong>选择、粘贴或拖入一张设计稿</strong><small>PNG / JPEG / WebP，最大 12 MB · 也可以只填文字</small></div></label>` : ""}
 ${field("项目名称", "title", q.title, false, 80, live ? "选图后自动填写，也可以自行命名" : "例如，订单详情页", !live)}${field(live ? "用户任务与业务限制（选填）" : "用户任务与业务限制", "task", q.task, true, 5000, "谁在什么情况下，要完成什么？如果操作出错，可以撤销吗？", !live)}
 ${scopeField(selected)}
 ${live && !isEdit ? modelPicker() : ""}<p class="fine" id="dataUse">${live ? startNotice() : "内容仅在当前页面保留，离开前请导出项目。"}${isEdit ? "修改任务后，已有发现需要重新核实。" : ""}</p>
 <div class="end">${!isEdit ? '<label class="openFile">' + icon("upload") + '打开已有项目<input type="file" id="open" class="visuallyHidden" accept=".json"></label>' : ""}${live && !isEdit ? `<button class="outline" type="submit">仅预览</button><button class="primary" type="submit" value="review" ${running ? "disabled" : ""}>${icon("spark")}AI 评审</button>` : `<button class="primary" type="submit">${isEdit ? "保存任务" : "进入工作台"}${icon("arrow")}</button>`}</div></form>`,
    );
  const form = $("#brief");
  bindScope();
  if (live && !isEdit) bindModels();
  if (!isEdit) {
    bindDrop();
    $("#open").onchange = (e) => restore(e.target.files[0]);
  }
  form.onsubmit = (e) => {
    e.preventDefault();
    try {
      let fd = new FormData(form),
        title = fd.get("title").trim(),
        task = fd.get("task").trim();
      if (live) {
        if (invalidImage) throw Error("刚才的图片未能读取，请重新选择设计稿。");
        if (!task && !draftImage)
          throw Error("请选择设计稿或填写需要评审的任务。");
        title = title || (draftImage ? "设计稿评审" : "文字评审");
        task =
          task ||
          "请根据图中可见内容判断主任务，标明角色假设，优先检查信息层级、状态和操作风险。";
      }
      if (!title || !task) throw Error("请填写项目名称和实际任务");
      if (live && e.submitter?.value === "review") {
        prepareSelection(draftImage);
      } else if (
        webEdition &&
        creating &&
        !$("#protocol") &&
        $("#modelSecret")?.value.trim()
      ) {
        $(".modelEdit [data-op=saveKey]").click();
        if (!$(".modelEdit").hidden) return;
      }
      let info = { title, task, groups: fd.getAll("group") };
      dirty = true;
      if (isEdit) {
        clearRevision();
        Object.assign(p, info, {
          sheets: p.sheets ? { ...p.sheets, stale: true } : undefined,
          design: p.design ? { ...p.design, stale: true } : undefined,
          saved: false,
          aiError: "",
        });
        choose(p);
        return;
      }
      if (creating) {
        workspaceDraft = null;
        creating = false;
      }
      addProject({
        ...info,
        image: draftImage,
        done: [],
        fresh: true,
        report: {
          summary: "尚未形成评审结论。",
          findings: [],
          verify: "请根据任务补充通过条件与验证计划。",
        },
      });
      if (live && e.submitter?.value === "review")
        startReview().catch((err) => fail(err.message));
    } catch (err) {
      fail(err.message);
    }
  };
}
function addProject(q) {
  q.type = q.image ? "设计稿" : "文字材料";
  q.id = "local" + projects.length;
  projects.unshift(q);
  choose(q);
}
function checkImage(src) {
  return new Promise((resolve, reject) => {
    if (
      typeof src !== "string" ||
      src.length > 16800000 ||
      !/^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(src)
    ) {
      reject(Error("请使用 12 MB 以内的 PNG、JPEG 或 WebP 图片"));
      return;
    }
    const img = new Image();
    img.onload = () =>
      img.naturalWidth * img.naturalHeight > 40000000
        ? reject(Error("图片过大，请缩小到 4000 万像素以内"))
        : resolve(img);
    img.onerror = () => reject(Error("图片无法读取，请重新导出"));
    img.src = src;
  });
}
async function readImage(file) {
  if (!file) return;
  const num = ++imageSerial,
    submit = $$("#brief [type=submit]");
  submit.forEach((button) => (button.disabled = true));
  try {
    if (file.size > 12 * 1024 * 1024) throw Error("请选择 12 MB 以内的图片");
    const src = await new Promise((ok, bad) => {
      let fr = new FileReader();
      fr.onload = () => ok(fr.result);
      fr.onerror = () => bad(Error("无法读取文件"));
      fr.readAsDataURL(file);
    });
    const img = await checkImage(src);
    if (num !== imageSerial || !$("#drop")) return;
    draftImage = src;
    invalidImage = false;
    if (creating) picture(src);
    else
      $("#dropLabel").innerHTML =
        `<img alt="设计稿预览" src="${src}"><small>${img.naturalWidth} × ${img.naturalHeight} · 点击更换</small>`;
    const titleField = $("#brief [name=title]");
    if (
      titleField &&
      (!titleField.value || titleField.value === titleField.dataset.auto)
    )
      titleField.value = titleField.dataset.auto = file.name
        .replace(/\.[^.]+$/, "")
        .slice(0, 80);
    if (errorLine()) errorLine().textContent = "";
  } catch (err) {
    if (num === imageSerial) {
      draftImage = "";
      invalidImage = true;
      if (creating) picture("");
      else if ($("#dropLabel")) $("#dropLabel").textContent = "重新选择设计稿";
      if ($("#image")) $("#image").value = "";
      fail(err.message);
    }
  } finally {
    if (num === imageSerial)
      submit.forEach(
        (button) => (button.disabled = !!running && button.value === "review"),
      );
  }
}
document.addEventListener("paste", (e) => {
  if (
    live &&
    !dlg.open &&
    !big &&
    e.clipboardData.files[0]?.type.startsWith("image/")
  )
    brief();
  if (
    (creating ? !dlg.open : dlg.open) &&
    $("#drop") &&
    e.clipboardData.files.length
  ) {
    e.preventDefault();
    readImage(e.clipboardData.files[0]);
  }
});
if (live) {
  document.addEventListener("dragover", (e) => {
    if (e.dataTransfer.types.includes("Files")) e.preventDefault();
  });
  document.addEventListener("drop", (e) => {
    if (!e.dataTransfer.files.length || e.defaultPrevented) return;
    e.preventDefault();
    if (big || (dlg.open && (creating || !$("#drop")))) return;
    if (!dlg.open) brief();
    const file = e.dataTransfer.files[0];
    if (file.name.endsWith(".ink.json")) restore(file);
    else readImage(file);
  });
}
function askAI() {
  modal(
    "AI 评审指令",
    `<p>将下方指令${p.image ? "和脱敏后的设计稿一起" : ""}交给你选择的 AI。返回 JSON 后，${p.demo ? "可用下方原图新建评审并回填" : "点击「导入结果」回填标注"}。本页不调用模型。</p><div class="groupLabel">${p.groups.length ? p.groups.map((g) => groups.find((v) => v[0] === g)[1]).join(" · ") : "按任务自动匹配"}</div>
 <textarea class="long" readonly aria-label="完整评审指令">${E(Ink.prompt(p))}</textarea>
 <div class="end">${p.demo ? btn("png", "download", "下载示例图", "outline") : btn("import", "upload", "导入结果", "outline")}${btn("copyPrompt", "copy", "复制指令", "primary")}</div>`,
  );
}
function imageBlob(id = p.id, optimized = false) {
  return new Promise((ok, fail) => {
    const image = new Image();
    image.onload = () => {
      const can = document.createElement("canvas");
      can.width = image.width * 2;
      can.height = image.height * 2;
      can.getContext("2d").drawImage(image, 0, 0, can.width, can.height);
      can.toBlob((b) => (b ? ok(b) : fail(Error("绘图失败"))));
    };
    image.onerror = () => fail(Error("无法下载示例"));
    image.src =
      "data:image/svg+xml;charset=utf-8," +
      encodeURIComponent(art(id, optimized));
  });
}
function trialOptions() {
  modal(
    "AI 试评",
    `<p>这两份报告来自 Skill 对模拟任务的独立评审。第一份只给了原图和业务背景，第二份只有文字。打开后可以标记、编辑或导出。</p><div class="choices trialOptions">${trialInputs.map((item, i) => `<button data-op="trial-${i}"><span class="thumb">${i ? icon("chart", 30) : art("case1")}</span><span><strong>${item.title}</strong><small>${i ? "文字材料 · 数据归因" : "界面截图 · 跨班协作"} · ${trials[i].findings.length} 条发现</small></span>${icon("right")}</button>`).join("")}</div><p class="fine">报告中的风险和建议仍需核验。此处加载已生成的结果，不会发起新请求。</p>`,
  );
}
async function openTrial(i) {
  const previous = projects.find((q) => q.trial === i + 1);
  if (previous) {
    choose(previous);
    return;
  }
  let image = "";
  if (!i) {
    const blob = await imageBlob("case1");
    image = await new Promise((ok) => {
      const fr = new FileReader();
      fr.onload = () => ok(fr.result);
      fr.readAsDataURL(blob);
    });
  }
  addProject({
    ...trialInputs[i],
    image,
    report: Ink.parse(JSON.stringify(trials[i])),
    trial: i + 1,
    done: [],
    saved: true,
  });
}
function importBox() {
  replaceReport = null;
  modal(
    "导入 AI 评审结果",
    `<p>粘贴按本项目指令生成的 JSON。确认后替换当前发现和处理记录，设计稿与任务保留。</p>
 <textarea aria-label="评审结果 JSON" class="long" id="json" placeholder='{"summary":"…","findings":[…],"verify":"…"}'></textarea>
 <div class="end">${btn("prompt", "spark", "查看指令", "outline")}${btn("validate", "check", "检查结果", "primary")}</div>`,
  );
  $("#json").focus();
}
function validate() {
  let r = Ink.parse($("#json").value);
  replaceReport = r;
  modal(
    "确认导入 " + r.findings.length + " 条发现",
    `<p>${E(r.summary)}</p><ol>${r.findings.map((f) => `<li>${f.severity}风险 · ${E(f.title)}</li>`).join("")}</ol><p>${p.image ? r.findings.filter((f) => f.pin).length + " 条带定位坐标，请在导入后核对位置。" : "文字模式不显示坐标。"}</p>
 ${p.report.findings.length ? '<p class="warn">已有 ' + p.report.findings.length + " 条发现将被替换，建议先导出项目。</p>" : ""}
 <div class="end">${p.report.findings.length ? btn("backup", "download", "先备份", "outline") : ""}${btn("backImport", "", "返回编辑", "ghost")}${btn("apply", "check", "确认导入", "primary")}</div>`,
  );
}
function exportBox() {
  modal(
    "导出报告",
    `<p>${E(p.title)} · ${p.report.findings.length} 条发现 · ${p.done.length} 条已处理</p><div class="choices">
 ${[
   ["markdown", "file", "下载 Markdown", "文字报告，包含证据、建议和验收清单"],
   ["copy", "copy", "复制报告", "可粘贴到团队文档或评审记录"],
   [
     "save",
     "download",
     "保存工作台项目",
     "JSON · 含原稿、已生成的改稿与进度，仅在可信环境保存",
   ],
 ]
   .map(
     ([op, ic, t, d]) =>
       `<button data-op="${op}">${icon(ic, 22)}<span><strong>${t}</strong><small>${d}</small></span>${icon("right")}</button>`,
   )
   .join("")}</div>`,
  );
}
async function save(close = true) {
  const data = {
    version: 1,
    title: p.title,
    task: p.task,
    image: p.image,
    done: p.done,
    groups: p.groups,
    report: p.report,
    model: p.model,
    revision: p.revision,
    design: p.design,
    sheets: p.sheets,
    fresh: !!p.fresh,
  };
  if (p.demo) {
    let image = await imageBlob();
    data.image = await new Promise((ok) => {
      let fr = new FileReader();
      fr.onload = () => ok(fr.result);
      fr.readAsDataURL(image);
    });
  }
  download(JSON.stringify(data), p.title + ".ink.json", "application/json");
  p.saved = true;
  if (close) dlg.close();
  toast("已生成项目文件，可通过新建评审重新打开");
}
async function restore(file) {
  if (!file) return;
  try {
    if (file.size > 74 * 1024 * 1024) throw Error("项目文件过大");
    const d = JSON.parse(await file.text());
    if (
      d.version !== 1 ||
      !Array.isArray(d.groups) ||
      !Array.isArray(d.done) ||
      [d.title, d.task].some((v) => typeof v !== "string" || !v.trim()) ||
      d.title.length > 80 ||
      d.task.length > 5000
    )
      throw Error("请选择由工作台导出的 .ink.json 项目");
    const report = Ink.parse(JSON.stringify(d.report));
    if (d.image) await checkImage(d.image);
    let revision;
    if (d.revision) {
      if (!d.image || d.revision.image === d.image)
        throw Error("两版设计稿缺失或重复");
      await checkImage(d.revision.image);
      revision = {
        result: Ink.comparison(d.revision.result, report.findings.length),
        image: d.revision.image,
        dual: d.revision.dual === true,
        notes: report.findings.map((_, i) => {
          const n = d.revision.notes?.[i];
          return {
            verdict: Ink.verdicts.includes(n?.verdict) ? n.verdict : "",
            reason: typeof n?.reason === "string" ? n.reason.slice(0, 500) : "",
          };
        }),
        model:
          typeof d.revision.model === "string"
            ? d.revision.model.slice(0, 180)
            : "未知模型",
      };
    }
    const done = report.findings
      .map((_, i) => i)
      .filter((i) => d.done.includes(i));
    addProject({
      title: d.title,
      task: d.task,
      report,
      done,
      revision,
      sheets: await Frames.restore(d.sheets, d.image),
      design: d.design
        ? {
            spec: Drafts.clean(d.design.spec),
            origin: String(d.design.origin || "保存的草图").slice(0, 100),
            stale: d.design.stale === true,
          }
        : undefined,
      image: d.image || "",
      model: typeof d.model === "string" ? d.model.slice(0, 180) : undefined,
      aiDone: !!d.model,
      saved: true,
      groups: groups.map((g) => g[0]).filter((g) => d.groups.includes(g)),
      fresh: !!d.fresh,
    });
    toast("已读取本地项目");
  } catch (err) {
    fail(
      "打开失败。" +
        (err instanceof SyntaxError ? "文件不是完整的 JSON。" : err.message),
    );
  }
}
function reviewPlan() {
  const r = p.report;
  if (p.demo) {
    modal(
      "评审结论与验证计划",
      `<h3>优先决策</h3><p>${E(r.summary)}</p><h3>如何验证</h3><p>${E(r.verify)}</p><div class="end">${btn("copy", "copy", "复制完整报告", "primary")}</div>`,
    );
    return;
  }
  modal(
    "评审结论与验证计划",
    `${
      r.layout
        ? '<details class="layoutProof"><summary>核对模型识别的页面结构</summary>' +
          Object.values(r.layout)
            .map((v) => "<p>" + E(v) + "</p>")
            .join("") +
          "</details>"
        : ""
    }${p.model ? '<p class="advice"><strong>任务对照测法</strong>　' + E(Ink.measure) + "</p>" : ""}<form id="plan">${field("评审结论", "summary", r.summary, true, 2000)}${field("验证计划与反例", "verify", r.verify, true, 2000)}<div class="end"><button type="submit" class="primary">保存</button></div></form>`,
  );
  $("#plan").onsubmit = (e) => {
    e.preventDefault();
    try {
      p.report = Ink.parse(
        JSON.stringify({ ...r, ...Object.fromEntries(new FormData(e.target)) }),
      );
      changed(false);
      dlg.close();
      list();
    } catch (err) {
      fail(err.message);
    }
  };
}
function changed(invalidate = true) {
  if (invalidate && p.sheets) p.sheets.stale = true;
  if (invalidate && p.design) p.design.stale = true;
  p.fresh = false;
  p.saved = false;
  dirty = true;
}
function editRow(i) {
  edit = i;
  if (i < 0 && p.report.findings.length >= 30) {
    toast("单次评审最多记录 30 条发现");
    return;
  }
  const f = p.report.findings[i] || {};
  const select = (title, name, items) =>
    `<label class="field">${title}<select name="${name}">${items.map(([v, t]) => `<option value="${v}" ${f[name] === v ? "selected" : ""}>${t || v}</option>`).join("")}</select></label>`;
  modal(
    i < 0 ? "添加发现" : "编辑发现",
    `<form id="edit" class="gridForm">${field("问题标题", "title", f.title, false, 100)}
 <div class="pair">${select("风险等级", "severity", [["中"], ["高"], ["低"]])}${select("证据类型", "evidence", [["可见"], ["规格"], ["实测"], ["待验证"]])}</div>
 ${field("位置", "location", f.location, false, 100, "如，列表右上角")}${select("评审依据", "rule", [["其他", "自定义判断"], ...rules.map((r) => [r.code, r.code + " · " + r.title])])}
 ${[
   ["fact", "观察到的事实"],
   ["impact", "可能影响"],
   ["fix", "修改建议"],
   ["test", "验收标准"],
 ]
   .map(([k, n]) => field(n, k, f[k], true))
   .join("")}
 <div class="end">${i >= 0 ? btn("remove", "trash", "删除", "ghost") : ""}<button class="primary" type="submit">${p.image && i < 0 ? "保存并定位" : "保存"}</button></div></form>`,
  );
  $("#edit").onsubmit = (e) => {
    e.preventDefault();
    try {
      const row = Ink.finding({
        ...Object.fromEntries(new FormData(e.target)),
        pin: f.pin || null,
      });
      clearRevision();
      if (i < 0) p.report.findings.push(row);
      else p.report.findings[i] = row;
      dlg.close();
      filter = "全部";
      changed();
      show(i < 0 ? p.report.findings.length - 1 : i);
      if (i < 0 && p.image) place();
    } catch (err) {
      fail(err.message);
    }
  };
}
let cursor = [50, 50];
function place() {
  placing = true;
  cursor = p.report.findings[active].pin?.slice() || [50, 50];
  marks();
  foot();
  const stage = $(".stage");
  stage.tabIndex = 0;
  stage.focus({ preventScroll: true });
  stage.scrollIntoView({ block: "nearest" });
  toast("点击放置，或用方向键移动、回车确认");
}
function commitPin(point) {
  p.report.findings[active].pin = point;
  changed(false);
  show(active);
  toast("标注位置已更新");
}
function step(delta) {
  let ids = indices();
  if (ids.length)
    show(ids[(ids.indexOf(active) + delta + ids.length) % ids.length]);
}
function setFilter(v) {
  filter = v;
  show(indices()[0] ?? -1);
}
function setZoom(n) {
  zoom = n;
  tools();
  resize();
  locate();
}
function full() {
  big = !big;
  document.body.classList.toggle("big", big);
  for (const el of $$("#head,.intro,.report,.below")) el.inert = big;
  tools();
  resize();
  locate();
  $(".tools [data-op=big]").focus({ preventScroll: true });
}
async function act(op, el) {
  let [kind, key] = op.split("-"),
    r = p.report,
    form = dlg.open;
  if (
    running?.project === p &&
    [
      "edit",
      "brief",
      "add",
      "place",
      "plan",
      "done",
      "import",
      "apply",
    ].includes(kind)
  ) {
    toast("请先等待评审完成或取消评审。");
    return;
  }
  switch (kind) {
    case "inspect": {
      const name = el.querySelector("img").alt;
      const on = el.closest("figure").classList.toggle("inspect");
      el.setAttribute("aria-pressed", String(on));
      el.setAttribute("aria-label", (on ? "还原" : "放大") + name);
      el.scrollIntoView({ block: "center" });
      break;
    }
    case "revision":
      if (p.revision) viewRevision();
      else revisionForm();
      break;
    case "newRevision":
      revisionForm();
      break;
    case "goRules":
      dlg.close();
      location.hash = "rules";
      break;
    case "goDesk":
      dlg.close();
      if (live && (!visitedDesk || creating || returnDraft)) brief();
      else location.hash = "desk";
      break;
    case "more":
      modal(
        "更多功能",
        '<div class="mobileMenu">' +
          btn("goDesk", "work", "评审工作台", "outline") +
          btn("goRules", "booklet", "规则库", "outline") +
          btn("projects", "history", "项目列表", "outline") +
          btn("install", "terminal", "安装 Skill", "outline") +
          btn("trials", "spark", "查看 AI 试评", "outline") +
          btn("help", "question", "使用指南", "outline") +
          "</div>",
      );
      break;
    case "settings":
      $(".setup").scrollIntoView({ block: "start" });
      $("#brief [name=task]").focus({ preventScroll: true });
      break;
    case "apiKey":
      credential(presetFor(provider));
      break;
    case "change":
      $("#image").click();
      break;
    case "redraw":
      if (!creating || !draftImage) break;
      if (running) {
        toast("请等待当前评审完成或取消评审。");
        break;
      }
      if (webEdition && $("#protocol")) {
        fail("请先保存自定义模型或点取消。");
        break;
      }
      $("#brief").requestSubmit();
      if (!creating && p.image) sheetStudio(p);
      break;
    case "enlarge":
      modal(
        "设计稿预览",
        '<img class="originalSize" alt="原始设计稿" src="' + draftImage + '">',
        "compareDialog",
      );
      break;
    case "discard":
      {
        const t = $("#brief [name=title]");
        if (t.value === t.dataset.auto) t.value = "";
      }
      imageSerial++;
      draftImage = "";
      invalidImage = false;
      $("#image").value = "";
      picture("");
      errorLine().textContent = "";
      break;
    case "resetForm":
      if (
        !draftImage &&
        !$("#brief [name=task]").value &&
        !$("#brief [name=title]").value
      ) {
        await act("clearScope");
        break;
      }
      modal(
        "重置新建评审？",
        '<p>这会移除当前设计稿和填写的内容，保留模型设置。</p><div class="end">' +
          btn("close", "", "取消", "outline") +
          btn("confirmReset", "", "重置", "primary") +
          "</div>",
      );
      break;
    case "confirmReset":
      workspaceDraft = null;
      creating = false;
      brief();
      break;
    case "clearScope":
      $("#scene").value = "auto";
      $("#scene").onchange();
      break;
    case "models":
      modelsBox();
      break;
    case "addModel":
      modelEditor();
      break;
    case "editModel":
      modelEditor(provider);
      break;
    case "hideModel":
      $(".modelEdit").hidden = true;
      $(".modelEdit").innerHTML = "";
      if (errorLine()) errorLine().textContent = "";
      $("#modelChoice").focus();
      break;
    case "removeModel":
      custom = custom.filter((c) => c !== provider);
      selectModel(catalog[0]);
      $(".modelEdit").hidden = true;
      $(".modelEdit").innerHTML = "";
      paintModelSelect();
      break;
    case "refreshModels":
      await refreshModels();
      break;
    case "review":
      if (p.aiError && p.retryImage && p.retryDual) revisionForm(p.retryImage);
      else await startReview((p.aiError && p.retryImage) || "");
      break;
    case "cancelAI":
      running?.ctrl.abort();
      break;
    case "previous":
      p.aiError = "";
      delete p.retryImage;
      render();
      break;
    case "issue": {
      let i = Number(key),
        fromPin = el.classList.contains("pin");
      show(active === i && !fromPin ? -1 : i, fromPin && !big);
      break;
    }
    case "trials":
      trialOptions();
      break;
    case "trial":
      await openTrial(+key);
      break;
    case "scene":
      selectedGroup = "";
      sceneTab = key;
      cards();
      break;
    case "layoutGrid":
    case "layoutList":
      setLayout(kind === "layoutList");
      break;
    case "useScene":
    case "useTopic": {
      const seed = live && workspaceDraft ? workspaceDraft : {};
      dlg.close();
      brief(false, {
        ...seed,
        groups:
          kind === "useScene"
            ? [...presets.find((x) => x[0] === sceneTab)[2]]
            : [...new Set([...(seed.groups || []), key])],
      });
      break;
    }
    case "cat":
      selectedGroup = key;
      cards();
      if ($(".resultsHead").getBoundingClientRect().top < 0)
        $(".resultsHead").scrollIntoView({ block: "start" });
      break;
    case "clean":
      sceneTab = "auto";
      selectedGroup = query = $(".search input").value = "";
      cards();
      break;
    case "rule":
      previewRule(known(key));
      break;
    case "copyRule":
      await copy(ruleText(known(key)));
      break;
    case "projects":
    case "examples":
      switcher(op === "examples");
      break;
    case "pick":
      choose(projects.find((v) => v.id === key));
      break;
    case "mode":
      showcase = Number(key);
      $$(".outputSwitch button").forEach((b, i) =>
        b.setAttribute("aria-pressed", i === showcase),
      );
      $(".pieces").innerHTML = exhibitsHTML();
      break;
    case "example":
      choose(scenarios[0]);
      break;
    case "exhibit":
      choose(scenarios[Number(key)], showcase);
      break;
    case "browse":
      sceneTab = key;
      selectedGroup = query = "";
      location.hash = "rules";
      break;
    case "new":
      brief();
      break;
    case "brief":
      brief(true);
      break;
    case "install":
      install();
      break;
    case "help":
      help();
      break;
    case "installPrompt":
      await copy(
        "请在当前项目中安装我提供的 ink-design-review.zip。先检查文件内容，再把技能放在项目的 .agents/skills/ink-design-review/ 目录，保留其他技能和配置。如有同名技能请先比较差异，避免覆盖本地修改。完成后检查引用，并告诉我怎么试用。",
      );
      break;
    case "try":
      await copy($("#try").textContent);
      break;
    case "before":
    case "compare":
    case "after":
      compare = op === "compare";
      after = op === "after";
      if (live && p.demo && $(".intro [data-op=review]"))
        $(".intro [data-op=review]").outerHTML = liveButton(p);
      tools();
      draw();
      foot();
      locate();
      break;
    case "pins":
      pins = !pins;
      tools();
      marks();
      break;
    case "in":
      setZoom(Math.min(300, zoom + 25));
      break;
    case "out":
      setZoom(Math.max(50, zoom - 25));
      break;
    case "fit":
      setZoom(100);
      break;
    case "big":
      full();
      break;
    case "prev":
      step(-1);
      break;
    case "next":
      step(1);
      break;
    case "risk":
      setFilter(filter === key ? "全部" : key);
      break;
    case "all":
      setFilter("全部");
      break;
    case "done":
      p.done = p.done.includes(active)
        ? p.done.filter((i) => i !== active)
        : [...p.done, active];
      if (!p.demo) changed(false);
      show(indices().includes(active) ? active : (indices()[0] ?? -1));
      break;
    case "copyOne":
      await copy(
        Ink.md({
          ...p,
          revision: undefined,
          done: p.done.includes(active) ? [0] : [],
          report: { ...r, findings: [r.findings[active]] },
        }),
      );
      break;
    case "copy":
      if ((await copy(Ink.md(p))) && form) dlg.close();
      break;
    case "design":
      if (running) toast("请先等待当前评审完成或取消评审。");
      else if (p.image) sheetStudio(p);
      else studio(p);
      break;
    case "plan":
      reviewPlan();
      break;
    case "prompt":
      askAI();
      break;
    case "copyPrompt":
      if (await copy(Ink.prompt(p))) dlg.close();
      break;
    case "png":
      download(await imageBlob(), p.title + ".png");
      break;
    case "import":
      importBox();
      break;
    case "validate":
      validate();
      break;
    case "backImport": {
      let txt = JSON.stringify(replaceReport, null, 2);
      importBox();
      $("#json").value = txt;
      break;
    }
    case "apply":
      clearRevision();
      p.model = undefined;
      p.report = replaceReport;
      p.done = [];
      changed();
      choose(p);
      toast("已导入评审结果");
      break;
    case "export":
      if (live && p.fresh) {
        await save();
        break;
      }
      exportBox();
      break;
    case "markdown":
      download(Ink.md(p), p.title + "-设计评审.md", "text/markdown");
      dlg.close();
      break;
    case "save":
      await save();
      break;
    case "backup":
      await save(false);
      break;
    case "edit":
      editRow(active);
      break;
    case "add":
      editRow(-1);
      break;
    case "place":
      place();
      break;
    case "cancelPin":
      placing = false;
      marks();
      foot();
      break;
    case "remove":
      modal(
        "删除这条发现？",
        `<p>${E(r.findings[edit].title)}</p><div class="end">${btn("close", "", "取消", "outline")}${btn("delete", "trash", "确认删除", "black")}</div>`,
      );
      break;
    case "delete":
      clearRevision();
      r.findings.splice(edit, 1);
      p.done = p.done
        .filter((i) => i !== edit)
        .map((i) => (i > edit ? i - 1 : i));
      changed();
      dlg.close();
      setFilter("全部");
      break;
    case "close":
      if (
        el.matches(".end .primary") &&
        $("#dialog #modelArea .modelEdit:not([hidden])")
      ) {
        if ($("#protocol")) {
          fail("请先保存自定义模型，或点取消。");
          break;
        }
        if ($("#modelSecret").value) {
          $("#dialog [data-op=saveKey]").click();
          if (!$(".modelEdit").hidden) break;
        }
      }
      dlg.close();
      break;
  }
}
dlg.addEventListener("close", () => {
  if (!dlg.open && $("#dialog #modelSecret"))
    $("#dialog #modelSecret").value = "";
  if (dlg.contains($("#notice"))) document.body.append($("#notice"));
});
document.addEventListener("pointerover", (e) => {
  const marker = e.target.closest(".pin,.finding");
  if (!marker || marker.contains(e.relatedTarget)) return;
  const match = marker.matches(".pin")
    ? $('.finding[data-id="' + marker.dataset.op.split("-")[1] + '"]')
    : $('.pin[data-op="issue-' + marker.dataset.id + '"]');
  if (match) {
    match.classList.add("paired");
    marker.onpointerleave = () => match.classList.remove("paired");
  }
});
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-op]");
  if (el) {
    if (el.matches("a[data-op]")) e.preventDefault();
    const op = el.dataset.op,
      keyboard = e.detail === 0,
      area = el.closest(".tools,.foot,.artboard,.report,.actions,#categories")
        ?.classList[0];
    act(op, el)
      .then(() => {
        if (!keyboard || dlg.open || document.activeElement !== document.body)
          return;
        if (op === "new" && creating) {
          $("#image")?.focus({ preventScroll: true });
          return;
        }
        if ((op === "example" || op.startsWith("exhibit-")) && $(".stage")) {
          $(".stage").focus({ preventScroll: true });
          return;
        }
        const scope = area
          ? document.querySelector("." + area) || document
          : document;
        const replacement =
          scope.querySelector('[data-op="' + op + '"]:not(:disabled)') ||
          scope.querySelector(".toggle,.zoom,button");
        replacement?.focus({ preventScroll: true });
      })
      .catch((err) => fail(err.message));
    return;
  }
  const a = e.target.closest(".artboard");
  if (a && placing) {
    let b = a.getBoundingClientRect();
    commitPin(
      [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height].map(
        (v) => Math.max(0, Math.min(100, Math.round(1000 * v) / 10)),
      ),
    );
  }
});
document.addEventListener("change", (e) => {
  if (e.target.matches(".filter select")) {
    setFilter(e.target.value);
    $(".filter select").focus({ preventScroll: true });
  }
});
addEventListener("resize", resize);
addEventListener("hashchange", () => {
  big = placing = false;
  if (creating && (isLibrary() || isCover())) returnDraft = true;
  dlg.close();
  render();
  scrollTo(0, 0);
});
addEventListener("keydown", (e) => {
  if (creating && !dlg.open && e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
    e.preventDefault();
    if (!running && !$("#brief [value=review]").disabled)
      $("#brief [value=review]").click();
    return;
  }
  if (creating || isCover()) return;
  if (
    dlg.open ||
    isLibrary() ||
    ["SELECT", "TEXTAREA", "INPUT"].includes(e.target.tagName) ||
    e.ctrlKey ||
    e.metaKey ||
    e.altKey
  )
    return;
  if (e.key === "Escape") {
    if (placing) act("cancelPin");
    else if (big) full();
  }
  if (placing && e.target === $(".stage")) {
    if (e.key === "Enter") {
      e.preventDefault();
      commitPin(cursor);
      return;
    }
    const dir = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowDown: [0, 1],
      ArrowUp: [0, -1],
    }[e.key];
    if (dir) {
      e.preventDefault();
      cursor = cursor.map(
        (v, i) =>
          Math.round(
            Math.max(0, Math.min(100, v + dir[i] * (e.shiftKey ? 5 : 1))) * 10,
          ) / 10,
      );
      marks();
      foot();
      $(".cursor").scrollIntoView({ block: "nearest", inline: "nearest" });
      return;
    }
  }
  if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
    e.preventDefault();
    step(e.key === "ArrowRight" ? 1 : -1);
    const next = $(big ? ".pin.focus" : ".finding.active .toggle");
    next?.focus({ preventScroll: true });
  }
});
addEventListener("beforeunload", (e) => {
  if (
    running ||
    (creating &&
      (draftImage ||
        $("#brief [name=task]")?.value ||
        $("#brief [name=title]")?.value)) ||
    workspaceDraft?.image ||
    workspaceDraft?.task ||
    workspaceDraft?.title ||
    (dirty && projects.some((item) => !item.demo && !item.saved))
  ) {
    e.preventDefault();
    e.returnValue = true;
  }
});
initModels();
render();
function checkStart() {
  const study = location.hash.match(/^#study-([012])$/);
  if (study) {
    choose(scenarios[+study[1]], 3);
    return;
  }
  if (!live || !/^#new(\?|$)/.test(location.hash)) return;
  const args = new URLSearchParams(location.hash.split("?")[1] || "");
  if (args.size) history.replaceState(null, "", "#new");
  brief(
    false,
    workspaceDraft && !args.size
      ? workspaceDraft
      : {
          title: (args.get("title") || "").slice(0, 80),
          task: (args.get("task") || "").slice(0, 5000),
          groups: groups
            .map((x) => x[0])
            .filter((id) => (args.get("focus") || "").split(",").includes(id)),
        },
  );
}
checkStart();
addEventListener("hashchange", checkStart);
