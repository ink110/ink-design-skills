const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createServer, prepare } = require("../review-server.js");
const { example } = require("../engine.js");
const port = 14871,
  base = "http://127.0.0.1:" + port;
const task = {
  title: "测试",
  task: "帮忙核对",
  groups: ["metrics"],
  image: "",
};
test("请求只传一项任务，忽略伪造的附加参数并拒绝本地路径或伪造的图像", () => {
  assert.deepEqual(
    prepare({ ...task, model: "override", file: "/tmp/other" }).request,
    { ...task, image: false },
  );
  for (const m of [
    { groups: ["not-valid"] },
    { image: "./file.png" },
    { image: "data:image/png;base64,AAAA" },
    { image: undefined },
    { title: " " },
    { task: "x".repeat(5001) },
  ])
    assert.throws(() => prepare({ ...task, ...m }));
});
test("限制来源、重复请求和文件访问，断开连接时取消任务", async (t) => {
  let count = 0,
    aborted = false;
  let start;
  const begun = new Promise((r) => (start = r));
  const api = createServer(async (input, signal) => {
    count++;
    if (count === 1)
      await new Promise((r) => {
        signal.addEventListener("abort", () => {
          aborted = true;
          r();
        });
        start();
      });
    return example;
  }, port);
  await new Promise((resolve) => api.listen(port, "127.0.0.1", resolve));
  t.after(() => api.close());
  const home = await (await fetch(base)).text(),
    key = home.match(/name="ink-session" content="([a-f0-9]+)"/)[1];
  assert.equal((await fetch(base + "/review-server.js")).status, 404);
  const headers = {
    "X-Ink-Session": key,
    Origin: base,
    "Content-Type": "application/json",
  };
  function post(h = {}, signal) {
    return fetch(base + "/api/review", {
      method: "POST",
      headers: { ...headers, ...h },
      body: JSON.stringify(task),
      signal,
    });
  }
  assert.equal((await post({ Origin: "https://example.org" })).status, 403);
  assert.equal((await post({ "X-Ink-Session": "absent" })).status, 403);
  assert.equal(count, 0);
  const ctl = new AbortController(),
    pending = post({}, ctl.signal).catch((e) => e.name);
  await begun;
  assert.equal((await post()).status, 409);
  ctl.abort();
  assert.equal(await pending, "AbortError");
  for (let n = 0; n < 30 && !aborted; n++)
    await new Promise((r) => setTimeout(r, 15));
  assert.equal(aborted, true);
  assert.deepEqual((await (await post()).json()).report, example);
  assert.equal(count, 2);
});
