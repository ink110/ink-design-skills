[![Ink Design Skills · 一张设计稿，两种改法。点击观看 1 分钟操作演示](assets/tour-poster.webp)](https://ink110.github.io/ink-design-skills/demo/)

<p align="center">
  <strong><a href="https://ink110.github.io/ink-design-skills/#new">在线评审 ↗</a></strong>　·　
  <a href="https://ink110.github.io/ink-design-skills/demo/">1 分钟演示</a>　·　
  <a href="#快速开始">快速开始</a>　·　
  <a href="GUIDE.md">使用指南</a>
</p>

# Ink Design Skills

**上传一张设计稿截图，直接在原图上标出体验问题，并生成两版高保真改稿对比。**

解决设计评审靠嘴说、改稿来回返工的痛点——提审前快速自查盲区，用可视化对照直接拍板方案。网页版打开即用，无需安装。

`网页版免安装` · `Mac 应用 / 离线版` · `142 条评审规则` · `千问 / DeepSeek / 自定义视觉模型`

## 快速开始

1. **上传截图**：打开[网页版](https://ink110.github.io/ink-design-skills/#new)，拖入已脱敏截图，写下你最关心的问题。
2. **开始评审**：选千问、DeepSeek 或[自定义视觉模型](GUIDE.md#模型设置)，填入 API Key，点「开始 AI 评审」。
3. **对比改稿**：核对原图标注，点「优化方案」生成 A/B 两版改稿；支持下载 PNG、导出报告并复核原问题。

> 浏览器直连所选模型服务，调用可能计费；密钥仅在当前页使用，刷新前请先保存项目。

## 改稿示例：免费试用 7 天，第 8 天扣多少？

用户点下按钮前，原稿没说清首扣日期与后续月费。红框标出缺漏区域，同时给出两种改法供拍板：

![会员页示例。红框标出原稿缺少价格的区域。A 版在按钮上方补充费用，B 版把费用提到顶部。](assets/tour-comparison.webp)

| 方案 | 改动策略 | 适用场景 |
| --- | --- | --- |
| **A 版 · 精修原版** | 保留会员卡和权益列表，在按钮旁补齐首扣日期与月费 | 结构已定稿，只补关键信息 |
| **B 版 · 重排层级** | 把今天实付、首次扣款与月费提到顶部 | 强化价格透明与转化决策 |

*(以上为模拟会员页示例；用于真实项目时，请核对金额、日期与业务规则。)*

## 没有 API Key？先试内置示例

无需配置密钥，打开任一示例即可体验标注对照与下载，或直接查阅 [142 条评审规则](https://ink110.github.io/ink-design-skills/#rules)。

| 试用场景 | 核心检验点 |
| --- | --- |
| [会员续费](https://ink110.github.io/ink-design-skills/#study-2) | 首扣日期和取消入口放在哪里？ |
| [经营看板](https://ink110.github.io/ink-design-skills/#study-0) | 销售额里扣除了退款吗？ |
| [批量发货](https://ink110.github.io/ink-design-skills/#study-1) | 全选的是当前页，还是全部订单？ |

<details>
<summary><strong>更多使用方式与开发资料</strong></summary>

- [Mac 应用](https://github.com/ink110/ink-design-skills/releases/latest/download/Ink-Design-Skills-macOS-arm64.zip) · 连接本机 Ollama 或 Codex，先查看[运行要求](GUIDE.md#在-mac-上开始)。
- [单文件离线版](https://github.com/ink110/ink-design-skills/releases/latest/download/Ink-Design-Skills-Offline.html) · 断网查看示例，手动标注，保存项目。
- [安装评审 Skill](GUIDE.md#安装评审-skill) · 在 Codex、Claude Code 或 Cursor 中使用同一套规则。
- [交互原型示例](https://ink110.github.io/ink-design-skills/assets/批量发货-优化原型.html) · 在浏览器中试走批量操作流程。

[源码与构建](GUIDE.md#维护) · [视觉设计](DESIGN.md) · [测试记录](TESTING.md) · [第三方许可](THIRD-PARTY.txt) · [版本记录](https://github.com/ink110/ink-design-skills/releases)

</details>
