// Preset hosts and IDs are fixed by the product, never loaded from project data.
const catalog = Object.freeze(
  [
    {
      kind: "qwen",
      id: "qwen3-vl-plus",
      name: "通义千问",
      variant: "Qwen3 VL Plus",
      vision: true,
      endpoint:
        "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions",
      console: "https://bailian.console.aliyun.com/?tab=model#/api-key",
      owner: "阿里云百炼 · 北京",
    },
    {
      kind: "deepseek",
      id: "deepseek-flash",
      name: "DeepSeek",
      variant: "Flash",
      vision: true,
      endpoint: "https://api.deepseek.com/chat/completions",
      console: "https://platform.deepseek.com/api_keys",
      owner: "DeepSeek 开放平台",
    },
    {
      kind: "deepseek",
      id: "deepseek-v4-pro",
      name: "DeepSeek",
      variant: "V4 Pro",
      vision: false,
      endpoint: "https://api.deepseek.com/chat/completions",
      console: "https://platform.deepseek.com/api_keys",
      owner: "DeepSeek 开放平台",
    },
  ].map(Object.freeze),
);
const presetFor = (c) =>
  catalog.find((a) => a.kind === c?.kind && a.id === c.id);
if (typeof module !== "undefined") module.exports = { catalog, presetFor };
