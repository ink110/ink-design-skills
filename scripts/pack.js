require("./compile.js");
const { groups, casebook } = require("../rules.js");
const { format } = require("../engine.js");
const fs = require("node:fs"),
  path = require("node:path");
const { execFileSync } = require("node:child_process");
const base = path.resolve(__dirname, "..", "skills"),
  folder = "ink-design-review";
function save(id, s) {
  fs.writeFileSync(path.join(base, folder, "references", id + ".md"), s + "\n");
}
for (const [id, title, _, rows] of groups)
  save(
    id,
    "# " +
      title +
      "\n\n" +
      rows
        .map(([code, name, check, test, boundary, source]) =>
          [
            "## " + code + " " + name,
            check,
            "验证方法　" + test,
            "判断边界　" + boundary,
            ...(source
              ? [
                  "案例启发 · " +
                    casebook[source].name +
                    "　" +
                    casebook[source].example,
                ]
              : []),
          ].join("\n\n"),
        )
        .join("\n\n"),
  );
save("report", "# 工作台回填格式\n\n" + format);
const out = path.resolve(base, "..", folder + ".zip");
fs.rmSync(out, { force: true });
execFileSync(
  "zip",
  [
    "-Xq",
    out,
    folder + "/SKILL.md",
    folder + "/agents/openai.yaml",
    ...groups.map((g) => folder + "/references/" + g[0] + ".md"),
    folder + "/references/report.md",
  ],
  { cwd: base },
);
const project = path.dirname(base);
const { parse } = require("../engine.js");
const reports = ["warehouse", "attribution"].map((key) =>
  parse(fs.readFileSync(path.join(project, "examples", key + ".json"), "utf8")),
);
fs.writeFileSync(
  path.join(project, "trials.js"),
  "// Generated from the two independent reviews in examples/.\nconst trials=" +
    JSON.stringify(reports, null, 2) +
    ";\n",
);
