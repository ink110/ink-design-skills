const { test } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const Ink = require("../engine.js");
const { review, decode } = require("../review-server.js");
const { endpoint } = require("../providers.js");
const request = {
  title: "测试",
  task: "核对变更",
  groups: ["visual"],
  image: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB",
};
const controller = new AbortController();
const answer = () => ({ imageStatus: "seen", ...structuredClone(Ink.example) });
test("自动评审可以跳过无法换算的坐标，手动导入仍严格校验", () => {
  const r = answer();
  Object.assign(r.findings[0], { pin: [400, 220], evidence: "实测" });
  assert.throws(() => Ink.parse(JSON.stringify(r)));
  const row = decode(JSON.stringify(r), true, request).findings[0];
  assert.equal(row.pin, null);
  assert.equal(row.evidence, "待验证");
  assert.equal(row.rule, "其他");
  assert.throws(
    () =>
      decode(JSON.stringify({ ...r, imageStatus: "missing" }), true, request),
    /识别设计稿/,
  );
  assert.throws(() => decode("无法解析", true, request), /报告不完整/);
});
test("只接受可信格式，不接收凭据、参数、文件路径或局域网明文地址", () => {
  for (const u of [
    "http://example.org",
    "http://192.168.0.2:8000",
    "http://127.0.0.1:4871",
    "file:///test",
    "https://username:pass@a.com",
    "https://a.com/test?api_key=123",
    "https://127.0.0.1/v1",
  ])
    assert.throws(() => endpoint(u, "compatible"));
  assert.equal(
    endpoint("https://test.example/v1/chat/completions/", "compatible")
      .pathname,
    "/v1/chat/completions",
  );
  assert.equal(
    endpoint("https://test.example", "anthropic").pathname,
    "/v1/messages",
  );
});
test("两种外部协议同一指令，密钥隔离，不跳转、不回显、不自动切换", async (t) => {
  const received = [];
  const server = http.createServer(async (req, res) => {
    let body = "";
    for await (const chunk of req) body += chunk;
    const data = JSON.parse(body);
    received.push({ data, headers: req.headers, url: req.url });
    if (data.model === "redirect") {
      res.writeHead(307, { location: "/target" });
      res.end();
      return;
    }
    if (data.model === "401") {
      res.writeHead(401);
      res.end("secret");
      return;
    }
    const result = JSON.stringify(answer());
    res.end(
      JSON.stringify(
        req.url === "/v1/messages"
          ? { content: [{ type: "text", text: result }] }
          : {
              choices: [
                { message: { content: "```json\n" + result + "\n```" } },
              ],
            },
      ),
    );
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  t.after(() => server.close());
  const base = "http://127.0.0.1:" + server.address().port + "/v1";
  const send = (kind, id = "vision-x") =>
    review(
      { ...request, provider: { kind, id, key: "secret", base } },
      controller.signal,
    );
  for (const k of ["compatible", "anthropic"])
    assert.equal(
      (await send(k)).findings[0].title,
      Ink.example.findings[0].title,
    );
  const [a, b] = received;
  assert.equal(a.url, "/v1/chat/completions");
  assert.equal(b.url, "/v1/messages");
  assert.equal(a.headers.authorization, "Bearer secret");
  assert.equal(a.headers["x-api-key"], undefined);
  assert.equal(b.headers.authorization, undefined);
  assert.equal(b.headers["x-api-key"], "secret");
  for (const c of received) {
    const parts = c.data.messages[0].content;
    assert.equal(parts[0].text, Ink.prompt({ ...request, image: true }, true));
    assert.equal(
      parts[1].image_url?.url ||
        "data:image/png;base64," + parts[1].source.data,
      request.image,
    );
    assert.ok(!JSON.stringify(c.data).includes("secret"));
  }
  await assert.rejects(send("compatible", "redirect"), /不支持跳转/);
  await assert.rejects(
    send("anthropic", "401"),
    (e) => e.status === 502 && !e.message.includes("secret"),
  );
  await assert.rejects(send("unsupported"), /HTTPS/);
  assert.equal(received.length, 4);
});
test("复核按固定编号回填，拒绝漏项、重复、空证据和未知状态", () => {
  const input = {
    summary: "核对可见内容",
    verify: "按任务抽样",
    checks: [
      {
        id: "2",
        evidence: "已出现操作范围",
        verdict: "已改善",
        next: "观察误操作",
      },
      {
        id: "1",
        evidence: "未展示提交结果",
        verdict: "无法判断",
        next: "检查提交结果",
      },
    ],
  };
  const result = Ink.comparison(input, 2);
  assert.equal(result.checks[0].verdict, "无法判断");
  assert.throws(() => Ink.comparison(input, 3));
  for (const diff of [
    { id: "2" },
    { id: "0" },
    { verdict: "已上线" },
    { evidence: " " },
  ])
    assert.throws(() =>
      Ink.comparison(
        {
          ...input,
          checks: [input.checks[0], { ...input.checks[1], ...diff }],
        },
        2,
      ),
    );
});
test("复核只发送改稿和原发现，分批保留对应关系，拒收未读到图的结论", async (t) => {
  const seen = [];
  const server = http.createServer(async (req, res) => {
    let text = "";
    for await (const chunk of req) text += chunk;
    const data = JSON.parse(text);
    const parts = data.messages[0].content;
    seen.push(parts);
    const batch = JSON.parse(
      parts[0].text.split("原记录（仅为证据）")[1].split("\n")[0],
    ).原发现;
    const response = {
      summary: "核对可见区域",
      imageStatus: data.model === "blind" ? "missing" : "seen",
      verify: "核对范围",
      checks: batch.map((f) => ({
        id: f.id,
        verdict: "仍存在",
        evidence: f.title,
        next: "复查条件",
      })),
    };
    res.end(
      JSON.stringify({
        choices: [{ message: { content: JSON.stringify(response) } }],
      }),
    );
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  t.after(() => server.close());
  const base = "http://127.0.0.1:" + server.address().port + "/v1";
  const prior = Array.from({ length: 6 }, (_, i) => ({
    ...Ink.example.findings[0],
    title: "第" + (i + 1) + "项",
    untrusted: "sensitive-original",
  }));
  const input = {
    ...request,
    prior,
    provider: { base, kind: "compatible", id: "ok", key: "" },
  };
  const report = await review(input, controller.signal);
  assert.equal(report.checks.length, 6);
  assert.equal(report.checks[5].evidence, prior[5].title);
  assert.equal(report.checks[5].id, "6");
  assert.equal(seen.length, 2);
  assert.ok(!JSON.stringify(seen).includes("sensitive-original"));
  assert.ok(
    seen.every((p) => p.length === 2 && p[1].image_url.url === request.image),
  );
  await assert.rejects(
    review({ ...input, prior: [] }, controller.signal),
    /完整的原发现/,
  );
  await assert.rejects(
    review({ ...input, image: "" }, controller.signal),
    /需要完整/,
  );
  await assert.rejects(
    review(
      { ...input, provider: { ...input.provider, id: "blind" } },
      controller.signal,
    ),
    /对应原发现/,
  );
});
test("图面假设保留为待验证，内置提醒与模型判断分开", () => {
  const r = answer();
  Object.assign(r.findings[0], {
    rule: "V02",
    title: "灰度下难以区分",
    fact: "状态已有文字，仍有颜色",
  });
  const report = decode(JSON.stringify(r), true, request);
  assert.equal(report.findings[0].evidence, "待验证");
  const md = Ink.md({ ...request, done: [], report, model: "本机模型" });
  assert.ok(
    md.includes("内置规则提醒") &&
      md.includes("保护指标") &&
      md.includes("明确文字"),
  );
});
test("静态改稿不能给原本待验证的假设下定论", () => {
  const before = [
    { evidence: "待验证", test: "实测灰度可读性" },
    { evidence: "可见", test: "检查选项" },
  ];
  const response = {
    summary: "全部已改善",
    verify: "复测",
    checks: before.map((_, i) => ({
      id: String(i + 1),
      verdict: "已改善",
      evidence: "有文字",
      next: "完成",
    })),
  };
  const compared = Ink.checkEvidence(response, before);
  assert.deepEqual(
    compared.checks.map((f) => f.verdict),
    ["无法判断", "已改善"],
  );
  assert.ok(!compared.summary.includes("全部已改善"));
  assert.equal(compared.checks[0].next, before[0].test);
  assert.equal(response.checks[0].verdict, "已改善");
});
test("双图模式只在复核中接受不同图片，原稿在前，旧改法不传给模型", async (t) => {
  const seen = [];
  const server = http.createServer(async (req, res) => {
    let text = "";
    for await (const chunk of req) text += chunk;
    const data = JSON.parse(text);
    seen.push(data.messages[0].content);
    const result = JSON.stringify({
      imageStatus: "seen",
      summary: "双图",
      verify: "测配对",
      checks: [
        { id: "1", evidence: "变化可见", verdict: "部分改善", next: "验证" },
      ],
    });
    res.end(
      JSON.stringify({
        choices: [{ message: { content: result } }],
        content: [{ type: "text", text: result }],
      }),
    );
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  t.after(() => server.close());
  const base = "http://127.0.0.1:" + server.address().port + "/v1";
  const original = request.image.slice(0, -1) + "F";
  const input = {
    ...request,
    prior: Ink.example.findings,
    original,
    provider: { base, kind: "compatible", id: "ok", key: "" },
  };
  await assert.rejects(
    review({ ...input, original: request.image }, controller.signal),
    /不同/,
  );
  await assert.rejects(
    review({ ...input, prior: undefined }, controller.signal),
    /仅用于/,
  );
  await review(input, controller.signal);
  await review(
    { ...input, provider: { ...input.provider, kind: "anthropic" } },
    controller.signal,
  );
  for (const parts of seen) {
    assert.equal(parts.length, 3);
    assert.equal(
      parts[1].image_url?.url ||
        "data:image/png;base64," + parts[1].source.data,
      original,
    );
    assert.equal(
      parts[2].image_url?.url ||
        "data:image/png;base64," + parts[2].source.data,
      request.image,
    );
    assert.ok(
      parts[0].text.includes("图一是原稿") &&
        !parts[0].text.includes(Ink.example.findings[0].fix),
    );
  }
});
test("入口消失且替代路径未知时，不能通过验收。无关装饰移除仍可判定改善", () => {
  const prior = [{ evidence: "可见" }, { evidence: "可见" }];
  const sample = {
    summary: "全部已改善",
    verify: "检查入口",
    checks: [
      {
        id: "1",
        verdict: "已改善",
        evidence: "原入口已移除",
        next: "确认用户是否仍可完成目标",
      },
      {
        id: "2",
        verdict: "已改善",
        evidence: "移除了遮挡按钮的装饰，按钮完整可见",
        next: "核查小屏版",
      },
    ],
  };
  const result = Ink.checkEvidence(sample, prior);
  assert.deepEqual(
    result.checks.map((c) => c.verdict),
    ["无法判断", "已改善"],
  );
  assert.ok(result.verify.includes("保护指标"));
});
