"use strict";
// Only the chosen connection receives a request. No key lookup or disk storage.
const { BlockList, isIP } = require("node:net");
const dns = require("node:dns");
const { presetFor } = require("./models");
const https = require("node:https");
const http = require("node:http");
class ReviewError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}
const blocked = new BlockList();
for (const [ip, bits] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.168.0.0", 16],
  ["192.0.0.0", 24],
  ["198.18.0.0", 15],
  ["224.0.0.0", 3],
])
  blocked.addSubnet(ip, bits);
function publicLookup(host, options, done) {
  dns.lookup(host, { family: 4, all: true }, (err, records) => {
    if (
      err ||
      !records?.length ||
      records.some((r) => blocked.check(r.address))
    )
      return done(new Error("Address unavailable"));
    if (options.all) done(null, records);
    else done(null, records[0].address, 4);
  });
}
function endpoint(base, kind) {
  let url;
  try {
    url = new URL(base);
  } catch {
    throw new ReviewError("请填写服务商提供的 API 地址。");
  }
  const local =
    url.hostname === "127.0.0.1" &&
    +url.port >= 1024 &&
    url.port !== "4871" &&
    url.protocol === "http:";
  if (
    !["compatible", "anthropic"].includes(kind) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !/^\/[A-Za-z0-9._~/-]*$/.test(url.pathname) ||
    (!local &&
      (url.protocol !== "https:" ||
        isIP(url.hostname) ||
        !/^[\w.-]+\.[a-z]+$/i.test(url.hostname)))
  )
    throw new ReviewError(
      "使用 HTTPS API 域名，或本机 http://127.0.0.1:端口/v1。地址中不能包含密钥或参数。",
    );
  url.pathname = url.pathname
    .replace(/\/+$/, "")
    .replace(/\/(chat\/completions|messages)$/, "");
  if (url.pathname === "/") url.pathname = "/v1";
  url.pathname += kind === "anthropic" ? "/messages" : "/chat/completions";
  return url;
}
function requestJson(url, body, headers, signal, timeout = 300000) {
  return new Promise((resolve, reject) => {
    const local = url.protocol === "http:",
      ollama = local && url.port === "11434";
    const cancel = AbortSignal.any([signal, AbortSignal.timeout(timeout)]);
    const fail = () =>
      reject(
        new ReviewError(
          signal.aborted
            ? "已取消评审。"
            : cancel.aborted
              ? "连接超时，请缩小图片或稍后重试。"
              : ollama
                ? "未连接到本机 Ollama。请启动 Ollama，再刷新模型。"
                : "无法连接所选服务，请核对 API 地址与网络。",
          502,
        ),
      );
    const req = (local ? http : https).request(
      url,
      {
        agent: false,
        lookup: local ? undefined : publicLookup,
        method: body ? "POST" : "GET",
        signal: cancel,
        headers: { "content-type": "application/json", ...headers },
      },
      (res) => {
        let size = 0,
          parts = [];
        res.on("data", (buf) => {
          size += buf.length;
          if (size > 4000000) res.destroy(new Error("limit"));
          else parts.push(buf);
        });
        res.on("error", fail);
        res.on("end", () => {
          const status = res.statusCode;
          if (status < 200 || status >= 300) {
            const msg = [401, 403].includes(status)
              ? "密钥或模型权限无效，请检查模型设置。"
              : status === 429
                ? "所选服务用量受限，请稍后重试。"
                : status === 404
                  ? "找不到接口或模型，请核对地址和模型 ID。"
                  : status >= 300 && status < 400
                    ? "为保护密钥，请填写最终 API 地址，不支持跳转。"
                    : "所选模型拒绝请求，请检查图片大小、视觉能力和上下文限制。";
            reject(new ReviewError(msg, 502));
            return;
          }
          try {
            const j = JSON.parse(Buffer.concat(parts));
            if (j.error) throw Error();
            resolve(j);
          } catch {
            reject(
              new ReviewError(
                "模型接口没有返回有效结果。请核对模型和地址。",
                502,
              ),
            );
          }
        });
      },
    );
    req.on("error", fail);
    req.end(body ? JSON.stringify(body) : undefined);
  });
}
const ollamaURL = (route) => new URL("http://127.0.0.1:11434/api/" + route);
const modelId = (id) =>
  typeof id === "string" && /^[\w./:@+-]{1,160}$/.test(id);
