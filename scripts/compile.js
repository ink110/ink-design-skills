// Compile curated notes without including knowledge-base paths or raw material in product assets.
const fs = require("node:fs"),
  path = require("node:path");
const base = path.join(__dirname, ".."),
  target = path.join(base, "rules.js");
const marker = "// Compiled from scripts/knowledge.txt";
const original = fs
  .readFileSync(target, "utf8")
  .split(marker)[0]
  .split("const rules = groups.flatMap")[0]
  .trimEnd();
const extras = [],
  sources = {};
let group, prefix, source;
for (const line of fs
  .readFileSync(path.join(__dirname, "knowledge.txt"), "utf8")
  .trim()
  .split(/\r?\n/)) {
  if (!line.trim()) continue;
  const [a, b, c, d, e] = line.split("|");
  if (a.startsWith("@")) {
    group = [a.slice(1), b, c, [], e];
    prefix = d;
    extras.push(group);
    source = null;
  } else if (a.startsWith(">")) {
    source = "s" + (1 + Object.keys(sources).length);
    sources[source] = { name: b, example: c };
  } else {
    if (!source || ![a, b, c, d].every(Boolean) || e !== undefined)
      throw Error(line);
    group[3].push([
      prefix + String(group[3].length + 1).padStart(2, "0"),
      a,
      b,
      c,
      d,
      source,
    ]);
  }
}
fs.writeFileSync(
  target,
  original +
    "\n" +
    marker +
    "\nconst casebook=" +
    JSON.stringify(sources, null, 2) +
    ";\ngroups.push(..." +
    JSON.stringify(extras, null, 2) +
    ");\n" +
    `
const rules=groups.flatMap(([id,group,icon,rows,keywords])=>rows.map(([code,title,check,test,boundary,source])=>({id,group,icon,code,title,check,test,boundary,reference:casebook[source]})));
if(typeof module!=="undefined")module.exports={groups,rules,casebook};
`,
);
