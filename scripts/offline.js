// Produce a double-clickable HTML file. No local server or CDNs required.
const path = require("node:path"),
  fs = require("node:fs"),
  crypto = require("node:crypto");
const root = path.resolve(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const data = (file, mime) =>
  "data:" +
  mime +
  ";base64," +
  fs.readFileSync(path.join(root, file)).toString("base64");
const mark = data("assets/mark.svg", "image/svg+xml"),
  skill = data("ink-design-review.zip", "application/zip");
let src = read("index.html")
  .replace("connect-src https:", "connect-src 'none'")
  .replace(/\?v=\d+(?=">)/g, "")
  .replace("assets/favicon.svg", data("assets/favicon.svg", "image/svg+xml"))
  .replace(
    '<link rel="stylesheet" href="style.css">',
    () => "<style>" + read("style.css") + "</style>",
  );
let hashes = [];
src = src.replace(/<script src="([^.]+\.js)"><\/script>/g, (_, file) => {
  let code = read(file)
    .replaceAll("assets/mark.svg", mark)
    .replaceAll(
      "assets/wordmark.svg",
      data("assets/wordmark.svg", "image/svg+xml"),
    )
    .replace(/assets\/ink-(?:review|objects|book|upload)\.webp/g, (file) =>
      data(file, "image/webp"),
    )
    .replace(
      'href="ink-design-review.zip" download',
      'href="' + skill + '" download="ink-design-review.zip"',
    )
    .replace(/<\/script/gi, "<\\/script");
  hashes.push(
    "'sha256-" +
      crypto.createHash("sha256").update(code).digest("base64") +
      "'",
  );
  return "<script>" + code + "</script>";
});
src = src.replace(
  "default-src 'self';",
  "default-src 'none'; script-src " + hashes.join(" ") + ";",
);
fs.writeFileSync(path.join(root, "Ink Design Skills.html"), src);
