<h1 align="center">
  <a href="https://www.sucaijun.com/25.html"><img src="https://raw.githubusercontent.com/sys1em/repo-assets/main/Steam_Buff/images/logo.png" width="112" alt="Steam Buff"></a><br>
  Steam Buff
</h1>
<p align="center"><strong>Steam 客户端与网页增强扩展</strong></p>

<p align="center">
  <a href="manifest.json"><img src="https://img.shields.io/badge/Manifest-V3-blue" alt="Manifest V3"></a>
  <a href="https://github.com/SuCaiJun/Steam_Buff/releases/latest"><img src="https://img.shields.io/github/v/release/SuCaiJun/Steam_Buff?label=release" alt="GitHub Release"></a>
  <a href="https://github.com/SuCaiJun/Steam_Buff/releases"><img src="https://img.shields.io/github/downloads/SuCaiJun/Steam_Buff/total?label=extension%20downloads" alt="扩展发布附件下载量"></a>
  <a href="https://github.com/SuCaiJun/extension-installer/releases"><img src="https://img.shields.io/github/downloads/SuCaiJun/extension-installer/total?label=installer%20downloads" alt="安装器发布附件下载量"></a>
  <a href="https://github.com/SuCaiJun/Steam_Buff/stargazers"><img src="https://img.shields.io/github/stars/SuCaiJun/Steam_Buff?style=flat" alt="GitHub Stars"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-GPL--3.0--or--later-blue" alt="GPL-3.0-or-later"></a>
</p>

<p align="center">
  <a href="README.md">简体中文</a> ·
  <a href="docs/README_zh-TW.md">繁體中文</a> ·
  <a href="docs/README_en.md">English</a>
</p>

<p align="center">
  <strong><a href="https://github.com/SuCaiJun/extension-installer/releases/latest">下载官方安装器（Windows x64）</a></strong> ·
  <a href="#安装">安装说明</a><br>
  <a href="https://chromewebstore.google.com/detail/steam-buff/ekaicaobihplkkhhkcpommlnijmkinjm">Chrome 商店</a> ·
  <a href="https://microsoftedge.microsoft.com/addons/detail/pimeldjpjjcnbdkljfimlbandbahpgjn">Edge 商店</a> ·
  <a href="https://www.sucaijun.com/25.html">官网</a> ·
  <a href="https://github.com/SuCaiJun/Steam_Buff/issues">问题反馈</a>
</p>

<p align="center">
  <a href="#快速开始">快速开始</a> ·
  <a href="#功能介绍">功能</a> ·
  <a href="#蒸汽姬">蒸汽姬</a> ·
  <a href="#自动化工作流">自动化</a> ·
  <a href="#设置中心">设置中心</a> ·
  <a href="#隐私与安全">隐私</a>
</p>

<a name="为什么需要-steam-buff"></a>

## 项目简介

Steam Buff 是一款基于 Manifest V3 的开源扩展，适用于 Windows、macOS、Linux、Chromebook 和 Steam Deck 上的 Steam 客户端，也支持 Google Chrome 和 Microsoft Edge。

| 功能模块 | 主要功能 |
| --- | --- |
| 游戏库增强 | 自定义游戏名称、收藏分组、游戏备注、成就翻译 |
| 商店增强 | 搜索联想、游戏资料、历史价格、第三方比价、购买辅助 |
| 社区增强 | 评测筛选、内容翻译 |
| 下载管理 | 批量管理下载任务、下载完成后自动关机 |
| AI 助手 | 自然语言交互、Steam 数据查询、工具调用 |
| 自动化 | 工作流编排、事件触发、定时任务、自定义工具 |
| 数据管理 | 云端同步、WebDAV 备份与恢复 |

<p align="center">
  <a href="https://steam-buff.sucaijun.com/wizard/v2/media/names-edit-poster.png"><img src="https://steam-buff.sucaijun.com/wizard/v2/media/names-edit-poster.png" width="57%" alt="在 Steam 游戏库编辑游戏名称、别名和拼音"></a>
  <a href="https://raw.githubusercontent.com/sys1em/repo-assets/main/Steam_Buff/images/readme/settings-zh-CN.png"><img src="https://raw.githubusercontent.com/sys1em/repo-assets/main/Steam_Buff/images/readme/settings-zh-CN.png" width="39%" alt="设置中心的游戏库命名与搜索选项"></a>
</p>

## 安装

