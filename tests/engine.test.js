const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { groups, rules } = require("../rules.js");
const Ink = require("../engine.js");
const scenarios = vm.runInNewContext(
  fs.readFileSync(require.resolve("../scenarios.js"), "utf8") + ";scenarios",
);
const checked = (r) => Ink.parse(JSON.stringify(r));
test("规则具有唯一编号，技能和工作台的适用边界一致", () => {
  assert.equal(new Set(rules.map((r) => r.code)).size, 142);
  for (const r of rules) {
    const file = fs.readFileSync(
      require.resolve("../skills/ink-design-review/references/" + r.id + ".md"),
      "utf8",
    );
    assert.ok(file.includes(r.test) && file.includes(r.boundary));
  }
});
test("选择一个方向生成的指令不会带入无关案例和编号", () => {
  for (const [id] of groups) {
    const prompt = Ink.prompt({
      title: "订单管理",
      groups: [id],
      task: "检查是否可以退回",
      image: false,
    });
    for (const r of rules)
      assert.equal(prompt.includes(r.code), r.id === id, r.code);
    assert.ok(!prompt.includes("退款如何计入销售额"));
  }
});
test("三份内置评审可回填，坐标处于原图内", () => {
  for (const s of scenarios) {
    let a = checked(s.report);
    assert.equal(a.findings.length, s.report.findings.length);
    for (const f of a.findings)
      assert.ok(f.pin.every((v) => v >= 0 && v <= 100));
  }
});
test("允许零发现并保留验证方案，兼容 Markdown 代码块", () => {
  const r = {
    summary: "未发现明确问题",
    verify: "需复现重试路径",
    findings: [],
  };
  assert.deepEqual(
    Ink.parse("\x60\x60\x60json\n" + JSON.stringify(r) + "\n\x60\x60\x60"),
    r,
  );
});
test("未知规则、越界和伪类型无法进入工作台", () => {
  for (let [key, bad] of Object.entries({
    severity: "普通",
    pin: [100.1, 2],
    fact: " ",
    test: null,
    evidence: "验证通过",
    rule: "X99",
    title: "a".repeat(101),
  })) {
    let r = structuredClone(Ink.example);
    r.findings[0][key] = bad;
    assert.throws(() => checked(r), /第 1 条/);
  }
});
test("导出包括处理状态和复现步骤，不含图片数据", () => {
  const report = checked(Ink.example);
  const md = Ink.md({
    report,
    done: [0],
    image: "data:image/png;base64,AAA",
    title: "试验",
    task: "<script>",
  });
  assert.ok(
    md.includes("[x]") &&
      md.includes(report.findings[0].test) &&
      !md.includes("data:image") &&
      !md.includes("<script>"),
  );
});
if (process.env.FORWARD)
  test("实际 AI 报告可直接回填", () => {
    const report = Ink.parse(fs.readFileSync(process.env.FORWARD, "utf8"));
    assert.ok(report.findings.some((r) => r.pin !== null));
    assert.ok(report.findings.every((f) => f.evidence !== "实测"));
  });
