"use strict";
function sheetTabs(draw) {
  return `<div class="sheetTabs" role="group" aria-label="方案类型"><button data-sheet="art" aria-pressed="${draw}">${icon("image", 16)}高保真改稿</button><button data-sheet="prototype" aria-pressed="${!draw}">${icon("layers", 16)}交互原型</button></div>`;
}
function exhibitPrints(id) {
  const labels = {
    case0: [
      [
        "把统计口径放回指标旁",
        "保留侧栏和指标卡，在卡片内交代退款口径，用横条图展示渠道占比。",
      ],
      [
        "先看净销售额，再找增长来源",
        "突出净销售额与双周期走势，将渠道占比和订单指标放在同一视线内，方便定位变化。",
      ],
    ],
    case1: [
      [
        "先隔离异常，再核对数量",
        "沿用订单表格，将地址异常的订单移出已选范围，显示本页选中数量。",
      ],
      [
        "让发货范围始终可见",
        "把本次发货单固定在列表右侧，分开显示可发货与已排除的订单，提交前可逐单核对。",
      ],
    ],
    case2: [
      [
        "在试用按钮旁说明费用",
        "保留会员卡和原有权益，在按钮附近展示价格、首扣日和暂不开通入口。",
      ],
      [
        "按时间说明试用与扣款",
        "用时间线标清今天实付与下次扣款，取消路径和到期规则放在同一张卡里。",
      ],
    ],
  }[id];
  return Object.fromEntries(
    ["a", "b"].map((k, i) => {
      const svg = art(id, i ? "study" : true).replace(
        /width="(\d+)" height="(\d+)"/,
        (_, w, h) => `width="${2 * w}" height="${2 * h}"`,
      );
      return [
        k,
        {
          svg,
          raster: Frames.url(svg),
          model: "内置示例",
          title: labels[i][0],
          rationale: labels[i][1],
        },
      ];
    }),
  );
}
function sheetStudio(project) {
  if (!project.image || running) return;
  const choices = [
    provider,
    ...configured().filter(
      (c) => c.vision !== false && modelKey(c) !== modelKey(provider),
    ),
  ];
  const drawOptions = choices
    .map(
      (c, i) =>
        `<option value="${i ? "vision" + i : "draw"}" ${c.vision === false ? "disabled" : ""}>${E(displayModel(c))}${c.vision === false ? " · 仅文字" : ""}</option>`,
    )
    .join("");
  const sample = project.demo && !project.sheets;
  const membership = webEdition && sample && project.id === "case2";
  const source = project.demo ? Frames.url(art(project.id)) : project.image;
  const drafts = project.sheets
    ? { ...project.sheets }
    : sample
      ? exhibitPrints(project.id)
      : {};
  let sel = drafts.b ? "b" : "a",
    view = membership ? "pair" : drafts[sel] ? "solo" : "origin",
    zoom = 100;
  let busy = null,
    attempt = "",
    error = "",
    imageLink = "",
    alternateKey = false,
    timer,
    ratio = 1,
    sourceSize = "",
    undo = null,
    observer;
  const ready = () => dlg.open && host.isConnected;
  const button = (name, label, s = "", args = "") =>
    `<button type="button" class="${s}" data-sheet="${name}" ${args}>${label}</button>`;
  const mark = (name, ico, label) =>
    button(name, icon(ico, 17), "", `aria-label="${label}" title="${label}"`);
  const current = () => drafts[sel],
    letter = () => sel.toUpperCase();
  const labels = { a: "精修原版", b: "重排层级" };
  const prompts = {
    a: "保留版式和品牌，修正具体问题。",
    b: "沿用原稿内容，重新组织布局和视觉重点。",
  };
  const attached = project.report.findings.slice(0, 7);
  modal(
    `<img src="assets/mark.svg" alt="">优化方案 <span>${E(project.title)}</span>`,
    `
 <div class="sheetHost">
  <section class="sheetView" aria-label="画稿对照">
   <div class="sheetTools"></div>
   <div class="sheetScroll" role="region" tabindex="0" aria-label="设计稿预览"><div class="sheetWall"></div></div>
   <div class="sheetZoom">${mark("out", "minus", "缩小")}${button("fit", "100%", "", "title='适应画布' aria-label='适应画布'")}${mark("in", "plus", "放大")}</div>
  </section>
  <aside class="sheetSide">
   <div class="sheetConfig">
    <div class="sheetLabel"><h3>改稿方向</h3><span></span></div>
    ${membership ? `<div class="membershipGuide">
      <strong>免费试用 7 天，第 8 天扣多少？</strong>
      <p>原稿没写。这里假设 6 月 1 日开通，当天 0 元，6 月 8 日起每月扣 28 元。</p>
      <p>A 把费用写在按钮旁，B 用时间线区分今天和首扣日。哪一版让你更快找到答案？</p>
      ${button("annotations", "看原稿上的 3 处标注" + icon("arrow", 14), "link")}
    </div>` : ""}
    <div class="directions"></div>
    <div class="sheetInfo"></div>
    <details class="sheetChecks" ${attached.length ? "" : "hidden"}><summary>${icon("check", 17)}核对评审建议 <span>${attached.length} 项</span>${icon("down", 16)}</summary>
     ${attached.map((f, i) => `<div><strong>${i + 1}. ${E(f.title)}</strong><p>${E(f.fix)}</p></div>`).join("")}
     ${attached.length < project.report.findings.length ? "<p>生成时优先使用报告前 7 项。</p>" : ""}</details>
    ${
      live
        ? `<details class="sheetSettings" ${!current() ? "open" : ""}><summary>${icon("gear", 17)}生成设置${icon("down", 16)}</summary>
    <label>绘制方式<select id="renderMethod"><optgroup label="视觉模型重绘">${drawOptions}</optgroup><optgroup label="直接编辑图片"><option value="qwen-image-2.0-pro">千问图像编辑 · 2.0 Pro</option><option value="qwen-image-2.0">千问图像编辑 · 2.0</option></optgroup></select></label>
    ${webEdition ? button("key", "本次换用其他密钥", "link sheetChangeKey") : ""}
    <label class="sheetKey" hidden><span>百炼 API Key · 北京地域</span><input autocomplete="off" type="password" maxlength="4096" placeholder="仅在此窗口使用"></label>
    <label>B 版探索方向<select id="exploreB"><option value="auto">按原稿重新编排</option><option value="focus">放大主任务，弱化次要信息</option><option value="calm">增加留白，降低视觉密度</option><option value="dark">深色模式，重做明暗层级</option><option value="brand">强化品牌和内容表现</option></select></label>
    <label>改稿要求 <small>选填</small><textarea id="sheetNote" maxlength="240" placeholder="例如，保留品牌蓝和商品照片，突出到手价"></textarea></label>
    </details>`
        : ""
    }
   </div>
   <div class="sheetActions"><div class="sheetNotice" role="status"></div><div class="sheetTarget"></div><div class="sheetRun"></div></div>
  </aside>
 </div>`,
    "sheetStudio",
  );
  const host = $(".sheetHost"),
    head = dlg.querySelector(".modalHead");
  const el = (s) => host.querySelector(s);
  const settings = el(".sheetSettings"),
    mode = el("#renderMethod"),
    password = el(".sheetKey input");
  head
    .querySelector("h2")
    .insertAdjacentHTML(
      "afterend",
      (attached.length ? sheetTabs(true) : "") +
        button("save", icon("download", 16) + "下载 PNG", "black"),
    );
  const editor = () => mode?.value.startsWith("qwen-image-");
  const selected = () => choices[Number(mode.value.replace("vision", "")) || 0];
  const needsKey = () =>
    alternateKey ||
    (editor()
      ? !tokens.get("qwen")
      : presetFor(selected())
        ? !tokens.get(selected().kind)
        : selected().base && !localOnly(selected()) && !selected().key);
  const wall = el(".sheetWall"),
    scroll = el(".sheetScroll");
  const updateSize = () => {
    const split = view === "pair",
      count = split ? 2 : 1,
      margin = scroll.clientWidth < 540 ? 12 : 34;
    const wide = (scroll.clientWidth - 2 * margin - (count - 1) * 20) / count;
    const height = scroll.clientHeight - 38;
    wall.style.setProperty(
      "--paper",
      Math.max(10, (Math.min(wide, height * ratio) * zoom) / 100) + "px",
    );
    wall.style.setProperty("--ratio", ratio);
  };
  function paint() {
    const focus = el(".sheetTools").contains(document.activeElement)
      ? document.activeElement.dataset.sheet
      : null;
    const loaded = !!current();
    const tabs = [
      ["origin", "原稿"],
      ["solo", "方案 " + letter()],
      ["wipe", "滑动对照"],
      ["pair", "A / B 并排"],
    ];
    el(".sheetTools").innerHTML = tabs
      .map(([key, label]) =>
        button(
          key,
          label,
          "",
          `aria-pressed="${view === key}" ${key !== "origin" && (!loaded || (key === "pair" && !(drafts.a && drafts.b))) ? "disabled" : ""}`,
        ),
      )
      .join("");
    const save = head.querySelector("[data-sheet=save]");
    save.disabled = !loaded;
    save.innerHTML =
      icon("download", 16) + (loaded ? "下载 " + letter() + " 稿" : "下载 PNG");
    save.title = "导出所选方案为 PNG";
    const picture = (src, name) =>
      `<img alt="${name}" draggable="false" src="${src}">`;
    const board = (image, title) =>
      `<figure><figcaption>${title}</figcaption><div class="sheetPaper">${image}</div></figure>`;
    const original = picture(source, "用户原稿");
    const chosen = loaded ? picture(current().raster, "方案 " + letter()) : "";
    if (view === "pair")
      wall.innerHTML = ["a", "b"]
        .map((k) =>
          board(
            picture(drafts[k].raster, "方案 " + k.toUpperCase()),
            k.toUpperCase() + "  /  " + labels[k],
          ),
        )
        .join("");
    else if (view === "wipe") {
      wall.innerHTML = board("", "原稿与方案 " + letter() + " · 拖动分隔线");
      wipe(
        wall.querySelector(".sheetPaper"),
        original,
        chosen,
        "方案 " + letter(),
      );
    } else
      wall.innerHTML = board(
        view === "origin" ? original : chosen,
        view === "origin"
          ? "原稿  /  " + sourceSize
          : letter() + "  /  " + labels[sel],
      );
    updateSize();
    const fit = el("[data-sheet=fit]");
    fit.textContent = zoom + "%";
    scroll.scrollTo(
      (scroll.scrollWidth - scroll.clientWidth) / 2,
      (scroll.scrollHeight - scroll.clientHeight) / 2,
    );
    if (membership)
      el(".sheetInfo").hidden = !el(".membershipGuide").hidden && view === "pair";
    if (focus)
      el('[data-sheet="' + focus + '"]')?.focus({ preventScroll: true });
  }
  function refresh() {
    const focus = document.activeElement?.dataset.sheet;
    const keep = host.contains(document.activeElement);
    const showGuide = membership && drafts.a?.svg && drafts.b?.svg && !busy;
    if (membership) el(".membershipGuide").hidden = !showGuide;
    paint();
    host.dataset.painting = busy ? attempt : "";
    const d = current();
    el(".sheetLabel span").textContent = d?.svg
      ? "内置示例"
      : Number(!!drafts.a) + Number(!!drafts.b) + " / 2 已生成";
    el(".directions").innerHTML = ["a", "b"]
      .map((k) =>
        button(
          k,
          `<span class="proofThumb">${drafts[k] ? `<img src="${drafts[k].raster}" alt="">` : `<span class="skeleton${k}"><i></i><i></i><i></i><i></i></span>`}</span><span><b>${k.toUpperCase()}</b>${labels[k]}</span>`,
          "",
          `aria-pressed="${k === sel}"`,
        ),
      )
      .join("");
    el(".sheetInfo").innerHTML = d
      ? `<h4>${E(d.title)}</h4><p>${E(d.rationale)}</p><small>${icon("spark", 14)}${E(d.model)} · ${d.check ? "部分文字可能超出边界，请放大核对。" : ""}请核对文字、数值和业务承诺</small>${live && attached.length && !project.demo && !busy ? button("verify", icon("check", 15) + "用方案 " + letter() + " 复核", "link") : ""}`
      : `<h4>${labels[sel]}</h4><p>${prompts[sel]} 两版都基于${attached.length ? "当前原稿与评审建议" : "当前原稿和改稿要求"}绘制。</p>`;
    if (d?.values?.length) {
      const key = (v) => v.normalize("NFKC").replace(/\s+/g, "");
      const diff = (a, b) => a.filter((v) => !b.some((x) => key(x) === key(v)));
      const a = drafts.a?.values || [],
        b = drafts.b?.values || [];
      const changes = a.length && b.length ? [diff(a, b), diff(b, a)] : [];
      const different = changes.some((values) => values.length);
      const renderValues = (values) =>
        values.map(E).join(" · ") || "未提取到对应数值";
      const rows = different
        ? changes
            .map(
              (values, i) =>
                "<b>" + (i ? "B" : "A") + "</b>　" + renderValues(values),
            )
            .join("<br>")
        : renderValues(d.values);
      el(".sheetInfo").insertAdjacentHTML(
        "beforeend",
        `<details class="valueAudit"><summary>${icon("alert", 16)}${different ? "核对两稿中的数值差异" : "核对画面中的数值"}${icon("down", 16)}</summary><p>${rows}</p><small>从重绘文字中提取，可能有格式差异。请以原稿和业务规则为准。</small></details>`,
      );
    }
    const note = el(".sheetNotice");
    note.classList.toggle("warning", !!error || !!drafts.stale);
    note.textContent =
      error ||
      (busy
        ? "正在绘制方案 " + attempt.toUpperCase() + "…"
        : drafts.stale
          ? "评审或任务已更新，旧稿仅供参考。"
          : "");
    if (webEdition && error && imageLink) {
      const link = document.createElement("a");
      link.href = imageLink;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.className = "link";
      link.textContent = "打开本版原图并另存 ↗";
      note.append(" ", link);
    }
    const refocus = () => {
      if (keep && focus && !host.contains(document.activeElement)) {
        const replacement =
          el('[data-sheet="' + focus + '"]') ||
          el(busy ? "[data-sheet=stop]" : "[data-sheet=both]");
        replacement?.focus({ preventScroll: true });
      }
    };
    if (!live) {
      refocus();
      el(".sheetTarget").textContent = "自动绘制需要联网工作台。";
      el(".sheetRun").innerHTML =
        '<a class="primary" href="https://ink110.github.io/ink-design-skills/#new" target="_blank" rel="noopener noreferrer">打开网页版 ↗</a>';
      return;
    }
    const cloud = editor(),
      model = selected();
    el(".sheetKey").hidden = !needsKey();
    if (webEdition) {
      const swap = el(".sheetChangeKey");
      swap.hidden = !!busy || (!alternateKey && !!needsKey());
      swap.textContent = alternateKey ? "改用本页已填密钥" : "本次换用其他密钥";
    }
    el(".sheetKey span").textContent = cloud
      ? "百炼 API Key · 北京地域"
      : destination(model) + " · API Key";
    el(".sheetTarget").textContent = busy
      ? "复杂画面可能需要几分钟。停止等待会保留已完成的稿件。"
      : `${showGuide ? "看示例无需密钥。重绘会将" : ""}原稿与${attached.length ? "建议" : "要求"}发至${cloud ? "阿里云百炼 · 北京（" + mode.options[mode.selectedIndex].text + "）" : destination(model) + " · " + model.id}。${cloud || !localOnly(model) ? "每版一次请求，可能计费。" : ""}`;
    for (const ctrl of settings.querySelectorAll("textarea,select,input"))
      ctrl.disabled = !!busy;
    if (attached.length)
      head.querySelector("[data-sheet=prototype]").disabled = !!busy;
    const missing = (!drafts.a || !drafts.b) && !!(drafts.a || drafts.b);
    const single = missing ? (drafts.a ? "b" : "a") : sel;
    const replace = !!drafts.a || !!drafts.b;
    const make = (name, txt, primary) =>
      button(
        name,
        (primary ? icon("spark", 17) : "") + txt,
        primary ? "primary" : "outline",
      );
    el(".sheetRun").innerHTML = busy
      ? button("stop", "停止等待", "outline")
      : `${undo ? button("undo", "撤回上次生成", "link") : ""}${replace ? make("one", (missing ? "补生成 " : "重绘 ") + single.toUpperCase(), !!missing) : ""}${make("both", replace ? "重绘两版" : "生成两版高保真稿", !missing)}`;
    refocus();
  }
  async function generate(versions) {
    if (!live || busy) return;
    error = imageLink = "";
    let connection, model;
    const method = editor() ? mode.value : "draw",
      note = el("#sheetNote").value.trim();
    try {
      if (method === "draw") {
        const profile = selected();
        connection = { ...connectProfile(profile) };
        if (needsKey()) {
          if (!password.value.trim()) {
            settings.open = true;
            password.focus();
            throw Error("请填写 " + destination(profile) + " 的 API Key。");
          }
          connection.key = password.value.trim();
        }
        checkReady(true, { ...profile, key: connection.key });
        model = displayModel(profile);
      } else {
        const key = needsKey() ? password.value.trim() : tokens.get("qwen");
        if (!key) {
          settings.open = true;
          password.focus();
          throw Error("请填写百炼北京地域的 API Key。");
        }
        connection = { kind: "qwen", id: method, key };
        model = method;
      }
    } catch (e) {
      error = e.message;
      refresh();
      return;
    }
    const ctrl = (busy = new AbortController());
    let snapshot = null;
    try {
      attempt = versions[0];
      refresh();
      const image = project.demo
        ? await dataUrl(await imageBlob(project.id))
        : source;
      const dim = Frames.size(await checkImage(image));
      for (const version of versions) {
        if (!ready() || ctrl.signal.aborted) break;
        attempt = version;
        refresh();
        const since = Date.now();
        noteTime();
        function noteTime() {
          const sec = Math.floor((Date.now() - since) / 1000);
          el(".sheetNotice").innerHTML =
            `正在绘制方案 ${version.toUpperCase()} <span aria-hidden="true">· ${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}</span>`;
        }
        timer = setInterval(noteTime, 1000);
        const json = {
          report: await sendReview(
            {
              title: project.title,
              task: project.task,
              groups: project.groups,
              image,
              design: project.report.findings,
              provider: connection,
              artwork: {
                ...dim,
                mode: method,
                note,
                version,
                ...(version === "b"
                  ? { exploration: el("#exploreB").value }
                  : {}),
              },
            },
            ctrl.signal,
          ),
        };
        const result = await Frames.unpack(
          json.report,
          image,
          dim.w,
          dim.h,
          model,
        );
        if (!ready() || ctrl.signal.aborted) break;
        if (result.raster === drafts[version === "a" ? "b" : "a"]?.raster)
          throw Error("两版画面相同，请补充改稿要求后重试。");
        if (!snapshot) {
          snapshot = undo = {
            data: project.sheets,
            drawings: { ...drafts },
            sel,
          };
          if (drafts.a?.svg || drafts.b?.svg || drafts.stale) {
            delete drafts.a;
            delete drafts.b;
            delete drafts.stale;
          }
        }
        drafts[version] = result;
        project.sheets = { ...drafts };
        if (!project.demo) {
          dirty = true;
          project.saved = false;
        }
        sel = version;
        view = "solo";
        zoom = 100;
        clearInterval(timer);
        refresh();
      }
    } catch (e) {
      imageLink = ctrl.signal.aborted ? "" : e.imageLink || "";
      error = ctrl.signal.aborted
        ? "已停止，完成的改稿仍可查看。"
        : "方案 " + attempt.toUpperCase() + " · " + e.message;
    } finally {
      clearInterval(timer);
      busy = null;
      if (ready()) refresh();
    }
  }
  const action = async (e) => {
    const choice = e.target.closest("[data-sheet]")?.dataset.sheet;
    if (!choice || !ready()) return;
    if (choice === "annotations" && !busy) {
      dlg.close();
      $(".report .finding.active .toggle")?.focus({ preventScroll: true });
      return;
    }
    if (choice === "prototype" && !busy) {
      if (password) password.value = "";
      observer.disconnect();
      studio(project);
      return;
    }
    if (choice === "verify" && !busy && current() && !project.demo && live) {
      password.value = "";
      observer.disconnect();
      revisionForm(current().raster, letter());
      return;
    }
    if (choice === "save" && current()) {
      const item = current(),
        a = document.createElement("a");
      a.download = project.title + "-方案" + letter() + ".png";
      try {
        a.href = item.svg ? await Frames.bitmap(item.svg) : item.raster;
        a.click();
      } catch (err) {
        error = err.message;
        refresh();
      }
      return;
    }
    if (choice === "key" && !busy && webEdition) {
      alternateKey = !alternateKey;
      password.value = "";
      refresh();
      if (alternateKey) password.focus();
      return;
    }
    if (choice === "stop") {
      busy?.abort();
      return;
    }
    if (choice === "both") return generate(["a", "b"]);
    if (choice === "one")
      return generate([
        drafts.a && !drafts.b ? "b" : drafts.b && !drafts.a ? "a" : sel,
      ]);
    if (choice === "undo" && undo && !busy) {
      project.sheets = undo.data;
      sel = undo.sel;
      delete drafts.a;
      delete drafts.b;
      delete drafts.stale;
      Object.assign(drafts, undo.drawings);
      undo = null;
      error = "";
      view = current() ? "solo" : "origin";
      zoom = 100;
      refresh();
      return;
    }
    if (["a", "b"].includes(choice)) {
      sel = choice;
      if (view !== "wipe" || !current()) view = current() ? "solo" : "origin";
      refresh();
      if (matchMedia("(max-width:780px)").matches && current())
        dlg.scrollTop = 0;
      return;
    }
    if (["origin", "solo", "wipe", "pair"].includes(choice)) view = choice;
    else if (choice === "fit") zoom = 100;
    else if (choice === "in") zoom = Math.min(400, zoom + 25);
    else if (choice === "out") zoom = Math.max(50, zoom - 25);
    else return;
    paint();
  };
  head.onclick = host.onclick = action;
  host.onkeydown = (e) => {
    if (
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      !["ArrowLeft", "ArrowRight"].includes(e.key) ||
      e.target.closest("input,textarea,select,details") ||
      !e.target.closest(".directions")
    )
      return;
    e.preventDefault();
    const choice = el(
      e.key === "ArrowLeft" ? "[data-sheet=a]" : "[data-sheet=b]",
    );
    choice.click();
    el(e.key === "ArrowLeft" ? "[data-sheet=a]" : "[data-sheet=b]").focus({
      preventScroll: true,
    });
  };
  if (mode)
    mode.onchange = () => {
      alternateKey = false;
      password.value = "";
      error = imageLink = "";
      refresh();
    };
  dlg.addEventListener(
    "close",
    () => {
      clearInterval(timer);
      busy?.abort();
      el(".sheetNotice a")?.remove();
      if (password) password.value = "";
      observer.disconnect();
    },
    { once: true },
  );
  observer = new ResizeObserver(updateSize);
  observer.observe(scroll);
  refresh();
  Frames.load(source)
    .then((img) => {
      if (ready()) {
        ratio = img.naturalWidth / img.naturalHeight;
        sourceSize = img.naturalWidth + " × " + img.naturalHeight;
        paint();
      }
    })
    .catch(() => {
      if (ready()) fail("无法显示原稿。");
    });
}