| 安装方式 | 适用平台及文件格式 | 下载入口 |
| --- | --- | --- |
| **Steam Buff 官方安装器** | Windows x64 上的 Steam 客户端、Chrome 和 Edge | [下载 EXE 或 ZIP](https://github.com/SuCaiJun/extension-installer/releases/latest) |
| Chrome Web Store | Google Chrome | [从商店安装](https://chromewebstore.google.com/detail/steam-buff/ekaicaobihplkkhhkcpommlnijmkinjm) |
| Edge Add-ons | Microsoft Edge | [从商店安装](https://microsoftedge.microsoft.com/addons/detail/pimeldjpjjcnbdkljfimlbandbahpgjn) |
| 手动安装 | `*_Release.zip` 包含 CRX 扩展文件，源码包仅供开发使用 | [扩展发布页](https://github.com/SuCaiJun/Steam_Buff/releases/latest) |

### 使用官方安装器

[Steam Buff 官方安装器](https://github.com/SuCaiJun/extension-installer) 支持安装、更新和修复扩展。运行环境为 Windows x64，需连接网络并安装 Microsoft Edge WebView2 运行时。其他安装方式见 [Steam Buff 官网](https://www.sucaijun.com/25.html)。

1. 在[最新版下载页](https://github.com/SuCaiJun/extension-installer/releases/latest)的 **Assets** 中下载文件名以 `-windows-amd64.exe` 结尾的安装器或对应的 ZIP 压缩包。
2. 运行 EXE 文件。使用 ZIP 包时请先解压。选择「Steam 客户端」或「浏览器扩展」，点击「下一步」。如需安装到两种环境，请分别运行向导。

<details>
<summary><strong>Steam 客户端</strong></summary>

- **首次安装**前请退出游戏。点击「开始安装」后，安装器将重启 Steam。在扩展管理页启用 Steam Buff，等待安装器确认启用状态。
- **启用现有扩展**时，若向导显示「前往启用」或「确认启用状态」，可直接操作，无需重新安装或重启 Steam。
- **更新或修复**扩展注册信息需要重启 Steam，请先退出游戏。操作失败且 Steam 未重新启动时，可点击「恢复启动 Steam」。

</details>

<details>
<summary><strong>Chrome 和 Edge</strong></summary>

1. 勾选 Chrome、Edge 或两者，点击「安装所选」。看到「已注册」后，启动或重启所选浏览器。
2. 在 Chrome 的 `chrome://extensions/` 或 Edge 的 `edge://extensions/` 中启用 **Steam Buff**。Edge 若弹出权限提示，点击「打开扩展」。
3. 回到安装器点击「重新检查」，确认状态为「已启用」。

「已注册」表示已写入扩展注册信息。若显示「未载入」，请确认当前浏览器和用户配置文件与安装时选择的一致，再检查扩展管理页。

</details>

<details>
<summary>安装器首页（状态示例）</summary>

![安装器显示 Steam、Chrome 和 Edge 的扩展版本和启用状态示例](https://raw.githubusercontent.com/sys1em/repo-assets/main/Steam_Buff/images/readme/installer-home.png)

</details>

## 快速开始

### 初始配置

首次启用 Steam Buff 时，安装向导提供以下配置项。

- 界面语言
- 素材君账号登录
- Steam 客户端增强功能
- 游戏库名称方案
- 第三方价格数据服务
- AI 服务

账号登录、价格数据和 AI 服务均可跳过，后续可在设置中心配置。部分客户端增强功能需重启 Steam 后生效。

### 打开设置中心

完成初始配置后，点击「开始使用」进入设置中心。

| 运行环境 | 打开方式 |
| --- | --- |
| Steam 客户端 | Steam 菜单 → Steam Buff 设置中心 |
| Chrome / Edge | 浏览器工具栏 → Steam Buff 扩展图标 |

在「搜索设置」中输入关键词，选择搜索结果即可定位到对应设置项。

## 功能介绍

### 游戏搜索与名称管理

「游戏 → 自定义名称」包含游戏库命名、商店与社区命名及名称搜索。商店搜索联想支持中文名、拼音、助记符和别名。商店与社区页面可使用自定义名称、社区名称或 AI 生成的名称。

| 对比项目 | 免费版 | 捐赠版 |
| --- | --- | --- |
| 名称管理方式 | 使用 Steam 自定义排序名称作为显示名称 | 独立设置显示名称，保留原有排序名称 |
| 数据存储 | Steam 云端 | 素材君云端 |
| 数据同步 | Steam 云同步 | 素材君账号同步 |
| 占用 Steam 排序名称 | 是 | 否 |
| 账号要求 | 无需登录素材君账号 | 需登录素材君账号并具备对应权益 |

免费版启用「优化 Steam 原名搜索」后，仍可通过原名查找已改名的游戏。商店自定义名称、搜索联想等功能所需的账号权益标注在对应设置项旁。

### 游戏资料与价格

- **游戏资料**包括评分、在线人数、通关时长和相关链接。收藏分组标签及游戏备注可在同一页面启用。
- **价格与活动**提供历史价格、第三方比价、愿望单价格卡片及促销活动信息。价格及折扣日期预测仅供参考。
- **价格监控**位于「我的数据」，用于管理已添加的监控项目。

使用 IsThereAnyDeal（ITAD）数据需在「工具与服务 → 第三方服务」配置 API Key。

![商店详情页的历史价格图表，可对比不同地区的折扣记录](https://steam-buff.sucaijun.com/wizard/v2/media/price-history-thumb.png)

### 购买、评测与下载

| 设置入口 | 功能说明 |
| --- | --- |
| 购买与钱包 → 入手前检查 | 检查配音语言、家庭共享支持情况和第三方服务要求 |
| 购买与钱包 → 家庭组已有游戏 | 在商店、愿望单和购物车标记家庭组已拥有的游戏 |
| 购买与钱包 → 购物车与 DLC | 勾选商品结算，暂存并恢复未结算商品，批量选购 DLC 和领取免费 DLC |
| 购买与钱包 → 钱包与消费 | 自定义充值金额，按类别查看消费记录 |
| 评论过滤 | 按关键词、正则表达式、游戏时长、个人资料状态和评测篇数筛选评测 |
| 下载管理 | 批量开始、暂停或移除下载任务，设置下载完成后关机 |

在「游戏 → 下载管理」中启用「下载完成后关机」，该选项将显示在 Steam 下载菜单中。勾选后，本机下载队列完成时将开始 60 秒关机倒计时，期间可取消关机。

### 翻译与成就

「工具与服务 → 翻译」提供整页翻译、划词翻译、Steam 客户端新闻弹窗翻译及成就翻译，支持配置翻译服务和 AI 提示词。

成就译文支持手动编辑，也可通过微软翻译或 AI 翻译生成草稿。核对原文与译文后，点击「保存选中」使译文生效。

<details>
<summary>成就翻译（示例游戏）</summary>

![成就翻译窗口，左侧为原文，右侧为可编辑的中文译文](https://raw.githubusercontent.com/sys1em/repo-assets/main/Steam_Buff/images/readme/achievements.png)

</details>

<a name="蒸汽姬"></a>

## 蒸汽姬 · AI 助手

蒸汽姬是 Steam Buff 内置的 AI 助手。接入 AI 模型服务后，可通过自然语言查询 Steam 数据、管理游戏库及调用扩展工具。

### 主要功能

- 搜索 Steam 商店，查询游戏资料、新闻、评测及在线人数
- 查询游戏库、家庭库、好友、个人资料和徽章
- 管理游戏名称、收藏分组及成就翻译
- 查询历史价格和折扣信息
- 管理愿望单、购物车及扩展设置
- 调用内置或自定义 AI 工具，使用自定义提示词

### 服务配置与授权

在「工具与服务 → AI 服务」填写服务地址、模型和 API Key，测试连接并启用「AI 模块」。客户端和网页的对话入口可分别启用。客户端入口位于游戏库主页、收藏、下载及游戏详情页右下角，网页入口位于 Steam 商店和社区。

可用工具见「工具与服务 → 自动化 → AI 工具」。使用权限取决于运行环境、登录状态及服务配置。涉及授权时，蒸汽姬会显示操作对象、参数及影响，经用户确认后执行。

<details>
<summary>对话示例</summary>

| 功能类型 | 对话示例 |
| --- | --- |
| 游戏库查询 | 列出游戏库中名称包含 Portal 的游戏。 |
| 游戏资料查询 | 查询《传送门 2》的在线人数和最近一次更新内容。 |
| 价格查询 | 对比《传送门 2》的当前售价与历史最低价。 |
| 收藏分组 | 将《传送门 2》添加到「双人合作」收藏分组。 |
| 成就翻译 | 将这款游戏的成就翻译成中文，跳过已有译文的条目。 |

**商店搜索与在线人数查询（模拟数据）**

![蒸汽姬对话中展开的商店搜索、在线人数工具及示例回答](https://raw.githubusercontent.com/sys1em/repo-assets/main/Steam_Buff/images/readme/ai-chat.png)

</details>

## 自动化工作流

Steam Buff 内置可视化工作流编辑器，支持指令编排、条件判断、循环、事件触发和定时执行。

「工具与服务 → 自动化」集中管理工作流、提示词、AI 工具、自定义库、触发器和域名授权。任务执行结果及失败原因可在「运行记录」中查看。

### 内置自动化任务

| 任务名称 | 触发条件 | 默认状态 |
| --- | --- | --- |
| 游戏入库时处理游戏名称 | 游戏加入游戏库 | 已关闭 |
| 游戏入库时处理收藏分组 | 游戏加入游戏库 | 已关闭 |
| 安装完成后翻译成就 | 游戏安装完成 | 已关闭 |
| 每天维护家庭库 | 每日 09:00（本机时间） | 已关闭 |

配置所需服务并核对工作流参数后，在「触发器」中手动启用对应任务。「安装完成后翻译成就」调用「游戏的成就翻译」工作流，需预先配置 AI 服务。

导入第三方工作流前，请检查其数据读写范围、外部请求及域名授权。

<details>
<summary>工作流编辑器与触发器</summary>

![将游戏添加到收藏分组的工作流编辑器](https://raw.githubusercontent.com/sys1em/repo-assets/main/Steam_Buff/images/readme/workflow-zh-CN.png)

![触发器页面，四个内置任务均未启用](https://raw.githubusercontent.com/sys1em/repo-assets/main/Steam_Buff/images/readme/triggers-zh-CN.png)

</details>

## 设置中心

| 分类 | 页面 |
| --- | --- |
| 常用 | 常规、账号 |
| 游戏 | 自定义名称、游戏资料、价格与活动、购买与钱包、评论过滤、下载管理 |
| 工具与服务 | 翻译、AI 服务、自动化、第三方服务 |
| 我的数据 | 云端自定义名称、成就翻译、AI 聊天记录、游戏备注、价格监控 |
| 数据与支持 | 同步与备份、关于 |

部分设置修改后自动生效。配置服务凭据时，请按界面提示测试连接并保存。

### 数据同步与备份

「数据与支持 → 同步与备份」支持 Steam Buff 云端和自建 WebDAV 服务器，可下载加密备份文件或从备份恢复设置。使用 WebDAV 时需填写 HTTPS 文件夹地址和登录凭据，测试连接后保存。

## 隐私与安全

Steam Buff 不会在后台主动采集浏览历史，不包含广告埋点，也不会将 Steam 账号密码上传至项目服务。扩展在本地按需保存设置、登录令牌和账号权益状态。

| 使用场景 | 数据去向与用途 |
| --- | --- |
| 搜索、游戏资料与价格 | 根据已启用的功能向 Steam、Steam Buff、ITAD、SteamPY 等服务查询游戏名称、资料或价格 |
| 翻译与 AI 对话 | 待翻译文本会发送至所选翻译服务。使用 AI 时，模型服务可能收到对话上下文及工具返回的游戏、账号等数据 |
| 自动化 | 手动运行的工作流和已启用的触发器根据任务配置及授权访问外部站点。定时任务可在聊天窗口关闭时运行 |
| 登录、同步与备份 | 素材君服务负责登录与权益验证。独立名称同步至绑定账号，设置备份发送至所选云端或 WebDAV 服务器 |
| 更新检查 | 打开设置中心时，扩展可能自动向 Steam Buff 更新服务查询版本及更新日志 |

请妥善保管 API Key、账号凭据和备份文件。反馈问题时请先遮挡个人信息、令牌及密钥。

## 常见问题

**需要登录或配置 AI 才能使用吗？**

基础功能无需登录素材君账号或配置 AI。使用素材君云端服务或账号权益时需登录。AI 对话及调用 AI 的工作流需配置模型服务。

**安装器提示已注册，为什么看不到扩展？**

先启动或重启所选浏览器，在对应用户配置的扩展管理页确认扩展已载入并启用，再回到安装器点击「重新检查」。Steam 客户端首次安装后也要在扩展管理页确认启用。

**旧版的库存、市场和交易报价增强还能恢复吗？**

当前版本已移除这些模块。导入旧版设置备份时不会恢复对应分区或加载相关代码。

## 开发与贡献

欢迎[报告问题](https://github.com/SuCaiJun/Steam_Buff/issues)或提交 Pull Request。请说明扩展版本、Steam 或浏览器版本、复现步骤和预期结果。安装器问题请前往[安装器仓库](https://github.com/SuCaiJun/extension-installer/issues)。

<details>
<summary>本地加载、项目结构和开发入口</summary>

1. 克隆[扩展仓库](https://github.com/SuCaiJun/Steam_Buff)，在 Chrome 或 Edge 的扩展管理页打开开发者模式，加载包含 [manifest.json](manifest.json) 的目录。
2. 修改后重新加载扩展，并刷新目标页面。商店、社区和 Steam 客户端内置页面运行环境不同，分别验证受影响的入口。
3. 提交变更时附上验证步骤。涉及界面的改动请提供已遮挡敏感信息的截图。

| 位置 | 职责 |
| --- | --- |
| [extension](extension/) · [shared](shared/) | Manifest V3 后台、内容脚本和共享服务 |
| [store](store/) · [community](community/) · [help](help/) · [steam](steam/) | Steam 商店、社区、客服和客户端内置页面 |
| [onboarding](onboarding/) · [settings](settings/) | 初始引导和设置中心 |
| [ai](ai/) · [translate](translate/) · [presets/automation](presets/automation/) · [permissions](permissions/) | AI 对话、翻译、自动化预设和权限页面 |
| [_locales](_locales/) · [vendor](vendor/) | 多语言资源和第三方组件 |

新增功能时，先查看[功能目录](settings/catalog.js)及[设置导航](settings/menu/navigation.js)。商店功能还需核对[注册入口](store/features/features.js)和[后台加载清单](extension/background.js)。

</details>

## 致谢

Steam Buff 在开发过程中参考或使用了以下开源项目。

- [Augmented Steam](https://github.com/IsThereAnyDeal/AugmentedSteam) - Steam 增强功能的先驱项目
- [SteamDB Extension](https://github.com/SteamDatabase/BrowserExtension) - Steam 数据库扩展
- [pinyin-pro](https://github.com/zh-lx/pinyin-pro) - 拼音转换库
- [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) - 二维码生成库
- [xnx3 translate.js](https://github.com/xnx3/translate) - 翻译运行库
- [fflate](https://github.com/101arrowz/fflate) - 压缩与解压库
- [Steam History Classifier](https://keylol.com/t1035599-1-1) - 消费历史分类器脚本
- [SubscriptionInfo](https://github.com/alike03/SubscriptionInfo) · [SheetJS CE](vendor/sheetjs/LICENSE) · [markdown-it](vendor/markdown-it/LICENSE) · [CodeMirror](vendor/codemirror/LICENSES.txt) · [htmlparser2](vendor/htmlparser2/LICENSE) · [Tabler Icons](https://github.com/tabler/tabler-icons)

历史版本曾包含 [Steam Economy Enhancer](https://github.com/Nuklon/Steam-Economy-Enhancer) 的社区经济增强代码。该运行时已移除，当前版本不分发或启用这部分功能。保留来源和许可证记录仅用于历史授权追溯。

随包组件的许可文件保存在 [vendor](vendor/) 和 [Tabler Icons 许可文件](images/tabler/LICENSE) 中。开发工作区另存有历史授权记录 `docs/third-party-licenses/`，该目录不随公开扩展仓库分发。

感谢所有为 Steam Buff 贡献代码、维护游戏中文名称数据、提供反馈及支持项目发展的用户。

## 免责声明

- Steam Buff 是独立的第三方项目，与 Valve Corporation、Steam、SteamDB、Augmented Steam 或其他提及的第三方服务无关联
- 本项目按"现状"提供，不保证功能持续可用或数据准确性
- Steam 页面结构更新、第三方 API 变更或服务不可用可能导致部分功能失效
- 使用本扩展产生的任何风险由使用者自行承担
- 请遵守 Steam 用户协议和所在地区法律法规

## 开源协议

本项目采用 [**GPL-3.0-or-later**](LICENSE) 协议发布。

项目中包含或参考了 Augmented Steam 等 GPL-3.0-or-later 项目的实现和资源，整体分发遵守 GPL-3.0-or-later 的相同许可证要求。第三方组件仍保留各自原始许可证，随包本地库详见 `vendor/` 下的许可证文件。
