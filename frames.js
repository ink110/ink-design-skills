"use strict";
// Generated SVG is input data only. Rebuild a tiny subset into a new XML document,
// rasterize in an isolated image, and keep only the bitmap in a saved project.
const Frames = (() => {
  const ns = "http://www.w3.org/2000/svg";
  const broken = () =>
    Error(
      "这版没有返回可安全显示的完整设计稿，已保留原稿。请重试或更换图像模型。",
    );
  const shapes = new Set(
    "svg g rect circle ellipse line path polyline polygon text tspan defs linearGradient radialGradient stop clipPath image title desc".split(
      " ",
    ),
  );
  const attrs = new Set(
    "id viewBox x y dx dy x1 x2 y1 y2 cx cy fx fy r rx ry width height d points fill stroke fill-opacity stroke-opacity stroke-width stroke-linecap stroke-linejoin stroke-dasharray stroke-dashoffset fill-rule opacity text-anchor dominant-baseline font-size font-weight font-style font-family letter-spacing transform offset stop-color stop-opacity gradientUnits gradientTransform clip-path preserveAspectRatio vector-effect".split(
      " ",
    ),
  );
  function size(img) {
    const ow = img.naturalWidth,
      oh = img.naturalHeight;
    const scale = Math.min(
      1,
      (oh > ow * 1.34
        ? oh <= 1920 && ow >= 680
          ? oh / 2
          : 960
        : ow <= 2880 && ow >= 1920
          ? ow / 2
          : 1440) / Math.max(ow, oh),
    );
    return { w: Math.round(ow * scale), h: Math.round(oh * scale) };
  }
  // Fit simple untransformed label rows to the card that contains them.
  // Work only on the sanitized, detached document. Preserve every character.
  function fitLabels(svg, bounds) {
    const ctx = document.createElement("canvas").getContext("2d");
    const num = (el, k, df = 0) => Number(el.getAttribute(k) ?? df);
    const basic = [...svg.children].filter((n) => !n.hasAttribute("transform"));
    const groups = basic
      .filter(
        (n) =>
          n.localName === "rect" &&
          num(n, "width") >= 54 &&
          num(n, "height") >= 35 &&
          n.getAttribute("fill") !== "none",
      )
      .map((el) => ({
        x: num(el, "x"),
        y: num(el, "y"),
        w: num(el, "width"),
        h: num(el, "height"),
      }))
      .filter((b) => Object.values(b).every(Number.isFinite))
      .sort((a, b) => a.w * a.h - b.w * b.h);
    groups.push({ x: bounds[0], y: bounds[1], w: bounds[2], h: bounds[3] });
    let alerts = 0;
    const captions = [];
    for (const el of basic) {
      if (
        el.localName !== "text" ||
        el.childElementCount ||
        el.hasAttribute("dx") ||
        el.hasAttribute("dy")
      )
        continue;
      const x = num(el, "x"),
        y = num(el, "y"),
        px = num(el, "font-size", 16);
      if (![x, y, px].every(Number.isFinite) || px <= 0) continue;
      const weight = num(el, "font-weight", 400);
      ctx.font = `${Number.isFinite(weight) ? weight : 400} ${px}px -apple-system, "PingFang SC", "Microsoft YaHei", Arial, sans-serif`;
      const width = ctx.measureText(el.textContent).width;
      const anchor = el.getAttribute("text-anchor");
      const left =
        x - (anchor === "middle" ? width / 2 : anchor === "end" ? width : 0);
      const box = groups.find(
        (b) => x >= b.x && x < b.x + b.w && y > b.y && y <= b.y + b.h,
      );
      if (!box) {
        alerts++;
        continue;
      }
      const data = { el, x, y, px, width, left, box };
      captions.push(data);
    }
    // Shift adjacent legend keys together when their line would run into a neighbour.
    const marker = (left) => (n) =>
      n.localName === "line" &&
      Math.abs(num(n, "x2") - left) < 10 &&
      num(n, "x1") < left &&
      num(n, "y1") === num(n, "y2") &&
      num(n, "x2") - num(n, "x1") < 35;
    for (const t of captions) {
      t.mark = basic.find(
        (n) => marker(t.left)(n) && Math.abs(num(n, "y1") - t.y) < t.px,
      );
    }
    // Align each key and its caption from the trailing edge, allowing for CJK glyph width.
    const grouped = new Set();
    for (const t of captions.filter((i) => i.mark)) {
      if (grouped.has(t)) continue;
      const row = captions.filter(
        (i) => i.box === t.box && Math.abs(i.y - t.y) < t.px * 0.65,
      );
      const legend = row.filter((i) => i.mark).sort((a, b) => b.left - a.left);
      if (legend.length < 2) continue;
      const start =
        Math.max(
          t.box.x,
          ...row.filter((i) => !i.mark).map((i) => i.left + i.width),
        ) + 12;
      let cursor = t.box.x + t.box.w - 12;
      const moves = legend.map((i) => {
        grouped.add(i);
        const dx = Math.min(0, Math.floor(cursor - i.width - i.left));
        cursor = num(i.mark, "x1") + dx - 15;
        return dx;
      });
      if (cursor + 15 < start) {
        alerts++;
        continue;
      }
      legend.forEach((i, index) => {
        i.x += moves[index];
        i.left += moves[index];
        i.el.setAttribute("x", i.x);
        for (const k of ["x1", "x2"])
          i.mark.setAttribute(k, num(i.mark, k) + moves[index]);
      });
    }
    // If a compact labelled button cannot fit both the text and a trailing glyph,
    // retain the label and drop only the redundant line icon inside that button.
    for (const t of captions) {
      if (
        t.box.h > 58 ||
        t.box.w > 180 ||
        t.width < t.box.w * 0.64 ||
        t.width < 38
      )
        continue;
      const glyph = t.el.nextElementSibling;
      if (
        glyph?.localName !== "path" ||
        glyph.hasAttribute("transform") ||
        glyph.getAttribute("fill") !== "none"
      )
        continue;
      const d = glyph.getAttribute("d") || "";
      if (!/^[MLZ0-9.,\s-]+$/.test(d)) continue;
      const nums = (d.match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
      if (nums.length < 6 || nums.length % 2 || nums.length > 40) continue;
      const xs = nums.filter((v, i) => i % 2 === 0),
        ys = nums.filter((v, i) => i % 2);
      if (
        Math.min(...xs) > t.left + t.width ||
        Math.min(...xs) < t.left + t.width * 0.55 ||
        Math.max(...xs) > t.box.x + t.box.w ||
        Math.max(...xs) - Math.min(...xs) > 20 ||
        Math.min(...ys) < t.box.y ||
        Math.max(...ys) > t.box.y + t.box.h ||
        Math.max(...ys) - Math.min(...ys) > 20
      )
        continue;
      glyph.remove();
      t.x = t.box.x + t.box.w / 2;
      t.left = t.x - t.width / 2;
      t.el.setAttribute("x", t.x);
      t.el.setAttribute("text-anchor", "middle");
    }

    for (const item of captions) {
      const { el, x, y, px, width, left, box } = item;
      if (width <= 0) continue;
      const gap = Math.min(9, box.w * 0.04);
      const end = box.x + box.w - gap;
      const prev = captions.filter(
        (p) => p.box === box && p.left < left && Math.abs(p.y - y) < px * 0.65,
      );
      const edge = Math.max(
        box.x + gap,
        ...prev.map((o) => o.left + o.width + gap),
      );
      if (left + width > end + 1 || left < box.x - 1) {
        const mark = item.mark;
        const start = edge + (mark ? left - num(mark, "x1") : 0);
        const available = end - start;
        if (available < width * 0.78) {
          alerts++;
          continue;
        }
        const dx = Math.max(start - left, Math.min(0, end - left - width));
        if (available < width) {
          el.setAttribute("textLength", available);
          el.setAttribute("lengthAdjust", "spacingAndGlyphs");
        }
        el.setAttribute("x", x + dx);
        if (mark)
          for (const attr of ["x1", "x2"])
            mark.setAttribute(attr, num(mark, attr) + dx);
      } else if (left < edge - 2 && prev.length) alerts++;
      // Keep a decorative sparkline from intersecting a caption in a metric card.
      for (const graph of basic) {
        if (
          graph.localName !== "polyline" ||
          graph.getAttribute("fill") !== "none" ||
          box.h > 210 ||
          graph.hasAttribute("transform")
        )
          continue;
        const coords = (graph.getAttribute("points") || "")
          .trim()
          .split(/[\s,]+/)
          .map(Number);
        if (
          coords.length < 8 ||
          coords.length > 200 ||
          !coords.every(Number.isFinite)
        )
          continue;
        const xs = coords.filter((_, i) => i % 2 === 0),
          ys = coords.filter((_, i) => i % 2 === 1);
        const a = Math.min(...xs),
          b = Math.max(...xs);
        if (
          a <= left ||
          a >= left + width + 6 ||
          b > end + gap ||
          Math.min(...ys) > y + 3 ||
          Math.max(...ys) < y - px
        )
          continue;
        const offset = left + width + 7 - a;
        if (end - a - offset < (b - a) * 0.55) {
          alerts++;
          continue;
        }
        graph.setAttribute(
          "transform",
          `translate(${a + offset} 0) scale(${Math.min(1, (end - a - offset) / (b - a))} 1) translate(${-a} 0)`,
        );
      }
    }
    return alerts;
  }

  function clean(data, source, w, h, report = {}) {
    if (
      typeof data !== "string" ||
      data.length > 120000 ||
      /<!DOCTYPE|<!ENTITY|<\?/i.test(data)
    )
      throw broken();
    const doc = new DOMParser().parseFromString(
      data.replace(
        /&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[a-f0-9]+;)/gi,
        "&amp;",
      ),
      "image/svg+xml",
    );
    const root = doc.documentElement;
    if (root.localName !== "svg" || doc.querySelector("parsererror"))
      throw broken();
    let count = 0,
      refs = 0,
      marks = 0;
    const out = document.implementation.createDocument(ns, null);
    function visit(el, depth) {
      if (++count > 1800 || depth > 22) throw broken();
      const name = el.localName;
      if (!shapes.has(name)) throw broken();
      const node = out.createElementNS(ns, name);
      for (const a of Array.from(el.attributes)) {
        if (/^on/i.test(a.name)) throw broken();
        if (!attrs.has(a.name)) continue;
        const val = a.value.trim();
        if (
          (/url\s*\(/i.test(val) && !/^url\(#[\w.-]{1,64}\)$/.test(val)) ||
          /[\\;<>@]|:\/\//.test(val) ||
          val.length > 18000
        )
          throw broken();
        if (a.name === "id" && !/^[\w.-]{1,64}$/.test(val)) continue;
        if (a.name === "font-family") continue;
        node.setAttribute(a.name, val);
      }
      if (name === "image") {
        if (
          ++refs > 3 ||
          !source ||
          (el.getAttribute("href") || el.getAttribute("xlink:href")) !==
            "source"
        )
          throw broken();
        node.setAttribute("href", source);
      }
      if (
        [
          "path",
          "rect",
          "circle",
          "text",
          "polygon",
          "line",
          "ellipse",
        ].includes(name)
      )
        marks++;
      for (const part of el.childNodes) {
        if (part.nodeType === 1) node.append(visit(part, depth + 1));
        if (part.nodeType === 3 || part.nodeType === 4)
          node.append(out.createTextNode(part.textContent));
      }
      return node;
    }
    const svg = visit(root, 0);
    if (marks < 6 || !svg.querySelector("text,path")) throw broken();
    const dims = svg
      .getAttribute("viewBox")
      ?.split(/[\s,]+/)
      .map(Number);
    if (!dims) svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
    else if (
      dims.length !== 4 ||
      !dims.every(Number.isFinite) ||
      !(dims[2] > 0 && dims[3] > 0) ||
      Math.abs(Math.log(dims[2] / dims[3] / (w / h))) > 0.07
    )
      throw broken();
    report.values = Array.from(
      new Set(
        Array.from(svg.querySelectorAll("text")).flatMap(
          (n) =>
            n.textContent.match(
              /(?:[¥￥$€£]\s*\d[\d,.]*|\d[\d,.]*\s*(?:%|％|万|元|天|小时)|\d{1,2}\s*月\s*\d{1,2}\s*日|\d{1,2}:\d{2})/g,
            ) || [],
        ),
      ),
    )
      .filter((x) => x.length < 32)
      .slice(0, 18);
    report.alerts = fitLabels(svg, dims || [0, 0, w, h]);
    svg.setAttribute(
      "font-family",
      "-apple-system, PingFang SC, Microsoft YaHei, Arial, sans-serif",
    );
    svg.setAttribute("width", 2 * w);
    svg.setAttribute("height", 2 * h);
    return new XMLSerializer().serializeToString(svg);
  }
  function url(svg) {
    return "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg);
  }
  async function load(src) {
    const img = new Image();
    img.src = src;
    try {
      await img.decode();
    } catch {
      throw broken();
    }
    return img;
  }
  async function bitmap(svg) {
    const img = await load(url(svg));
    if (!img.width || img.width * img.height > 14000000) throw broken();
    const canvas = document.createElement("canvas");
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, img.width, img.height);
    ctx.drawImage(img, 0, 0);
    const tiny = document.createElement("canvas");
    tiny.width = tiny.height = 80;
    const probe = tiny.getContext("2d");
    probe.drawImage(canvas, 0, 0, 80, 80);
    const pixels = probe.getImageData(0, 0, 80, 80).data;
    let changes = 0;
    for (let i = 4; i < pixels.length; i += 4) {
      if (
        Math.abs(pixels[i] - pixels[0]) +
          Math.abs(pixels[i + 1] - pixels[1]) +
          Math.abs(pixels[i + 2] - pixels[2]) >
        40
      )
        changes++;
    }
    if (changes < 35) throw broken();
    const result = canvas.toDataURL("image/png");
    if (result.length > 16800000) throw Error("渲染结果过大，请缩小原稿重试。");
    return result;
  }
  async function unpack(raw, source, w, h, model) {
    const report = {};
    const raster =
      raw.raster || (await bitmap(clean(raw.svg, source, w, h, report)));
    const img = await checkImage(raster);
    if (
      !raster.startsWith("data:image/png;base64,") ||
      !img.width ||
      Math.abs(Math.log((img.width * h) / (img.height * w))) > 0.13 ||
      raster === source
    )
      throw broken();
    return {
      raster,
      check: !!(report.alerts || raw.check),
      values:
        report.values ||
        (Array.isArray(raw.values)
          ? raw.values
              .filter((v) => typeof v === "string" && v.length < 32)
              .slice(0, 18)
          : []),
      title: String(raw.title || "设计改稿").slice(0, 48),
      rationale: String(raw.rationale || "").slice(0, 280),
      model: String(model).slice(0, 160),
    };
  }
  async function restore(saved, source) {
    if (!saved) return;
    if (!source) throw broken();
    const img = await checkImage(source),
      { w, h } = size(img),
      value = { stale: saved.stale === true };
    for (const k of ["a", "b"])
      if (saved[k]) {
        if (typeof saved[k].raster !== "string" || !saved[k].raster)
          throw broken();
        value[k] = await unpack(
          {
            raster: saved[k].raster,
            check: saved[k].check,
            values: saved[k].values,
            title: saved[k].title,
            rationale: saved[k].rationale,
          },
          source,
          w,
          h,
          saved[k].model || "已保存",
        );
      }
    if (
      (!value.a && !value.b) ||
      (value.a && value.a.raster === value.b?.raster)
    )
      throw broken();
    return value;
  }
  return { size, clean, url, load, bitmap, unpack, restore };
})();
