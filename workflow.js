"use strict";
function createReviewFlow(Ink, Drafts, rules, Sheets, ReviewError) {
  const object = (properties) => ({
    type: "object",
    properties,
    required: Object.keys(properties),
    additionalProperties: false,
  });
  const field = { type: "string" };
  const choice = (values) => ({ type: "string", enum: values });
  const schema = object({
    imageStatus: choice(["seen", "missing", "text"]),
    layout: object({ regions: field, choices: field, links: field }),
    summary: field,
    findings: {
      type: "array",
      items: object({
        title: field,
        severity: choice(Ink.levels),
        evidence: choice(["可见", "规格", "待验证"]),
        location: field,
        fact: field,
        impact: field,
        rule: choice([...rules.map((r) => r.code), "其他"]),
        fix: field,
        test: field,
        pin: {
          anyOf: [
            {
              type: "array",
              items: { type: "number" },
              minItems: 2,
              maxItems: 2,
            },
            { type: "null" },
          ],
        },
      }),
    },
    verify: field,
  });
  function decode(message, hasImage, request) {
    let report, status;
    try {
      const obj = JSON.parse(
        message
          .trim()
          .replace(/^```(?:json)?\s*/i, "")
          .replace(/\s*```$/, ""),
      );
      status = obj.imageStatus;
      const allowed = new Set(Ink.select(request).map((r) => r.code));
      for (const f of obj.findings) {
        // Remove ambiguous coordinates rather than inventing a unit conversion.
        if (
          !hasImage ||
          !Array.isArray(f.pin) ||
          f.pin.length !== 2 ||
          f.pin.some((v) => !Number.isFinite(v) || v < 0 || v > 100)
        )
          f.pin = null;
        if (f.evidence === "实测" || (!hasImage && f.evidence === "可见"))
          f.evidence = "待验证";
        if (
          f.rule === "V02" &&
          f.evidence === "可见" &&
          /文字|文本|文案|字样/.test(f.fact) &&
          /灰度|色盲|仅[靠用依]|缺乏冗余|对比度|难以区分|难以辨/.test(
            f.title + " " + f.fact,
          )
        )
          f.evidence = "待验证";
        if (!allowed.has(f.rule)) f.rule = "其他";
      }
      report = Ink.parse(JSON.stringify(obj));
      if (!hasImage) delete report.layout;
    } catch {
      throw new ReviewError(
        "模型返回的报告不完整，请重试或选择其他模型。原来的报告已保留。",
        502,
      );
    }
    if (hasImage && status !== "seen")
      throw new ReviewError(
        "模型未能识别设计稿，请选择视觉模型或上传清晰设计稿。",
        422,
      );
    report.findings.sort(
      (a, b) => Ink.levels.indexOf(a.severity) - Ink.levels.indexOf(b.severity),
    );
    return report;
  }
  async function run(input, request, invoke, signal) {
    const hasImage = request.image;
    if (input.design !== undefined) {
      if (
        input.prior !== undefined ||
        input.original !== undefined ||
        !Array.isArray(input.design) ||
        (!input.design.length && !input.artwork) ||
        input.design.length > 30
      )
        throw new ReviewError("请先生成评审发现。");
      let findings;
      try {
        findings = input.design.map(Ink.finding);
      } catch {
        throw new ReviewError("请检查评审发现。");
      }
      if (input.artwork !== undefined)
        return Sheets.produce(input, request, findings, invoke, signal);
      const text = await invoke(
        Drafts.prompt(request, findings),
        Drafts.schema,
      );
      try {
        const data = JSON.parse(
          text
            .trim()
            .replace(/^```(?:json)?\s*/i, "")
            .replace(/\s*```$/, ""),
        );
        if (data.imageStatus !== (hasImage ? "seen" : "text")) throw Error();
        const result = Drafts.ground(data, request, findings);
        if (JSON.stringify(result.a) === JSON.stringify(result.b))
          throw Error();
        return result;
      } catch {
        throw new ReviewError(
          "未获得两份可用方案。当前草图已保留，可重试或更换模型。",
          502,
        );
      }
    }
    if (input.prior !== undefined) {
      let prior;
      try {
        if (
          !hasImage ||
          !Array.isArray(input.prior) ||
          !input.prior.length ||
          input.prior.length > 30
        )
          throw Error();
        prior = input.prior.map(Ink.finding);
      } catch {
        throw new ReviewError("复核需要完整的原发现和改稿。");
      }
      const checks = [],
        summaries = [],
        plans = [];
      // Keep the whole record for each issue together. A batch is atomic.
      for (let i = 0; i < prior.length; ) {
        const batch = [prior[i]];
        while (
          batch.length < 5 &&
          i + batch.length < prior.length &&
          JSON.stringify([...batch, prior[i + batch.length]]).length < 4000
        )
          batch.push(prior[i + batch.length]);
        const spec = object({
          imageStatus: choice(["seen", "missing"]),
          inventory: field,
          checks: {
            type: "array",
            items: object({
              id: choice(batch.map((_, i) => String(i + 1))),
              evidence: field,
              verdict: choice(Ink.verdicts),
              next: field,
            }),
          },
          summary: field,
          verify: field,
        });
        const text = await invoke(
          Ink.comparePrompt(request, batch, !!input.original),
          spec,
        );
        try {
          const raw = JSON.parse(
            text
              .trim()
              .replace(/^```(?:json)?\s*/i, "")
              .replace(/\s*```$/, ""),
          );
          if (raw.imageStatus !== "seen") throw Error();
          const result = Ink.comparison(raw, batch.length);
          checks.push(
            ...result.checks.map((c, j) => ({ ...c, id: String(i + j + 1) })),
          );
          plans.push(result.verify);
          summaries.push(result.summary);
        } catch {
          throw new ReviewError(
            "未能完整对应原发现，请核对改稿清晰度或更换视觉模型重试。",
            502,
          );
        }
        i += batch.length;
      }
      return Ink.checkEvidence(
        {
          checks,
          summary: summaries.join(" ").slice(0, 2000),
          verify: plans.join(" ").slice(0, 2000),
        },
        prior,
      );
    }
    const spec = hasImage
      ? schema
      : object(
          Object.fromEntries(
            Object.entries(schema.properties).filter(
              ([name]) => name !== "layout",
            ),
          ),
        );
    const subset = structuredClone(spec);
    subset.properties.findings.items.properties.rule = choice([
      ...Ink.select(request).map((r) => r.code),
      "其他",
    ]);
    return decode(
      await invoke(Ink.prompt(request, true), subset),
      hasImage,
      request,
    );
  }
  return { run, decode, schema };
}
if (typeof module !== "undefined") module.exports = createReviewFlow;
