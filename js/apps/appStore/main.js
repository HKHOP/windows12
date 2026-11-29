import WindowManager from '../../modules/windowManager.js';
import AppSystem from '../../modules/appSystem.js';
import AppIcons from '../../modules/appIcons.js';
import { AppMetadata } from '../../modules/taskbar.js';
import AppLoader from '../../modules/appLoader.js';
import Packages from '../../modules/packages.js';
import Permissions from '../../modules/permissions.js';
import Popup from '../../modules/popup.js';
import CrashMonitor from '../../modules/crashMonitor.js';
import Notifications from '../../modules/notifications.js';
import { liveMode } from '../../modules/siteBase.js';

const AppStore = (() => {
    const icon = AppIcons.get('appStore');
    const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const STORE_CSS = `<style>
.store-filterbar { display:flex; align-items:flex-end; gap:10px; flex-wrap:wrap; background:#202020; border:1px solid #333; border-radius:10px; padding:10px 12px; margin-bottom:12px; }
.store-filter { display:flex; flex-direction:column; gap:4px; min-width:130px; flex:1 1 130px; max-width:210px; }
.store-filter > span { font-size:10px; text-transform:uppercase; letter-spacing:.45px; color:#888; font-weight:600; }
.store-filter select { width:100%; background:#2b2b2b; border:1px solid #444; border-radius:6px; color:#eee; padding:7px 9px; font-size:12px; outline:none; color-scheme:dark; }
.store-filter select:hover { border-color:#5a5a5a; } .store-filter select:focus { border-color:#0078D4; }
.store-filter-reset { align-self:flex-end; background:transparent; border:1px solid #444; color:#ccc; border-radius:6px; padding:7px 12px; font-size:12px; cursor:pointer; }
.store-filter-reset:hover { background:#333; color:#fff; }
.store-filter-summary { display:flex; align-items:center; gap:6px; flex-wrap:wrap; font-size:11px; color:#888; margin:-2px 0 14px; }
.store-filter-tag { background:rgba(0,120,212,.15); border:1px solid rgba(0,120,212,.35); color:#7cc4ff; border-radius:10px; padding:1px 7px; }
.store-results-title { display:flex; align-items:flex-end; justify-content:space-between; gap:12px; flex-wrap:wrap; margin-bottom:14px; }
.store-results-title h2 { font-size:24px; font-weight:700; margin:0 0 4px; } .store-results-title p { margin:0; font-size:13px; color:#888; }
.store-results-count { font-size:12px; color:#aaa; white-space:nowrap; }
@media (max-width: 620px) { .store-filter { max-width:none; } .store-filter-reset { width:100%; } }
</style>`;

    // Catalog is built from app manifests (js/apps/*/manifest.json, "store" block).
    // Built lazily on launch: app modules must not call AppLoader at import
    // time (circular import via registry.js leaves it uninitialized).
    let appDetails = {};
    let storeApps = [];
    let currentTab = 'home';

    const starSvg = (size = 12) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="#FFC107"><path d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.3 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8L12 2z"/></svg>`;

    function isIframeApp(mOrId) {
        if (!mOrId) return false;
        if (typeof mOrId === 'object') {
            return !!(mOrId['iframe-app'] || mOrId.iframeApp || mOrId.store?.['iframe-app'] || mOrId.store?.iframeApp);
        }
        const d = appDetails[mOrId];
        if (d && (d['iframe-app'] !== undefined || d.iframeApp !== undefined)) {
            return !!(d['iframe-app'] || d.iframeApp);
        }
        const man = AppLoader.getManifest(mOrId);
        return !!(man && (man['iframe-app'] || man.iframeApp));
    }

    function refreshCatalog() {
        appDetails = {};
        AppLoader.getStoreApps().forEach(m => {
            const iframe = isIframeApp(m);
            appDetails[m.id] = Object.assign({
                name: m.name,
                'iframe-app': iframe,
                iframeApp: iframe
            }, m.store);
        });
        storeApps = AppLoader.getStoreApps().map(m => m.id);
    }

    // Which apps are installed. The catalog (registry) is one source, but
    // the folders on disk are the truth: an app is installed when its folder
    // is there. Both are merged, so the Store never shows "Get" for an app
    // that is really installed.
    function getInstalled() {
        AppLoader.refreshInstalled();
        const ids = new Set(AppSystem.getInstalledApps());
        try {
            Packages.rescan();
            for (const rec of Packages.getInstalled()) {
                if (rec && rec.id) ids.add(rec.id);
            }
        } catch (e) { /* the packages are not ready yet */ }
        return [...ids];
    }

    // Services are uninstall-only: installable, but never launchable, so no
    // Open button anywhere — Uninstall instead.
    function isService(id) {
        try {
            return AppLoader.isService(id);
        } catch (e) {
            return false;
        }
    }

    function uninstallBtnHtml(id, wide) {
        return `<button class="store-uninstall-btn" data-app="${id}" style="background:transparent;border:1px solid #4d4d4d;color:#ccc;${wide ? 'padding:10px 32px;border-radius:6px;font-size:13px;' : 'padding:6px;border-radius:4px;font-size:12px;width:100%;'}font-weight:600;cursor:pointer;transition:background 0.2s;">Uninstall</button>`;
    }

    function isGame(id) {
        return (appDetails[id]?.category || '') === 'Games';
    }

    function gameIds() {
        return storeApps.filter(isGame);
    }

    function appIds() {
        return storeApps.filter(id => !isGame(id));
    }

    // Version comparison helper (semver-like: major.minor.patch)
    function parseVersion(v) {
        if (!v) return [0, 0, 0];
        return String(v).split('.').map(n => parseInt(n, 10) || 0);
    }
    function versionGreater(a, b) {
        const pa = parseVersion(a), pb = parseVersion(b);
        for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
            const ca = pa[i] || 0, cb = pb[i] || 0;
            if (ca > cb) return true;
            if (ca < cb) return false;
        }
        return false;
    }

    // Get installed version from package manifest
    function getInstalledVersion(id) {
        const rec = Packages.getRecord(id);
        if (rec && rec.manifest && rec.manifest.version) return rec.manifest.version;
        return null;
    }

    // Get store version from app manifest
    function getStoreVersion(id) {
        const m = AppLoader.getManifest(id);
        return m && m.version ? m.version : null;
    }

    // Check if an update is available
    function hasUpdate(id) {
        const installed = getInstalledVersion(id);
        const store = getStoreVersion(id);
        return installed && store && versionGreater(store, installed);
    }

    function libraryIds() {
        const installed = new Set(getInstalled());
        return storeApps.filter(id => installed.has(id));
    }

    function ratingOf(id) {
        return parseFloat(appDetails[id]?.rating) || 0;
    }

    function byRating(a, b) {
        return ratingOf(b) - ratingOf(a);
    }

    // Manifests have drifted on capitalisation ("Developer tools" vs
    // "Developer Tools"); folding on case keeps one chip per category.
    function categoryKey(value) {
        return String(value || 'Other').toLowerCase();
    }

    function categoryOf(id) {
        return appDetails[id]?.category || 'Other';
    }

    function inCategory(id, filter) {
        return categoryKey(categoryOf(id)) === categoryKey(filter);
    }

    function nonGameCategories() {
        const seen = new Map();
        appIds().forEach(id => {
            const label = categoryOf(id);
            const key = categoryKey(label);
            if (!seen.has(key)) seen.set(key, label);
        });
        return [...seen.values()].sort();
    }

    function featuredId(ids, rotate) {
        if (!ids.length) return null;
        const sorted = [...ids].sort(byRating);
        if (!rotate || sorted.length < 2) return sorted[0];
        const day = new Date().toISOString().slice(0, 10);
        let seed = 0;
        for (let i = 0; i < day.length; i++) seed = (seed * 31 + day.charCodeAt(i)) >>> 0;
        const pool = sorted.slice(0, Math.min(6, sorted.length));
        return pool[seed % pool.length];
    }

    function byReviews(a, b) {
        const ra = parseFloat(appDetails[a]?.reviews) || 0;
        const rb = parseFloat(appDetails[b]?.reviews) || 0;
        if (rb !== ra) return rb - ra;
        return byRating(a, b);
    }

    function appIconHtml(appId, size = 48) {
        const icon = AppIcons.get(appId);
        if (icon) {
            // Package icons render as an <img> that already fills its box;
            // legacy inline SVGs get explicit pixel dimensions.
            const sized = icon.includes('<img')
                ? icon
                : icon.replace(/<svg/, `<svg width="${size}" height="${size}"`);
            return `<div style="width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;border-radius:${size > 40 ? 10 : 8}px;overflow:hidden;flex-shrink:0;">${sized}</div>`;
        }
        const meta = AppMetadata.get(appId);
        return `<div style="width:${size}px;height:${size}px;background:#555;border-radius:${size > 40 ? 10 : 8}px;display:flex;align-items:center;justify-content:center;color:white;font-weight:600;font-size:${size * 0.4}px;flex-shrink:0;">${(meta?.name || '?')[0]}</div>`;
    }

    function ratingHtml(id) {
        const d = appDetails[id];
        if (!d || d.rating == null) return '';
        return `<span style="display:inline-flex;align-items:center;gap:4px;font-size:12px;color:#ccc;">${starSvg(12)}${d.rating}${d.reviews ? `<span style="color:#888;">(${d.reviews})</span>` : ''}</span>`;
    }

    function installBtnHtml(id) {
        const installed = getInstalled().includes(id);
        if (installed) {
            if (isService(id)) return uninstallBtnHtml(id, false);
            const updateAvailable = hasUpdate(id);
            if (updateAvailable) {
                const storeVer = getStoreVersion(id) || '';
                const installedVer = getInstalledVersion(id) || '';
                return `<button class="store-update-btn" data-app="${id}" title="Update from ${installedVer} to ${storeVer}" style="background:#107C10;border:none;color:white;padding:6px;border-radius:4px;font-weight:600;cursor:pointer;font-size:12px;width:100%;transition:background 0.2s;">Update</button>`;
            }
            return `<button class="store-open-btn" data-app="${id}" style="background:rgba(255,255,255,0.1);border:none;color:white;padding:6px;border-radius:4px;font-weight:600;cursor:pointer;font-size:12px;width:100%;transition:background 0.2s;">Open</button>`;
        }
        return `<button class="store-install-btn" data-app="${id}" style="background:#0078D4;border:none;color:white;padding:6px;border-radius:4px;font-weight:600;cursor:pointer;font-size:12px;width:100%;transition:background 0.2s;">Install</button>`;
    }

    function appCardHtml(id) {
        const d = appDetails[id];
        if (!d) return '';
        const iframe = isIframeApp(id);
        const typeBadge = iframe
            ? `<span style="font-size:10px;font-weight:600;padding:1px 6px;border-radius:3px;background:rgba(255,185,0,0.15);color:#ffb900;border:1px solid rgba(255,185,0,0.3);flex-shrink:0;">Iframe</span>`
            : `<span style="font-size:10px;font-weight:600;padding:1px 6px;border-radius:3px;background:rgba(255,255,255,0.08);color:#aaa;border:1px solid rgba(255,255,255,0.12);flex-shrink:0;">Native</span>`;
        return `<div class="store-app-card" data-app="${id}" style="background:#2a2a2a;border-radius:8px;padding:16px;width:220px;display:flex;flex-direction:column;gap:12px;border:1px solid #333;cursor:pointer;transition:background 0.2s;flex-shrink:0;">
            <div style="display:flex;align-items:center;gap:12px;">
                ${appIconHtml(id, 48)}
                <div style="min-width:0;flex:1;">
                    <div style="font-weight:600;font-size:13px;margin-bottom:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${d.name}</div>
                    <div style="font-size:11px;color:#888;display:flex;align-items:center;justify-content:space-between;gap:4px;">
                        <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${d.category || ''}</span>
                        ${typeBadge}
                    </div>
                </div>
            </div>
            <p style="font-size:12px;color:#aaa;line-height:1.4;margin:0;">${(d.description || '').slice(0, 80)}...</p>
            <div style="font-size:11px;color:#888;">${ratingHtml(id)}</div>
            ${installBtnHtml(id)}
        </div>`;
    }

    function rowHtml(title, ids) {
        if (!ids.length) return '';
        return `<div>
            <h3 style="font-size:16px;font-weight:600;color:white;margin:0 0 12px 0;">${title}</h3>
            <div style="display:flex;gap:16px;overflow-x:auto;padding-bottom:8px;">${ids.map(appCardHtml).join('')}</div>
        </div>`;
    }

    function heroHtml(id, eyebrow) {
        const d = appDetails[id];
        if (!d) return '';
        const bg = d.screenshots?.[0]?.bg || 'linear-gradient(135deg, #0f2027, #203a43, #2c5364)';
        const installed = getInstalled().includes(id);
        const updateAvailable = hasUpdate(id);
        const storeVer = getStoreVersion(id);
        const installedVer = getInstalledVersion(id);
        const iframe = isIframeApp(id);
        const typeBadge = iframe
            ? `<span style="font-size:11px;font-weight:600;padding:2px 8px;border-radius:4px;background:rgba(255,185,0,0.2);color:#ffb900;border:1px solid rgba(255,185,0,0.35);">Iframe</span>`
            : `<span style="font-size:11px;font-weight:600;padding:2px 8px;border-radius:4px;background:rgba(255,255,255,0.1);color:#aaa;border:1px solid rgba(255,255,255,0.15);">Native</span>`;
        const versionBadge = updateAvailable && storeVer && installedVer
            ? `<span style="background:#107C10;color:white;padding:2px 8px;border-radius:4px;font-size:11px;font-weight:600;">Update: ${installedVer} → ${storeVer}</span>`
            : '';
        return `<div style="background:${bg};border-radius:12px;padding:36px;display:flex;align-items:center;gap:28px;position:relative;overflow:hidden;border:1px solid #333;min-height:260px;">
            <div style="position:absolute;right:-30px;top:50%;transform:translateY(-50%);opacity:0.18;pointer-events:none;">${appIconHtml(id, 220)}</div>
            <div style="z-index:2;">${appIconHtml(id, 120)}</div>
            <div style="z-index:2;flex:1;min-width:0;">
                ${eyebrow ? `<div style="font-size:12px;font-weight:600;letter-spacing:1px;text-transform:uppercase;color:#9ecfff;margin-bottom:8px;">${eyebrow}</div>` : ''}
                <h1 style="font-size:40px;font-weight:700;margin:0 0 8px 0;">${d.name}</h1>
                <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;font-size:12px;color:#ddd;flex-wrap:wrap;">
                    <span style="color:#9ecfff;">${d.category || ''}</span><span>•</span>${typeBadge}<span>•</span>${ratingHtml(id)}<span>•</span><span>Free</span>
                    ${versionBadge}
                </div>
                <p style="color:#eee;font-size:14px;max-width:480px;margin:0 0 20px 0;">${(d.description || '').slice(0, 140)}...</p>
                <div style="display:flex;gap:12px;">
                    ${installed
                        ? (isService(id)
                            ? uninstallBtnHtml(id, true)
                            : updateAvailable
                                ? `<button class="store-update-btn" data-app="${id}" style="background:#107C10;border:none;color:white;padding:10px 36px;border-radius:6px;font-weight:600;cursor:pointer;font-size:13px;">Update</button>`
                                : `<button class="store-open-btn" data-app="${id}" style="background:rgba(255,255,255,0.15);border:1px solid rgba(255,255,255,0.25);color:white;padding:10px 36px;border-radius:6px;font-weight:600;cursor:pointer;font-size:13px;">Open</button>`)
                        : `<button class="store-install-btn" data-app="${id}" style="background:#0078D4;border:none;color:white;padding:10px 36px;border-radius:6px;font-weight:600;cursor:pointer;font-size:13px;">Get</button>`}
                    <button class="store-details-btn" data-app="${id}" style="background:rgba(0,0,0,0.35);border:1px solid rgba(255,255,255,0.2);color:white;padding:10px 24px;border-radius:6px;font-weight:600;cursor:pointer;font-size:13px;">Details</button>
                </div>
            </div>
        </div>`;
    }

    function sidebarHtml(activeTab) {
        const tab = (id, label, svgPath) => {
            const active = id === activeTab;
            return `<div class="store-nav-item" data-tab="${id}" style="display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:6px;cursor:pointer;${active ? 'background:rgba(255,255,255,0.08);color:white;' : 'color:#aaa;'}margin-bottom:4px;font-size:13px;">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">${svgPath}</svg>
                <span>${label}</span>
            </div>`;
        };
        return `<div style="width:240px;background:#252526;display:flex;flex-direction:column;padding:12px 8px;border-right:1px solid #333;flex-shrink:0;">
            <div style="display:flex;align-items:center;gap:10px;padding:8px 12px;margin-bottom:16px;">
                ${appIconHtml('appStore', 24)}
                <span style="font-weight:600;font-size:15px;">Microsoft Store</span>
            </div>
            ${tab('home', 'Home', '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>')}
            ${tab('apps', 'Apps', '<rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>')}
            ${tab('gaming', 'Gaming', '<line x1="6" y1="12" x2="18" y2="12"/><line x1="12" y1="6" x2="12" y2="18"/>')}
            <div style="flex:1;"></div>
            ${tab('library', 'Library', '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>')}
        </div>`;
    }

    function topBarHtml(backBtn = false, query = '') {
        return `<div style="padding:16px 24px;display:flex;align-items:center;${backBtn ? 'gap:16px;' : 'justify-content:space-between;'}position:sticky;top:0;background:#181818;z-index:10;">
            ${backBtn ? `<button class="store-back-btn" style="background:none;border:none;color:white;cursor:pointer;padding:8px;display:flex;align-items:center;justify-content:center;border-radius:6px;transition:background 0.2s;">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 18 9 12 15 6"/></svg>
            </button>` : ''}
            <div style="display:flex;align-items:center;background:#2d2d2d;border:1px solid #3d3d3d;border-radius:20px;padding:6px 16px;${backBtn ? 'flex:1;' : 'width:400px;'}gap:10px;">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#888" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                <input type="text" class="store-search" placeholder="Search apps, games, and more" value="${query.replace(/"/g, '&quot;')}" style="background:none;border:none;color:white;outline:none;font-size:13px;width:100%;">
            </div>
            ${!backBtn ? `<div style="width:32px;height:32px;background:var(--accent-color,#0078D4);border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:600;font-size:13px;">U</div>` : ''}
        </div>`;
    }

    function shellHtml(activeTab, contentHtml, query = '') {
        return `${STORE_CSS}
            <div style="display:flex;height:100%;background:#1e1e1e;color:white;font-family:'Segoe UI',sans-serif;overflow:hidden;">
                ${sidebarHtml(activeTab)}
                <div class="store-main" style="flex:1;display:flex;flex-direction:column;overflow-y:auto;background:#181818;">
                    ${topBarHtml(false, query)}
                    <div class="store-content" style="padding:0 24px 32px 24px;display:flex;flex-direction:column;gap:24px;">
                        ${contentHtml}
                    </div>
                </div>
            </div>
        `;
    }

    // ---------- Tab views ----------

    function getHomeContent() {
        const apps = appIds().sort(byRating);
        const games = gameIds().sort(byRating);
        const trending = appIds().sort(byReviews);
        const featured = featuredId(storeApps, true);
        const cats = nonGameCategories();
        const catColors = ['#0078D4', '#107C10', '#8E24AA', '#E65100', '#00838F', '#5C6BC0', '#C2185B'];

        const newAppIds = [
            'bluesky', 'tvmaze', 'anilist', 'openLibrary', 'internetArchive',
            'whatsapp', 'facebook', 'instagram', 'twitter', 'telegram', 'snapchat', 'pinterest', 'tumblr',
            'gmail', 'googleDrive', 'googleDocs', 'googleCalendar', 'outlook', 'notion', 'trello', 'slack',
            'teams', 'evernote', 'dropbox', 'chatgpt', 'googleTranslate',
            'youtube', 'netflix', 'spotify', 'twitch', 'hulu', 'disneyPlus',
            'amazon', 'ebay', 'aliexpress', 'github', 'stackOverflow', 'wikipedia', 'googleMaps', 'reddit',
            'medium', 'zoom', 'googleMeet', 'canva', 'figma', 'duolingo'
        ].filter(id => storeApps.includes(id));

        const pickedCategories = cats.slice(0, 5);

        return `
            ${featured ? heroHtml(featured, "Today's pick") : ''}
            ${rowHtml('New & noteworthy', newAppIds.slice(0, 10))}
            ${rowHtml('Trending apps', trending.slice(0, 10))}
            ${rowHtml('Popular apps', apps.slice(0, 10))}
            ${rowHtml('Native apps', apps.filter(id => !isIframeApp(id)).slice(0, 10))}
            ${rowHtml('Popular games', games.slice(0, 10))}
            ${pickedCategories.map((c, i) => rowHtml(c, apps.filter(id => inCategory(id, c)).slice(0, 10))).join('')}
            <div>
                <h3 style="font-size:16px;font-weight:600;color:white;margin:0 0 12px 0;">Browse by category</h3>
                <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:12px;">
                    <div class="store-cat-tile" data-cat="__games" style="background:linear-gradient(135deg,#3a1c71,#d76d77);border-radius:10px;padding:18px;cursor:pointer;border:1px solid #333;">
                        <div style="font-size:15px;font-weight:600;">Games</div>
                        <div style="font-size:12px;color:#eee;">${games.length} item${games.length !== 1 ? 's' : ''}</div>
                    </div>
                    ${cats.map((c, i) => {
                        const count = apps.filter(id => inCategory(id, c)).length;
                        return `<div class="store-cat-tile" data-cat="${c.replace(/"/g, '&quot;')}" style="background:linear-gradient(135deg,${catColors[i % catColors.length]},#1e1e1e);border-radius:10px;padding:18px;cursor:pointer;border:1px solid #333;">
                            <div style="font-size:15px;font-weight:600;">${c}</div>
                            <div style="font-size:12px;color:#ccc;">${count} app${count !== 1 ? 's' : ''}</div>
                        </div>`;
                    }).join('')}
                </div>
            </div>
        `;
    }

    function sortApps(ids, sort) {
        if (sort === 'name') return ids.sort((a, b) => String(appDetails[a]?.name || '').localeCompare(String(appDetails[b]?.name || '')));
        if (sort === 'reviews') return ids.sort(byReviews);
        return ids.sort(byRating);
    }

    function filterTagsHtml(category, type, sort) {
        const tags = [];
        if (category && category !== 'All') tags.push(category);
        if (type && type !== 'all') tags.push(type === 'native' ? 'Native only' : 'Iframe only');
        if (sort && sort !== 'rating') tags.push(sort === 'reviews' ? 'Most reviewed' : 'Name A–Z');
        return tags.length ? `<div class='store-filter-summary'><span>Filtered by</span>${tags.map(t => `<span class='store-filter-tag'>${esc(t)}</span>`).join('')}</div>` : '';
    }

    function filterBarHtml(opts = {}, showCategory = true) {
        const category = opts.category || 'All';
        const type = opts.type || 'all';
        const sort = opts.sort || 'rating';
        const cats = showCategory ? nonGameCategories() : [];
        const typeNames = { all: showCategory ? 'All apps' : 'All games', native: 'Native', iframe: 'Iframe / web' };
        const sortNames = { rating: 'Top rated', reviews: 'Most reviewed', name: 'Name A–Z' };
        const selected = (showCategory && category !== 'All') || type !== 'all' || sort !== 'rating';
        return `<div class='store-filterbar'>
            ${showCategory ? `<label class='store-filter'><span>Category</span><select data-store-filter='category'>${['All', ...cats].map(c => {
                const count = c === 'All' ? appIds().length : appIds().filter(id => inCategory(id, c)).length;
                return `<option value='${esc(c)}'${categoryKey(c) === categoryKey(category) ? ' selected' : ''}>${esc(c)} (${count})</option>`;
            }).join('')}</select></label>` : ''}
            <label class='store-filter'><span>App type</span><select data-store-filter='type'>${Object.keys(typeNames).map(k => `<option value='${k}'${type === k ? ' selected' : ''}>${typeNames[k]}</option>`).join('')}</select></label>
            <label class='store-filter'><span>Sort by</span><select data-store-filter='sort'>${Object.keys(sortNames).map(k => `<option value='${k}'${sort === k ? ' selected' : ''}>${sortNames[k]}</option>`).join('')}</select></label>
            ${selected ? `<button class='store-filter-reset' type='button' data-filter-reset='1'>Reset filters</button>` : ''}
        </div>`;
    }

    function getAppsContent(opts = {}) {
        const category = opts.category || 'All';
        const type = opts.type || 'all';
        const sort = opts.sort || 'rating';
        const base = appIds();
        let ids = base.slice();
        if (category !== 'All') ids = ids.filter(id => inCategory(id, category));
        if (type === 'native') ids = ids.filter(id => !isIframeApp(id));
        else if (type === 'iframe') ids = ids.filter(id => isIframeApp(id));
        sortApps(ids, sort);
        return `
            <div>
                <div class='store-results-title'>
                    <div><h2>Apps</h2><p>Native and web apps for Windows 12</p></div>
                    <div class='store-results-count'>${ids.length} of ${base.length} apps</div>
                </div>
                ${filterBarHtml({ category, type, sort }, true)}
                ${filterTagsHtml(category, type, sort)}
                ${ids.length
                    ? `<div style="display:flex;gap:16px;flex-wrap:wrap;">${ids.map(appCardHtml).join('')}</div>`
                    : `<div style="padding:40px;text-align:center;color:#888;font-size:13px;">No apps match these filters. Try another category or app type.</div>`}
            </div>
        `;
    }

    function getGamingContent(opts = {}) {
        const type = opts.type || 'all';
        const sort = opts.sort || 'rating';
        let games = gameIds();
        if (type === 'native') games = games.filter(id => !isIframeApp(id));
        else if (type === 'iframe') games = games.filter(id => isIframeApp(id));
        sortApps(games, sort);
        const featuredGame = featuredId(games);
        return `
            <div class='store-results-title'>
                <div><h2>Gaming</h2><p>Games built for Windows 12 and the web</p></div>
                <div class='store-results-count'>${games.length} game${games.length === 1 ? '' : 's'}</div>
            </div>
            ${filterBarHtml({ type, sort }, false)}
            ${filterTagsHtml('All', type, sort)}
            ${featuredGame ? heroHtml(featuredGame, 'Featured game') : ''}
            <div>
                <h3 style="font-size:16px;font-weight:600;color:white;margin:0 0 12px 0;">All games</h3>
                ${games.length
                    ? `<div style="display:flex;gap:16px;flex-wrap:wrap;">${games.map(appCardHtml).join('')}</div>`
                    : `<div style="padding:40px;text-align:center;color:#888;font-size:13px;">No games match these filters.</div>`}
            </div>
        `;
    }

    function getLibraryContent() {
        const ids = libraryIds().sort((a, b) => (appDetails[a]?.name || '').localeCompare(appDetails[b]?.name || ''));
        const updates = ids.filter(hasUpdate);
        const hasUpdates = updates.length > 0;
        if (!ids.length) {
            return `
                <div>
                    <h2 style="font-size:24px;font-weight:700;margin:0 0 4px 0;">Library</h2>
                    <div style="font-size:13px;color:#888;margin-bottom:16px;">Everything you've installed from the Store lives here</div>
                    <div style="padding:60px 20px;text-align:center;color:#888;font-size:13px;background:#222;border-radius:12px;border:1px solid #333;">
                        <div style="font-size:15px;font-weight:600;color:#ccc;margin-bottom:8px;">Your library is empty</div>
                        Find apps and games in the Apps and Gaming tabs to get started.
                    </div>
                </div>
            `;
        }
        return `
            <div>
                <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;">
                    <div>
                        <h2 style="font-size:24px;font-weight:700;margin:0 0 4px 0;">Library</h2>
                        <div style="font-size:13px;color:#888;">${ids.length} installed app${ids.length !== 1 ? 's' : ''}${hasUpdates ? ` • ${updates.length} update${updates.length !== 1 ? 's' : ''} available` : ''}</div>
                    </div>
                    ${hasUpdates ? `<button class="store-update-all-btn" style="background:#107C10;border:none;color:white;padding:8px 20px;border-radius:6px;font-weight:600;cursor:pointer;font-size:12px;">Update all (${updates.length})</button>` : ''}
                </div>
                <div style="display:flex;flex-direction:column;gap:8px;">
                    ${ids.map(id => {
                        const d = appDetails[id];
                        const scope = (Packages.getRecord(id) || {}).scope === 'system' ? 'All users' : 'This user';
                        const installedVer = getInstalledVersion(id);
                        const storeVer = getStoreVersion(id);
                        const updateAvailable = hasUpdate(id);
                        const versionHtml = installedVer
                            ? `<div style="font-size:11px;color:#888;">v${installedVer}${updateAvailable && storeVer ? ` <span style="color:#107C10;font-weight:600;">→ ${storeVer} available</span>` : ''}</div>`
                            : '';
                        return `<div style="display:flex;align-items:center;gap:14px;background:#222;border:1px solid #333;border-radius:10px;padding:12px 16px;">
                            ${appIconHtml(id, 44)}
                            <div style="flex:1;min-width:0;">
                                <div style="font-size:14px;font-weight:600;">${d.name}</div>
                                <div style="font-size:12px;color:#888;">${d.category || ''}${d.size ? ` • ${d.size}` : ''} • ${scope}</div>
                                ${versionHtml}
                            </div>
                            ${isService(id) ? '' : (updateAvailable
                                ? `<button class="store-update-btn" data-app="${id}" style="background:#107C10;border:none;color:white;padding:8px 20px;border-radius:6px;font-weight:600;cursor:pointer;font-size:12px;">Update</button>`
                                : `<button class="store-open-btn" data-app="${id}" style="background:rgba(255,255,255,0.1);border:none;color:white;padding:8px 24px;border-radius:6px;font-weight:600;cursor:pointer;font-size:12px;">Open</button>`)}
                            <button class="store-uninstall-btn" data-app="${id}" style="background:transparent;border:1px solid #4d4d4d;color:#ccc;padding:8px 20px;border-radius:6px;cursor:pointer;font-size:12px;">Uninstall</button>
                        </div>`;
                    }).join('')}
                </div>
            </div>
        `;
    }

    function getSearchContent(query) {
        const q = query.trim().toLowerCase();
        const ids = storeApps.filter(id => {
            const d = appDetails[id];
            if (!d) return false;
            return (d.name || '').toLowerCase().includes(q) || (d.category || '').toLowerCase().includes(q) || (d.description || '').toLowerCase().includes(q);
        });
        return `
            <div>
                <h2 style="font-size:24px;font-weight:700;margin:0 0 4px 0;">Results for "${query.replace(/</g, '&lt;')}"</h2>
                <div style="font-size:13px;color:#888;margin-bottom:16px;">${ids.length} match${ids.length !== 1 ? 'es' : ''}</div>
                ${ids.length
                    ? `<div style="display:flex;gap:16px;flex-wrap:wrap;">${ids.map(appCardHtml).join('')}</div>`
                    : `<div style="padding:40px;text-align:center;color:#888;font-size:13px;">No apps or games match your search.</div>`}
            </div>
        `;
    }

    function permissionsHtml(appId) {
        const perms = Permissions.getDeclared(appId);
        const rows = perms.length > 0
            ? perms.map(p => {
                const meta = Permissions.getCatalog()[p];
                return `<div style="display:flex;gap:8px;align-items:flex-start;font-size:12px;padding:5px 0;">
                    <span style="width:16px;height:16px;display:inline-flex;flex-shrink:0;margin-top:1px;color:#ccc;">${Permissions.iconFor(p)}</span>
                    <span><span style="color:#ccc;">${meta.label}</span><br><span style="font-size:11px;color:#888;">${meta.description}</span></span>
                </div>`;
            }).join('')
            : '<div style="font-size:12px;color:#888;">No special permissions required.</div>';
        return `<div style="background:#222;border-radius:8px;padding:16px;margin-bottom:20px;">
            <h3 style="font-size:13px;font-weight:600;margin-bottom:8px;">Permissions</h3>
            ${rows}
        </div>`;
    }

    function getDetailContent(appId) {
        const app = appDetails[appId];
        if (!app) return shellHtml(currentTab, getHomeContent());
        const installed = getInstalled().includes(appId);
        const isInstalled = installed;

        const discoverApps = storeApps.filter(id => id !== appId).slice(0, 3);

        return `
            <div style="display:flex;height:100%;background:#1e1e1e;color:white;font-family:'Segoe UI',sans-serif;overflow:hidden;">
                ${sidebarHtml(currentTab)}
                <div class="store-main" style="flex:1;display:flex;flex-direction:column;overflow-y:auto;background:#181818;">
                    ${topBarHtml(true)}
                    <div style="padding:0 24px 32px 24px;display:flex;gap:32px;">
                        <div style="flex:1;min-width:0;">
                            <div style="display:flex;gap:20px;margin-bottom:24px;">
                                <div style="width:100px;height:100px;border-radius:16px;display:flex;align-items:center;justify-content:center;flex-shrink:0;overflow:hidden;">
                                    ${appIconHtml(appId, 100)}
                                </div>
                                <div style="flex:1;min-width:0;">
                                    <h1 style="font-size:28px;font-weight:600;margin:0 0 4px 0;">${app.name}</h1>
                                    <div style="font-size:13px;color:#888;margin-bottom:4px;">${app.developer || ''}</div>
                                    <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px;flex-wrap:wrap;">
                                        <span style="font-size:12px;color:#0078D4;">${app.category || ''}</span>
                                        <span style="font-size:12px;color:#888;">•</span>
                                        ${ratingHtml(appId)}
                                    </div>
                                    ${isIframeApp(appId) ? `<div style="background:rgba(255,185,0,0.1);border:1px solid rgba(255,185,0,0.35);border-radius:6px;padding:10px 14px;margin-bottom:12px;font-size:12px;color:#ffb900;display:flex;gap:10px;align-items:flex-start;">
                                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="flex-shrink:0;margin-top:1px;"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                                        <span><strong>Iframe app</strong> — Filesystem capability for these apps is not available, plus other restrictions for iframes on this OS.</span>
                                    </div>` : ''}
                                    ${isInstalled
                                        ? (isService(appId)
                                            ? uninstallBtnHtml(appId, true)
                                            : hasUpdate(appId)
                                                ? `<button class="store-update-btn" data-app="${appId}" style="background:#107C10;border:none;color:white;padding:10px 32px;border-radius:6px;font-weight:600;cursor:pointer;font-size:13px;transition:background 0.2s;">Update</button>`
                                                : `<button class="store-open-btn" data-app="${appId}" style="background:rgba(255,255,255,0.1);border:none;color:white;padding:10px 32px;border-radius:6px;font-weight:600;cursor:pointer;font-size:13px;transition:background 0.2s;">Open</button>`)
                                        : `<button class="store-install-btn" data-app="${appId}" style="background:#0078D4;border:none;color:white;padding:10px 32px;border-radius:6px;font-weight:600;cursor:pointer;font-size:13px;transition:background 0.2s;">Get</button>`}
                                </div>
                            </div>
                            <div style="margin-bottom:24px;">
                                <h3 style="font-size:14px;font-weight:600;margin-bottom:8px;">Description</h3>
                                <p style="font-size:13px;color:#aaa;line-height:1.6;margin:0;">${app.description || ''}</p>
                            </div>
                            <div style="margin-bottom:24px;">
                                <h3 style="font-size:14px;font-weight:600;margin-bottom:12px;">Features</h3>
                                <ul style="list-style:none;padding:0;margin:0;">
                                    ${(app.features || []).map(f => `
                                        <li style="font-size:13px;color:#aaa;padding:6px 0;display:flex;align-items:center;gap:8px;">
                                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#4CAF50" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>
                                            ${f}
                                        </li>
                                    `).join('')}
                                </ul>
                            </div>
                            <div style="margin-bottom:24px;">
                                <h3 style="font-size:14px;font-weight:600;margin-bottom:12px;">Screenshots</h3>
                                <div style="display:flex;gap:12px;overflow-x:auto;padding-bottom:8px;">
                                    ${(app.screenshots || []).map(s => `
                                        <div style="min-width:280px;height:160px;background:${s.bg};border-radius:8px;display:flex;align-items:center;justify-content:center;color:white;font-size:14px;font-weight:500;">
                                            ${s.text}
                                        </div>
                                    `).join('')}
                                </div>
                            </div>
                        </div>
                        <div style="width:280px;flex-shrink:0;">
                            <div style="background:#222;border-radius:8px;padding:16px;margin-bottom:20px;">
                                <h3 style="font-size:13px;font-weight:600;margin-bottom:12px;">App Info</h3>
                                <div style="display:flex;flex-direction:column;gap:10px;">
                                    <div style="display:flex;justify-content:space-between;font-size:12px;"><span style="color:#888;">Size</span><span style="color:#ccc;">${app.size || '—'}</span></div>
                                    <div style="display:flex;justify-content:space-between;font-size:12px;"><span style="color:#888;">Age Rating</span><span style="color:#ccc;">${app.ageRating || '—'}</span></div>
                                    <div style="display:flex;justify-content:space-between;font-size:12px;"><span style="color:#888;">Category</span><span style="color:#ccc;">${app.category || ''}</span></div>
                                    <div style="display:flex;justify-content:space-between;font-size:12px;"><span style="color:#888;">App Type</span><span style="font-size:11px;font-weight:600;padding:1px 7px;border-radius:3px;${isIframeApp(appId) ? 'background:rgba(255,185,0,0.15);color:#ffb900;border:1px solid rgba(255,185,0,0.3);' : 'background:rgba(255,255,255,0.08);color:#aaa;border:1px solid rgba(255,255,255,0.15);'}">${isIframeApp(appId) ? 'Iframe' : 'Native'}</span></div>
                                    ${getInstalled().includes(appId) ? `
                                    <div style="display:flex;justify-content:space-between;font-size:12px;"><span style="color:#888;">Installed Version</span><span style="color:#ccc;">${getInstalledVersion(appId) || '—'}</span></div>
                                    <div style="display:flex;justify-content:space-between;font-size:12px;"><span style="color:#888;">Store Version</span><span style="color:${hasUpdate(appId) ? '#107C10;font-weight:600' : '#ccc'}">${getStoreVersion(appId) || '—'}${hasUpdate(appId) ? ' (update available)' : ''}</span></div>
                                    ` : ''}
                                </div>
                            </div>
                            ${isIframeApp(appId) ? `<div style="background:rgba(255,185,0,0.08);border:1px solid rgba(255,185,0,0.3);border-radius:8px;padding:14px 16px;margin-bottom:20px;">
                                <div style="display:flex;gap:10px;align-items:flex-start;">
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ffb900" stroke-width="2" style="flex-shrink:0;margin-top:1px;"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                                    <div>
                                        <div style="font-size:12px;font-weight:600;color:#ffb900;margin-bottom:4px;">Iframe App</div>
                                        <div style="font-size:11px;color:#cca000;line-height:1.5;">Filesystem capability for these apps is not available, plus other restrictions for iframes on this OS.</div>
                                    </div>
                                </div>
                            </div>` : ''}
                            ${permissionsHtml(appId)}
                            <div style="background:#222;border-radius:8px;padding:16px;">
                                <h3 style="font-size:13px;font-weight:600;margin-bottom:12px;">Discover more</h3>
                                <div style="display:flex;flex-direction:column;gap:12px;">
                                    ${discoverApps.map(id => {
                                        const d = appDetails[id];
                                        return `<div class="store-discover-card" data-app="${id}" style="display:flex;align-items:center;gap:10px;cursor:pointer;padding:6px;border-radius:6px;transition:background 0.2s;">
                                            ${appIconHtml(id, 40)}
                                            <div style="flex:1;min-width:0;">
                                                <div style="font-size:12px;font-weight:500;">${d.name}</div>
                                                <div style="font-size:10px;color:#888;">Free</div>
                                            </div>
                                        </div>`;
                                    }).join('')}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    function launch() {
        refreshCatalog();
        currentTab = 'home';
        const win = WindowManager.createWindow('appStore', 'Microsoft Store', icon, shellHtml('home', getHomeContent()), { width: 1000, height: 680 });
        const el = win.element;

        function contentFor(tab, opts = {}) {
            switch (tab) {
                case 'apps': return getAppsContent(opts);
                case 'gaming': return getGamingContent(opts);
                case 'library': return getLibraryContent();
                case 'search': return getSearchContent(opts.query || '');
                default: return getHomeContent();
            }
        }

        function refresh() {
            const body = el.querySelector('.window-body');
            body.innerHTML = shellHtml(currentTab === 'search' ? 'home' : currentTab, contentFor(currentTab, currentOpts));
            wire(body);
        }

        let currentOpts = {};

        function showView(tab, opts = {}) {
            currentTab = tab;
            currentOpts = opts;
            refresh();
        }

        function showAppDetail(appId) {
            const body = el.querySelector('.window-body');
            body.innerHTML = getDetailContent(appId);
            wireDetail(body);
        }

        async function openAppById(appId) {
            if (isService(appId)) return;
            try {
                await AppLoader.launchById(appId);
            } catch (err) {
                CrashMonitor.reportCrash(appId, {
                    message: err && err.message ? err.message : String(err),
                    stack: err && err.stack ? err.stack : '',
                    source: 'launch'
                });
            }
        }

        // Install = real download: ask for consent, pick the install scope,
        // then stream the .w12pkg into the virtual filesystem with progress.
        function askScope() {
            return Popup.pick(
                'Install location',
                'Who should be able to use this app? Installing for all users copies it to Program Files and requires administrator approval.',
                ['Just me', 'All users']
            ).then(choice => {
                if (choice === 'All users') return 'system';
                if (choice === 'Just me') return 'user';
                return null; // cancelled
            });
        }

        function showProgress(appId) {
            const name = (appDetails[appId] && appDetails[appId].name) || appId;
            const overlay = document.createElement('div');
            overlay.className = 'store-progress-overlay';
            overlay.style.cssText = 'position:absolute;inset:0;background:rgba(12,12,12,0.85);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;z-index:50;';
            overlay.innerHTML = `
                <div style="display:flex;align-items:center;gap:14px;">
                    ${appIconHtml(appId, 48)}
                    <div>
                        <div style="font-size:15px;font-weight:600;color:white;">Installing ${name}</div>
                        <div class="store-progress-label" style="font-size:12px;color:#aaa;margin-top:2px;">Starting…</div>
                    </div>
                </div>
                <div style="width:320px;height:6px;border-radius:3px;background:#333;overflow:hidden;">
                    <div class="store-progress-bar" style="width:0%;height:100%;background:#0078D4;transition:width 0.2s;"></div>
                </div>`;
            el.appendChild(overlay);
            return overlay;
        }

        function updateProgress(overlay, ratio, label) {
            const bar = overlay.querySelector('.store-progress-bar');
            const lbl = overlay.querySelector('.store-progress-label');
            if (bar) bar.style.width = Math.round(Math.max(0, Math.min(1, ratio || 0)) * 100) + '%';
            if (lbl && label) lbl.textContent = label + '…';
        }

        async function doInstall(appId, after) {
            const consented = await Permissions.requestInstallConsent(appId);
            if (!consented) { after(); return; }

            const scope = await askScope();
            if (!scope) { after(); return; }

            const overlay = showProgress(appId);
            try {
                await AppSystem.installApp(appId, {
                    scope,
                    onProgress: (ratio, label) => updateProgress(overlay, ratio, label)
                });
            } catch (err) {
                overlay.remove();
                if (err && err.elevationDenied) {
                    Popup.info('Administrator approval required',
                        `${(appDetails[appId] && appDetails[appId].name) || appId} was not installed. Installing for all users needs administrator approval.`);
                } else {
                    Popup.error('Install failed', (err && err.message) || 'The app could not be installed.');
                }
                after();
                return;
            }
            overlay.remove();
            // In a Live session the install lives in memory only: say so, so
            // the missing apps after a reload are not a surprise.
            if (liveMode()) {
                Notifications.info('Installed in Live mode',
                    `${(appDetails[appId] && appDetails[appId].name) || appId} is installed in memory and will be removed when this Live session ends.`,
                    { appId: 'appStore' });
            }
            after();
        }

        async function doUninstall(appId, after) {
            try {
                await AppSystem.uninstallApp(appId);
            } catch (err) {
                if (err && err.elevationDenied) {
                    Popup.info('Administrator approval required',
                        `${(appDetails[appId] && appDetails[appId].name) || appId} was not uninstalled. Removing an app installed for all users needs administrator approval.`);
                } else {
                    Popup.error('Uninstall failed', (err && err.message) || 'The app could not be uninstalled.');
                }
            }
            after();
        }

        async function doUpdate(appId, after) {
            const rec = Packages.getRecord(appId);
            const scope = rec?.scope || 'user';

            const overlay = showProgress(appId);
            overlay.querySelector('.store-progress-label').textContent = 'Checking for update…';
            try {
                await AppSystem.updateApp(appId, {
                    onProgress: (ratio, label) => updateProgress(overlay, ratio, label)
                });
            } catch (err) {
                overlay.remove();
                if (err && err.elevationDenied) {
                    Popup.info('Administrator approval required',
                        `${(appDetails[appId] && appDetails[appId].name) || appId} was not updated. Updating a system-wide app needs administrator approval.`);
                } else {
                    Popup.error('Update failed', (err && err.message) || 'The app could not be updated.');
                }
                after();
                return;
            }
            overlay.remove();
            after();
        }

        async function doUpdateAll(after) {
            const updates = libraryIds().filter(hasUpdate);
            if (!updates.length) { after(); return; }

            const overlay = document.createElement('div');
            overlay.className = 'store-progress-overlay';
            overlay.style.cssText = 'position:absolute;inset:0;background:rgba(12,12,12,0.85);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;z-index:50;';
            overlay.innerHTML = `
                <div>
                    <div style="font-size:15px;font-weight:600;color:white;">Updating ${updates.length} app${updates.length !== 1 ? 's' : ''}</div>
                    <div class="store-progress-label" style="font-size:12px;color:#aaa;margin-top:2px;">Starting…</div>
                </div>
                <div style="width:400px;height:6px;border-radius:3px;background:#333;overflow:hidden;">
                    <div class="store-progress-bar" style="width:0%;height:100%;background:#107C10;transition:width 0.2s;"></div>
                </div>`;
            el.appendChild(overlay);

            let completed = 0;
            for (const appId of updates) {
                try {
                    const name = (appDetails[appId] && appDetails[appId].name) || appId;
                    updateProgress(overlay, completed / updates.length, `Updating ${name}`);
                    await AppSystem.updateApp(appId, { onProgress: null }); // individual progress not shown for batch
                } catch (err) {
                    console.error('Update failed for', appId, err);
                }
                completed++;
                updateProgress(overlay, completed / updates.length, `${completed}/${updates.length} updated`);
            }
            updateProgress(overlay, 1, 'All updates complete');
            overlay.remove();
            after();
        }

        function wire(container) {
            container.querySelectorAll('.store-nav-item').forEach(item => {
                item.addEventListener('click', () => showView(item.dataset.tab));
            });

            container.querySelectorAll('.store-app-card').forEach(card => {
                card.addEventListener('click', (e) => {
                    if (e.target.closest('.store-install-btn') || e.target.closest('.store-open-btn')) return;
                    const appId = card.getAttribute('data-app');
                    if (appId && appDetails[appId]) showAppDetail(appId);
                });
                card.addEventListener('mouseenter', () => card.style.background = '#333');
                card.addEventListener('mouseleave', () => card.style.background = '#2a2a2a');
            });

            container.querySelectorAll('.store-cat-tile').forEach(tile => {
                tile.addEventListener('click', () => {
                    const cat = tile.dataset.cat;
                    if (cat === '__games') showView('gaming');
                    else showView('apps', { category: cat });
                });
            });

            container.querySelectorAll('[data-store-filter]').forEach(select => {
                select.addEventListener('change', () => {
                    const key = select.dataset.storeFilter;
                    const next = Object.assign({}, currentOpts, { [key]: select.value });
                    showView(currentTab, next);
                    const again = el.querySelector('[data-store-filter="' + key + '"]');
                    if (again) again.focus();
                });
            });
            container.querySelectorAll('[data-filter-reset]').forEach(btn => {
                btn.addEventListener('click', () => showView(currentTab, {}));
            });

            container.querySelectorAll('.store-details-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const appId = btn.getAttribute('data-app');
                    if (appId && appDetails[appId]) showAppDetail(appId);
                });
            });

            container.querySelectorAll('.store-install-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const appId = btn.getAttribute('data-app');
                    if (!appId) return;
                    doInstall(appId, refresh);
                });
            });

            container.querySelectorAll('.store-open-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const appId = btn.getAttribute('data-app');
                    if (appId) openAppById(appId);
                });
            });

            container.querySelectorAll('.store-uninstall-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const appId = btn.getAttribute('data-app');
                    if (!appId) return;
                    doUninstall(appId, refresh);
                });
            });

            container.querySelectorAll('.store-update-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const appId = btn.getAttribute('data-app');
                    if (!appId) return;
                    doUpdate(appId, refresh);
                });
            });

            container.querySelectorAll('.store-update-all-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    doUpdateAll(refresh);
                });
            });

            container.querySelectorAll('.store-search').forEach(input => {
                input.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter' && input.value.trim()) {
                        showView('search', { query: input.value.trim() });
                    }
                    e.stopPropagation();
                });
            });
        }

        function wireDetail(container) {
            const backBtn = container.querySelector('.store-back-btn');
            if (backBtn) {
                backBtn.addEventListener('click', () => refresh());
                backBtn.addEventListener('mouseenter', () => backBtn.style.background = 'rgba(255,255,255,0.1)');
                backBtn.addEventListener('mouseleave', () => backBtn.style.background = 'none');
            }
            container.querySelectorAll('.store-nav-item').forEach(item => {
                item.addEventListener('click', () => showView(item.dataset.tab));
            });
            container.querySelectorAll('.store-install-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const appId = btn.getAttribute('data-app');
                    if (!appId) return;
                    doInstall(appId, () => showAppDetail(appId));
                });
            });
            container.querySelectorAll('.store-open-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const appId = btn.getAttribute('data-app');
                    if (appId) openAppById(appId);
                });
            });
            container.querySelectorAll('.store-uninstall-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const appId = btn.getAttribute('data-app');
                    if (!appId) return;
                    doUninstall(appId, () => showAppDetail(appId));
                });
            });
            container.querySelectorAll('.store-update-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const appId = btn.getAttribute('data-app');
                    if (!appId) return;
                    doUpdate(appId, () => showAppDetail(appId));
                });
            });
            container.querySelectorAll('.store-discover-card').forEach(card => {
                card.addEventListener('click', () => {
                    const appId = card.getAttribute('data-app');
                    if (appId && appDetails[appId]) showAppDetail(appId);
                });
                card.addEventListener('mouseenter', () => card.style.background = '#333');
                card.addEventListener('mouseleave', () => card.style.background = '');
            });
            container.querySelectorAll('.store-search').forEach(input => {
                input.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter' && input.value.trim()) {
                        showView('search', { query: input.value.trim() });
                    }
                    e.stopPropagation();
                });
            });
        }

        wire(el);
    }

    return { launch, icon };
})();

export default AppStore;
