<h1 align="center">
  <a href="https://www.sucaijun.com/25.html"><img src="https://raw.githubusercontent.com/sys1em/repo-assets/main/Steam_Buff/images/logo.png" width="112" alt="Steam Buff"></a><br>
  Steam Buff
</h1>
<p align="center"><strong>Steam 用戶端與網頁增強擴充功能</strong></p>

<p align="center">
  <a href="../manifest.json"><img src="https://img.shields.io/badge/Manifest-V3-blue" alt="Manifest V3"></a>
  <a href="https://github.com/SuCaiJun/Steam_Buff/releases/latest"><img src="https://img.shields.io/github/v/release/SuCaiJun/Steam_Buff?label=release" alt="GitHub Release"></a>
  <a href="https://github.com/SuCaiJun/Steam_Buff/releases"><img src="https://img.shields.io/github/downloads/SuCaiJun/Steam_Buff/total?label=extension%20downloads" alt="擴充功能發行附件下載次數"></a>
  <a href="https://github.com/SuCaiJun/extension-installer/releases"><img src="https://img.shields.io/github/downloads/SuCaiJun/extension-installer/total?label=installer%20downloads" alt="安裝程式發行附件下載次數"></a>
  <a href="https://github.com/SuCaiJun/Steam_Buff/stargazers"><img src="https://img.shields.io/github/stars/SuCaiJun/Steam_Buff?style=flat" alt="GitHub Stars"></a>
  <a href="../LICENSE"><img src="https://img.shields.io/badge/license-GPL--3.0--or--later-blue" alt="GPL-3.0-or-later"></a>
</p>

<p align="center">
  <a href="../README.md">简体中文</a> ·
  <a href="README_zh-TW.md">繁體中文</a> ·
  <a href="README_en.md">English</a>
</p>

<p align="center">
  <strong><a href="https://github.com/SuCaiJun/extension-installer/releases/latest">下載官方安裝程式（Windows x64）</a></strong> ·
  <a href="#安裝">安裝說明</a><br>
  <a href="https://chromewebstore.google.com/detail/steam-buff/ekaicaobihplkkhhkcpommlnijmkinjm">Chrome 商店</a> ·
  <a href="https://microsoftedge.microsoft.com/addons/detail/pimeldjpjjcnbdkljfimlbandbahpgjn">Edge 商店</a> ·
  <a href="https://www.sucaijun.com/25.html">官網</a> ·
  <a href="https://github.com/SuCaiJun/Steam_Buff/issues">回報問題</a>
</p>

<p align="center">
  <a href="#快速開始">快速開始</a> ·
  <a href="#功能介紹">功能</a> ·
  <a href="#蒸汽姬">蒸汽姬</a> ·
  <a href="#自動化工作流">自動化</a> ·
  <a href="#設定中心">設定中心</a> ·
  <a href="#隱私與安全">隱私</a>
</p>

<a name="為什麼需要-steam-buff"></a>

## 專案簡介

Steam Buff 是一款採用 Manifest V3 的開源擴充功能，適用於 Windows、macOS、Linux、Chromebook 和 Steam Deck 上的 Steam 用戶端，也支援 Google Chrome 與 Microsoft Edge。

| 功能模組 | 主要功能 |
| --- | --- |
| 收藏庫增強 | 自訂遊戲名稱、收藏分組、遊戲備註、成就翻譯 |
| 商店增強 | 搜尋聯想詞、遊戲資料、歷史價格、第三方比價、購買輔助 |
| 社群增強 | 評論篩選、內容翻譯 |
| 下載管理 | 批次管理下載工作、下載完成後自動關機 |
| AI 助手 | 自然語言互動、Steam 資料查詢、工具呼叫 |
| 自動化 | 工作流編排、事件觸發、排程工作、自訂工具 |
| 資料管理 | 雲端同步、WebDAV 備份與還原 |

