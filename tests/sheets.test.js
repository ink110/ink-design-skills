const { test } = require("node:test");
const assert = require("node:assert/strict");
const S = require("../render-service");
const { review } = require("../review-server");
const { example } = require("../engine");
const ctx = { title: "看板", task: "核对门店销售额", image: true, groups: [] };
const a = { w: 1160, h: 800, version: "a", mode: "draw", note: "保留绿色" };
const results = example.findings;
test("两条设计指令都使用原稿、修改建议及偏好，与原型结构无关", async () => {
  for (const v of ["a", "b"]) {
    const output = await S.produce(
      { artwork: { ...a, version: v } },
      ctx,
      results,
      (prompt, schema) => {
        assert.ok(
          prompt.includes("保留绿色") &&
            prompt.includes(results[0].fix.slice(0, 64)),
        );
        assert.match(prompt, v === "a" ? /精修原版/ : /重新编排/);
        assert.match(prompt, /0 0 1160 800/);
        assert.ok(schema.properties.svg && !schema.properties.kind);
        return JSON.stringify({
          imageStatus: "seen",
          title: "测试",
          rationale: "说明",
          svg: "<svg></svg>",
        });
      },
    );
    assert.equal(output.title, "测试");
  }
});
test("纯文本、未知方向、缺图与不完整回复无法冒充成功", async () => {
  for (const bad of [
    { version: "c" },
    { mode: "local_path" },
    { h: 1 },
    { w: 1900 },
    { note: "x".repeat(241) },
  ]) {
    assert.throws(() => S.validate({ ...a, ...bad }));
  }
  for (const bad of [
    "{}",
    '{"imageStatus":"missing","title":"无","rationale":"","svg":"<svg></svg>"}',
    "not json",
    "<svg>",
  ]) {
    assert.throws(() => S.readVector(bad));
  }
  await assert.rejects(
    () =>
      review(
        { ...ctx, image: "", artwork: a, design: results },
        new AbortController().signal,
      ),
    /原稿/,
  );
});
test("千问图像编辑仅提交选定原图和一个方向，下载域名受限", async () => {
  for (const mode of ["qwen-image-2.0-pro", "qwen-image-2.0"]) {
    const r = { ...a, mode };
    const data = S.imageBody(ctx, r, results, "data:image/png;base64,A");
    assert.equal(data.model, mode);
    assert.equal(data.parameters.n, 1);
    assert.equal(
      data.input.messages[0].content[0].image,
      "data:image/png;base64,A",
    );
    assert.match(data.input.messages[0].content[1].text, /精修/);
    await assert.rejects(
      () => S.produce({ artwork: r, provider: { kind: "qwen" } }, ctx, results),
      /API Key/,
    );
    await assert.rejects(
      () =>
        S.produce(
          { artwork: r, provider: { kind: "deepseek", key: "demo" } },
          ctx,
          results,
        ),
      /API Key/,
    );
  }
  for (const url of [
    "https://example.org/a",
    "https://aliyuncs.com.example.org",
    "http://sample.aliyuncs.com/",
    "file:///tmp/foo",
    "https://sub.aliyuncs.com:9999/",
  ]) {
    assert.throws(() => S.cloudURL(url));
  }
  assert.equal(
    S.cloudURL("https://sample.oss-cn-beijing.aliyuncs.com/1.png").protocol,
    "https:",
  );
});

test("模拟百炼出图到下载，密钥不能带到对象存储", async (t) => {
  const https = require("node:https");
  const { Readable } = require("node:stream"),
    { EventEmitter } = require("node:events");
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVQYV2NITU8HAAL8AVf05AQ6AAAAAElFTkSuQmCC",
    "base64",
  );
  const image = "data:image/png;base64," + png.toString("base64");
  const url = "https://result.oss-cn-beijing.aliyuncs.com/sample.png?part=1";
  const stream = (data, respond) => {
    const res = Readable.from([data]);
    res.statusCode = 200;
    respond(res);
  };
  const upload = t.mock.method(https, "request", (target, options, respond) => {
    assert.equal(target.hostname, "dashscope.aliyuncs.com");
    assert.equal(options.headers.authorization, "Bearer TEST");
    const req = new EventEmitter();
    req.end = (body) => {
      const data = JSON.parse(body);
      assert.equal(data.model, "qwen-image-2.0-pro");
      assert.equal(data.input.messages[0].content[0].image, image);
      stream(
        Buffer.from(
          JSON.stringify({
            output: { choices: [{ message: { content: [{ image: url }] } }] },
          }),
        ),
        respond,
      );
    };
    return req;
  });
  const get = t.mock.method(https, "get", (target, options, respond) => {
    assert.equal(target.href, url);
    assert.ok(!options.headers?.authorization);
    stream(png, respond);
    return new EventEmitter();
  });
  const out = await review(
    {
      ...ctx,
      image,
      provider: { id: "qwen-image-2.0-pro", kind: "qwen", key: "TEST" },
      artwork: { ...a, mode: "qwen-image-2.0-pro" },
      design: [],
    },
    new AbortController().signal,
  );
  assert.equal(out.raster, image);
  assert.equal(get.mock.callCount(), 1);
  assert.equal(upload.mock.callCount(), 1);
});
test("B 版的探索要求不改变 A 的设计指令", () => {
  const r = { ...a, exploration: "dark" };
  assert.doesNotMatch(S.instruction(ctx, r, results), /完整深色配色/);
  assert.match(
    S.instruction(ctx, { ...r, version: "b" }, results),
    /完整深色配色/,
  );
  assert.throws(() => S.validate({ ...a, exploration: "other" }));
});