async function localModels(signal) {
  const rows = (await requestJson(ollamaURL("tags"), null, {}, signal, 5000))
    .models;
  return (Array.isArray(rows) ? rows : [])
    .filter(
      (m) =>
        modelId(m.name) &&
        !m.remote_model &&
        !m.remote_host &&
        !/[-:]cloud(?:$|[-:])/i.test(m.name) &&
        m.size > 0,
    )
    .map((m) => ({
      kind: "ollama",
      id: m.name,
      vision: m.capabilities?.includes("vision"),
    }));
}
async function generate(c, prompt, schema, bytes, ext, signal, original) {
  if (!modelId(c?.id)) throw new ReviewError("请填写正确的模型 ID。");
  const image = bytes?.toString("base64");
  if (c.kind === "ollama") {
    const installed = (await localModels(signal)).find((m) => m.id === c.id);
    if (!installed)
      throw new ReviewError("未找到该本机模型。请检查 Ollama，再刷新模型。");
    if (image && installed.vision === false)
      throw new ReviewError("此模型仅支持文字，请改选视觉模型。");
    const answer = await requestJson(
      ollamaURL("chat"),
      {
        model: c.id,
        messages: [
          {
            role: "user",
            content: prompt,
            ...(image
              ? {
                  images: original
                    ? [original.bytes.toString("base64"), image]
                    : [image],
                }
              : {}),
          },
        ],
        format: schema,
        stream: false,
        think: false,
        options: {
          temperature: 0,
          seed: 42,
          num_ctx: 12288,
          num_predict: schema?.properties?.svg ? 6150 : 3584,
        },
        keep_alive: "7m",
      },
      {},
      signal,
      schema?.properties?.svg ? 600000 : 300000,
    );
    if (answer.done_reason === "length")
      throw new ReviewError(
        "本机模型的回答被截断，请减少评审重点后重试。",
        502,
      );
    return answer.message?.content;
  }
  const preset = presetFor(c);
  if (["qwen", "deepseek"].includes(c.kind) && !preset)
    throw new ReviewError("此预设模型不可用，请重新选择。");
  if (preset && !preset.vision && image)
    throw new ReviewError(
      "DeepSeek V4 Pro 仅支持文字。图片请选择 DeepSeek Flash 或千问 VL。",
    );
  const url = preset ? new URL(preset.endpoint) : endpoint(c.base, c.kind);
  if (
    (url.protocol === "https:" && !c.key) ||
    typeof c.key !== "string" ||
    !/^[\x21-\x7e]{0,4096}$/.test(c.key)
  )
    throw new ReviewError("请在模型设置中填写 API 密钥，密钥仅在本页有效。");
  const anthropic = c.kind === "anthropic";
  const headers = anthropic
    ? {
        "anthropic-version": "2023-06-01",
        ...(c.key ? { "x-api-key": c.key } : {}),
      }
    : c.key
      ? { authorization: "Bearer " + c.key }
      : {};
  const content = [{ type: "text", text: prompt }];
  const addImage = (image, ext) =>
    content.push(
      anthropic
        ? {
            type: "image",
            source: { type: "base64", media_type: "image/" + ext, data: image },
          }
        : {
            type: "image_url",
            image_url: { url: "data:image/" + ext + ";base64," + image },
          },
    );
  if (original) addImage(original.bytes.toString("base64"), original.ext);
  if (image) addImage(image, ext);
  const answer = await requestJson(
    url,
    {
      model: c.id,
      ...(preset
        ? {
            response_format: { type: "json_object" },
            ...(c.kind === "qwen"
              ? { enable_thinking: false }
              : { thinking: { type: "disabled" } }),
          }
        : {}),
      ...(anthropic
        ? { max_tokens: schema?.properties?.svg ? 6200 : 4096 }
        : {}),
      messages: [
        { role: "user", content: image || anthropic ? content : prompt },
      ],
      stream: false,
    },
    headers,
    signal,
  );
  return anthropic
    ? answer.content
        ?.filter((t) => t.type === "text")
        .map((t) => t.text)
        .join("")
    : answer.choices?.[0]?.message?.content;
}
module.exports = {
  ReviewError,
  generate,
  localModels,
  endpoint,
  publicLookup,
  requestJson,
};
