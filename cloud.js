"use strict";
function createCloudClient(presetFor, endpoint, ReviewError, requestJson) {
  return async function ask(c, prompt, schema, image, ext, signal, original) {
    const preset = presetFor(c);
    if (["qwen", "deepseek"].includes(c.kind) && !preset)
      throw new ReviewError("此预设模型不可用，请重新选择。");
    if (preset && !preset.vision && image)
      throw new ReviewError(
        "DeepSeek V4 Pro 仅支持文字。图片请选择 DeepSeek Flash 或千问 VL。",
      );
    const url = preset ? new URL(preset.endpoint) : endpoint(c.base, c.kind);
    if (
      (url.protocol === "https:" && !c.key) ||
      typeof c.key !== "string" ||
      !/^[\x21-\x7e]{0,4096}$/.test(c.key)
    )
      throw new ReviewError("请在模型设置中填写 API 密钥，密钥仅在本页有效。");
    const anthropic = c.kind === "anthropic";
    const headers = anthropic
      ? {
          "anthropic-version": "2023-06-01",
          ...(c.key ? { "x-api-key": c.key } : {}),
        }
      : c.key
        ? { authorization: "Bearer " + c.key }
        : {};
    const content = [{ type: "text", text: prompt }];
    const addImage = (image, ext) =>
      content.push(
        anthropic
          ? {
              type: "image",
              source: {
                type: "base64",
                media_type: "image/" + ext,
                data: image,
              },
            }
          : {
              type: "image_url",
              image_url: { url: "data:image/" + ext + ";base64," + image },
            },
      );
    if (original) addImage(original.data, original.ext);
    if (image) addImage(image, ext);
    const answer = await requestJson(
      url,
      {
        model: c.id,
        ...(preset
          ? {
              response_format: { type: "json_object" },
              ...(c.kind === "qwen"
                ? { enable_thinking: false }
                : { thinking: { type: "disabled" } }),
            }
          : {}),
        ...(anthropic
          ? { max_tokens: schema?.properties?.svg ? 6200 : 4096 }
          : {}),
        messages: [
          { role: "user", content: image || anthropic ? content : prompt },
        ],
        stream: false,
      },
      headers,
      signal,
    );
    return anthropic
      ? answer.content
          ?.filter((t) => t.type === "text")
          .map((t) => t.text)
          .join("")
      : answer.choices?.[0]?.message?.content;
  };
}
if (typeof module !== "undefined") module.exports = createCloudClient;
