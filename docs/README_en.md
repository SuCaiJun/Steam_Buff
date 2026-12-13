<h1 align="center">
  <a href="https://www.sucaijun.com/25.html"><img src="https://raw.githubusercontent.com/sys1em/repo-assets/main/Steam_Buff/images/logo.png" width="112" alt="Steam Buff"></a><br>
  Steam Buff
</h1>
<p align="center"><strong>Steam enhancements for desktop and web</strong></p>

<p align="center">
  <a href="../manifest.json"><img src="https://img.shields.io/badge/Manifest-V3-blue" alt="Manifest V3"></a>
  <a href="https://github.com/SuCaiJun/Steam_Buff/releases/latest"><img src="https://img.shields.io/github/v/release/SuCaiJun/Steam_Buff?label=release" alt="GitHub Release"></a>
  <a href="https://github.com/SuCaiJun/Steam_Buff/releases"><img src="https://img.shields.io/github/downloads/SuCaiJun/Steam_Buff/total?label=extension%20downloads" alt="Downloads of all extension release assets"></a>
  <a href="https://github.com/SuCaiJun/extension-installer/releases"><img src="https://img.shields.io/github/downloads/SuCaiJun/extension-installer/total?label=installer%20downloads" alt="Downloads of all installer release assets"></a>
  <a href="https://github.com/SuCaiJun/Steam_Buff/stargazers"><img src="https://img.shields.io/github/stars/SuCaiJun/Steam_Buff?style=flat" alt="GitHub Stars"></a>
  <a href="../LICENSE"><img src="https://img.shields.io/badge/license-GPL--3.0--or--later-blue" alt="GPL-3.0-or-later"></a>
</p>

<p align="center">
  <a href="../README.md">简体中文</a> ·
  <a href="README_zh-TW.md">繁體中文</a> ·
  <a href="README_en.md">English</a>
</p>

<p align="center">
  <strong><a href="https://github.com/SuCaiJun/extension-installer/releases/latest">Official installer (Windows x64)</a></strong> ·
  <a href="#installation">Install guide</a><br>
  <a href="https://chromewebstore.google.com/detail/steam-buff/ekaicaobihplkkhhkcpommlnijmkinjm">Chrome</a> ·
  <a href="https://microsoftedge.microsoft.com/addons/detail/pimeldjpjjcnbdkljfimlbandbahpgjn">Edge</a> ·
  <a href="https://www.sucaijun.com/25.html">Website</a> ·
  <a href="https://github.com/SuCaiJun/Steam_Buff/issues">Issues</a>
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#features">Features</a> ·
  <a href="#ai-assistant">AI assistant</a> ·
  <a href="#automated-workflows">Workflows</a> ·
  <a href="#settings-center">Settings</a> ·
  <a href="#privacy-and-security">Privacy</a>
</p>

<a name="why-steam-buff"></a>

## Overview

Steam Buff is an open-source Manifest V3 extension for the Steam client on Windows, macOS, Linux, Chromebook, and Steam Deck. It also supports Google Chrome and Microsoft Edge.

| Module | Features |
| --- | --- |
| Steam Library | Custom game titles, collections, notes and achievement translations |
| Steam Store | Search suggestions, game information, price history, price comparisons and purchase tools |
| Steam Community | Review filters and translation |
| Downloads | Bulk queue controls and shutdown after downloads finish |
| AI assistant | Natural language queries, Steam data lookups and tool calls |
| Automation | Workflow editing, event triggers, scheduled tasks and custom tools |
| Data management | Cloud sync, WebDAV backup and restore |

<p align="center">
  <a href="https://steam-buff.sucaijun.com/wizard/v2/media/names-edit-poster.png"><img src="https://steam-buff.sucaijun.com/wizard/v2/media/names-edit-poster.png" width="57%" alt="Editing a game title, aliases and pinyin in the Steam Library"></a>
  <a href="https://raw.githubusercontent.com/sys1em/repo-assets/main/Steam_Buff/images/readme/settings-en.png"><img src="https://raw.githubusercontent.com/sys1em/repo-assets/main/Steam_Buff/images/readme/settings-en.png" width="39%" alt="Library names and search options in the Settings Center"></a>
