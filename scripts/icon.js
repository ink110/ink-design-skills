// Rebuild the optional macOS icon from the same vector as the browser mark.
// On a Mac with playwright-core and Chromium, run node scripts/icon.js.
const { chromium } = require("playwright-core");
const { mkdtempSync, readFileSync, rmSync } = require("node:fs");
const { join } = require("node:path");
const { execFileSync } = require("node:child_process");
const { tmpdir } = require("node:os");
async function build() {
  const dir = mkdtempSync(join(tmpdir(), "ink-mac-"));
  const browser = await chromium.launchPersistentContext(join(dir, "profile"), {
    executablePath: process.env.BROWSER_PATH,
    args: ["--use-mock-keychain", "--password-store=basic"],
    serviceWorkers: "block",
  });
  try {
    const iconset = join(dir, "Ink.iconset");
    const page = await browser.newPage();
    const artwork = (file) => {
      const mark = readFileSync(file, "utf8")
        .trim()
        .replace("<svg ", '<svg x="200" y="200" width="624" height="624" ');
      return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 1024 1024">
 <defs>
 <linearGradient id="paper" x2=".18" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#edf0fc"/></linearGradient>
 <filter id="cast" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="18" stdDeviation="18" flood-color="#141b40" flood-opacity=".21"/></filter>
 <filter id="base"><feDropShadow dx="0" dy="7" stdDeviation="4" flood-color="#081645" flood-opacity=".1"/></filter>
 </defs>
 <rect filter="url(#cast)" x="100" y="100" width="824" height="824" rx="191" fill="url(#paper)" stroke="#ffffff" stroke-width="5"/>
 <g filter="url(#base)">${mark}</g></svg>`;
    };
    const small = artwork("assets/favicon.svg");
    const full = artwork("assets/mark.svg");
    for (const size of [16, 32, 128, 256, 512])
      for (const scale of [1, 2]) {
        const side = size * scale;
        await page.setViewportSize({ width: side, height: side });
        await page.setContent(
          "<style>*{margin:0}svg{display:block}</style>" +
            (side <= 32 ? small : full),
        );
        await page.screenshot({
          path: join(
            iconset,
            `icon_${size}x${size}${scale === 2 ? "@2x" : ""}.png`,
          ),
          omitBackground: true,
        });
      }
    execFileSync("iconutil", ["-c", "icns", iconset, "-o", "mac/Ink.icns"]);
  } finally {
    await browser.close();
    rmSync(dir, { recursive: true, force: true });
  }
}
build().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
