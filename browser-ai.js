"use strict";
// Static hosting has no API backend. Send only the selected request to its recipient.
const WebAI = (() => {
  class WebError extends Error {}
  function endpoint(base, kind) {
    let url;
    try {
      url = new URL(base);
    } catch {}
    if (
      !url ||
      !["compatible", "anthropic"].includes(kind) ||
      url.protocol !== "https:" ||
      url.origin === location.origin ||
      url.username ||
      url.password ||
      /[?#\\\s]/.test(base) ||
      !/^(?:[a-z0-9-]+\.)+[a-z]+$/i.test(url.hostname) ||
      /\.(localhost|local|internal)$/i.test(url.hostname) ||
      !/^\/[a-zA-Z0-9._~/-]*$/.test(url.pathname)
    )
      throw new WebError(
        "请填写可信服务商的 HTTPS API 域名和路径，不要在地址中填写密钥或参数。",
      );
    url.pathname = url.pathname
      .replace(/\/+$/, "")
      .replace(/\/(chat\/completions|messages)$/, "");
    if (url.pathname === "/") url.pathname = "/v1";
    url.pathname += kind === "anthropic" ? "/messages" : "/chat/completions";
    return url;
  }

  // Never echo remote error text, forward credentials on a redirect or retry a billed request.
  async function read(url, init, signal, limit) {
    const ctrl = new AbortController();
    const stop = () => ctrl.abort();
    if (signal.aborted) throw new WebError("已取消。");
    signal.addEventListener("abort", stop, { once: true });
    const timeout = setTimeout(stop, 300000);
    try {
      const res = await fetch(url, {
        ...init,
        mode: "cors",
        credentials: "omit",
        redirect: "error",
        cache: "no-store",
        referrerPolicy: "no-referrer",
        signal: ctrl.signal,
      });
      if (!res.ok) {
        const hints = {
          400: "请核对模型 ID、看图能力和图片大小。",
          401: "请检查 API Key 是否正确、有效且与服务地域一致。",
          402: "请核对模型账户余额和可用额度。",
          403: "请检查密钥权限、服务地域和模型访问权限。",
          404: "请检查 API 地址和模型 ID。",
          413: "材料过大，请压缩原图。",
          422: "请核对模型是否支持图片和当前请求格式。",
          429: "已达到频率或额度限制，请核对配额或稍后重试。",
        };
        throw new WebError(
          url.host +
            " 返回 " +
            res.status +
            "。" +
            (hints[res.status] || "请检查服务状态，稍后再试。"),
        );
      }
      if (!res.body) throw new WebError("服务没有返回内容。");
      const reader = res.body.getReader(),
        pieces = [];
      let size = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > limit) {
          ctrl.abort();
          throw new WebError("返回内容过大，已停止读取。");
        }
        pieces.push(value);
      }
      return pieces;
    } catch (e) {
      if (e instanceof WebError) throw e;
      if (signal.aborted) throw new WebError("已取消。");
      if (ctrl.signal.aborted)
        throw new WebError(
          "等待已超过 5 分钟。模型可能仍在运行，请先查看服务商记录。",
        );
      throw new WebError(
        "浏览器无法直连 " +
          url.host +
          "。请检查网络和 API 地址，确认服务允许本站跨域访问（CORS）。请求未自动重试。",
      );
    } finally {
      clearTimeout(timeout);
      signal.removeEventListener("abort", stop);
    }
  }
  async function requestJson(url, body, auth, signal) {
    const headers = { "Content-Type": "application/json", ...auth };
    if (headers["x-api-key"])
      headers["anthropic-dangerous-direct-browser-access"] = "true";
    const parts = await read(
      url,
      { method: "POST", headers, body: JSON.stringify(body) },
      signal,
      4 * 1024 * 1024,
    );
    try {
      const value = JSON.parse(await new Blob(parts).text());
      if (!value || typeof value !== "object" || value.error) throw Error();
      return value;
    } catch {
      throw new WebError("接口未返回可用的 JSON，请核对协议和模型 ID。");
    }
  }
  async function readPng(raw, signal) {
    const url = sheets.cloudURL(raw);
    try {
      const parts = await read(
        url,
        { method: "GET" },
        signal,
        12 * 1024 * 1024,
      );
      const png = new Blob(parts, { type: "image/png" });
      const magic = new Uint8Array(await png.slice(0, 8).arrayBuffer());
      if (magic.join() !== "137,80,78,71,13,10,26,10") throw Error();
      return await dataUrl(png);
    } catch {
      const error = new WebError(
        "千问已出图，但浏览器无法读取 PNG。可能已计费，未自动重试。",
      );
      error.imageLink = url.href;
      throw error;
    }
  }
  const sheets = createDrawing(WebError, requestJson, readPng);
  const flow = createReviewFlow(Ink, Drafts, rules, sheets, WebError);
  const ask = createCloudClient(presetFor, endpoint, WebError, requestJson);
  function picture(src) {
    if (!src) return;
    const prefix = /^data:image\/(png|jpeg|webp);base64,/.exec(src);
    if (!prefix || src.length > 16800000)
      throw new WebError("请选择 12 MB 以内的 PNG、JPEG 或 WebP 图片。");
    return { ext: prefix[1], data: src.slice(prefix[0].length) };
  }
  async function review(input, signal) {
    if (window.top !== window)
      throw new WebError("请在独立标签页打开工作台后再调用模型。");
    const c = input.provider;
    if (!c || !/^[-\w./:@+]{1,160}$/.test(c.id))
      throw new WebError("请先选择评审模型。");
    const image = picture(input.image),
      original = picture(input.original);
    if (
      original &&
      (!image || !Array.isArray(input.prior) || input.original === input.image)
    )
      throw new WebError("复核需要不同的原稿与改稿。");
    const request = {
      title: input.title.trim(),
      task: input.task.trim(),
      groups: input.groups,
      image: !!image,
    };
    const invoke = async (instruction, spec) => {
      const message = await ask(
        c,
        instruction,
        spec,
        image?.data,
        image?.ext,
        signal,
        original,
      );
      if (
        typeof message !== "string" ||
        !message.trim() ||
        (c.key?.length >= 8 && message.includes(c.key))
      )
        throw new WebError("没有收到可用的模型结果，请检查模型和接口配置。");
      return message;
    };
    return flow.run(input, request, invoke, signal);
  }
  return { review, endpoint };
})();
