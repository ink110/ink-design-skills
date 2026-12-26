# Ink Design Skills

从一张设计稿出发，在原图上看体验问题和修改建议，对比两版高保真改稿，再用交互原型验证操作流程。

**[打开网页版](https://ink110.github.io/ink-design-skills/)**　·　**[评审自己的设计稿](https://ink110.github.io/ink-design-skills/#new)**　·　**[下载 Mac 版](https://github.com/ink110/ink-design-skills/releases/latest/download/Ink-Design-Skills-macOS-arm64.zip)**　·　[单文件离线版](https://github.com/ink110/ink-design-skills/releases/latest/download/Ink-Design-Skills-Offline.html)　·　[安装评审 Skill](https://github.com/ink110/ink-design-skills/releases/latest/download/ink-design-review.zip)　·　[版本记录](https://github.com/ink110/ink-design-skills/releases)

![Ink Design Skills 评审工作台](assets/compose.png)

## 直接在网页评审

1. 打开[评审工作台](https://ink110.github.io/ink-design-skills/#new)，拖入、粘贴或选择一张已脱敏的设计稿。选图只会在本页预览。
2. 选择 **通义千问** 或 **DeepSeek**，填入自己的 API Key。默认使用[百炼北京地域](https://help.aliyun.com/zh/model-studio/get-api-key)的千问 VL，也可用 [DeepSeek Flash](https://api-docs.deepseek.com/zh-cn/guides/vision/)。其他视觉模型请点「自定义」。
3. 点 **开始 AI 评审** 查看原图标注与建议。点 **优化方案 → 生成两版高保真稿**，对照精修原版和重排层级两种方案，分别下载 PNG。只想改图可在上传后点 **直接改稿**。

无需安装应用、复制指令或手动导入模型输出。每次评审和每版改稿都会向服务商发起请求，可能产生费用。B 版失败时可以只补生成 B。关闭或刷新页面前请保存项目。

**密钥和资料**　浏览器直接请求所选服务，GitHub Pages 提供页面文件。应用不把密钥写入浏览器存储或项目，刷新后需要重填。请在可信设备上使用限额或临时密钥，避免在共享设备输入长期密钥。服务商按自身条款处理发送的资料。

**自定义接口**　支持 OpenAI 兼容 Chat Completions 和 Anthropic Messages。须使用可信的 HTTPS 域名，服务需允许来自 `https://ink110.github.io` 的[浏览器跨域请求](https://developer.mozilla.org/zh-CN/docs/Web/HTTP/Guides/CORS)。请使用最终 API 地址，网页不会跟随接口重定向或转发给其他模型。

## 先试一个案例

打开 [会员试用与续费](https://ink110.github.io/ink-design-skills/#study-2)，点「A / B 并排」。看看两版分别把首扣日期、费用和退出入口放在了哪里。切到「滑动对照」可以和原稿比较，选中任一方案即可下载 PNG。

| 使用方式 | 可以做什么 | 需要什么 |
| --- | --- | --- |
| [网页版](https://ink110.github.io/ink-design-skills/) | 上传评审、生成两版高保真稿、复核、查看 142 条规则和三个内置案例 | 浏览器和模型 API Key，体验示例无需密钥 |
| [Mac 应用](https://github.com/ink110/ink-design-skills/releases/latest/download/Ink-Design-Skills-macOS-arm64.zip) | 上传截图，直接调用模型评审、改稿、复核 | Apple 芯片、macOS 14 或更新版本、Node.js 和可用模型 |
| [离线 HTML](https://github.com/ink110/ink-design-skills/releases/latest/download/Ink-Design-Skills-Offline.html) | 断网查看示例、手动评审、保存项目 | 下载后用浏览器打开 |
| [评审 Skill](https://github.com/ink110/ink-design-skills/releases/latest/download/ink-design-review.zip) | 在已有的 AI 项目中使用同一套评审规则 | 支持 Agent Skills 的客户端 |

内置案例均为模拟界面。本机 Ollama、Codex 和回环地址接口可通过 Mac 版或下方源码服务使用。

## 在 Mac 上开始

解压安装包，将 **Ink Design Skills.app** 移到「应用程序」并双击。应用会在本机启动工作台。安装包使用本地临时签名，未做 Apple 公证。也可以直接从源码启动。

```sh
git clone https://github.com/ink110/ink-design-skills.git
cd ink-design-skills
node review-server.js
```

启动后打开 [本机工作台](http://127.0.0.1:4871/)。源码运行建议使用 Node.js 22 或更新版本，无需安装 npm 依赖。

## 直接在工作台里评审

点「体验示例」查看电商经营看板。首页大图的放大镜会响应鼠标，点击或用键盘打开即可查看一条示例问题。下方「评审案例」可切换评审标注、改稿对照、交互原型和高保真稿，再点任一封面。三份示例都可以直接体验，不需要密钥。

要用自己的设计稿，点「开始评审」，也可以直接在首页拖入或粘贴截图。Mac 版菜单栏的「新建 AI 评审」会直接打开[新建页](http://127.0.0.1:4871/#new)。当前标签页中的草稿可通过「继续草稿」找回，关闭或刷新前请先导出项目。

1. 在左侧画布拖入或粘贴一张设计稿。点击图片可查看大图。项目名称自动填写，也可以补充用户任务、业务限制和评审重点。
2. 在右侧确认 **评审模型** 和发送对象，点 **开始 AI 评审**，也可以按 ⌘ + Enter。评审完成后，画面标注、证据、风险等级、修改建议与验收标准会直接出现。只看稿时点「仅预览」。
3. 点击标注核对建议。移动鼠标可查看对应的问题。双击画布放大或还原，放大后按住鼠标拖动查看其他位置。没有明确图上位置的发现只出现在列表中。重新评审成功后，点击项目标题可查看上一版报告。离开前可在「导出报告」中保存项目或 Markdown。
4. 有评审发现后点 **优化方案**，查看生成设置并按需填写改稿要求，点 **生成两版高保真稿**。选中一版后可直接点「用方案 A 复核」或「用方案 B 复核」。确认前不会发起复核。
5. 改完后，在发现列表底部点 **验证改稿**，选择同一任务的新版图片，点 **开始复核**。比较位置和面积时可勾选 **双图对照**，让支持多图的模型同时查看两版。按问题查看原图、新图、判断依据和下一步。点击图像可以放大。相同像素尺寸的稿件支持在复核报告中切换「并排查看」和「滑动对照」，也可以用方向键移动分隔线。滑动对照只在浏览器中显示，不会额外发送原图。若你不同意 AI 的结论，可点「补充我的判断」保留人工结论与证据，导出时两者都保留。模型只对可见证据做判断，“已改善”不会自动勾选处理进度。

![工作台使用示例](assets/review.png)

Mac 应用需要 Apple 芯片 Mac、macOS 14 或更新版本、本机 Node.js 或 ChatGPT 桌面版提供的 Node.js，以及下面任选一种模型。内置 142 条评审规则，换模型时规则和输出格式保持一致，无需另装 Skill。请在菜单栏图标中选择「退出 Ink Design Skills」来停止本机服务。

## 选适合的评审场景

打开[规则库](https://ink110.github.io/ink-design-skills/#rules)，可以搜索「门店」「皇冠」「连签」「默认值」或规则编号。每条新增规则有检查方法、验证任务、判断边界和案例启发。可在卡片与列表之间切换。选择一个场景后，点「用此场景评审」将草稿的专题范围切换为该场景。点击「用此专题评审」会把所选专题加入当前草稿。

- 工作台提供 B 端工作台、C 端体验、表单与流程、运营活动、品牌与海报、设计心理、数据与研究、组件与动效 8 种组合，也可用「全部专题」多选。
- 一次聚焦一个任务。自动模式从 142 条中按项目名、任务文字和主题关键词选择最多 36 条候选，选图前后均不预先调用模型。只有图片时建议手选场景。指定的专题共计不超过 36 条时全部送入模型，更多时每组先保留一条再按相关性补充。
- 候选范围表示提交给模型的参考。报告按独立根因收敛，最多保留 30 条发现，证据不足也可为零。点问题下方的规则编号，能核对适用范围和案例。

![品牌与海报规则](assets/library.png)

## 从上传原稿生成两版设计

先看三组内置示例 · [经营看板](https://ink110.github.io/ink-design-skills/#study-0)　[会员试用](https://ink110.github.io/ink-design-skills/#study-2)　[批量发货](https://ink110.github.io/ink-design-skills/#study-1)。示例中的 A、B 是随包绘制的演示图，打开、对照或下载都不会调用模型。

![会员页两版高保真示例并排对照](assets/sheets.png)

- 只想改图时，上传图片后点画布下方的 **直接改稿**。已有评审发现时，点报告底部的「优化方案」可带上评审建议。纯文字项目可使用交互原型。上传稿从原图开始，生成前仅显示两种方向的图示。
- **A 精修原版** 着重保留品牌和布局，修正已发现的问题。**B 重排层级** 用同一原稿重做构图与视觉重点。在「生成设置」里可以补充颜色、排版或须保留的内容。还可以单独指定 B 版突出主任务、增加留白、探索深色模式或强化品牌。两版各发一次请求，包含同一原稿、任务、改稿要求及前 7 项发现的修改和验收要点。请先脱敏，留意按钮上方的接收方和可能产生的费用。
- **视觉模型重绘** 使用能看图片的模型，包括本机 Ollama、千问 VL、DeepSeek Flash 或已配置的视觉模型。模型自由绘制静态矢量图，浏览器检查元素、执行有限的排版修正，再转成双倍绘图尺寸的 PNG。大图会先折算绘图尺寸。复杂页面用本机模型可能需数分钟。若模型不支持图片、画面不完整或出现不允许的元素，会提示重试。
- **千问图像编辑** 可直接使用百炼北京地域的 [Qwen Image 2.0 或 Pro](https://help.aliyun.com/zh/model-studio/qwen-image-edit-api)，适合含照片、材质或复杂插画的稿件。原图不超过 10 MB，使用当前页面的百炼密钥或在方案页单独填写。若网页收到图片地址但无法跨域读取，可点「打开本版原图并另存」及时保存。该临时链接仅在当前窗口显示，请勿分享。生成可能计费，关闭窗口或停止等待后，服务端已接收的请求仍可能计费。
- 第一版完成即可查看。若另一版失败可单独补生成。可按方向重绘或在当前窗口撤回上次生成。切换「原稿」「滑动对照」「A / B 并排」，用 +/- 放大缩小，点百分比恢复适应画布。点「下载 A 稿」或「下载 B 稿」保存选中的 PNG。要保留两版与评审记录，请在报告页通过「导出报告 → 保存工作台项目」保存。
- 生成结果是静态视觉提案，不含可编辑的 Figma 图层。模型可能误读文字、几何位置、价格、时间或业务状态，也可能把测试数据画成真实值。请逐项核对。使用视觉模型重绘时，工作台从绘制的文字里提取部分金额、比例和时间，提示两版写法的差异。它不能判断原数据是否属实，直接编辑图片时也不识别这些数值。选择「用方案 A 复核」或「用方案 B 复核」后可确认接收方、是否双图对照，再开始复核。原文件始终保留。

![看板高保真改稿示例](assets/dashboard.png)

## 用交互原型验证任务流程

打开[批量发货示例原型](https://ink110.github.io/ink-design-skills/assets/批量发货-优化原型.html)，切换两版，尝试选择异常单、全选、返回修改与模拟确认。

1. 在有发现的报告下方点 **优化方案**，选择顶部的 **交互原型**。这里先用本地模板生成草图，打开时不会发送稿件。A 沿用主要任务路径，B 调整操作顺序或信息布局。右侧可切换原发现，查看修改建议和验收动作。
2. 确认当前模型和发送范围后，点 **AI 生成两版**。这会另发一次请求，包含原稿（如有）、任务和评审发现，可能消耗模型额度。返回的两版会替换当前草图，可点撤回。失败保留原方案。
3. 支持列表与管理、分析看板、表单流程、方案选择、活动与品牌、详情与对比六种交互结构。每版用三项示例演示主路径。可查看原稿、切换结构或分别编辑两版文案。切换结构会用本地示例重新起稿。
4. **导出原型** 生成可离线打开的 HTML，含两版、评审建议和验收任务。导出不含密钥和原图，仍可能有原稿中的文字，请检查隐私后分享。要保存可继续编辑的方案，关闭原型后到「导出报告」保存项目。
5. 原型用于验证信息与流程，并不修改原始设计文件。状态、价格、业务条件、部分文案可能来自示例或模型推断，需回到业务方确认。为避免误操作，提交、扣款、推广和导出报表等业务动作只演示反馈。

![两版交互原型](assets/studio.png)

### 在同一个工作台换模型

在「新建评审」的 **评审模型** 里选，或在报告页点「AI 评审」旁的模型名称。网页版默认使用千问 VL。Mac 版优先恢复上次选择，初次新建时，若检测到支持图片的本机千问会优先选用，否则预选通义千问云端服务。切换后，当前报告仍显示原模型。重新评审成功后，旧报告可在项目列表查看。

两家云服务都可以直接选用。网页版可在模型下方填写 API Key 后直接评审。也可点「填写密钥」，输入相应平台的 API Key 后点「使用此密钥」。地址和模型 ID 已填好。账号需要相应服务的调用权限，可能产生费用。请勿把密钥填入任务说明。

| 入口 | 可用材料 | 如何连接 |
| --- | --- | --- |
| 通义千问 · Qwen3 VL Plus | 单图、双图、文字 | 使用[百炼北京地域](https://help.aliyun.com/zh/model-studio/base-url)的 API Key，见[千问 VL 说明](https://help.aliyun.com/zh/model-studio/qwen3-vl-plus) |
| DeepSeek · Flash | 单图、双图、文字 | 使用 DeepSeek 开放平台 API Key，见[图像理解说明](https://api-docs.deepseek.com/zh-cn/guides/vision/) |
| DeepSeek · V4 Pro | 文字 | 选 DeepSeek 后在下拉框切换，与 Flash 共用平台密钥。图片会在提交前拦截，见[型号能力](https://api-docs.deepseek.com/zh-cn/quick_start/pricing/) |

- **本机 Ollama**　启动 Ollama，点击「刷新本机」，从已安装模型中选择一个支持图片的模型。工作台连接本机 11434 端口，不自动下载模型。未提供能力信息的版本可能需要实际试评才能确认是否支持图片。
- **Codex**　从下拉框切换。使用已在这台 Mac 登录的 Codex CLI，通过网络处理。
- **其他服务**　点「自定义」，选择 OpenAI 兼容的 Chat Completions 或 Anthropic Messages，填写可信服务商提供的 API 地址、模型 ID、密钥，点「保存并选用」。需支持相应协议和 JSON 回复。设计稿需要视觉能力，文字材料可使用纯文本模型。可添加多个模型。网页版只连接 HTTPS 域名。Mac 版支持 IPv4，也支持本机兼容接口，如 `http://127.0.0.1:1234/v1`。自建服务会如何转发请求由该服务决定。

### 资料如何处理

网页版无需启动本机服务。Mac 版只监听本机，启动或刷新模型列表时只查询本机模型名称与能力。选图先留在当前页。发起评审时，工作台把本次稿件、项目名、任务与规则交给所选模型。复核默认只发改稿、任务、项目名、原发现文字与相关规则。只有勾选「双图对照」才会把原图一并发给当前模型。发现较多时会分批复核。选择联网服务前，请先遮盖姓名、门牌、合同、付款资料等敏感信息。服务条款与费用由服务商决定。取消可停止等待，无法撤回已提交的内容。失败不会自动转交其他模型。

网页版的自定义配置仅本页有效。Mac 版会在本机浏览器记住模型 ID、接口地址和上次选择。密钥仅在本页内存中使用，刷新后需重填，项目文件与报告不会携带连接配置或密钥。切勿把密钥写进地址、模型名称或任务。Codex 的临时图片随请求清理。请在关闭页面前保存项目，两张图与复核记录可一起恢复。Markdown 导出不含图片。模型对图中文字、位置和业务含义的判断都可能出错，无法确认的标注可以手动定位。建议先读「评审结论与验证计划」下的页面结构，再回原图核对。

单文件 [Ink Design Skills.html](https://github.com/ink110/ink-design-skills/releases/latest/download/Ink-Design-Skills-Offline.html) 仍可使用，属于手动离线版。旧页面中的图片只保留在原标签页。迁移时可直接重新选择原图，或先在旧页面保存项目，再将项目文件拖入 AI 版。

## 先看 AI 怎么评

新建页下方「从示例开始」可以切换原稿、优化稿和拖动对照。选「查看 AI 试评」可读两份用 Skill 独立试评得到的报告，使用的都是模拟材料。打开的是已生成的结果。

- **仓库交班与临时改址**　原图里有 5 条订单，页脚写着共 128 条。试评区分了看得见的全选歧义和需要验证的旧面单风险。跨步骤风险没有被硬贴在某个像素上。
- **按钮改色让转化提高了 33%？**　上月自然流量的转化率为 12%，本月大促广告流量为 16%。能算出相差 4 个百分点，仍需排除人群与促销差异。点「评审结论与验证计划」查看下一步怎么测。

## 离线版手动评审

1. 点「新建评审」。选择、拖入或粘贴一张 PNG、JPEG 或 WebP 设计稿，也可以只填文字。每个项目支持一张图，最多 12 MB、4000 万像素。
2. 写明谁来做、做到哪一步算成功、什么后果不能接受。选择评审场景或专题，不选则按项目名和任务匹配。
3. **用 AI 评审**时，点「AI 评审指令」复制完整指令，检查脱敏后，连同原图交给你使用的 AI。将返回的 JSON 粘贴到「导入结果」，检查预览再确认。替换会重置处理进度，可以先备份。**手动评审**直接点「添加发现」，无需模型。
4. 点标注或标题联动查看事实、影响、依据和验收标准。点定位图标可修正坐标。← 和 → 切换问题，放置时用方向键微调，按住 Shift 加快，回车确认，Esc 取消。标记已处理代表个人处理进度，仍需在产品上实际验证。
5. 「导出报告」可以复制文字、下载 Markdown 或保存含原图的项目文件。**关闭或刷新前请保存项目**。下次从「新建评审 → 打开已有项目」选择 .ink.json 文件即可继续。文字报告与项目文件可能含有私人内容，分享前请复查。

离线版不调用模型、不上传材料、不写入浏览器持久存储。交给其他 AI 服务的内容会由所选服务处理。静态设计稿不足以证明运行时行为。报告中的坐标可能需要手动校正。内置原稿和优化稿是示意界面，不连接真实订单、支付或统计系统。

## 安装可选的 Skill

点击「安装 Skill」，下载 [ink-design-review.zip](https://github.com/ink110/ink-design-skills/releases/latest/download/ink-design-review.zip)，复制给 Codex 的安装说明，连同压缩包发给目标项目中的 Codex。也可手动解压，保留整个文件夹。

| 项目环境 | 解压后入口 |
| --- | --- |
| [Codex](https://developers.openai.com/codex/skills/) | `.agents/skills/ink-design-review/SKILL.md` |
| [Claude Code](https://code.claude.com/docs/en/skills) | `.claude/skills/ink-design-review/SKILL.md` |
| [Cursor](https://cursor.com/docs/context/skills) | `.cursor/skills/ink-design-review/SKILL.md` |

在能读取该技能的新会话中附上脱敏材料，试试下面的指令。

> 用 $ink-design-review 评审这张订单列表。仓库每天分两班出库，客服可能临时改地址。哪些风险可以从图上确认，哪些需要实测？请返回可导入 Ink Design Skills 的 JSON。

只需要阅读建议时，去掉最后一句即可。Skill 也支持评审文字需求、原型和改版证据。安装包不包含大模型。

## 维护

- 界面参考 [Penpot 的工作区与批注](https://help.penpot.app/user-guide/designing/workspace-basics/)、[tldraw 的画布工具分区](https://tldraw.dev/sdk-features/ui-components) 和 [shadcn/ui 的侧栏](https://ui.shadcn.com/docs/components/aria/sidebar)。图标来自 [Lucide](https://github.com/lucide-icons/lucide) 与 [Lobe Icons](https://github.com/lobehub/lobe-icons)，许可证见 [THIRD-PARTY.txt](THIRD-PARTY.txt)。
- `models.js` 集中管理云端预设，`providers.js` 处理多模型请求，`review-server.js` 统一校验输入、输出和改稿匹配。参考 [Ollama 图片输入](https://docs.ollama.com/capabilities/vision)、[结构化输出](https://docs.ollama.com/capabilities/structured-outputs)及 [Anthropic 视觉输入](https://platform.claude.com/docs/en/build-with-claude/vision)。
- `rules.js` 提供 20 组规则与判断边界。新增规则在 `scripts/knowledge.txt` 维护，打包 Skill 时自动编译，`engine.js` 维护 AI 指令、报告校验与 Markdown 导出。工作台和技能共用同一套规则。
- `examples/` 保存两份模拟材料的真实试评结果。运行 `node scripts/pack.js` 同步参考卡并打包技能，然后运行 `node scripts/offline.js` 生成离线版。构建需要 Node.js 与 zip。
- `index.html` 是开发入口。修改后请按 [测试记录](TESTING.md) 复测。开发时运行 `node review-server.js`，打开本机工作台。运行 `bash scripts/build-mac.sh` 同步并签名 Mac 应用。请参考 [Codex 非交互模式](https://developers.openai.com/codex/noninteractive/) 和 [命令行参数](https://developers.openai.com/codex/cli/reference/)。

视觉参考、素材记录、不同屏幕的排版与验证方法见[视觉设计说明](DESIGN.md)。
