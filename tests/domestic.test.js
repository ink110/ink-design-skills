"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const https = require("node:https");
const { EventEmitter } = require("node:events");
const { PassThrough } = require("node:stream");
const { generate } = require("../providers");
function collect(t, status = 200) {
  const seen = [];
  t.mock.method(https, "request", (url, opt, cb) => {
    const req = new EventEmitter();
    req.end = (data) => {
      seen.push({ url: url.href, opt, body: JSON.parse(data) });
      const res = new PassThrough();
      res.statusCode = status;
      cb(res);
      res.end(
        JSON.stringify({ choices: [{ message: { content: "fixture" } }] }),
      );
    };
    return req;
  });
  return seen;
}
const run = (c, img, old) =>
  generate(c, "Ink JSON", {}, img, "png", new AbortController().signal, old);
const profile = (kind, id) => ({
  kind,
  id,
  key: "temporary",
  base: "https://wrong.invalid/v1",
});
for (const [kind, id, url] of [
  [
    "qwen",
    "qwen3-vl-plus",
    "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions",
  ],
  ["deepseek", "deepseek-flash", "https://api.deepseek.com/chat/completions"],
]) {
  test(
    kind +
      " sends only to pinned host, preserves prompt and original/revision order",
    async (t) => {
      const seen = collect(t),
        p = profile(kind, id);
      for (const dual of [false, true]) {
        assert.equal(
          await run(
            p,
            Buffer.from("b"),
            dual ? { bytes: Buffer.from("a"), ext: "jpeg" } : undefined,
          ),
          "fixture",
        );
        const q = seen.at(-1);
        assert.equal(q.url, url);
        assert.equal(q.opt.headers.authorization, "Bearer temporary");
        assert.equal(q.body.model, id);
        assert.deepEqual(q.body.response_format, { type: "json_object" });
        if (kind === "qwen") assert.equal(q.body.enable_thinking, false);
        else assert.deepEqual(q.body.thinking, { type: "disabled" });
        const [prompt, ...images] = q.body.messages[0].content;
        assert.deepEqual(prompt, { type: "text", text: "Ink JSON" });
        assert.deepEqual(
          images.map((i) => i.image_url.url),
          [
            ...(dual ? ["data:image/jpeg;base64,YQ=="] : []),
            "data:image/png;base64,Yg==",
          ],
        );
      }
      assert.equal(seen.length, 2);
    },
  );
}
test("text only, wrong provider, invalid ID and missing credentials", async (t) => {
  const seen = collect(t);
  const p = profile("deepseek", "deepseek-v4-pro");
  await assert.rejects(run(p, Buffer.from("a")), /仅支持文字/);
  await assert.rejects(run({ ...p, key: "" }), /密钥/);
  await assert.rejects(run({ ...p, kind: "qwen" }), /预设/);
  await assert.rejects(run({ ...p, id: "unknown" }), /预设/);
  assert.equal(seen.length, 0);
  assert.equal(await run(p), "fixture");
  assert.equal(seen[0].body.messages[0].content, "Ink JSON");
});
test("unauthorized cloud call stops after one request", async (t) => {
  const seen = collect(t, 401);
  await assert.rejects(run(profile("qwen", "qwen3-vl-plus")), /密钥或模型权限/);
  assert.equal(seen.length, 1);
});
