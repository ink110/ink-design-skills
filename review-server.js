"use strict";
// Loopback-only bridge. The server owns the prompt, schemas and CLI flags.
const { generate, ReviewError, localModels } = require("./providers.js");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const http = require("node:http");
const crypto = require("node:crypto");
const { spawn } = require("node:child_process");
const Ink = require("./engine.js");
const Sheets = require("./render-service.js");
const Drafts = require("./prototype.js");
const { rules, groups } = require("./rules.js");
const host = "127.0.0.1",
  port = 4871;
const limit = 34 * 1024 * 1024;
const assets = new Set([
  "index.html",
  "app.js",
  "ink-motion.js",
  "cloud.js",
  "drawing.js",
  "workflow.js",
  "browser-ai.js",

  "style.css",
  "art.js",
  "assets/mark.svg",
  "assets/wordmark.svg",
  "assets/favicon.svg",
  "assets/ink-review.webp",
  "assets/ink-objects.webp",
  "assets/ink-book.webp",
  "trials.js",
  "scenarios.js",
  "engine.js",
  "rules.js",
  "prototype.js",
  "studio.js",
  "sheets.js",
  "frames.js",
  "assets/ink-upload.webp",
  "models.js",
  "ink-design-review.zip",
]);
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".zip": "application/zip",
};
const {
  run: runReview,
  decode,
  schema,
} = require("./workflow.js")(Ink, Drafts, rules, Sheets, ReviewError);
function prepare(body) {
  const str = (s, n) =>
    typeof s === "string" && s.trim().length > 0 && s.length <= n;
  if (
    !body ||
    !str(body.title, 80) ||
    !str(body.task, 5000) ||
    !Array.isArray(body.groups) ||
    body.groups.length > groups.length ||
    !body.groups.every((id) => groups.some((g) => g[0] === id))
  )
    throw new ReviewError("请检查项目名称、任务和评审重点。");
  let bytes, ext;
  if (body.image !== "") {
    const src = body.image;
    if (
      typeof src !== "string" ||
      src.length > 16800000 ||
      !/^data:image\/(png|jpeg|webp);base64,/.test(src)
    )
      throw new ReviewError("请重新选择 PNG、JPEG 或 WebP 设计稿。");
    ext = src.slice(11, src.indexOf(";"));
    bytes = Buffer.from(src.slice(src.indexOf(",") + 1), "base64");
    const valid =
      ext === "png"
        ? bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a"
        : ext === "jpeg"
          ? bytes.subarray(0, 3).toString("hex") === "ffd8ff"
          : bytes.toString("ascii", 0, 4) === "RIFF" &&
            bytes.toString("ascii", 8, 12) === "WEBP";
    if (!valid || bytes.length < 16 || bytes.length > 12 * 1024 * 1024)
      throw new ReviewError("设计稿格式或大小有误，请选择 12 MB 以内的图片。");
  }
  const request = {
    title: body.title.trim(),
    task: body.task.trim(),
    groups: body.groups,
    image: !!bytes,
  };
  return { bytes, ext, request };
}
function cliPath() {
  const bundled =
    "/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex";
  const paths = [
    bundled,
    "/opt/homebrew/bin/codex",
    "/usr/local/bin/codex",
    ...(process.env.PATH || "")
      .split(":")
      .filter((s) => path.isAbsolute(s))
      .map((s) => path.join(s, "codex")),
  ];
  for (const f of paths) {
    try {
      fs.accessSync(f, fs.constants.X_OK);
      return f;
    } catch {}
  }
  throw new ReviewError(
    "未找到本机 Codex。请先安装并登录 Codex，再点重试。",
    503,
  );
}
function classify(log) {
  if (
    /not logged in|login required|unauthorized|401\b|refresh token|sign in to|authentication failed/i.test(
      log,
    )
  )
    return "Codex 登录已失效。请在本机重新登录，再点重试。";
  if (/usage limit|rate limit|quota|429\b/i.test(log))
    return "Codex 用量暂时受限，请稍后重试。";
  if (
    /network|connection|error sending request|reconnecting|timed out/i.test(log)
  )
    return "暂时连不上 Codex。请检查网络后重试。";
  if (
    /invalid schema|unknown option|unexpected argument|unknown feature/i.test(
      log,
    )
  )
    return "本机 Codex 版本不兼容，请更新后重试。";
  return "Codex 未能完成评审。请检查登录状态与网络后重试。";
}
async function review(input, signal) {
  const { bytes, ext, request } = prepare(input);
  let original;
  if (input.original !== undefined) {
    if (!Array.isArray(input.prior) || !input.original || !bytes)
      throw new ReviewError("原稿仅用于改稿复核。");
    original = prepare({ ...input, image: input.original });
    if (!original.bytes || original.bytes.equals(bytes))
      throw new ReviewError("请选择不同的原稿与改稿。");
  }
  const invoke = (instruction, spec) =>
    input.provider === undefined || input.provider?.kind === "codex"
      ? codex(instruction, spec, bytes, ext, signal, original)
      : generate(
          input.provider,
          instruction,
          spec,
          bytes,
          ext,
          signal,
          original,
        );
  return runReview(input, request, invoke, signal);
}
async function codex(instruction, spec, bytes, ext, signal, original) {
  const exe = cliPath(),
    folder = fs.mkdtempSync(path.join(os.tmpdir(), "ink-review-"));
  try {
    const write = (name, content) => {
      const dest = path.join(folder, name);
      fs.writeFileSync(dest, content, { mode: 0o600 });
      return dest;
    };
    const args = [
      "exec",
      "--ignore-user-config",
      "--ephemeral",
      "--skip-git-repo-check",
      "--sandbox",
      "read-only",
      "--web-search",
      "disabled",
      "--no-read-memories",
      "--no-subagents",
      "--effort",
      "medium",
      "--json",
      "--output-schema",
      write("report.schema.json", JSON.stringify(spec)),
    ];
    for (const f of [
      "apps",
      "plugins",
      "hooks",
      "shell_tool",
      "unified_exec",
      "computer_use",
      "browser_use",
      "in_app_browser",
      "in_app_local_automation",
      "view_image",
      "multi_agent_v2",
    ])
      args.push("--disable", f);
    if (original)
      args.push("--image", write("original." + original.ext, original.bytes));
    if (bytes) args.push("--image", write("design." + ext, bytes));
    args.push("-");

    const env = {};
    for (const name of [
      "HOME",
      "USER",
      "LOGNAME",
      "LANG",
      "PATH",
      "TMPDIR",
      "CODEX_HOME",
      "HTTP_PROXY",
      "HTTPS_PROXY",
      "NO_PROXY",
      "SSL_CERT_FILE",
    ])
      if (process.env[name]) env[name] = process.env[name];
    const message = await new Promise((resolve, reject) => {
      if (signal.aborted) return reject(new ReviewError("已取消评审。", 499));
      const child = spawn(exe, args, {
        cwd: folder,
        env,
        stdio: ["pipe", "pipe", "pipe"],
      });
      let result = "",
        buffer = "",
        log = "",
        aborted = "",
        killTimer;
      const stop = (reason) => {
        if (aborted) return;
        aborted = reason;
        child.kill("SIGTERM");
        killTimer = setTimeout(() => child.kill("SIGKILL"), 1500);
      };
      const cancel = () => stop("已取消评审。");
      signal.addEventListener("abort", cancel, { once: true });
      const timer = setTimeout(
        () =>
          stop(
            spec?.properties?.svg
              ? "绘制超过 6 分钟，请缩小原图或更换模型。"
              : "评审超过 3 分钟。请缩小设计稿或选择更少的评审重点后重试。",
          ),
        spec?.properties?.svg ? 360000 : 180000,
      );
      const clean = () => {
        clearTimeout(timer);
        clearTimeout(killTimer);
        signal.removeEventListener("abort", cancel);
      };
      child.stdout.setEncoding("utf8");
      child.stdout.on("data", (data) => {
        buffer += data;
        if (buffer.length > 2000000) {
          stop("报告内容过长，请减少评审重点后重试。");
          return;
        }
        const lines = buffer.split("\n");
        buffer = lines.pop();
        for (const line of lines) {
          let event;
          try {
            event = JSON.parse(line);
          } catch {
            continue;
          }
          if (event.type === "error" || event.type === "turn.failed")
            log = (log + line).slice(-12000);
          if (
            event.type === "item.completed" &&
            event.item?.type === "agent_message" &&
            event.item.phase !== "commentary"
          )
            result = event.item.text;
          if (
            event.type === "item.started" &&
            [
              "command_execution",
              "file_change",
              "mcp_tool_call",
              "web_search",
            ].includes(event.item?.type)
          )
            stop("本次评审超出了只读范围，已停止。");
        }
      });
      child.stderr.on("data", (s) => (log = (log + s).slice(-12000)));
      child.once("error", () => {
        clean();
        reject(new ReviewError("无法启动本机 Codex，请检查安装与登录。", 503));
      });
      child.once("close", (code) => {
        clean();
        if (aborted)
          return reject(new ReviewError(aborted, signal.aborted ? 499 : 502));
        if (code || !result) return reject(new ReviewError(classify(log), 502));
        resolve(result);
      });
      child.stdin.on("error", () => {});
      child.stdin.end(instruction);
    });
    return message;
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
}
function createServer(run = review, listenPort = port) {
  const key = crypto.randomBytes(32).toString("hex"),
    address = host + ":" + listenPort;
  let current = null;
  const server = http.createServer(async (req, res) => {
    const reply = (status, v) => {
      if (res.destroyed) return;
      res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
      });
      res.end(JSON.stringify(v));
    };
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("X-Content-Type-Options", "nosniff");
    try {
      if (req.headers.host !== address)
        return reply(403, { error: "仅限本机工作台访问。" });
      const route = req.url.split("?")[0];
      if (req.method === "GET") {
        if (route === "/health")
          return reply(200, { app: "ink-design-skills", version: 7 });
        const file = route === "/" ? "index.html" : route.slice(1);
        if (!assets.has(file)) return reply(404, {});
        let data = fs.readFileSync(path.join(__dirname, file));
        if (file === "index.html")
          data = data
            .toString()
            .replace(
              "<head>",
              '<head><meta name="ink-session" content="' + key + '">',
            )
            .replace("connect-src https:", "connect-src 'self'");
        res.writeHead(200, { "Content-Type": mime[path.extname(file)] });
        res.end(data);
        return;
      }
      if (
        req.method !== "POST" ||
        !["/api/review", "/api/models"].includes(route)
      )
        return reply(404, {});
      if (
        req.headers.origin !== "http://" + address ||
        req.headers["x-ink-session"] !== key ||
        req.headers["content-type"] !== "application/json"
      )
        return reply(403, { error: "本机服务已重新启动，请再次点击评审。" });
      if (route === "/api/models") {
        req.resume();
        return reply(200, {
          models: await localModels(new AbortController().signal),
        });
      }
      if (current)
        return reply(409, { error: "已有评审正在进行，请等待完成后再试。" });
      if (Number(req.headers["content-length"]) > limit)
        return reply(413, { error: "设计稿超过 12 MB，请压缩后重试。" });
      let length = 0,
        buffers = [];
      for await (const buf of req) {
        length += buf.length;
        if (length > limit)
          throw new ReviewError("设计稿过大，请压缩后重试。", 413);
        buffers.push(buf);
      }
      let data;
      try {
        data = JSON.parse(Buffer.concat(buffers).toString("utf8"));
      } catch {
        throw new ReviewError("未收到完整的评审材料。");
      }
      if (current) return reply(409, { error: "已有评审正在进行。" });
      const job = (current = new AbortController());
      res.once("close", () => {
        if (!res.writableEnded) job.abort();
      });
      try {
        const report = await run(data, job.signal);
        reply(200, { report });
      } finally {
        current = null;
      }
    } catch (e) {
      reply(e.status || 500, {
        error: e.status ? e.message : "本机服务出现异常，请重试。",
      });
    }
  });
  server.on("close", () => current?.abort());
  return server;
}
if (require.main === module) {
  const server = createServer();
  server.on("error", () => {
    console.error("工作台端口 4871 已被占用。");
    process.exitCode = 1;
  });
  server.listen(port, host, () =>
    console.log("Ink Design Skills · http://" + host + ":" + port + "/"),
  );
  for (const sig of ["SIGINT", "SIGTERM"])
    process.on(sig, () => {
      server.close();
      server.closeAllConnections();
    });
}
module.exports = { createServer, prepare, review, decode, schema };
