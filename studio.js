// Shared by the in-app prototype and its offline HTML export. No external calls.
function playPrototype(root, data) {
  const { spec, findings } = data;
  let tab = data.tab === "b" ? "b" : "a",
    filter = "全部",
    chosen = 0,
    checked = [],
    step = 0,
    phase = 0,
    values = [],
    selectedIssue = 0;
  const h = (t) =>
    String(t ?? "").replace(
      /[<>&"']/g,
      (c) =>
        ({
          "<": "&lt;",
          ">": "&gt;",
          "&": "&amp;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  const q = (s) => root.querySelector(s),
    button = (key, label, cls = "", state = null, disabled = false) =>
      '<button type="button" data-proto="' +
      key +
      '" class="' +
      cls +
      '" ' +
      (state === null ? "" : 'aria-pressed="' + state + '" ') +
      (disabled ? "disabled" : "") +
      ">" +
      label +
      "</button>";
  const icon =
    '<svg aria-hidden="true" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>';
  const kind = spec.kind;
  const isList = kind === "list",
    form = kind === "form",
    dash = kind === "dashboard",
    offer = kind === "offer",
    campaign = kind === "campaign";
  const blocked = (i) =>
    isList &&
    /异常|已下架|未展示|无法|不符合|不可选|^已推广$/.test(
      spec[tab].items[i].value,
    );
  function reset() {
    phase = step = chosen = 0;
    filter = "全部";
    values = ["", "", ""];
    checked = [];
  }
  const rows = () => spec[tab].items;
  function render() {
    const s = spec[tab],
      alternate = tab === "b",
      items = rows(),
      picked = items[chosen],
      categories = [...new Set(items.map((x) => x.value))];
    const pick = (r, i) =>
      button(
        "pick" + i,
        "<span><b>" +
          h(r.label) +
          "</b><small>" +
          h(r.info) +
          "</small></span><strong>" +
          h(r.value) +
          "</strong>",
        "px-pick" + (chosen === i ? " selected" : ""),
        chosen === i,
      );
    const indexes = isList ? checked : form ? [0, 1, 2] : [chosen];
    const summary = indexes
      .map(
        (i) =>
          '<div class="px-recap"><div><b>' +
          h(items[i].label) +
          "</b><small>" +
          h(items[i].info) +
          "</small></div><strong>" +
          h(form ? values[i] : items[i].value) +
          "</strong></div>",
      )
      .join("");
    const status = phase > 1 ? "" : button("reset", "↻　重置", "px-reset");
    const footer = (mode = "") =>
      '<div class="px-actions">' +
      (mode || button("cancel", offer ? "暂不开通" : "返回", "px-light")) +
      button(
        "next",
        h(form && alternate && step < 2 ? "下一步" : s.action) + icon,
        "px-go",
        null,
        isList && !checked.length,
      ) +
      "</div>";
    function project() {
      if (phase === 2 || phase === 3)
        return (
          '<div class="px-final"><i>' +
          (phase === 2 ? "✓" : "↩") +
          "</i><h3>" +
          (phase === 2 ? "演示完成" : "已退出演示") +
          "</h3><p>未提交真实数据，也不会产生费用。</p>" +
          button("reset", "重新体验", "px-go") +
          "</div>"
        );
      if (phase === 1)
        return (
          '<div class="px-verify"><small>最后核对 · 以下条件为原型假设</small><h3>' +
          h(s.action) +
          "</h3>" +
          summary +
          "<p>" +
          h(s.confirm) +
          '</p><div class="px-actions">' +
          button("back", "返回修改", "px-light") +
          button("commit", "确认演示" + icon, "px-go") +
          "</div></div>"
        );
      let note = '<div class="px-note">' + h(s.note) + "</div>";
      if (isList) {
        const visible = items
          .map((x, i) => i)
          .filter((i) => filter === "全部" || items[i].value === filter);
        const valid = visible.filter((i) => !blocked(i));
        const tabs =
          '<div class="px-filters">' +
          ["全部", ...categories.filter((x) => x !== "全部")]
            .map((v, i) =>
              button(
                "filter" + i,
                h(v) +
                  " <em>" +
                  (i
                    ? items.filter((x) => x.value === v).length
                    : items.length) +
                  "</em>",
                filter === v ? "selected" : "",
                filter === v,
              ),
            )
            .join("") +
          "</div>";
        const lines = visible
          .map((i) => {
            const r = items[i],
              on = checked.includes(i);
            return button(
              "row" + i,
              "<i>" +
                (on ? "✓" : "") +
                "</i><span><b>" +
                h(r.label) +
                "</b><small>" +
                h(r.info).replace(
                  /((?:浏览量|访问量|阅读量|播放量)\s*[0-9,，.万千kK]+)/g,
                  "<b class=px-reading>$1</b>",
                ) +
                "</small></span><strong>" +
                h(r.value) +
                "</strong>",
              "px-item" + (on ? " selected" : ""),
              on,
              blocked(i),
            );
          })
          .join("");
        return (
          (alternate ? tabs + note : note + tabs) +
          '<div class="px-list">' +
          lines +
          "</div>" +
          footer(
            '<div class="px-count">' +
              button(
                "all",
                valid.length && valid.every((i) => checked.includes(i))
                  ? "取消全选"
                  : "选本页可用项",
                "px-reset",
                null,
                !valid.length,
              ) +
              "<small>已选 " +
              checked.length +
              " / " +
              valid.length +
              " 项" +
              (valid.length !== visible.length
                ? " · 排除 " + (visible.length - valid.length) + " 项"
                : "") +
              "</small></div>",
          )
        );
      }
      if (form) {
        return (
          note +
          (alternate
            ? '<div class="px-progress">第 ' +
              (step + 1) +
              ' 步 / 3 <progress max="3" value="' +
              (step + 1) +
              '"></progress></div>'
            : "") +
          items
            .map((r, i) =>
              alternate && i !== step
                ? ""
                : '<label class="px-field">' +
                  h(r.label) +
                  "<small>" +
                  h(r.info) +
                  '</small><input type="text" data-field="' +
                  i +
                  '" maxlength="80" required placeholder="' +
                  h(r.value) +
                  '" value="' +
                  h(values[i]) +
                  '"></label>',
            )
            .join("") +
          '<p class="px-error" role="alert"></p>' +
          footer(alternate && step ? button("prev", "上一步", "px-light") : "")
        );
      }
      if (dash) {
        const list =
          '<div class="px-metrics">' + items.map(pick).join("") + "</div>";
        const detail =
          '<div class="px-chart"><div><b>' +
          h(picked.label) +
          "</b><small>" +
          h(picked.info) +
          "</small></div><strong>" +
          h(picked.value) +
          "</strong></div>";
        const channels = [
          ["直接访问", 38],
          ["自然搜索", 29],
          ["社交媒体", 21],
          ["其他渠道", 12],
        ];
        const bars =
          data.sample === "case0" && chosen === 0
            ? '<div class="px-bars"><b>渠道占比 · 分母为本期净销售额</b>' +
              channels
                .map(
                  ([name, n]) =>
                    "<div>" +
                    name +
                    '<span><i style="width:' +
                    n +
                    '%"></i></span><b>' +
                    n +
                    "%</b></div>",
                )
                .join("") +
              "</div>"
            : "";
        return (
          note +
          (alternate ? detail + bars + list : list + detail + bars) +
          footer()
        );
      }
      if (campaign) {
        return (
          (alternate
            ? '<div class="px-brief">' +
              button("more", "查看其他信息　→", "px-reset") +
              "<h3>" +
              h(picked.label) +
              "</h3><p>" +
              h(picked.info) +
              "</p></div>" +
              note
            : note) +
          '<div class="px-plans">' +
          items.map(pick).join("") +
          "</div>" +
          footer()
        );
      }
      const detail =
        '<div class="px-chart"><span><b>' +
        h(picked.label) +
        "</b><small>" +
        h(picked.info) +
        "</small></span><strong>" +
        h(picked.value) +
        "</strong></div>";
      const list = alternate
        ? '<div class="px-filters">' +
          items
            .map((x, i) =>
              button(
                "pick" + i,
                h(x.label),
                i === chosen ? "selected" : "",
                i === chosen,
              ),
            )
            .join("") +
          "</div>"
        : '<div class="px-plans">' + items.map(pick).join("") + "</div>";
      return (alternate ? list + detail + note : note + list) + footer();
    }
    const f = findings[selectedIssue];
    const side = f
      ? '<section class="px-why"><h4>对应发现 · ' +
        findings.length +
        '</h4><label><select aria-label="查看对应的评审发现" data-issue>' +
        findings
          .map(
            (x, i) =>
              '<option value="' +
              i +
              '" ' +
              (i === selectedIssue ? "selected" : "") +
              ">" +
              (i + 1) +
              ". " +
              h(x.title) +
              "</option>",
          )
          .join("") +
        "</select></label><p>" +
        h(f.fix) +
        "</p><details><summary>怎么验收</summary><p>" +
        h(f.test) +
        "</p></details></section>"
      : "";
    root.innerHTML =
      '<div class="px-top"><div>' +
      ["a", "b"]
        .map((k, i) =>
          button(
            "tab" + k,
            i ? "B　重排路径" : "A　保留结构",
            tab === k ? "selected" : "",
            tab === k,
          ),
        )
        .join("") +
      '</div><span>模拟数据 · 业务条件待核实</span></div><div class="px-grid"><div class="px-board"><div class="px-frame ' +
      (alternate ? "alt " : "base ") +
      kind +
      '"><div class="px-window"><span><i></i><i></i><i></i></span>' +
      status +
      '</div><div class="px-content"><div class="px-header"><small>' +
      h(data.type) +
      "</small><h2>" +
      h(s.heading) +
      "</h2></div>" +
      project() +
      '</div></div></div><aside class="px-panel"><section><small class="px-badge">' +
      h(data.origin) +
      "</small><h3>" +
      h(alternate ? "B · 重排路径" : "A · 保留结构") +
      "</h3><p>" +
      h(s.strategy) +
      "</p><h4>方案取舍</h4><p>" +
      h(s.tradeoff) +
      "</p></section>" +
      side +
      '<section class="px-try"><h4>试一试</h4><p>' +
      (isList
        ? "切换状态，勾选可用记录再核对。切换筛选会清空选择。"
        : form
          ? "先留空提交，再用示例值填写并返回修改。"
          : "切换一项内容，进入确认页，再返回更改选择。") +
      "</p></section></aside></div>";
    root.dataset.tab = tab;
    const issuer = q("[data-issue]");
    if (issuer)
      issuer.onchange = () => {
        selectedIssue = +issuer.value;
        render();
        q("[data-issue]").focus();
      };
  }
  root.oninput = (e) => {
    if (e.target.dataset.field !== undefined)
      values[+e.target.dataset.field] = e.target.value;
  };
  root.onclick = (e) => {
    const node = e.target.closest("[data-proto]");
    if (!node || !root.contains(node)) return;
    const op = node.dataset.proto,
      i = Number(op.slice(-1));
    if (op.startsWith("tab")) {
      if (tab === op.slice(-1)) return;
      tab = op.slice(-1);
      reset();
    } else if (op === "reset") reset();
    else if (op.startsWith("filter")) {
      filter = [
        "全部",
        ...new Set(
          rows()
            .map((x) => x.value)
            .filter((x) => x !== "全部"),
        ),
      ][i];
      checked = [];
    } else if (op === "all") {
      const valid = rows()
        .map((x, j) => j)
        .filter(
          (j) =>
            !blocked(j) && (filter === "全部" || rows()[j].value === filter),
        );
      checked = valid.every((j) => checked.includes(j)) ? [] : valid;
    } else if (op.startsWith("row") && !blocked(i))
      checked = checked.includes(i)
        ? checked.filter((j) => j !== i)
        : [...checked, i];
    else if (op.startsWith("pick")) chosen = i;
    else if (op === "more") chosen = (chosen + 1) % 3;
    else if (op === "prev") step = Math.max(0, step - 1);
    else if (
      op === "cancel" ||
      (!form && /暂不开通|放弃/.test(rows()[chosen]?.label) && op === "next")
    )
      phase = 3;
    else if (op === "back") phase = 0;
    else if (op === "next") {
      if (form) {
        const bad = values.findIndex(
          (v, j) => (tab === "a" || step === j) && !v.trim(),
        );
        if (bad !== -1) {
          q(".px-error").textContent = "请填写" + rows()[bad].label;
          q('[data-field="' + bad + '"]').focus();
          return;
        }
        if (tab === "b" && step < 2) step++;
        else phase = 1;
      } else if (!isList || checked.length) phase = 1;
    } else if (op === "commit") phase = 2;
    render();
    const focused =
      q('[data-proto="' + op + '"]') ||
      q(".px-actions button:not(:disabled),.px-final button");
    if (focused) focused.focus({ preventScroll: true });
    if (phase || op === "back" || op === "reset") q(".px-board").scrollTop = 0;
  };
  reset();
  render();
}
const prototypeCSS = `
.px{font:14px/1.55 -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;color:#141b32;overflow-wrap:anywhere;--px:#213ed1;--tint:#e5e9f7;--soft:#575a66}
.px *{box-sizing:border-box;min-width:0}
.px button,.px select,.px input{display:inline-flex;align-items:center;justify-content:center;gap:7px;text-align:left;font:inherit;font-weight:500;border:0;border-radius:9px;background:none;color:inherit;padding:8px 12px;margin:0;cursor:pointer;letter-spacing:0;white-space:normal}
.px button:hover{background:var(--tint);color:var(--px)}
.px button:disabled{cursor:default;opacity:.64}
.px h2,.px h3,.px h4,.px p{margin:0;line-height:1.6;display:block;letter-spacing:0}
.px h2{font-size:23px;line-height:1.35;font-weight:680}
.px h3{font-size:18px}.px h4{font-size:14px}.px p{color:#4a4d57}
.px small{display:block;font-weight:430;font-size:12px;color:var(--soft)}
.px-top,.px-top>div,.px-actions,.px-window,.px-recap,.px-chart,.px-progress,.px-bars>div{display:flex;align-items:center;justify-content:space-between;gap:9px}
.px-top{flex-wrap:wrap;background:white;border-bottom:1px solid #dddfe4;padding:12px 22px;color:#545761;font-size:13px}
.px-top>div{background:#f0f0f2;padding:4px;border-radius:10px;gap:3px}
.px-top button{padding:6px 16px;border-radius:7px}
.px-top button.selected{background:white;color:#213ed1;font-weight:620;box-shadow:0 1px 4px #14214c1a}
.px-grid{display:grid;grid-template-columns:minmax(0,1fr) 300px}
.px-board{display:flex;min-height:490px;padding:clamp(18px,3vw,42px);background:radial-gradient(#c7cad3 .8px,transparent 1px) 0 0/17px 17px,#f1f2f4}
.px-frame{margin:auto;width:100%;max-width:730px;background:white;box-shadow:0 18px 50px #0f142610,0 3px 9px #1f294910,0 0 0 1px #0f162f14;border-radius:18px;overflow:hidden}
.px-window{padding:8px 18px;border-bottom:1px solid #f0f0f2}
.px-window span{display:flex;gap:6px}.px-window i{border-radius:50%;width:8px;height:8px;background:#d3d5db}
.px-content{padding:22px 27px 23px}
.px-reset,.px-count .px-reset{font-size:13px!important;padding:3px 0!important;color:var(--px)!important}
.px-header small{font-size:12px;font-weight:600;margin-bottom:4px;color:var(--px)}
.px .px-note,.px .px-verify>p{margin:13px 0 15px;background:var(--tint);color:var(--px);border-radius:8px;padding:10px 14px;font-size:13px}
.px-filters,.px-plans,.px-metrics{display:flex;flex-wrap:wrap;gap:7px;margin:14px 0}
.px-filters button{border-radius:7px;padding:6px 10px;font-size:13px;background:#f4f6f6}
.px-filters em{font-size:11px;font-style:normal}
.px-filters .selected{color:white;background:var(--px)}
.px .px-item,.px .px-pick{display:flex;width:100%;background:white;text-align:left;justify-content:space-between;gap:13px;padding:13px;border-bottom:1px solid #e8e9ec;border-radius:0}
.px-reading{font-size:14px;color:var(--px);font-weight:650;font-variant-numeric:tabular-nums}.px .px-item span,.px .px-pick span{flex:1}
.px .px-item i{width:16px;height:16px;display:grid;place-items:center;border-radius:5px;border:1px solid #bec0c8;flex:none;font:600 12px/1 system-ui;font-style:normal}
.px .px-item.selected i{background:var(--px);border-color:var(--px);color:white}
.px .px-item strong,.px .px-pick strong{font-size:13px;color:var(--px);font-weight:600;background:var(--tint);padding:4px 8px;border-radius:6px;max-width:43%}
.px .px-item:disabled strong{background:#fff0e5;color:#834214}
.px .px-pick{border-radius:11px;border:1px solid #e0e1e5}
.px .px-item.selected,.px .px-pick.selected,.px .px-item:not(:disabled):hover,.px .px-pick:hover{background:var(--tint);border-color:var(--px)}
.px .px-item.selected strong,.px .px-pick.selected strong{background:white}
.px small{margin-top:2px}
.px .px-actions{margin-top:19px;flex-wrap:wrap}
.px .px-light{border:1px solid #e0e1e5;background:white}
.px .px-go,.px .px-go:hover{background:var(--px);color:white;padding:10px 16px;font-weight:600}.px .px-go:hover{filter:brightness(1.09)}
.px .px-go svg{flex:none}
.px .px-verify,.px .px-final{padding:22px 0 0}.px .px-verify h3{margin-bottom:14px}
.px .px-final{text-align:center;padding-block:46px}
.px .px-final i{font:500 30px system-ui;display:grid;place-items:center;width:58px;height:58px;margin:0 auto 16px;border-radius:50%;background:var(--tint);color:var(--px)}
.px-final p{margin:6px 0 20px}
.px-recap{border-bottom:1px solid #e8e9ec;padding:12px 0}
.px-recap strong{text-align:right;max-width:40%;color:var(--px)}
.px .px-field{display:block;margin-top:16px;font-weight:600}
.px .px-field input,.px .px-panel select{width:100%;margin-top:7px;background:white;cursor:text;border:1px solid #cdd0d8;padding:10px 12px}
.px .px-field input::placeholder{color:#6b6d73}
.px .px-error{color:#a63924;margin-top:10px}
.px-progress progress{accent-color:var(--px)}
.px .px-chart{background:linear-gradient(120deg,#121d41,#213ed1);color:white;padding:18px;border-radius:11px;margin:16px 0;flex-wrap:wrap}
.px .px-chart strong{font-size:24px}.px .px-chart small{color:#d7e0fc}
.px .px-metrics .px-pick{display:block;flex:1;min-width:117px}
.px .px-metrics strong{display:block;background:none;max-width:none;padding:5px 0 0;font-size:19px}
.px .px-metrics small{display:none}
.px-bars{font-size:13px}.px-bars div{margin-top:8px}
.px-bars span{flex:1;background:#f1f1f3}.px-bars i{display:block;height:7px;border-radius:5px;background:var(--px)}
.px .alt{--px:#4338a4;--tint:#f0efff}
.px .alt .px-chart{background:linear-gradient(105deg,#2d256c,#6555c2)}
.px .alt.list .px-list,.px .alt.dashboard .px-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(144px,100%),1fr));gap:10px}
.px .alt.list .px-item{display:grid;gap:10px;justify-content:stretch;border:1px solid #dddfea;border-radius:12px}
.px .alt.list .px-item.selected{border-color:var(--px)}
.px .alt.list .px-item strong{max-width:100%}.px .alt.list .px-item small{font-size:15px;font-weight:550;margin-top:5px}
.px .alt.form,.px .offer,.px .detail,.px .campaign{max-width:500px}
.px .campaign .px-header,.px .offer .px-header{position:relative;isolation:isolate;overflow:hidden;border-radius:14px;background:#111d43;color:white;padding:21px 28% 22px 21px}
.px .campaign .px-header:after,.px .offer .px-header:after{content:"";position:absolute;width:45%;aspect-ratio:1;right:-12%;top:-36%;border-radius:40%;transform:rotate(35deg);z-index:-1;background:repeating-radial-gradient(ellipse at 50% 45%,#a3b6f8 0 9px,#39509e 10px 20px,#5771c7 21px 32px)}
.px .campaign .px-header small,.px .offer .px-header small{color:#cfd8f8}
.px .alt.campaign .px-header,.px .alt.offer .px-header{background:#372c87}
.px .alt .px-header:after{filter:hue-rotate(105deg)}
.px .px-brief{padding-top:12px}
.px .px-panel{background:#fff;padding:23px 21px;border-left:1px solid #e2e3e7}
.px .px-panel section+section{margin-top:19px;border-top:1px solid #e1e3e8;padding-top:16px}
.px .px-panel .px-badge{display:inline-block;font-size:12px;color:#213ed1;background:#e8ecf8;border-radius:6px;padding:4px 9px;margin-bottom:9px}
.px .px-panel p{font-size:13px;margin:6px 0 0;line-height:1.75}
.px .px-panel p+h4{margin-top:14px}
.px .px-panel select{font-size:13px;cursor:pointer;padding:7px;margin-bottom:4px}
.px .px-panel summary{font-size:13px;color:#192969;font-weight:600;cursor:pointer;margin-top:9px}
@media(max-width:1000px){.px-grid{grid-template-columns:minmax(0,1fr) 260px}.px-board{padding:19px}.px-content{padding:16px}}
@media(max-width:795px){.px-grid{grid-template-columns:minmax(0,1fr)}.px-board{min-height:0}.px-top{padding:11px 14px}.px-panel{border:0}.px-top button{padding:6px 10px}}
@media(max-width:480px){.px-board{padding:10px}.px-content{padding:12px}.px .px-item,.px .px-pick{padding:10px;gap:6px}.px .px-actions button,.px-filters button{font-size:12px}.px .px-go{padding:9px}.px .px-panel{padding:18px}.px h2{font-size:20px}.px .px-metrics strong{font-size:15px}}
`;
function prototypeInputs(project) {
  return project.report.findings.map(({ title, fix, test }) => ({
    title,
    fix,
    test,
  }));
}
function portablePage(data) {
  const payload = JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e");
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; form-action 'none'; base-uri 'none'">
 <title>优化方案 · Ink Design Skills</title><style>body{background:#f4f5f7;margin:0;font:14px/1.6 system-ui;color:#232733}main{max-width:1240px;margin:auto;padding:0 14px 26px}header{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:20px 0;flex-wrap:wrap}header span{font-size:13px;color:#5b5e68}.px{overflow:hidden;border:1px solid #dfe1e6;border-radius:16px}button:focus-visible{outline:2px solid #213ed1;outline-offset:2px}${prototypeCSS}</style>
 <main><header><b>Ink Design Skills　/　优化方案</b><span>离线原型 · 文案与业务条件待确认 · 不产生真实操作</span></header><div class="px"></div></main><script>(${playPrototype.toString()})(document.querySelector(".px"),${payload})<\/script></html>`;
}
function studio(project) {
  if (!project.report.findings.length || running) return;
  const proposed = project.design;
  let originalShown = false;
  let base = proposed ? Drafts.clean(proposed.spec) : Drafts.seed(project);
  let origin = proposed?.origin || "本地草图",
    tab = "a",
    request = null,
    history = [];
  const data = () => ({
    spec: base,
    origin,
    tab,
    type: Drafts.kinds[base.kind],
    sample: project.demo ? project.id : "",
    findings: prototypeInputs(project),
  });
  const save = () => {
    project.design = { spec: Drafts.clean(base), origin };
    if (!project.demo) {
      dirty = true;
      project.saved = false;
    }
  };
  modal("优化方案", "<div class='designHost'></div>", "designStudio");
  const host = $(".designHost");
  if (project.image) {
    dlg
      .querySelector(".modalHead h2")
      .insertAdjacentHTML("afterend", sheetTabs(false));
    dlg.querySelector("[data-sheet=art]").onclick = () => {
      request?.abort();
      sheetStudio(project);
    };
  }
  const session = () => dlg.open && host.isConnected;
  const escapeText = E;
  const paint = () => {
    originalShown = false;
    const read = () => host.querySelector(".px")?.dataset.tab || tab;
    tab = read();
    const control = (key, title, ico, cls = "outline") =>
      '<button type="button" data-studio="' +
      key +
      '" class="' +
      cls +
      '">' +
      (ico ? icon(ico, 16) : "") +
      title +
      "</button>";
    host.innerHTML = `<style>${prototypeCSS}</style><div class="designControls"><label>原型类型<select aria-label="原型类型" id="designKind">${Object.entries(
      Drafts.kinds,
    )
      .map(
        ([id, name]) =>
          '<option value="' +
          id +
          '" ' +
          (base.kind === id ? "selected" : "") +
          ">" +
          name +
          "</option>",
      )
      .join(
        "",
      )}</select></label><div>${history.length ? control("undo", "撤回", "restore", "ghost") : ""}${control("edit", "编辑文案", "edit")}${control("export", "导出原型", "download", "primary")}</div></div>
    <div class="px"></div>
    <div class="designCall"><div><b>${live ? "结合评审生成两版" : "本地原型"}</b><small>${live ? "将" + (project.image ? "原稿、" : "") + "任务和发现发给 " + E(displayModel(provider)) + " · " + E(destination(provider)) : "在工作台编辑文案或切换结构，保存为独立 HTML。"}。</small></div>${live ? control("generate", "AI 生成两版", "spark", "outline") : ""}</div><div class="designStatus" role="status"></div>`;
    const root = host.querySelector(".px");
    playPrototype(root, data());
    if (project.image) {
      const before = document.createElement("div");
      before.className = "designOriginal";
      before.hidden = true;
      before.innerHTML = project.demo
        ? art(project.id)
        : '<img src="' + project.image + '" alt="评审原稿">';
      root.before(before);
      host
        .querySelector(".designControls>div")
        .insertAdjacentHTML(
          "afterbegin",
          control("original", "查看原稿", "image", "ghost"),
        );
    }
    if (project.design?.stale)
      host.querySelector(".designStatus").textContent =
        "原稿任务或发现已变更。当前为上次方案，可重新生成或编辑。";
    const picker = host.querySelector("#designKind");
    picker.onchange = () => {
      history.push({ base, origin });
      base = Drafts.seed(project, picker.value);
      origin = "本地草图";
      save();
      paint();
    };
  };
  const edit = () => {
    const content = base[tab];
    const field = (key, title, val, n = 150) =>
      `<label class="field">${title}<input name="${key}" required maxlength="${Math.max(n, val.length)}" value="${escapeText(val)}"></label>`;
    host.innerHTML = `<form class="designEdit"><h3>编辑方案 ${tab.toUpperCase()}</h3><p>修改这一版的屏幕内容。已知信息请按实际业务填写，未定条件可写「待确认」。</p>
  <div class="designEditRow">${field("heading", "页面标题", content.heading, 60)}${field("action", "主操作", content.action, 40)}</div>
  ${field("note", "界面提示", content.note)}${field("confirm", "确认前的说明", content.confirm)}
  ${content.items.map((r, i) => '<div class="designEditRow items">' + field("label" + i, "项目 " + (i + 1), r.label, 70) + field("info" + i, "补充信息", r.info) + field("value" + i, "状态或数值", r.value, 55) + "</div>").join("")}
  ${field("strategy", "方案思路", content.strategy, 240)}${field("tradeoff", "取舍", content.tradeoff, 240)}
  <div class="end"><button data-studio="cancelEdit" type="button" class="outline">取消</button><button class="primary" type="submit">应用到原型</button></div></form>`;
    dlg.scrollTop = 0;
    host.querySelector("form").onsubmit = (e) => {
      e.preventDefault();
      const fields = new FormData(e.target);
      const temp = structuredClone(base),
        target = temp[tab];
      for (const [k, v] of fields) {
        if (!String(v).trim()) {
          e.target.elements[k].focus();
          fail("请填写有效内容");
          return;
        }
        const parts = k.match(/^(label|info|value)([0-2])$/);
        if (parts) target.items[+parts[2]][parts[1]] = v.trim();
        else target[k] = v.trim();
      }
      history.push({ base, origin });
      base = Drafts.clean(temp);
      origin = "已手动调整";
      save();
      paint();
      dlg.scrollTop = 0;
    };
  };
  const generate = async () => {
    try {
      checkReady(!!project.image);
    } catch (err) {
      host.querySelector(".designStatus").textContent =
        err.message + " 请关闭方案页，在报告顶部选择模型或填写密钥。";
      dlg.scrollTop = 0;
      return;
    }
    const ctrl = (request = new AbortController()),
      connection = connectProfile(provider);
    const row = host.querySelector(".designCall");
    host
      .querySelectorAll(".designControls button,.designControls select")
      .forEach((x) => (x.disabled = true));
    row.innerHTML =
      '<div><b>正在生成两版原型…</b><small>可继续体验当前方案，关闭窗口会停止等待。</small></div><button type="button" data-studio="cancelAI" class="outline">取消生成</button>';
    dlg.querySelector(".error").textContent = "";
    try {
      const image = project.demo
        ? await dataUrl(await imageBlob(project.id))
        : project.image || "";
      const res = await fetch("/api/review", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Ink-Session": live.content,
        },
        body: JSON.stringify({
          title: project.title,
          task: project.task,
          groups: project.groups,
          image,
          design: project.report.findings,
          provider: connection,
        }),
        signal: ctrl.signal,
      });
      const response = await res.json();
      if (!res.ok) throw Error(response.error || "未能生成方案");
      if (!session() || ctrl.signal.aborted) return;
      const next = Drafts.clean(response.report);
      history.push({ base, origin });
      base = next;
      origin = "AI 草案 · " + displayModel(connection);
      save();
      paint();
      host.querySelector(".designStatus").textContent =
        "两版已生成，所有业务条件仍待核实。可编辑文案或撤回。";
      dlg.scrollTop = 0;
    } catch (err) {
      if (session()) {
        paint();
        host.querySelector(".designStatus").textContent = ctrl.signal.aborted
          ? "已停止等待，原方案保留。"
          : (err.message || "生成失败") + " 原方案保留。";
      }
    } finally {
      request = null;
    }
  };
  dlg.addEventListener("close", () => request?.abort(), { once: true });
  host.onclick = (e) => {
    const control = e.target.closest("[data-studio]");
    if (!control) return;
    const cmd = control.dataset.studio;
    if (cmd === "cancelAI") {
      request?.abort();
      return;
    }
    if (request) return;
    tab = host.querySelector(".px")?.dataset.tab || tab;
    dlg.querySelector(".error").textContent = "";
    if (cmd === "original") {
      originalShown = !originalShown;
      host.querySelector(".designOriginal").hidden = !originalShown;
      host.querySelector(".px").hidden = originalShown;
      control.innerHTML =
        icon(originalShown ? "back" : "image", 16) +
        (originalShown ? "返回原型" : "查看原稿");
      dlg.scrollTop = 0;
    }
    if (cmd === "generate") generate();
    if (cmd === "edit") edit();
    if (cmd === "cancelEdit") {
      paint();
      dlg.scrollTop = 0;
    }
    if (cmd === "undo" && history.length) {
      ({ base, origin } = history.pop());
      save();
      paint();
    }
    if (cmd === "export") {
      download(
        portablePage(data()),
        project.title + "-优化原型.html",
        "text/html;charset=utf-8",
      );
      host.querySelector(".designStatus").textContent =
        "已导出两版可交互的 HTML，包含建议和示例内容，分享前请核对隐私信息。";
    }
  };
  paint();
}
