/*
 * @Author        : Ricky
 * @Url           : sucaijun.com
 * @Email         : Ricky@LiHai.La
 * @Project       : Steam Buff
 * @Description   : Steam 客户端增强小工具
 * @File          : DLC 动态商店数据标记脚本
 * @Read me       : 感谢使用Steam Buff，源码注释齐全，支持二次开发。
 * @Remind        : 二次开发请保留原版权信息，谢谢。
 */
(function() {
    const script = document.currentScript;
    const controller = new AbortController();
    const cancel = () => controller.abort();

    function userData(data) {
        const state = {};
        for (const key of ['rgWishlist', 'rgOwnedPackages', 'rgOwnedApps', 'rgMasterSubApps',
            'rgAutoGrantApps', 'rgPackagesInCart', 'rgAppsInCart']) {
            const ids = data[key];
            if (!Array.isArray(ids)) throw new TypeError('Steam 未返回有效的 ' + key);
            // Steam 已拥有套餐中存在 0 占位，沿用商店所有权核对的口径
            const minimum = key === 'rgOwnedPackages' ? 0 : 1;
            const map = {};
            for (const id of ids) {
                if (!Number.isSafeInteger(id) || id < minimum) throw new TypeError('Steam ID 无效：' + key);
                map[id] = true;
            }
            state['s_' + key] = map;
        }
        for (const key of ['rgIgnoredApps', 'rgIgnoredPackages']) {
            const map = data[key];
            // 忽略项按 ID 判断键是否存在，保留有效的 0 值及空列表
            if (!map || typeof map !== 'object' || (Array.isArray(map) && map.length) ||
                Object.keys(map).some(id => !/^[1-9]\d*$/.test(id))) {
                throw new TypeError('Steam 未返回有效的 ' + key);
            }
            state['s_' + key] = map;
        }
        return state;
    }

    async function fetchUserData(account) {
        const country = JSON.parse(document.getElementById('application_config').dataset.config).COUNTRY;
        if (!/^[A-Z]{2}$/.test(country)) throw new Error('缺少 Steam 商店地区');
        const url = new URL(script.dataset.userdataBase);
        if (url.origin !== location.origin) throw new Error('Steam 动态商店地址无效');
        url.searchParams.set('id', account);
        url.searchParams.set('cc', country);
        const version = window.WebStorage.GetLocal('unUserdataVersion');
        if (version) url.searchParams.set('v', version);

        // ⚠️ 例外：主世界使用当前页面的 Steam 会话，桥接超时或卸载同时取消正文读取
        const response = await fetch(url, {
            credentials: 'same-origin', cache: 'no-store', signal: controller.signal
        });
        if (!response.ok || response.redirected) throw new Error('Steam 动态商店请求失败，HTTP ' + response.status);
        return userData(await response.json());
    }

    async function run() {
        const section = document.querySelector('.game_area_dlc_section');
        const store = window.GDynamicStore;
        const account = window.g_AccountID;
        if (!Number.isSafeInteger(account) || account < 0) throw new Error('Steam 账号状态无效');
        if (!section || !store?.m_bLoadComplete || typeof store.DecorateDynamicItems !== 'function') {
            throw new Error('Steam 动态商店尚未就绪');
        }
        const target = window.$J(section);
        // 访客没有用户数据。登录时须整份核对通过后才可更新页面，不能逐个覆盖宿主字段
        if (account) {
            const state = await fetchUserData(account);
            controller.signal.throwIfAborted();
            if (!section.isConnected || !script.isConnected || store !== window.GDynamicStore ||
                window.g_AccountID !== account || !store.m_bLoadComplete) {
                throw new Error('Steam 账号或商店页面已变化');
            }
            Object.assign(store, state);
        }
        store.DecorateDynamicItems(target, true);
    }

    script.addEventListener('STStoreDLCAbort', cancel);
    run().then(() => {
        script.dispatchEvent(new CustomEvent(script.dataset.event, { detail: { ok: true } }));
    }, error => {
        const detail = { ok: false, error: { name: error.name, message: error.message, stack: error.stack } };
        script.dispatchEvent(new CustomEvent(script.dataset.event, { detail }));
    }).finally(() => script.removeEventListener('STStoreDLCAbort', cancel));
})();