</p>

## Installation

| Installation method | Platform or package | Download |
| --- | --- | --- |
| **Official Steam Buff installer** | Steam desktop, Chrome and Edge on Windows x64 | [EXE or ZIP](https://github.com/SuCaiJun/extension-installer/releases/latest) |
| Chrome Web Store | Google Chrome | [Install from the store](https://chromewebstore.google.com/detail/steam-buff/ekaicaobihplkkhhkcpommlnijmkinjm) |
| Edge Add-ons | Microsoft Edge | [Install from the store](https://microsoftedge.microsoft.com/addons/detail/pimeldjpjjcnbdkljfimlbandbahpgjn) |
| Manual installation | The `*_Release.zip` archive contains a CRX. The source archive is for development. | [Extension releases](https://github.com/SuCaiJun/Steam_Buff/releases/latest) |

### Using the official installer

The [official Steam Buff installer](https://github.com/SuCaiJun/extension-installer) installs, updates, or repairs the extension on Windows x64. It requires an internet connection and the Microsoft Edge WebView2 Runtime. For other installation options, visit the [Steam Buff website](https://www.sucaijun.com/25.html).

1. Open the [latest release](https://github.com/SuCaiJun/extension-installer/releases/latest). Under **Assets**, download the file ending in `-windows-amd64.exe` or the matching ZIP.
2. Extract the ZIP if needed and run the EXE. The wizard is in Simplified Chinese. Select Steam (`Steam 客户端`) or browser extensions (`浏览器扩展`), then click Next (`下一步`). Run the wizard separately for each option if you need both.

<details>
<summary><strong>Steam desktop client</strong></summary>

- **First installation.** Quit any running games before selecting Install (`开始安装`). The installer restarts Steam. Enable Steam Buff on the extensions page and wait for confirmation.
- **Existing installation.** If the wizard displays `前往启用` or `确认启用状态`, use that option to enable the extension or verify its status without reinstalling it or restarting Steam.
- **Updates and repairs.** Updating or repairing a registration requires a Steam restart. Quit running games first. If the operation fails and Steam stays closed, select `恢复启动 Steam` to reopen it.

</details>

<details>
<summary><strong>Chrome and Edge</strong></summary>

1. Select Chrome, Edge, or both and click `安装所选`. Once the wizard reports registration (`已注册`), start or restart each selected browser.
2. Enable **Steam Buff** at `chrome://extensions/` in Chrome or `edge://extensions/` in Edge. If Edge prompts you, confirm that you want to enable the extension.
3. Return to the wizard and click `重新检查` to confirm the extension is enabled (`已启用`).

Registered (`已注册`) confirms that the installer has completed registration. The browser still needs to load the extension. If the status is `未载入`, check the extensions page in the browser and profile selected during installation.

</details>

<details>
<summary>Installer home screen with sample statuses</summary>

![Example installer showing the version and activation status in Steam, Chrome and Edge](https://raw.githubusercontent.com/sys1em/repo-assets/main/Steam_Buff/images/readme/installer-home.png)

</details>

## Quick start

### Initial setup

The setup wizard covers the following settings on first use.

- Interface language
- SuCaiJun account sign-in
- Steam desktop client features
- Library naming mode
- Third-party price data
- AI services

Sign-in, price data and AI configuration are optional during setup. These options remain available in the Settings Center. Some desktop features require a Steam restart.

### Opening the Settings Center

Select **Get started** at the end of setup to open the Settings Center.

| Environment | Menu or toolbar |
| --- | --- |
| Steam desktop client | Steam menu → Steam Buff Settings Center |
| Chrome or Edge | Browser toolbar → Steam Buff extension icon |

Enter a keyword in **Search settings** and select a result to go directly to that setting.

## Features

### Game search and custom names

**Games → Custom names** covers library titles, store and community names, and search options. Store suggestions support Chinese titles, pinyin, initials and aliases. Store and community pages can display custom, community or AI-generated names.

| Library naming mode | Free Edition | Donation Edition |
| --- | --- | --- |
| Display name | Uses the Steam custom sort name | Stores a separate display name and preserves the Steam sort name |
| Storage | Steam Cloud | SuCaiJun Cloud |
| Sync | Steam Cloud sync | SuCaiJun account sync |
| Uses the Steam sort name field | Yes | No |
| Account requirements | No SuCaiJun sign-in required | SuCaiJun account with the corresponding benefit |

In the Free Edition, **Improve Steam Original Name Search** enables searches by original title. Access labels next to settings such as **Store Custom Game Name** and **Search Suggestions** indicate the required account benefits.

### Game information and prices

- **Game information** controls ratings, player counts, completion times and related links. It also includes collection labels and game notes.
- **Prices and events** covers price history, third-party comparisons, wishlist price cards and upcoming sales. Price and discount date forecasts are estimates.
- **My data → Price monitors** lists tracked items and their monitoring settings.

IsThereAnyDeal (ITAD) data requires an API key under **Tools and services → Third-party services**.

![Price history on a Steam store page, with discounts across regions](https://steam-buff.sucaijun.com/wizard/v2/media/price-history-thumb.png)

### Purchases, reviews and downloads

| Settings page | Function |
| --- | --- |
| Purchases and wallet → Pre-purchase checks | Check audio languages, family sharing eligibility and third-party requirements. |
| Purchases and wallet → Games owned by family | Mark games owned by family members in the store, wishlist and cart. |
| Purchases and wallet → Cart and DLC | Check out selected items, set aside and restore remaining items, add DLC in bulk and claim free DLC. |
| Purchases and wallet → Wallet and spending | Specify a wallet top-up amount and review spending by category. |
| Review filter | Filter reviews by keyword, regular expression, playtime, profile details or number of reviews. |
| Downloads | Start, pause or remove downloads in bulk and configure automatic shutdown. |

The switch under **Games → Downloads** controls whether the shutdown option appears in Steam. To schedule a shutdown, select **Shut down after downloads** on Steam’s Downloads page. A 60-second countdown begins when the local queue finishes. Shutdown can be cancelled during the countdown.

### Translation and achievements

**Tools and services → Translation** includes whole-page translation, selected text, Steam client news pop-ups and achievements. It also contains translation provider settings and AI prompts.

The achievement editor supports manual translations and drafts from Microsoft Translator or AI. Compare the translations with the originals, then select **Save selected** to apply them.

<details>
<summary>Achievement translations in a sample game</summary>

![Sample achievement editor with English originals and Chinese translations side by side](https://raw.githubusercontent.com/sys1em/repo-assets/main/Steam_Buff/images/readme/achievements.png)

</details>

<a name="ai-assistant"></a>

## AI assistant · 蒸汽姬

Steam Buff’s built-in AI assistant, 蒸汽姬, connects to a configured model provider. It accepts natural language requests to query Steam data, manage the library and run extension tools.

### Capabilities

- Search the Steam Store and retrieve game details, news, reviews and player counts
- Query the library, family library, friends, profiles and badges
- Manage game titles, collections and achievement translations
- Check price history and discounts
- Manage the wishlist, cart and extension settings
- Run built-in and custom AI tools and use custom prompts

### Configuration and permissions

Under **Tools and services → AI services**, enter the service URL, model and API key. Test the connection and enable **AI module**. Desktop and web chat buttons can be enabled separately. The desktop button appears at the lower right of the Library home, collections, downloads and game details pages. The web button appears on Steam Store and Community pages.

**Tools and services → Automation → AI Tools** lists available tools. Access depends on the environment, sign-in status and service configuration. When an action requires approval, the assistant displays its target, parameters and effects and waits for confirmation.

<details>
<summary>Example conversations</summary>

| Function | Example request |
| --- | --- |
| Library search | List the games in my library with Portal in the title. |
| Game information | Show the player count and latest update for Portal 2. |
| Price comparison | Compare the current price of Portal 2 with its historical low. |
| Collection management | Add Portal 2 to my Two-player co-op collection. |
| Achievement translation | Translate this game’s achievements into Chinese. Skip entries that already have a translation. |

**Store search and player count lookup (simulated data)**

![The assistant shows the tools it used and a sample player count for Portal 2](https://raw.githubusercontent.com/sys1em/repo-assets/main/Steam_Buff/images/readme/ai-chat.png)

</details>

## Automated workflows

Steam Buff includes a visual workflow editor with actions, conditions, loops, event triggers and schedules.

**Tools and services → Automation** includes **Workflows**, **Prompts**, **AI Tools**, **Custom Library**, **Triggers** and **Site permissions**. **Run history** records task results and failure details.

### Built-in tasks

| Task | Trigger | Default state |
| --- | --- | --- |
| Process names when games are added | Game added to the library | Off |
| Organize newly added games | Game added to the library | Off |
| Translate achievements after installation | Installation complete | Off |
| Maintain the family library daily | Daily at 09:00, local time | Off |

Configure the required services and review the workflow parameters before enabling a task under **Triggers**. **Translate achievements after installation** runs the **Translate game achievements** workflow and requires an AI service.

Before importing third-party workflows, review their data access, external requests and site permissions.

<details>
<summary>Workflow editor and built-in triggers</summary>

![Workflow editor showing how to add games to collections](https://raw.githubusercontent.com/sys1em/repo-assets/main/Steam_Buff/images/readme/workflow-en.png)

![Triggers page with all four built-in tasks turned off](https://raw.githubusercontent.com/sys1em/repo-assets/main/Steam_Buff/images/readme/triggers-en.png)

</details>

## Settings Center

| Group | Pages |
| --- | --- |
| General | General, Account |
| Games | Custom names, Game information, Prices and events, Purchases and wallet, Review filter, Downloads |
| Tools and services | Translation, AI services, Automation, Third-party services |
| My data | Cloud custom names, Achievement translations, AI chat history, Game notes, Price monitors |
| Data and support | Sync and backup, About |

Some settings apply automatically. When configuring service credentials, follow the on-screen prompts to test and save the connection.

### Sync and backup

**Data and support → Sync and backup** supports Steam Buff Cloud and self-hosted WebDAV servers. Options include downloading encrypted backups and restoring settings from a backup. For WebDAV, enter the HTTPS folder URL and credentials, then test and save the connection.

## Privacy and Security

Steam Buff does not collect browsing history in the background, include advertising trackers or send your Steam password to project services. It stores preferences, sign-in tokens and account benefit status locally as needed.

| Feature | Data use and destination |
| --- | --- |
| Search, game information and prices | Enabled features request names, game details and prices from services such as Steam, Steam Buff, ITAD and SteamPY. |
| Translation and AI chat | The selected translation provider receives the text to translate. The model provider may receive conversation context and tool results, including game or account data. |
| Automation | Manually started workflows and enabled triggers can contact external sites according to their configuration and permissions. Scheduled tasks can run while the chat window is closed. |
| Sign-in, sync and backup | SuCaiJun handles sign-in and verifies account benefits. Independent names sync to the linked account. Settings backups go to the selected cloud or WebDAV server. |
| Update checks | Opening the Settings Center may trigger a request to the Steam Buff update service for version information and release notes. |

Keep your API keys, credentials and backups private. Remove personal information, tokens and keys from issue reports and screenshots.

## FAQ

**Do I need an account or an AI provider?**

Core features work without a SuCaiJun account or an AI provider. SuCaiJun cloud services and account benefits require sign-in. AI chat and workflows that call AI require a configured model provider.

**Why does the installer say “registered” when I can’t see the extension?**

Start or restart the selected browser. Check that Steam Buff has loaded and is enabled in the correct profile, then select `重新检查` in the installer. For the first Steam installation, confirm activation on the client’s extensions page too.

**Can I restore the old inventory, Market or trade offer features?**

Those modules have been removed. Importing a settings backup from an older release skips their sections and does not load their code.

## Development and contributions

[Report an issue](https://github.com/SuCaiJun/Steam_Buff/issues) or open a pull request. Include the extension version, browser or Steam version, reproduction steps and expected result. For installer issues, use the [installer tracker](https://github.com/SuCaiJun/extension-installer/issues).

<details>
<summary>Load the extension locally and find the relevant source files</summary>

1. Clone the [extension repository](https://github.com/SuCaiJun/Steam_Buff). Open the extensions page in Chrome or Edge, enable developer mode and load the unpacked folder containing [manifest.json](../manifest.json).
2. Reload the extension and refresh the target page after each change. Test each affected environment separately, including the store, community and embedded Steam client pages.
3. Describe how you verified the change. For UI changes, include screenshots with sensitive information removed.

| Path | Purpose |
| --- | --- |
| [extension](../extension/) · [shared](../shared/) | Manifest V3 service worker, content scripts and shared services |
| [store](../store/) · [community](../community/) · [help](../help/) · [steam](../steam/) | Steam store, community, support and desktop client pages |
| [onboarding](../onboarding/) · [settings](../settings/) | First-run setup and Settings Center |
| [ai](../ai/) · [translate](../translate/) · [presets/automation](../presets/automation/) · [permissions](../permissions/) | AI chat, translation, automation presets and permission pages |
| [_locales](../_locales/) · [vendor](../vendor/) | Localized strings and third-party components |

For new features, start with the [feature catalog](../settings/catalog.js) and [settings navigation](../settings/menu/navigation.js). For store features, also check the [feature registry](../store/features/features.js) and [background loading configuration](../extension/background.js).

</details>

## Acknowledgements

Steam Buff references or uses the following open-source projects.

- [Augmented Steam](https://github.com/IsThereAnyDeal/AugmentedSteam) - A pioneering project for Steam enhancements
- [SteamDB Extension](https://github.com/SteamDatabase/BrowserExtension) - Steam database extension
- [pinyin-pro](https://github.com/zh-lx/pinyin-pro) - Pinyin conversion library
- [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) - QR code generation library
- [xnx3 translate.js](https://github.com/xnx3/translate) - Translation runtime
- [fflate](https://github.com/101arrowz/fflate) - Compression and decompression library
- [Steam History Classifier](https://keylol.com/t1035599-1-1) - Purchase history classifier script
- [SubscriptionInfo](https://github.com/alike03/SubscriptionInfo) · [SheetJS CE](../vendor/sheetjs/LICENSE) · [markdown-it](../vendor/markdown-it/LICENSE) · [CodeMirror](../vendor/codemirror/LICENSES.txt) · [htmlparser2](../vendor/htmlparser2/LICENSE) · [Tabler Icons](https://github.com/tabler/tabler-icons)

Earlier versions included community economy code from [Steam Economy Enhancer](https://github.com/Nuklon/Steam-Economy-Enhancer). That runtime has been removed and is not distributed or enabled in the current version. The source and license record is retained only for historical attribution.

Bundled licenses are in [vendor](../vendor/) and the [Tabler Icons license file](../images/tabler/LICENSE). Historical attribution records in `docs/third-party-licenses/` belong to the development workspace and are not part of the public extension repository.

Thank you to everyone who contributes code, maintains the Chinese game title database, reports issues or supports Steam Buff development.

## Disclaimer

- Steam Buff is an independent third-party project and is not affiliated with Valve Corporation, Steam, SteamDB, Augmented Steam, or any other mentioned third-party service.
- This project is provided "as is", with no guarantee that features will remain available or that data will be accurate.
- Steam page structure updates, third-party API changes, or service outages may cause some features to stop working.
- Users assume all risks arising from the use of this extension.
- Please comply with the Steam Subscriber Agreement and the laws and regulations of your region.

## License

This project is released under the [**GPL-3.0-or-later**](../LICENSE) license.

This project includes or references implementations and resources from GPL-3.0-or-later projects such as Augmented Steam. The overall distribution follows the same GPL-3.0-or-later license requirements. Third-party components retain their original licenses. See the license files under `vendor/` for bundled local libraries.
