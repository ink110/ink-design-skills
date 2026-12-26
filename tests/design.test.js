const test = require("node:test"),
  assert = require("node:assert/strict");
const Ink = require("../engine"),
  Drafts = require("../prototype"),
  { rules, groups } = require("../rules");
const { review } = require("../review-server");
const http = require("node:http");
const request = {
  title: "发布活动海报",
  groups: ["identity", "print", "campaign", "visual"],
  task: "将不同时段的活动投放在门店，检查宣传主张",
  image: "",
};
test("20 个专题及新增规则具备测试、反例和案例", () => {
  assert.equal(groups.length, 20);
  const fresh = rules.filter((r) => r.reference);
  assert.equal(fresh.length, 112);
  assert.equal(new Set(fresh.map((x) => x.title)).size, 112);
  for (const r of fresh) {
    assert.ok(
      r.check &&
        r.test &&
        r.boundary &&
        r.reference.example &&
        r.reference.name,
    );
    assert.ok(!/raw\/|\/Users/.test(JSON.stringify(r)));
  }
});
test("专题匹配保留明确选择，默认按任务匹配，避免将全库塞给模型", () => {
  let selected = Ink.select(request);
  assert.equal(selected.length, 29);
  assert.ok(selected.every((r) => request.groups.includes(r.id)));
  assert.ok(Ink.prompt(request, true).includes("投放"));
  assert.ok(!Ink.prompt(request, true).includes("1–2 个"));
  const auto = Ink.select({ ...request, groups: [] });
  assert.ok(auto.some((r) => r.code === "P01"));
  assert.ok(auto.length < rules.length);
  assert.equal(
    new Set(
      Ink.select({ ...request, groups: groups.map((x) => x[0]) }).map(
        (x) => x.id,
      ),
    ).size,
    20,
  );
});
test("六种交互原型两版都有明确取舍，不允许模型传入外部代码或地址字段", () => {
  for (const key of Object.keys(Drafts.kinds)) {
    const project = { ...request, report: Ink.example };
    const x = Drafts.seed(project, key);
    x.html = "external";
    x.a.items[0].url = "external";
    const ok = Drafts.clean(x);
    assert.notEqual(ok.a.strategy, ok.b.strategy);
    assert.equal(JSON.stringify(ok).includes("external"), false);
    x.b.items.pop();
    assert.throws(() => Drafts.clean(x));
  }
});
test("原型生成仅接受完整发现，实际模型返回缺图或残缺结构时拒绝", async (t) => {
  let count = 0,
    mode = 0;
  const service = http.createServer(async (req, res) => {
    let buf = "";
    for await (const b of req) buf += b;
    count++;
    const data = JSON.parse(buf);
    assert.equal(data.model, "demo");
    assert.ok(data.messages[0].content.includes(Ink.example.findings[0].fix));
    const spec = Drafts.seed({ ...request, report: Ink.example }, "campaign");
    const message =
      mode === 0
        ? { ...spec, imageStatus: "text" }
        : mode === 1
          ? { ...spec, imageStatus: "missing" }
          : { imageStatus: "text", a: spec.a };
    res.end(
      JSON.stringify({
        choices: [{ message: { content: JSON.stringify(message) } }],
      }),
    );
  });
  await new Promise((resolve) => service.listen(0, "127.0.0.1", resolve));
  t.after(() => service.close());
  const provider = {
    kind: "compatible",
    id: "demo",
    base: "http://127.0.0.1:" + service.address().port + "/v1",
    key: "",
  };
  const run = (design) =>
    review({ ...request, design, provider }, new AbortController().signal);
  await assert.rejects(run([]));
  await assert.rejects(run([{}]));
  assert.equal(count, 0);
  assert.equal((await run(Ink.example.findings)).kind, "campaign");
  mode++;
  await assert.rejects(run(Ink.example.findings));
  mode++;
  await assert.rejects(run(Ink.example.findings));
  assert.equal(count, 3);
});
test("列表分开状态与读数，未提供的推广条件留待确认", () => {
  const draft = Drafts.seed(
    { title: "帖子管理", task: "展示浏览量", report: Ink.example },
    "list",
  );
  draft.a.items[0] = {
    label: "商家示例",
    value: "显示中 978",
    info: "5 月 2 日",
  };
  draft.a.confirm = "推广后帖子将置顶，扣除余额";
  const v = Drafts.ground(
    draft,
    { title: "帖子管理", task: "查看浏览量" },
    Ink.example.findings,
  );
  assert.equal(v.a.items[0].value, "显示中");
  assert.match(v.a.items[0].info, /浏览量 978/);
  assert.match(v.a.confirm, /待确认/);
  assert.doesNotMatch(v.a.confirm, /置顶|余额/);
});