<p align="center">
  <a href="https://steam-buff.sucaijun.com/wizard/v2/media/names-edit-poster.png"><img src="https://steam-buff.sucaijun.com/wizard/v2/media/names-edit-poster.png" width="57%" alt="在 Steam 收藏庫編輯遊戲名稱、別名和拼音"></a>
  <a href="https://raw.githubusercontent.com/sys1em/repo-assets/main/Steam_Buff/images/readme/settings-zh-TW.png"><img src="https://raw.githubusercontent.com/sys1em/repo-assets/main/Steam_Buff/images/readme/settings-zh-TW.png" width="39%" alt="設定中心的收藏庫命名與搜尋選項"></a>
</p>

## 安裝

| 安裝方式 | 適用平台及檔案格式 | 下載連結 |
| --- | --- | --- |
| **Steam Buff 官方安裝程式** | Windows x64 上的 Steam 用戶端、Chrome 和 Edge | [下載 EXE 或 ZIP](https://github.com/SuCaiJun/extension-installer/releases/latest) |
| Chrome Web Store | Google Chrome | [從商店安裝](https://chromewebstore.google.com/detail/steam-buff/ekaicaobihplkkhhkcpommlnijmkinjm) |
| Edge Add-ons | Microsoft Edge | [從商店安裝](https://microsoftedge.microsoft.com/addons/detail/pimeldjpjjcnbdkljfimlbandbahpgjn) |
| 手動安裝 | `*_Release.zip` 內含 CRX 擴充功能檔案，原始碼壓縮檔僅供開發使用 | [擴充功能發行頁面](https://github.com/SuCaiJun/Steam_Buff/releases/latest) |

### 使用官方安裝程式

[Steam Buff 官方安裝程式](https://github.com/SuCaiJun/extension-installer) 支援安裝、更新和修復擴充功能。執行環境為 Windows x64，需連接網路並安裝 Microsoft Edge WebView2 執行階段。其他安裝方式請參閱 [Steam Buff 官網](https://www.sucaijun.com/25.html)。

1. 在[最新版下載頁面](https://github.com/SuCaiJun/extension-installer/releases/latest)的 **Assets** 中下載檔名以 `-windows-amd64.exe` 結尾的安裝程式或對應的 ZIP 壓縮檔。
2. 執行 EXE 檔案。使用 ZIP 壓縮檔時請先解壓縮。安裝精靈使用簡體中文，請選擇「Steam 客户端」或「浏览器扩展」，按「下一步」。若兩者都需要，請分別執行安裝精靈。

<details>
<summary><strong>Steam 用戶端</strong></summary>

- **首次安裝**前請先結束遊戲。按「开始安装」後，安裝程式會重新啟動 Steam。在擴充功能管理頁面啟用 Steam Buff，等待安裝程式確認啟用狀態。
- **啟用現有擴充功能**時，若精靈顯示「前往启用」或「确认启用状态」，可直接操作，無需重新安裝或重新啟動 Steam。
- **更新或修復**擴充功能的登錄資訊需要重新啟動 Steam，請先結束遊戲。若操作失敗且 Steam 未重新啟動，可按「恢复启动 Steam」。

</details>

<details>
<summary><strong>Chrome 和 Edge</strong></summary>

1. 勾選 Chrome、Edge 或兩者，按「安装所选」。看到「已注册」後，啟動或重新啟動所選瀏覽器。
2. 在 Chrome 的 `chrome://extensions/` 或 Edge 的 `edge://extensions/` 中啟用 **Steam Buff**。若 Edge 顯示權限提示，請選擇開啟擴充功能。
3. 回到安裝程式按「重新检查」，確認狀態為「已启用」。

「已注册」表示已寫入擴充功能的登錄資訊。若顯示「未载入」，請確認目前的瀏覽器和使用者設定檔與安裝時選擇的一致，再檢查擴充功能管理頁面。

</details>

<details>
<summary>安裝程式首頁（狀態範例）</summary>

![安裝程式顯示 Steam、Chrome 和 Edge 擴充功能版本與啟用狀態的範例](https://raw.githubusercontent.com/sys1em/repo-assets/main/Steam_Buff/images/readme/installer-home.png)

</details>

## 快速開始

### 初始設定

首次啟用 Steam Buff 時，安裝精靈提供以下設定項目。

- 介面語言
- 素材君帳號登入
- Steam 用戶端增強功能
- 收藏庫命名方式
- 第三方價格資料服務
- AI 服務

帳號登入、價格資料和 AI 服務均可略過，日後可在設定中心補充。部分用戶端增強功能需重新啟動 Steam 後才會生效。

### 開啟設定中心

完成初始設定後，按「開始使用」進入設定中心。

| 執行環境 | 開啟方式 |
| --- | --- |
| Steam 用戶端 | Steam 選單 → Steam Buff 設定中心 |
| Chrome / Edge | 瀏覽器工具列 → Steam Buff 擴充功能圖示 |

在「搜尋設定」中輸入關鍵字，選取搜尋結果即可前往對應的設定項目。

## 功能介紹

### 遊戲搜尋與名稱管理

「遊戲 → 自訂名稱」包含遊戲庫命名、商店與社群命名及名稱搜尋。商店搜尋聯想詞支援中文名稱、拼音、助記符和別名。商店與社群頁面可使用自訂名稱、社群名稱或 AI 產生的名稱。

| 比較項目 | 免費版 | 捐贈版 |
| --- | --- | --- |
| 名稱管理方式 | 使用 Steam 自訂排序名稱作為顯示名稱 | 獨立設定顯示名稱，保留原有排序名稱 |
| 資料儲存 | Steam 雲端 | 素材君雲端 |
| 資料同步 | Steam 雲端同步 | 素材君帳號同步 |
| 占用 Steam 排序名稱 | 是 | 否 |
| 帳號需求 | 無需登入素材君帳號 | 需登入素材君帳號並具備相應資格 |

免費版啟用「最佳化 Steam 原名搜尋」後，仍可依原名尋找已改名的遊戲。商店自訂名稱、搜尋聯想詞等功能的使用資格標示於設定項目旁。

### 遊戲資料與價格

- **遊戲資料**包括評分、線上人數、通關時間和相關連結。收藏分組標籤及遊戲備註可在同一頁面啟用。
- **價格與活動**提供歷史價格、第三方比價、願望清單價格卡片及特賣活動資訊。價格及折扣日期預測僅供參考。
- **價格監控**位於「我的資料」，用於管理已加入的監控項目。

使用 IsThereAnyDeal（ITAD）資料需在「工具與服務 → 第三方服務」設定 API Key。

![商店詳細資料頁面的歷史價格圖表，可比較不同地區的折扣記錄](https://steam-buff.sucaijun.com/wizard/v2/media/price-history-thumb.png)

### 購買、評論與下載

| 設定位置 | 功能說明 |
| --- | --- |
| 購買與錢包 → 入手前檢查 | 檢查配音語言、家庭共享支援情形及第三方服務需求 |
| 購買與錢包 → 家庭群組已有遊戲 | 在商店、願望清單和購物車標示家庭群組已擁有的遊戲 |
| 購買與錢包 → 購物車與 DLC | 勾選商品結帳，暫存並還原未結帳商品，批次選購 DLC 和領取免費 DLC |
| 購買與錢包 → 錢包與消費 | 自訂儲值金額，依類別查看消費記錄 |
| 評論篩選 | 依關鍵字、正規表示式、遊戲時數、個人檔案狀態和評論篇數篩選評論 |
| 下載管理 | 批次開始、暫停或移除下載工作，設定下載完成後關機 |

在「遊戲 → 下載管理」啟用「下載完成後關機」，該選項會顯示在 Steam 下載選單中。勾選後，本機下載佇列完成時會倒數 60 秒，期間可取消關機。

### 翻譯與成就

「工具與服務 → 翻譯」提供整頁翻譯、選取文字翻譯、Steam 用戶端新聞彈出視窗翻譯與成就翻譯，支援設定翻譯服務和 AI 提示詞。

成就譯文可手動編輯，也可透過 Microsoft 翻譯或 AI 翻譯產生草稿。核對原文與譯文後，按「儲存選中」使譯文生效。

<details>
<summary>成就翻譯（範例遊戲）</summary>

![成就翻譯視窗，左側為原文，右側為可編輯的中文譯文](https://raw.githubusercontent.com/sys1em/repo-assets/main/Steam_Buff/images/readme/achievements.png)

</details>

<a name="蒸汽姬"></a>

## 蒸汽姬 · AI 助手

蒸汽姬是 Steam Buff 內建的 AI 助手。連接 AI 模型服務後，可透過自然語言查詢 Steam 資料、管理收藏庫及呼叫擴充功能的工具。

### 主要功能

- 搜尋 Steam 商店，查詢遊戲資料、新聞、評論及線上人數
- 查詢收藏庫、家庭庫、好友、個人檔案和徽章
- 管理遊戲名稱、收藏分組及成就翻譯
- 查詢歷史價格和折扣資訊
- 管理願望清單、購物車及擴充功能設定
- 呼叫內建或自訂 AI 工具，使用自訂提示詞

### 服務設定與授權

在「工具與服務 → AI 服務」填入服務網址、模型和 API Key，測試連線並啟用「AI 模組」。用戶端和網頁的對話入口可分別啟用。用戶端入口位於收藏庫首頁、收藏、下載及遊戲詳細資料頁的右下角，網頁入口位於 Steam 商店和社群。

「工具與服務 → 自動化 → AI 工具」列出可用工具。實際權限取決於執行環境、登入狀態及服務設定。需要授權的操作會先列出操作對象、參數及影響，經確認後執行。

<details>
<summary>對話範例</summary>

| 功能類型 | 對話範例 |
| --- | --- |
| 收藏庫查詢 | 列出收藏庫中名稱包含 Portal 的遊戲。 |
| 遊戲資料查詢 | 查詢《Portal 2》的線上人數和最近一次更新內容。 |
| 價格查詢 | 比較《Portal 2》的目前售價與歷史最低價。 |
| 收藏分組 | 將《Portal 2》加入「雙人合作」收藏分組。 |
| 成就翻譯 | 將這款遊戲的成就翻譯成中文，略過已有譯文的項目。 |

**商店搜尋與線上人數查詢（模擬資料）**

![蒸汽姬對話中展開的商店搜尋、線上人數工具和範例回答](https://raw.githubusercontent.com/sys1em/repo-assets/main/Steam_Buff/images/readme/ai-chat.png)

</details>

## 自動化工作流

Steam Buff 內建視覺化工作流編輯器，支援指令編排、條件判斷、迴圈、事件觸發及排程執行。

「工具與服務 → 自動化」集中管理工作流、提示詞、AI 工具、自訂庫、觸發器及網域授權。工作執行結果及失敗原因可在「執行記錄」中查看。

### 內建自動化工作

| 工作名稱 | 觸發條件 | 預設狀態 |
| --- | --- | --- |
| 遊戲入庫時處理遊戲名稱 | 遊戲加入收藏庫 | 已關閉 |
| 遊戲入庫時處理收藏分組 | 遊戲加入收藏庫 | 已關閉 |
| 安裝完成後翻譯成就 | 遊戲安裝完成 | 已關閉 |
| 每天維護家庭庫 | 每日 09:00（本機時間） | 已關閉 |

設定所需服務並核對工作流參數後，在「觸發器」中手動啟用對應工作。「安裝完成後翻譯成就」呼叫「遊戲的成就翻譯」工作流，需預先設定 AI 服務。

匯入第三方工作流前，請檢查其資料讀寫範圍、外部請求及網域授權。

<details>
<summary>工作流編輯器與觸發器</summary>

![將遊戲加入收藏分組的工作流編輯器](https://raw.githubusercontent.com/sys1em/repo-assets/main/Steam_Buff/images/readme/workflow-zh-TW.png)

![觸發器頁面，四個內建工作均未啟用](https://raw.githubusercontent.com/sys1em/repo-assets/main/Steam_Buff/images/readme/triggers-zh-TW.png)

</details>

## 設定中心

| 分類 | 頁面 |
| --- | --- |
| 常用 | 一般、帳號 |
| 遊戲 | 自訂名稱、遊戲資料、價格與活動、購買與錢包、評論篩選、下載管理 |
| 工具與服務 | 翻譯、AI 服務、自動化、第三方服務 |
| 我的資料 | 雲端自訂名稱、成就翻譯、AI 聊天記錄、遊戲備註、價格監控 |
| 資料與支援 | 同步與備份、關於 |

部分設定變更後會自動套用。設定服務憑證時，請依畫面提示測試連線並儲存。

### 資料同步與備份

「資料與支援 → 同步與備份」支援 Steam Buff 雲端及自建 WebDAV 伺服器，可下載加密備份檔或從備份還原設定。使用 WebDAV 時需填入 HTTPS 資料夾網址及登入資訊，測試連線後儲存。

## 隱私與安全

Steam Buff 不會在背景主動收集瀏覽記錄，不含廣告追蹤程式，也不會將 Steam 帳號密碼上傳至專案服務。擴充功能會視需要在本機儲存設定、登入權杖和帳號權益狀態。

| 使用情境 | 資料流向與用途 |
| --- | --- |
| 搜尋、遊戲資料與價格 | 依啟用的功能向 Steam、Steam Buff、ITAD、SteamPY 等服務查詢遊戲名稱、資料或價格 |
| 翻譯與 AI 對話 | 待翻譯文字會傳送至選用的翻譯服務。使用 AI 時，模型服務可能收到對話內容和工具傳回的遊戲、帳號等資料 |
| 自動化 | 手動執行的工作流和已啟用的觸發器依工作設定與授權存取外部網站。排程工作可在聊天視窗關閉時執行 |
| 登入、同步與備份 | 素材君服務負責登入及權益驗證。獨立名稱同步至綁定帳號，設定備份傳送至選用的雲端或 WebDAV 伺服器 |
| 更新檢查 | 開啟設定中心時，擴充功能可能自動向 Steam Buff 更新服務查詢版本與更新記錄 |

請妥善保管 API Key、帳號憑證和備份檔案。回報問題前，請先遮蔽個人資料、權杖及金鑰。

## 常見問題

**需要登入或設定 AI 才能使用嗎？**

基本功能無需登入素材君帳號或設定 AI。使用素材君雲端服務或帳號權益時需登入。AI 對話及呼叫 AI 的工作流需設定模型服務。

**安裝程式顯示已登錄，為什麼看不到擴充功能？**

先啟動或重新啟動所選瀏覽器，在對應使用者設定檔的擴充功能管理頁面確認已載入並啟用，再回到安裝程式按「重新检查」。首次安裝到 Steam 用戶端後，也需在擴充功能管理頁面確認啟用。

**能還原舊版的物品庫、市集和交易提案增強功能嗎？**

目前版本已移除這些模組。匯入舊版設定備份時，不會還原對應區段或載入相關程式碼。

## 開發與貢獻

歡迎[回報問題](https://github.com/SuCaiJun/Steam_Buff/issues)或提交 Pull Request。請提供擴充功能版本、Steam 或瀏覽器版本、重現步驟和預期結果。安裝程式的問題請前往[安裝程式儲存庫](https://github.com/SuCaiJun/extension-installer/issues)。

<details>
<summary>本機載入方式、專案結構與開發入口</summary>

1. 複製[擴充功能儲存庫](https://github.com/SuCaiJun/Steam_Buff)，在 Chrome 或 Edge 的擴充功能管理頁面開啟開發人員模式，載入含有 [manifest.json](../manifest.json) 的資料夾。
2. 修改後重新載入擴充功能，並重新整理目標頁面。商店、社群和 Steam 用戶端內建頁面的執行環境不同，請分別驗證受影響的入口。
3. 提交變更時請附驗證步驟。若有介面變更，請提供已遮蔽敏感資訊的螢幕截圖。

| 位置 | 職責 |
| --- | --- |
| [extension](../extension/) · [shared](../shared/) | Manifest V3 背景程式、內容指令碼和共用服務 |
| [store](../store/) · [community](../community/) · [help](../help/) · [steam](../steam/) | Steam 商店、社群、客服與用戶端內建頁面 |
| [onboarding](../onboarding/) · [settings](../settings/) | 初始引導和設定中心 |
| [ai](../ai/) · [translate](../translate/) · [presets/automation](../presets/automation/) · [permissions](../permissions/) | AI 對話、翻譯、自動化預設與權限頁面 |
| [_locales](../_locales/) · [vendor](../vendor/) | 多語言資源與第三方元件 |

新增功能時，請先查看[功能目錄](../settings/catalog.js)與[設定導覽](../settings/menu/navigation.js)。商店功能還需核對[註冊入口](../store/features/features.js)與[背景載入清單](../extension/background.js)。

</details>

## 致謝

Steam Buff 在開發過程中參考或使用了以下開源專案。

- [Augmented Steam](https://github.com/IsThereAnyDeal/AugmentedSteam) - Steam 增強功能的先驅專案
- [SteamDB Extension](https://github.com/SteamDatabase/BrowserExtension) - Steam 資料庫擴充功能
- [pinyin-pro](https://github.com/zh-lx/pinyin-pro) - 拼音轉換函式庫
- [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) - QR Code 產生函式庫
- [xnx3 translate.js](https://github.com/xnx3/translate) - 翻譯執行階段
- [fflate](https://github.com/101arrowz/fflate) - 壓縮與解壓函式庫
- [Steam History Classifier](https://keylol.com/t1035599-1-1) - 消費歷史分類器腳本
- [SubscriptionInfo](https://github.com/alike03/SubscriptionInfo) · [SheetJS CE](../vendor/sheetjs/LICENSE) · [markdown-it](../vendor/markdown-it/LICENSE) · [CodeMirror](../vendor/codemirror/LICENSES.txt) · [htmlparser2](../vendor/htmlparser2/LICENSE) · [Tabler Icons](https://github.com/tabler/tabler-icons)

舊版本曾包含 [Steam Economy Enhancer](https://github.com/Nuklon/Steam-Economy-Enhancer) 的社群經濟程式碼。該執行階段已移除，目前版本不分發或啟用這部分功能。保留來源與授權記錄僅供歷史追溯。

隨附元件的授權條款收錄於 [vendor](../vendor/) 和 [Tabler Icons 授權檔案](../images/tabler/LICENSE)。開發工作區另有歷史授權記錄 `docs/third-party-licenses/`，此目錄未隨公開的擴充功能儲存庫發行。

感謝所有為 Steam Buff 貢獻程式碼、維護遊戲中文名稱資料、提供意見及支持專案發展的使用者。

## 免責聲明

- Steam Buff 是獨立的第三方專案，與 Valve Corporation、Steam、SteamDB、Augmented Steam 或其他提及的第三方服務無關。
- 本專案按「現狀」提供，不保證功能持續可用或資料準確性。
- Steam 頁面結構更新、第三方 API 變更或服務不可用，可能導致部分功能失效。
- 使用本擴充功能產生的任何風險由使用者自行承擔。
- 請遵守 Steam 使用者協議和所在地區法律法規。

## 開源協議

本專案採用 [**GPL-3.0-or-later**](../LICENSE) 協議發布。

專案中包含或參考了 Augmented Steam 等 GPL-3.0-or-later 專案的實作與資源，整體分發遵守 GPL-3.0-or-later 的相同授權要求。第三方元件仍保留各自原始授權，隨包本地函式庫詳見 `vendor/` 下的授權檔案。
