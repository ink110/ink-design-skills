"use strict";
// UI design requests are deliberately separate from the six low-fidelity structures.
const { ReviewError, requestJson, publicLookup } = require("./providers");
const https = require("node:https");
function readPng(raw, signal) {
  const url = module.exports.cloudURL(raw);
  return new Promise((resolve, reject) => {
    const fail = () =>
      reject(
        new ReviewError(
          "未能下载千问生成的图片，请检查网络。请注意此次生成可能已计费。",
          502,
        ),
      );
    // No redirects, credentials or workspace headers are forwarded to object storage.
    const req = https.get(
      url,
      {
        agent: false,
        lookup: publicLookup,
        signal: AbortSignal.any([signal, AbortSignal.timeout(60000)]),
      },
      (res) => {
        res.on("error", fail);
        if (res.statusCode !== 200) {
          res.destroy();
          return fail();
        }
        const parts = [];
        let n = 0;
        res.on("data", (b) => {
          n += b.length;
          if (n > 12 * 1024 * 1024) {
            res.destroy();
            fail();
          } else parts.push(b);
        });
        res.on("end", () => {
          const png = Buffer.concat(parts);
          if (
            png.length < 24 ||
            png.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a" ||
            png.readUInt32BE(16) * png.readUInt32BE(20) > 40000000
          )
            return fail();
          resolve("data:image/png;base64," + png.toString("base64"));
        });
      },
    );
    req.on("error", fail);
  });
}
module.exports = require("./drawing.js")(ReviewError, requestJson, readPng);
