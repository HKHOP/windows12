// GitHub — native repository explorer with search, profiles, README and star actions.
import { createApp } from '../../sdk/index.js';
import NetworkStatus from '../../modules/networkStatus.js';
import Users from '../../modules/users.js';

const GitHub = (() => {
    const API = 'https://api.github.com';
    const LANGS = { JavaScript: '#f1e05a', TypeScript: '#3178c6', Python: '#3572A5', Rust: '#dea584', Go: '#00ADD8', Java: '#b07219', 'C++': '#f34b7d', C: '#555555', Ruby: '#701516', PHP: '#4F5D95', 'C#': '#178600', Swift: '#F05138', Kotlin: '#A97BFF', HTML: '#e34c26', CSS: '#563d7c', Shell: '#89e051', Vue: '#41b883', Dart: '#00B4AB', Elixir: '#6e4a7e', Haskell: '#5e5086', 'Jupyter Notebook': '#DA5B0B' };
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const fmt = (n) => { const v = Number(n) || 0; if (v >= 1000000) return (v / 1000000).toFixed(1).replace('.0', '') + 'M'; if (v >= 1000) return (v / 1000).toFixed(1).replace('.0', '') + 'k'; return String(v); };
    const safe = (u) => /^https?:\/\//i.test(String(u || '')) ? u : '';
    const timeAgo = (iso) => { const s = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000)); if (s < 3600) return Math.floor(s / 60) + ' minutes ago'; if (s < 86400) return Math.floor(s / 3600) + ' hours ago'; if (s < 2592000) return Math.floor(s / 86400) + ' days ago'; if (s < 31536000) return Math.floor(s / 2592000) + ' months ago'; return Math.floor(s / 31536000) + ' years ago'; };
    const ICON = {
        mark: `<svg viewBox='0 0 24 24' fill='currentColor'><path d='M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.1.79-.25.79-.56v-2.17c-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.18 1.76 1.18 1.03 1.75 2.7 1.25 3.36.95.1-.74.4-1.25.73-1.54-2.55-.29-5.23-1.28-5.23-5.69 0-1.26.45-2.29 1.18-3.1-.12-.29-.51-1.46.11-3.05 0 0 .96-.31 3.15 1.18a10.9 10.9 0 0 1 5.74 0c2.19-1.49 3.15-1.18 3.15-1.18.62 1.59.23 2.76.11 3.05.73.81 1.18 1.84 1.18 3.1 0 4.42-2.69 5.39-5.25 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z'/></svg>`,
        search: `<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2'><circle cx='11' cy='11' r='7'/><path d='M21 21l-4.3-4.3'/></svg>`,
        star: `<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.8'><path d='M12 2.5l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5-5.8-3.1-5.8 3.1 1.1-6.5L2.6 9.3l6.5-.9L12 2.5z'/></svg>`,
        fork: `<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.8'><circle cx='6' cy='5' r='2.4'/><circle cx='18' cy='5' r='2.4'/><circle cx='12' cy='19' r='2.4'/><path d='M6 7.4v2.1a3 3 0 0 0 3 3h6a3 3 0 0 0 3-3V7.4M12 12.5v4.1'/></svg>`,
        repo: `<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.7'><path d='M5 3h12a2 2 0 0 1 2 2v16H7a2 2 0 0 1-2-2V3z'/><path d='M5 17h14M9 7h6'/></svg>`,
        home: `<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.7'><path d='M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1v-9z'/></svg>`,
        issue: `<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.7'><circle cx='12' cy='12' r='9'/><path d='M12 8v5M12 16h.01'/></svg>`,
        pr: `<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.7'><circle cx='6' cy='6' r='2.4'/><circle cx='18' cy='18' r='2.4'/><path d='M6 8.4v8.2M18 15.6V8a2 2 0 0 0-2-2h-3M9 6h4'/></svg>`
    };
    const CSS = `
    .gh { --bg:#0d1117; --panel:#010409; --surface:#161b22; --surface2:#21262d; --border:#30363d; --text:#e6edf3; --muted:#8b949e; --blue:#58a6ff; --green:#3fb950; --orange:#d29922; --purple:#bc8cff; height:100%; display:flex; flex-direction:column; background:var(--bg); color:var(--text); font:14px/1.5 -apple-system,BlinkMacSystemFont,Segoe UI,Noto Sans,Helvetica,Arial,sans-serif; overflow:hidden; container-type:inline-size; }
    :root[data-theme='light'] .gh { --bg:#fff; --panel:#f6f8fa; --surface:#f6f8fa; --surface2:#eaeef2; --border:#d0d7de; --text:#1f2328; --muted:#656d76; --blue:#0969da; --green:#1a7f37; --orange:#9a6700; --purple:#8250df; }
    .gh * { box-sizing:border-box; } .gh button,.gh input { font:inherit; } .gh button { cursor:pointer; color:inherit; } .gh a { color:var(--blue); text-decoration:none; } .gh a:hover { text-decoration:underline; }
    .gh-top { height:62px; flex:none; display:flex; align-items:center; gap:17px; padding:0 24px; background:var(--panel); border-bottom:1px solid var(--border); position:relative; z-index:5; }
    .gh-brand { display:flex; align-items:center; gap:9px; border:0; background:none; color:var(--text); font-size:16px; font-weight:600; padding:0; } .gh-mark { width:32px; height:32px; display:grid; place-items:center; } .gh-mark svg { width:30px; height:30px; }
    .gh-search { flex:1; max-width:420px; position:relative; } .gh-search input { width:100%; height:32px; border:1px solid var(--border); border-radius:6px; background:var(--bg); color:var(--text); padding:0 38px 0 11px; outline:none; font-size:13px; } .gh-search input:focus { border-color:var(--blue); box-shadow:0 0 0 2px rgba(88,166,255,.2); } .gh-search .gh-kbd { position:absolute; right:9px; top:6px; color:var(--muted); border:1px solid var(--border); border-radius:4px; padding:0 5px; font-size:11px; } .gh-search svg { display:none; }
    .gh-top nav { display:flex; gap:3px; } .gh-top nav button { border:0; background:none; color:var(--text); padding:7px 9px; border-radius:6px; font-size:13px; font-weight:600; } .gh-top nav button:hover { background:var(--surface2); } .gh-avatar { width:32px; height:32px; border-radius:50%; border:0; background:var(--surface2); font-size:12px; font-weight:700; margin-left:auto; }
    .gh-body { flex:1; min-height:0; display:flex; } .gh-side { width:256px; flex:none; padding:18px 14px; background:var(--bg); border-right:1px solid var(--border); overflow:auto; } .gh-user { display:flex; align-items:center; gap:9px; padding:0 8px 14px; } .gh-user img,.gh-user .fallback { width:32px; height:32px; border-radius:50%; } .gh-user .fallback { background:linear-gradient(135deg,#58a6ff,#bc8cff); display:grid; place-items:center; color:#fff; font-weight:700; } .gh-user b { display:block; font-size:13px; line-height:1.2; } .gh-user span { font-size:12px; color:var(--muted); }
    .gh-side nav { display:flex; flex-direction:column; gap:1px; } .gh-side nav button { display:flex; align-items:center; gap:9px; border:0; background:none; color:var(--text); text-align:left; padding:6px 8px; border-radius:6px; font-size:13px; } .gh-side nav button:hover { background:var(--surface2); } .gh-side nav svg { width:16px; height:16px; color:var(--muted); } .gh-side-title { display:flex; align-items:center; justify-content:space-between; margin:20px 8px 6px; color:var(--muted); font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:.5px; } .gh-side-title button { border:0; background:none; color:var(--muted); font-size:16px; } .gh-side-repo { width:100%; display:block; border:0; background:none; color:var(--text); padding:5px 8px; border-radius:6px; text-align:left; font-size:12px; } .gh-side-repo:hover { background:var(--surface2); } .gh-side-repo b { color:var(--blue); font-weight:600; } .gh-side-repo span { display:block; color:var(--muted); font-size:11px; }
    .gh-main { flex:1; min-width:0; overflow:auto; padding:24px 28px 70px; } .gh-page-head { display:flex; align-items:flex-start; gap:14px; margin-bottom:15px; } .gh-h1 { margin:0; font-size:23px; line-height:1.2; font-weight:600; letter-spacing:-.4px; } .gh-sub { margin:4px 0 0; color:var(--muted); font-size:13px; } .gh-new { margin-left:auto; border:1px solid var(--border); background:var(--surface); color:var(--text); border-radius:6px; padding:6px 12px; font-size:12px; font-weight:600; } .gh-new:hover { background:var(--surface2); }
    .gh-tabs { display:flex; gap:4px; border-bottom:1px solid var(--border); margin-bottom:18px; } .gh-tabs button { border:0; background:none; color:var(--muted); padding:8px 12px; font-size:13px; border-bottom:2px solid transparent; margin-bottom:-1px; } .gh-tabs button.on { color:var(--text); border-color:#fd8c73; font-weight:600; } .gh-tabs button:hover { color:var(--text); }
    .gh-content { max-width:1010px; } .gh-feature { border:1px solid var(--border); border-radius:8px; overflow:hidden; margin-bottom:22px; background:var(--surface); } .gh-feature-top { padding:13px 16px; display:flex; align-items:center; gap:8px; background:linear-gradient(90deg,rgba(88,166,255,.12),transparent); border-bottom:1px solid var(--border); } .gh-feature-top svg { width:18px; height:18px; color:var(--green); } .gh-feature-top b { font-size:13px; } .gh-feature-top span { color:var(--muted); font-size:12px; }
    .gh-repo { padding:16px; border-bottom:1px solid var(--border); } .gh-repo:last-child { border-bottom:0; } .gh-repo-head { display:flex; align-items:center; gap:7px; flex-wrap:wrap; } .gh-repo-head img { width:20px; height:20px; border-radius:4px; } .gh-repo-head .owner { color:var(--muted); font-size:13px; } .gh-repo-head button { border:0; background:none; color:var(--blue); font-size:15px; font-weight:600; padding:0; } .gh-repo-head button:hover { text-decoration:underline; } .gh-public { border:1px solid var(--border); border-radius:12px; color:var(--muted); font-size:10px; padding:0 6px; } .gh-repo p { margin:7px 0 10px; color:var(--muted); font-size:13px; line-height:1.5; }
    .gh-meta { display:flex; align-items:center; flex-wrap:wrap; gap:15px; color:var(--muted); font-size:12px; } .gh-meta span { display:inline-flex; align-items:center; gap:4px; } .gh-meta svg { width:14px; height:14px; } .gh-lang { width:10px; height:10px; border-radius:50%; display:inline-block; }
    .gh-repo-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(270px,1fr)); gap:12px; } .gh-repo-card { border:1px solid var(--border); border-radius:8px; padding:14px; background:var(--bg); } .gh-repo-card h3 { margin:0 0 6px; font-size:14px; font-weight:600; } .gh-repo-card h3 button { border:0; background:none; color:var(--blue); padding:0; font-size:14px; font-weight:600; } .gh-repo-card p { margin:0 0 11px; color:var(--muted); font-size:12px; line-height:1.5; min-height:36px; }
    .gh-repo-header { border:1px solid var(--border); border-radius:8px; padding:16px; margin-bottom:16px; background:var(--surface); } .gh-repo-title { display:flex; align-items:center; gap:7px; font-size:20px; flex-wrap:wrap; } .gh-repo-title svg { width:18px; height:18px; color:var(--muted); } .gh-repo-title .owner { color:var(--blue); cursor:pointer; } .gh-repo-title .name { color:var(--blue); font-weight:600; cursor:pointer; } .gh-repo-actions { display:flex; gap:6px; margin-top:12px; flex-wrap:wrap; } .gh-repo-actions button { border:1px solid var(--border); background:var(--surface2); color:var(--text); border-radius:6px; padding:5px 10px; font-size:12px; display:flex; gap:6px; align-items:center; } .gh-repo-actions button.on { background:rgba(210,153,34,.15); border-color:var(--orange); color:var(--orange); } .gh-repo-actions svg { width:14px; height:14px; }
    .gh-readme { border:1px solid var(--border); border-radius:8px; background:var(--bg); } .gh-readme-head { padding:8px 13px; border-bottom:1px solid var(--border); color:var(--muted); font-size:12px; display:flex; gap:6px; align-items:center; } .gh-readme-body { padding:22px 26px; font-size:14px; line-height:1.65; } .gh-readme-body h1,.gh-readme-body h2,.gh-readme-body h3 { border-bottom:1px solid var(--border); padding-bottom:5px; margin:18px 0 10px; line-height:1.3; } .gh-readme-body h1 { font-size:24px; } .gh-readme-body h2 { font-size:19px; } .gh-readme-body h3 { font-size:16px; border-bottom:0; } .gh-readme-body p { margin:9px 0; } .gh-readme-body code { background:var(--surface2); border-radius:4px; padding:1px 4px; font:12px/1.5 Consolas,monospace; } .gh-readme-body pre { background:var(--surface); border:1px solid var(--border); border-radius:6px; padding:12px; overflow:auto; } .gh-readme-body pre code { background:none; padding:0; } .gh-readme-body img { max-width:100%; } .gh-readme-body blockquote { margin:10px 0; padding:0 12px; color:var(--muted); border-left:3px solid var(--border); } .gh-readme-body ul { padding-left:22px; }
    .gh-profile { border:1px solid var(--border); border-radius:8px; padding:20px; background:var(--surface); display:flex; gap:20px; align-items:flex-start; margin-bottom:18px; } .gh-profile img { width:96px; height:96px; border-radius:50%; background:var(--surface2); } .gh-profile h2 { margin:0; font-size:21px; } .gh-profile .login { color:var(--muted); font-size:16px; font-weight:400; } .gh-profile p { color:var(--muted); font-size:13px; margin:7px 0; } .gh-profile-stats { display:flex; gap:14px; color:var(--muted); font-size:12px; } .gh-profile-stats b { color:var(--text); }
    .gh-empty { padding:44px; text-align:center; border:1px dashed var(--border); border-radius:8px; color:var(--muted); } .gh-empty b { display:block; color:var(--text); margin-bottom:5px; } .gh-loading { display:flex; flex-direction:column; gap:10px; } .gh-skel { height:96px; border-radius:8px; background:linear-gradient(90deg,var(--surface) 25%,var(--surface2) 37%,var(--surface) 63%); background-size:400% 100%; animation:gh-shimmer 1.2s infinite; } @keyframes gh-shimmer { 0%{background-position:100% 0} 100%{background-position:0 0} }
    @container (max-width: 800px) { .gh-side { display:none; } .gh-main { padding:18px 14px 50px; } .gh-top nav { display:none; } } @container (max-width: 560px) { .gh-top { padding:0 12px; gap:10px; } .gh-brand span { display:none; } .gh-main { padding:14px 10px 40px; } .gh-repo-grid { grid-template-columns:1fr; } .gh-profile { flex-direction:column; } }
    `;
    function launch() {
        const app = createApp({ id: 'github', name: 'GitHub' });
        const account = (Users.getCurrent && Users.getCurrent()) || {};
        const accountName = String(account.name || 'User');
        const accountHandle = accountName.toLowerCase().replace(/[^a-z0-9]+/g, '') || 'user';
        const userInitial = accountName.trim().charAt(0).toUpperCase() || 'U';
        const win = app.window.create({
            title: 'GitHub', icon: app.icon(), width: 1160, height: 760, minWidth: 600, minHeight: 460,
            content: `<div class='gh'>
                <style>${CSS}</style>
                <header class='gh-top'>
                    <button class='gh-brand' title='GitHub home'><span class='gh-mark'>${ICON.mark}</span><span>GitHub</span></button>
                    <div class='gh-search'><input class='gh-q' placeholder='Search or jump to…' aria-label='Search GitHub'><span class='gh-kbd'>/</span></div>
                    <nav><button data-nav='pr'>Pull requests</button><button data-nav='issues'>Issues</button><button data-nav='marketplace'>Marketplace</button><button data-nav='explore'>Explore</button></nav>
                    <button class='gh-avatar' title='${esc(accountName)} (${esc(accountHandle)})'>${esc(userInitial)}</button>
                </header>
                <div class='gh-body'>
                    <aside class='gh-side'>
                        <div class='gh-user'><span class='fallback'>${esc(userInitial)}</span><div><b>${esc(accountName)}</b><span>@${esc(accountHandle)}</span></div></div>
                        <nav><button data-side='home'>${ICON.home}<span>Home</span></button><button data-side='issues'>${ICON.issue}<span>Issues</span></button><button data-side='pr'>${ICON.pr}<span>Pull requests</span></button><button data-side='explore'>${ICON.search}<span>Explore</span></button></nav>
                        <div class='gh-side-title'><span>Your repositories</span><button>+</button></div><div class='gh-side-repos'></div>
                        <div class='gh-side-title'><span>Pinned</span></div><div class='gh-side-pinned'></div>
                    </aside>
                    <main class='gh-main'><div class='gh-page-head'><div><h1 class='gh-h1'>Home</h1><p class='gh-sub'>Discover what the open-source community is building.</p></div><button class='gh-new'>New repository</button></div><div class='gh-tabs'><button class='on' data-tab='repositories'>Repositories</button><button data-tab='users'>Users</button></div><div class='gh-content'></div></main>
                </div>
            </div>`
        });
        const el = win.element;
        const content = el.querySelector('.gh-content');
        const h1 = el.querySelector('.gh-h1');
        const sub = el.querySelector('.gh-sub');
        const query = el.querySelector('.gh-q');
        const recent = readJson('recent.json', []);
        const stars = new Set(readJson('stars.json', []));
        let searchType = 'repositories';
        let lastSearch = '';
        let currentRepo = null;

        function readJson(name, fallback) { try { const raw = app.files.read(name); return raw ? JSON.parse(raw) : fallback; } catch { return fallback; } }
        function persist(name, value) { try { app.files.write(name, JSON.stringify(value)); } catch { /* storage unavailable */ } }
        async function api(path) {
            const r = await fetch(API + path, { headers: { Accept: 'application/vnd.github+json' } });
            if (!r.ok) { const err = new Error(r.status === 403 ? 'GitHub API rate limit reached. Try again later.' : 'GitHub returned HTTP ' + r.status); err.status = r.status; throw err; }
            return r.json();
        }
        function setLoading() { content.innerHTML = `<div class='gh-loading'>${'<div class="gh-skel"></div>'.repeat(5)}</div>`; }
        function setPage(title, description) { h1.textContent = title; sub.textContent = description || ''; }
        function renderSide() {
            el.querySelector('.gh-side-repos').innerHTML = recent.slice(0, 5).map(r => `<button class='gh-side-repo' data-repo='${esc(r)}'><b>${esc(r.split('/')[0])}</b> / ${esc(r.split('/')[1] || '')}</button>`).join('') || `<div style='color:var(--muted);font-size:11px;padding:0 8px'>No recent repositories.</div>`;
            el.querySelector('.gh-side-pinned').innerHTML = ['microsoft/vscode', 'facebook/react', 'rust-lang/rust'].map(r => `<button class='gh-side-repo' data-repo='${esc(r)}'>${esc(r)}</button>`).join('');
        }
        function addRecent(full) { const i = recent.indexOf(full); if (i >= 0) recent.splice(i, 1); recent.unshift(full); persist('recent.json', recent.slice(0, 12)); renderSide(); }
        function langDot(lang) { return lang ? `<span class='gh-lang' style='background:${LANGS[lang] || '#8b949e'}'></span>${esc(lang)}` : ''; }
        function repoRow(r) {
            const owner = (r.full_name || '').split('/')[0] || r.owner && r.owner.login || '';
            return `<div class='gh-repo'><div class='gh-repo-head'>${r.owner && r.owner.avatar_url ? `<img src='${esc(safe(r.owner.avatar_url))}' alt=''>` : ''}<span class='owner'>${esc(owner)} /</span><button data-repo='${esc(r.full_name)}'>${esc(r.name)}</button><span class='gh-public'>Public</span></div><p>${esc(r.description || 'No description provided.')}</p><div class='gh-meta'>${r.language ? `<span>${langDot(r.language)}</span>` : ''}<span>${ICON.star} ${fmt(r.stargazers_count)}</span><span>${ICON.fork} ${fmt(r.forks_count)}</span><span>Updated ${timeAgo(r.updated_at)}</span></div></div>`;
        }
        function userCard(u) {
            return `<div class='gh-repo-card' style='display:flex;gap:12px;align-items:flex-start'><img src='${esc(safe(u.avatar_url))}' alt='' style='width:44px;height:44px;border-radius:50%;background:var(--surface2)'><div style='min-width:0'><h3><button data-user='${esc(u.login)}'>${esc(u.login)}</button></h3><p style='min-height:0;margin-bottom:6px'>${esc(u.type || 'User')}</p><button data-user='${esc(u.login)}' style='border:1px solid var(--border);background:var(--surface2);color:var(--text);border-radius:5px;padding:3px 9px;font-size:11px'>View profile</button></div></div>`;
        }
        async function loadHome() {
            setPage('Home', 'Discover what the open-source community is building.');
            if (!NetworkStatus.isOnline()) return offline();
            setLoading();
            try {
                const data = await api('/search/repositories?q=stars:%3E30000&sort=stars&order=desc&per_page=18');
                content.innerHTML = `<div class='gh-feature'><div class='gh-feature-top'>${ICON.star}<b>Trending repositories</b><span>Most starred on GitHub</span></div>${(data.items || []).map(repoRow).join('')}</div>`;
            } catch (e) { error(e); }
        }
        async function search() {
            const q = query.value.trim();
            if (!q) return loadHome();
            lastSearch = q;
            if (!NetworkStatus.isOnline()) return offline();
            setLoading();
            try {
                if (/^@?[\w-]+$/.test(q) && q.startsWith('@')) return openUser(q.slice(1));
                if (/^[\w.-]+\/[\w.-]+$/.test(q)) return openRepo(q);
                if (searchType === 'users') {
                    const data = await api('/search/users?q=' + encodeURIComponent(q) + '&per_page=20');
                    setPage('Users', `Showing results for “${q}”`);
                    content.innerHTML = `<div class='gh-repo-grid'>${(data.items || []).map(userCard).join('') || `<div class='gh-empty'><b>No users found</b>Try another search.</div>`}</div>`;
                } else {
                    const data = await api('/search/repositories?q=' + encodeURIComponent(q) + '&sort=stars&order=desc&per_page=20');
                    setPage('Repositories', `Showing results for “${q}”`);
                    content.innerHTML = `<div class='gh-feature'>${(data.items || []).map(repoRow).join('') || `<div class='gh-empty'><b>No repositories found</b>Try another search.</div>`}</div>`;
                }
            } catch (e) { error(e); }
        }
        async function openRepo(full) {
            if (!NetworkStatus.isOnline()) return offline();
            setLoading();
            try {
                const repo = await api('/repos/' + full.split('/').map(encodeURIComponent).join('/'));
                addRecent(repo.full_name); currentRepo = repo;
                const [langs, readme] = await Promise.all([
                    api('/repos/' + full + '/languages').catch(() => ({})),
                    fetch(API + '/repos/' + full + '/readme', { headers: { Accept: 'application/vnd.github+json' } }).then(r => r.ok ? r.json() : null).catch(() => null)
                ]);
                const readmeText = readme && readme.content ? new TextDecoder().decode(Uint8Array.from(atob(readme.content.replace(/\s/g, '')), c => c.charCodeAt(0))) : '';
                setPage(repo.full_name, repo.description || 'GitHub repository');
                const starred = stars.has(repo.full_name);
                content.innerHTML = `<div class='gh-repo-header'><div class='gh-repo-title'>${ICON.repo}<span class='owner' data-user='${esc(repo.owner.login)}'>${esc(repo.owner.login)}</span><span>/</span><span class='name'>${esc(repo.name)}</span><span class='gh-public'>${repo.private ? 'Private' : 'Public'}</span></div><div class='gh-repo-actions'><button data-action='star' class='${starred ? 'on' : ''}'>${ICON.star} ${starred ? 'Starred' : 'Star'} <span>${fmt(repo.stargazers_count)}</span></button><button>${ICON.fork} Fork <span>${fmt(repo.forks_count)}</span></button><button>${ICON.issue} Issues <span>${fmt(repo.open_issues_count)}</span></button></div></div>
                    <div class='gh-tabs'><button class='on'>Code</button><button>Issues</button><button>Pull requests</button><button>Actions</button><button>Projects</button><button>Wiki</button></div>
                    <div class='gh-readme'><div class='gh-readme-head'>README.md ${langs && Object.keys(langs)[0] ? `<span style='margin-left:auto'>${langDot(Object.keys(langs)[0])}</span>` : ''}</div><div class='gh-readme-body'>${readmeText ? markdown(readmeText) : `<p style='color:var(--muted)'>This repository does not have a README yet.</p>`}</div></div>`;
            } catch (e) { error(e); }
        }
        async function openUser(login) {
            if (!NetworkStatus.isOnline()) return offline();
            setLoading();
            try {
                const [u, repos] = await Promise.all([api('/users/' + encodeURIComponent(login)), api('/users/' + encodeURIComponent(login) + '/repos?sort=updated&per_page=12')]);
                setPage(u.name || u.login, 'GitHub profile');
                content.innerHTML = `<div class='gh-profile'><img src='${esc(safe(u.avatar_url))}' alt=''><div><h2>${esc(u.name || u.login)} <span class='login'>${esc(u.login)}</span></h2><p>${esc(u.bio || 'No bio yet.')}</p><div class='gh-profile-stats'><span><b>${fmt(u.followers)}</b> followers</span><span><b>${fmt(u.following)}</b> following</span><span><b>${fmt(u.public_repos)}</b> repositories</span></div></div></div><div class='gh-repo-grid'>${(repos || []).map(r => `<div class='gh-repo-card'><h3><button data-repo='${esc(r.full_name)}'>${esc(r.name)}</button></h3><p>${esc(r.description || 'No description provided.')}</p><div class='gh-meta'>${r.language ? `<span>${langDot(r.language)}</span>` : ''}<span>${ICON.star} ${fmt(r.stargazers_count)}</span></div></div>`).join('') || `<div class='gh-empty'><b>No public repositories</b></div>`}</div>`;
            } catch (e) { error(e); }
        }
        function markdown(src) {
            let s = esc(src);
            s = s.replace(/```([\s\S]*?)```/g, (_, code) => `<pre><code>${code}</code></pre>`);
            s = s.replace(/^###### (.*)$/gm, '<h6>$1</h6>').replace(/^##### (.*)$/gm, '<h5>$1</h5>').replace(/^#### (.*)$/gm, '<h4>$1</h4>').replace(/^### (.*)$/gm, '<h3>$1</h3>').replace(/^## (.*)$/gm, '<h2>$1</h2>').replace(/^# (.*)$/gm, '<h1>$1</h1>');
            s = s.replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, `<a href='$2' target='_blank' rel='noopener'>$1</a>`);
            s = s.replace(/^&gt; (.*)$/gm, '<blockquote>$1</blockquote>').replace(/^[-*] (.*)$/gm, '<li>$1</li>');
            return s.split(/\n{2,}/).map(p => /^<(h|pre|ul|ol|li|blockquote)/.test(p.trim()) ? p : `<p>${p.replace(/\n/g, '<br>')}</p>`).join('');
        }
        function offline() { setPage('Offline', 'Reconnect to browse GitHub.'); content.innerHTML = `<div class='gh-empty'><b>You are offline</b>GitHub needs a connection to load repositories.</div>`; }
        function error(e) { setPage('Something went wrong', 'GitHub could not complete the request.'); content.innerHTML = `<div class='gh-empty'><b>${esc(e && e.message ? e.message : 'Request failed')}</b>Try again in a moment.</div>`; }
        function setTab(type) { searchType = type; el.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === type)); if (lastSearch) search(); }

        el.addEventListener('click', (e) => {
            const repo = e.target.closest('[data-repo]'); if (repo) { openRepo(repo.dataset.repo); return; }
            const user = e.target.closest('[data-user]'); if (user) { openUser(user.dataset.user); return; }
            const side = e.target.closest('[data-side]'); if (side) { if (side.dataset.side === 'home') loadHome(); else if (side.dataset.side === 'explore') { query.value = 'stars:>50000'; query.focus(); } else { query.focus(); } return; }
            const topNav = e.target.closest('[data-nav]'); if (topNav) { query.focus(); query.placeholder = topNav.dataset.nav === 'pr' ? 'Search pull requests…' : topNav.dataset.nav === 'issues' ? 'Search issues…' : 'Search or jump to…'; return; }
            const tab = e.target.closest('[data-tab]'); if (tab) { setTab(tab.dataset.tab); return; }
            if (e.target.closest('.gh-brand')) { loadHome(); return; }
            if (e.target.closest('.gh-avatar')) { app.notify.info('GitHub', `You are signed in as ${accountName}.`); return; }
            if (e.target.closest('.gh-new')) { app.notify.info('GitHub', 'Creating repositories is not available in this build.'); return; }
            if (e.target.closest('[data-action=star]')) {
                const b = e.target.closest('[data-action=star]'); if (!currentRepo) return;
                const full = currentRepo.full_name;
                if (stars.has(full)) stars.delete(full); else stars.add(full);
                persist('stars.json', [...stars]);
                b.classList.toggle('on', stars.has(full)); b.innerHTML = `${ICON.star} ${stars.has(full) ? 'Starred' : 'Star'} <span>${fmt(currentRepo.stargazers_count + (stars.has(full) ? 1 : 0))}</span>`;
                return;
            }
        });
        query.addEventListener('keydown', (e) => { if (e.key === 'Enter') search(); });
        const onKey = (e) => { if (e.key === '/' && document.activeElement !== query && win.element.offsetParent !== null) { e.preventDefault(); query.focus(); } };
        const onClosed = (e) => { if (e.detail && e.detail.id === win.id) document.removeEventListener('keydown', onKey); };
        document.addEventListener('keydown', onKey);
        window.addEventListener('window-closed', onClosed);
        renderSide();
        loadHome();
        app.shell.activity.trackAppOpen('github');
    }
    return { launch };
})();

export default GitHub;