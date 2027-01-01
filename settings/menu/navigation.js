/*
 * @Author        : 顾青离
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : 设置中心导航归属与教程绑定
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
((root) => {
  "use strict";

  // 此处只定义显示位置，功能目录继续决定设置键、默认值和运行依赖
  const sections = [
    ["general", "常规", "settings", [
      ["client-display", "客户端界面", ["message-center-navigation"]],
    ]],
    ["account", "账号", "users-group"],
    ["custom-names", "自定义名称", "tag", [
      ["library-names", "游戏库命名", ["library-sort-title", "library-name-mode", "library-sort-title-original-search"]],
      ["store-names", "商店与社区命名", ["store-title-custom-name", "store-title-community-fallback", "store-title-community-fallback-ai"]],
      ["name-search", "名称搜索", [
        "search-suggestions", "search-suggestions-user-custom", "search-suggestions-user-alias",
        "search-suggestions-community", "search-suggestions-community-alias", "search-suggestions-ai",
        "search-suggestions-pinyin", "search-suggestions-mnemonic",
      ]],
    ]],
    ["game-info", "游戏资料", "device-gamepad-2", [
      ["detail-layout", "详情布局", ["store-detail-compact"]],
      ["stats", "评分与统计", ["data-display-enhancements", "reviews", "player-stats", "game-sales-rank",
        "howlongtobeat", "media-score", "steam-player-stats"]],
      ["game-links", "相关链接", ["steam-game-links", "steam-soundtrack-store", "game-links"]],
      ["collections", "收藏分组", ["library-group-labels", "library-group-labels-grouped-mode", "library-group-labels-hide-collection-tags"]],
      ["notes", "游戏备注", ["game-notes"]],
    ]],
    ["prices", "价格与活动", "chart-bar", [
      ["price-history", "历史价格", ["price-related-enhancements", "price-history"]],
      ["price-forecast", "价格预测与比价", ["price-forecast", "price-forecast-discount", "price-forecast-seasonal",
        "steampy-cdk-price", "steampy-proxy-price"]],
      ["wishlist", "愿望单卡片", ["wishlist-price-history", "wishlist-price-history-hover-through"]],
      ["events", "活动", ["store-upcoming-festivals"]],
    ]],
    ["purchases", "购买与钱包", "list-check", [
      ["checks", "入手前检查", ["store-detail-reminders", "store-detail-reminders-unsupported-only",
        "audio-check", "workshop-check", "family-sharing", "third-party-check"]],
      ["subscriptions", "第三方会员", ["subscription-info", "subscription-detail-card", "subscription-store-badge",
        "subscription-wishlist-badge", "subscription-cart-badge"]],
      ["family-library", "家庭组已有游戏", ["family-library-owned-marker", "family-library-exclude-self",
        "family-library-detail-card", "family-library-store-badge", "family-library-wishlist-badge", "family-library-cart-badge"]],
      ["cart", "购物车与 DLC", ["dlc-tools", "cart-select", "cart-remove-all-confirm"]],
      ["wallet", "钱包与消费", ["custom-wallet-amount", "purchase-history-classifier"]],
    ]],
    ["review-filter", "评论过滤", "filter", [["review", "", ["review-filter"]]]],
    ["downloads", "下载管理", "download", [["downloads", "", ["download-manager-enhancement", "download-batch-actions", "download-auto-shutdown"]]]],
    ["translate", "翻译", "language", [
      ["translate", "", ["translate", "steam-news-translate"]],
      ["achievements", "Steam 成就", ["steam-achievement-translate"]],
    ]],
    ["ai-services", "AI 服务", "sparkles", [["ai", "", [
      "ai", "ai-chat-nickname", "ai-chat-prompt", "ai-chat-tool-timeout", "ai-chat-web", "ai-chat-main", "ai-chat-friends", "ai-chat-send-shortcut",
    ]]]],
    ["automation", "自动化", "sitemap"],
    ["third-party-services", "第三方服务", "link", [["data-services", "", ["third-party-services"]]]],
    ["my-names", "云端自定义名称", "tag"],
    ["my-achievements", "成就翻译", "trophy"],
    ["my-chats", "AI 聊天记录", "messages"],
    ["my-notes", "游戏备注", "notebook"],
    ["my-price-monitors", "价格监控", "bell"],
    ["sync-backup", "同步与备份", "database"],
    ["about", "关于", "article"],
  ];
  const groups = [
    { key: "common", name: "常用", ids: ["general", "account"] },
    { key: "games", name: "游戏", ids: ["custom-names", "game-info", "prices", "purchases", "review-filter", "downloads"] },
    { key: "tools", name: "工具与服务", ids: ["translate", "ai-services", "automation", "third-party-services"] },
    { key: "my-data", name: "我的数据", ids: ["my-names", "my-achievements", "my-chats", "my-notes", "my-price-monitors"] },
    { key: "data", name: "数据与支持", ids: ["sync-backup", "about"] },
  ];
  const panelKinds = new Set(["review-filter", "translate", "ai-services", "third-party-services"]);
  const labels = {
    "game-links": ["store-links", "商店详情显示相关链接"],
    "steam-game-links": ["library-links", "游戏库显示相关链接"],
    "player-stats": ["store-online", "商店当前在线"],
    "steam-player-stats": ["library-stats", "游戏库玩家统计"],
    "steam-news-translate": ["client-news", "Steam 新闻与公告翻译"],
  };

  // 在此按 category:<分类 ID> 或 feature:<功能 ID> 填入已确认的文章 ID
  const tutorials = Object.freeze({});

  function tutorialUrl(kind, id) {
    const key = kind + ":" + id;
    if (!Object.hasOwn(tutorials, key)) return "";
    const number = tutorials[key];
    if (!Number.isSafeInteger(number) || number <= 0) throw new TypeError("无效的教程 ID (" + key + ")");
    return new URL("/" + number + ".html", root.STConfig.urls.siteOrigin).href;
  }

  function categories(catalog) {
    const features = new Map();
    for (const cat of catalog.list()) {
      const visit = (items) => {
        for (const item of items) {
          const { children, ...row } = item;
          const label = labels[row.id];
          if (label) {
            row.searchName = row.name;
            row.searchNameKey = row.nameKey;
            [row.nameKey, row.name] = ["settings.nav.label." + label[0], label[1]];
          }
          row.source = cat;
          features.set(row.id, row);
          if (children) visit(children);
        }
      };
      visit(cat.items);
    }
    return sections.map(([id, name, icon, blocks = []]) => {
      const blocksWithItems = blocks.map(([key, title, ids]) => ({
        key, title, items: ids.map(featureId => {
          const item = features.get(featureId);
          if (!item) throw new Error("设置导航引用了未知功能 " + featureId);
          return item;
        }),
      }));
      return { id, name, nameKey: "settings.nav.page." + id, icon,
        kind: panelKinds.has(id) ? id : "", blocks: blocksWithItems, items: blocksWithItems.flatMap(block => block.items) };
    });
  }

  /** 返回独立设置页的分类，未知目标保留错误状态供页面反馈 */
  function location(category) {
    if (category === null || category === "") return "general";
    if (category === "extension-settings") return "sync-backup";
    return sections.some(([id]) => id === category) ? category : null;
  }

  root.STSettingsNavigation = Object.freeze({ groups, categories, location, tutorialUrl });
})(globalThis);
