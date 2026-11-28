// GitLab — native project explorer with search, project pages and README rendering.
import { createApp } from '../../sdk/index.js';
import NetworkStatus from '../../modules/networkStatus.js';
import Users from '../../modules/users.js';

const GitLab = (() => {
    const API = 'https://gitlab.com/api/v4';
    const LANGS = { JavaScript: '#f1e05a', TypeScript: '#3178c6', Python: '#3572A5', Ruby: '#701516', Go: '#00ADD8', Rust: '#dea584', Java: '#b07219', 'C++': '#f34b7d', C: '#555555', PHP: '#4F5D95', 'C#': '#178600', Shell: '#89e051', HTML: '#e34c26', CSS: '#563d7c', Vue: '#41b883', Kotlin: '#A97BFF', Swift: '#F05138' };
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const fmt = (n) => { const v = Number(n) || 0; if (v >= 1000000) return (v / 1000000).toFixed(1).replace('.0', '') + 'M'; if (v >= 1000) return (v / 1000).toFixed(1).replace('.0', '') + 'k'; return String(v); };
    const safe = (u) => /^https?:\/\//i.test(String(u || '')) ? u : '';
    const timeAgo = (iso) => { const s = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000)); if (s < 3600) return Math.floor(s / 60) + 'm ago'; if (s < 86400) return Math.floor(s / 3600) + 'h ago'; if (s < 2592000) return Math.floor(s / 86400) + 'd ago'; if (s < 31536000) return Math.floor(s / 2592000) + 'mo ago'; return Math.floor(s / 31536000) + 'y ago'; };
    const FOX = `<svg viewBox='0 0 24 24' fill='none'><path d='M3 3l4.1 4.1L12 3l4.9 4.1L21 3l-1.4 6.1L21 21l-5.4-3.1L12 21l-3.6-3.1L3 21l1.4-11.9L3 3z' fill='#fc6d26'/><path d='M8 9h8l-1.2 5.2L12 18l-2.8-3.8L8 9z' fill='#fff' opacity='.9'/></svg>`;
    const ICON = {
        search: `<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2'><circle cx='11' cy='11' r='7'/><path d='M21 21l-4.3-4.3'/></svg>`,
        star: `<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.8'><path d='M12 2.5l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5-5.8-3.1-5.8 3.1 1.1-6.5L2.6 9.3l6.5-.9L12 2.5z'/></svg>`,
        fork: `<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.8'><circle cx='6' cy='5' r='2.4'/><circle cx='18' cy='5' r='2.4'/><circle cx='12' cy='19' r='2.4'/><path d='M6 7.4v2.1a3 3 0 0 0 3 3h6a3 3 0 0 0 3-3V7.4M12 12.5v4.1'/></svg>`,
        project: `<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.7'><path d='M4 4h6l2 2h8v14H4V4z'/><path d='M4 8h16'/></svg>`,
        home: `<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.7'><path d='M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1v-9z'/></svg>`,
        group: `<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.7'><circle cx='9' cy='8' r='3'/><circle cx='17' cy='9' r='2.4'/><path d='M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M14 20c0-2.2 1.5-4 3.5-4s3.5 1.8 3.5 4'/></svg>`
    };
    const CSS = `
    .gl { --bg:#1f1e24; --panel:#2b2838; --surface:#28262f; --surface2:#353141; --border:#454050; --text:#ececef; --muted:#a4a3a8; --orange:#fc6d26; --purple:#a989f5; --green:#63c58a; --blue:#63a6e9; height:100%; display:flex; flex-direction:column; overflow:hidden; background:var(--bg); color:var(--text); font:14px/1.5 -apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif; container-type:inline-size; }
    :root[data-theme='light'] .gl { --bg:#fbfafd; --panel:#fff; --surface:#f4f2f8; --surface2:#ece9f2; --border:#dcd5e8; --text:#2a2833; --muted:#6f6a7a; --orange:#e24329; --purple:#7b58cf; --green:#217645; --blue:#1f75cb; }
    .gl * { box-sizing:border-box; } .gl button,.gl input { font:inherit; } .gl button { cursor:pointer; color:inherit; } .gl a { color:var(--purple); text-decoration:none; } .gl a:hover { text-decoration:underline; }
    .gl-top { height:58px; flex:none; display:flex; align-items:center; gap:18px; padding:0 22px; background:var(--panel); border-bottom:1px solid var(--border); position:relative; z-index:4; }
    .gl-brand { display:flex; align-items:center; gap:8px; border:0; background:none; color:var(--text); font-size:18px; font-weight:700; padding:0; letter-spacing:-.4px; } .gl-brand svg { width:32px; height:32px; }
    .gl-search { flex:1; max-width:430px; position:relative; } .gl-search svg { position:absolute; left:10px; top:7px; width:16px; height:16px; color:var(--muted); } .gl-search input { width:100%; height:32px; border:1px solid var(--border); border-radius:5px; background:var(--bg); color:var(--text); padding:0 11px 0 32px; outline:none; font-size:13px; } .gl-search input:focus { border-color:var(--purple); box-shadow:0 0 0 2px rgba(169,137,245,.22); }
    .gl-top nav { display:flex; gap:6px; margin-left:auto; } .gl-top nav button { border:0; background:none; color:var(--muted); padding:6px 9px; font-size:13px; border-radius:4px; } .gl-top nav button:hover { background:var(--surface); color:var(--text); } .gl-user { width:32px; height:32px; border-radius:50%; border:0; background:linear-gradient(135deg,var(--orange),var(--purple)); color:#fff; font-size:12px; font-weight:700; }
    .gl-body { flex:1; min-height:0; display:flex; } .gl-side { width:250px; flex:none; overflow:auto; border-right:1px solid var(--border); padding:18px 12px; background:var(--bg); }
    .gl-side-title { margin:4px 8px 8px; color:var(--muted); font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:.6px; } .gl-side button { width:100%; display:flex; align-items:center; gap:9px; border:0; background:none; color:var(--text); padding:6px 8px; border-radius:5px; text-align:left; font-size:13px; } .gl-side button:hover { background:var(--surface); } .gl-side button.on { background:var(--surface2); font-weight:600; } .gl-side svg { width:16px; height:16px; color:var(--muted); } .gl-side .gl-side-title:not(:first-child) { margin-top:20px; }
    .gl-recent { display:flex; flex-direction:column; gap:1px; } .gl-recent button { display:block; font-size:12px; color:var(--muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; } .gl-recent button b { color:var(--text); font-weight:600; }
    .gl-main { flex:1; min-width:0; overflow:auto; padding:24px 30px 70px; } .gl-content { max-width:1010px; } .gl-page-head { display:flex; align-items:flex-start; gap:14px; margin-bottom:15px; } .gl-h1 { margin:0; font-size:23px; font-weight:600; letter-spacing:-.3px; } .gl-sub { color:var(--muted); font-size:13px; margin:4px 0 0; } .gl-new { margin-left:auto; border:1px solid var(--border); background:var(--surface); color:var(--text); border-radius:5px; padding:6px 12px; font-size:12px; font-weight:600; }
    .gl-tabs { display:flex; gap:4px; border-bottom:1px solid var(--border); margin-bottom:18px; } .gl-tabs button { border:0; background:none; color:var(--muted); padding:8px 12px; font-size:13px; border-bottom:2px solid transparent; margin-bottom:-1px; } .gl-tabs button.on { color:var(--text); border-color:var(--orange); font-weight:600; }
    .gl-filters { display:flex; gap:7px; flex-wrap:wrap; margin-bottom:15px; } .gl-filters button { border:1px solid var(--border); background:var(--bg); color:var(--muted); border-radius:16px; padding:4px 11px; font-size:12px; } .gl-filters button.on { border-color:var(--purple); color:var(--purple); background:rgba(169,137,245,.08); }
    .gl-projects { display:flex; flex-direction:column; gap:10px; } .gl-project { border:1px solid var(--border); border-radius:8px; background:var(--surface); padding:15px; display:flex; gap:13px; } .gl-project-avatar { width:38px; height:38px; border-radius:6px; flex:none; background:var(--surface2); display:grid; place-items:center; color:var(--muted); font-weight:700; overflow:hidden; } .gl-project-avatar img { width:100%; height:100%; object-fit:cover; } .gl-project-body { flex:1; min-width:0; } .gl-project h3 { margin:0 0 4px; font-size:15px; font-weight:600; } .gl-project h3 button { border:0; background:none; color:var(--blue); font-size:15px; font-weight:600; padding:0; } .gl-project h3 button:hover { text-decoration:underline; } .gl-project p { margin:0 0 9px; color:var(--muted); font-size:12px; line-height:1.5; } .gl-meta { display:flex; align-items:center; flex-wrap:wrap; gap:14px; color:var(--muted); font-size:11px; } .gl-meta span { display:inline-flex; align-items:center; gap:4px; } .gl-meta svg { width:13px; height:13px; } .gl-lang-dot { width:9px; height:9px; border-radius:50%; display:inline-block; }
    .gl-project-head { border:1px solid var(--border); border-radius:8px; background:var(--surface); padding:17px; margin-bottom:16px; } .gl-project-title { display:flex; align-items:center; gap:7px; flex-wrap:wrap; font-size:20px; } .gl-project-title .ns { color:var(--muted); font-weight:400; } .gl-project-title .name { color:var(--blue); font-weight:600; } .gl-badge { border:1px solid var(--border); border-radius:12px; color:var(--muted); font-size:10px; padding:1px 7px; } .gl-actions { display:flex; gap:6px; flex-wrap:wrap; margin-top:12px; } .gl-actions button { border:1px solid var(--border); background:var(--bg); color:var(--text); border-radius:5px; padding:5px 10px; font-size:12px; display:flex; gap:6px; align-items:center; } .gl-actions button.on { color:var(--orange); border-color:var(--orange); background:rgba(252,109,38,.08); } .gl-actions svg { width:14px; height:14px; }
    .gl-readme { border:1px solid var(--border); border-radius:8px; background:var(--bg); } .gl-readme-head { padding:8px 13px; border-bottom:1px solid var(--border); color:var(--muted); font-size:12px; display:flex; align-items:center; gap:6px; } .gl-readme-body { padding:22px 26px; font-size:14px; line-height:1.65; } .gl-readme-body h1,.gl-readme-body h2,.gl-readme-body h3 { margin:18px 0 9px; line-height:1.3; } .gl-readme-body h1 { font-size:24px; } .gl-readme-body h2 { font-size:19px; border-bottom:1px solid var(--border); padding-bottom:4px; } .gl-readme-body h3 { font-size:16px; } .gl-readme-body p { margin:9px 0; } .gl-readme-body code { background:var(--surface2); border-radius:4px; padding:1px 4px; font:12px/1.5 Consolas,monospace; } .gl-readme-body pre { background:var(--surface); border:1px solid var(--border); border-radius:6px; padding:12px; overflow:auto; } .gl-readme-body pre code { background:none; padding:0; } .gl-readme-body img { max-width:100%; } .gl-readme-body blockquote { margin:10px 0; padding-left:12px; border-left:3px solid var(--border); color:var(--muted); } .gl-readme-body ul { padding-left:22px; }
    .gl-empty { padding:44px; text-align:center; color:var(--muted); border:1px dashed var(--border); border-radius:8px; } .gl-empty b { display:block; color:var(--text); margin-bottom:5px; } .gl-loading { display:flex; flex-direction:column; gap:10px; } .gl-skel { height:88px; border-radius:8px; background:linear-gradient(90deg,var(--surface) 25%,var(--surface2) 37%,var(--surface) 63%); background-size:400% 100%; animation:gl-shimmer 1.2s infinite; } @keyframes gl-shimmer { 0%{background-position:100% 0} 100%{background-position:0 0} }
    @container (max-width: 760px) { .gl-side { display:none; } .gl-main { padding:18px 13px 50px; } .gl-top nav { display:none; } } @container (max-width: 520px) { .gl-top { padding:0 12px; gap:10px; } .gl-brand span { display:none; } .gl-main { padding:14px 10px 40px; } .gl-project { padding:12px; } }
    `;
    function launch() {
        const app = createApp({ id: 'gitlab', name: 'GitLab' });
        const account = (Users.getCurrent && Users.getCurrent()) || {};
        const accountName = String(account.name || 'User');
        const userInitial = accountName.trim().charAt(0).toUpperCase() || 'U';
        const win = app.window.create({
            title: 'GitLab', icon: app.icon(), width: 1120, height: 740, minWidth: 580, minHeight: 440,
            content: `<div class='gl'>
                <style>${CSS}</style>
                <header class='gl-top'><button class='gl-brand'>${FOX}<span>GitLab</span></button><div class='gl-search'>${ICON.search}<input class='gl-q' placeholder='Search GitLab' aria-label='Search GitLab'></div><nav><button data-nav='explore'>Explore</button><button data-nav='projects'>Projects</button><button data-nav='groups'>Groups</button></nav><button class='gl-user' title='${esc(accountName)}'>${esc(userInitial)}</button></header>
                <div class='gl-body'>
                    <aside class='gl-side'>
                        <div class='gl-side-title'>Your work</div><button data-side='projects'>${ICON.project}<span>Projects</span></button><button data-side='groups'>${ICON.group}<span>Groups</span></button><button data-side='activity'>${ICON.home}<span>Activity</span></button><button data-side='milestones'>${ICON.project}<span>Milestones</span></button><button data-side='snippets'>${ICON.project}<span>Snippets</span></button>
                        <div class='gl-side-title'>Recent projects</div><div class='gl-recent'></div>
                        <div class='gl-side-title'>Explore</div><button data-side='explore' class='on'>${ICON.search}<span>Explore projects</span></button><button data-side='topics'>${ICON.group}<span>Topics</span></button>
                    </aside>
                    <main class='gl-main'><div class='gl-page-head'><div><h1 class='gl-h1'>Explore projects</h1><p class='gl-sub'>Find open-source projects from the GitLab community.</p></div><button class='gl-new'>New project</button></div><div class='gl-filters'><button class='on' data-sort='star_count'>Most starred</button><button data-sort='latest_activity_desc'>Recently active</button><button data-sort='created_at'>Newest</button></div><div class='gl-content'></div></main>
                </div>
            </div>`
        });
        const el = win.element;
        const content = el.querySelector('.gl-content');
        const h1 = el.querySelector('.gl-h1');
        const sub = el.querySelector('.gl-sub');
        const query = el.querySelector('.gl-q');
        const recent = readJson('recent.json', []);
        const stars = new Set(readJson('stars.json', []));
        let sort = 'star_count';
        let currentProject = null;

        function readJson(name, fallback) { try { const raw = app.files.read(name); return raw ? JSON.parse(raw) : fallback; } catch { return fallback; } }
        function persist(name, value) { try { app.files.write(name, JSON.stringify(value)); } catch { /* storage unavailable */ } }
        async function api(path) {
            const r = await fetch(API + path, { headers: { Accept: 'application/json' } });
            if (!r.ok) throw new Error(r.status === 429 ? 'GitLab rate limit reached. Try again later.' : 'GitLab returned HTTP ' + r.status);
            return r.json();
        }
        function setLoading() { content.innerHTML = `<div class='gl-loading'>${'<div class="gl-skel"></div>'.repeat(5)}</div>`; }
        function setPage(title, description) { h1.textContent = title; sub.textContent = description || ''; }
        function renderSide() { el.querySelector('.gl-recent').innerHTML = recent.slice(0, 6).map(p => `<button data-project='${esc(p.id)}'><b>${esc(p.name)}</b><br>${esc(p.namespace)}</button>`).join('') || `<div style='color:var(--muted);font-size:11px;padding:0 8px'>No recent projects.</div>`; }
        function langDot(lang) { return lang ? `<span class='gl-lang-dot' style='background:${LANGS[lang] || '#a4a3a8'}'></span>${esc(lang)}` : ''; }
        function projectCard(p) {
            const avatar = p.avatar_url ? `<img src='${esc(safe(p.avatar_url))}' alt=''>` : esc((p.name || '?')[0].toUpperCase());
            return `<article class='gl-project'><div class='gl-project-avatar'>${avatar}</div><div class='gl-project-body'><h3><button data-project='${esc(p.id)}'>${esc(p.path_with_namespace || p.name)}</button></h3><p>${esc(p.description || 'No description provided.')}</p><div class='gl-meta'><span>${ICON.star} ${fmt(p.star_count)}</span><span>${ICON.fork} ${fmt(p.forks_count)}</span><span>Updated ${timeAgo(p.last_activity_at)}</span>${p.topics && p.topics.length ? `<span>${p.topics.slice(0, 3).map(t => `<span style='border:1px solid var(--border);border-radius:10px;padding:0 6px'>${esc(t)}</span>`).join('')}</span>` : ''}</div></div></article>`;
        }
        async function loadExplore() {
            setPage('Explore projects', 'Find open-source projects from the GitLab community.');
            if (!NetworkStatus.isOnline()) return offline();
            setLoading();
            try {
                const order = sort === 'latest_activity_desc' ? 'last_activity_at' : sort;
                const params = new URLSearchParams({ order_by: order, sort: 'desc', per_page: '20', simple: 'true' });
                const items = await api('/projects?' + params);
                content.innerHTML = `<div class='gl-projects'>${items.map(projectCard).join('') || `<div class='gl-empty'><b>No projects found</b></div>`}</div>`;
            } catch (e) { error(e); }
        }
        async function search() {
            const q = query.value.trim();
            if (!q) return loadExplore();
            if (!NetworkStatus.isOnline()) return offline();
            setLoading();
            try {
                const params = new URLSearchParams({ search: q, order_by: 'star_count', sort: 'desc', per_page: '20', simple: 'true' });
                const items = await api('/projects?' + params);
                setPage('Search results', `Projects matching “${q}”`);
                content.innerHTML = `<div class='gl-projects'>${items.map(projectCard).join('') || `<div class='gl-empty'><b>No projects found</b>Try another search.</div>`}</div>`;
            } catch (e) { error(e); }
        }
        async function openProject(id, known) {
            if (!NetworkStatus.isOnline()) return offline();
            setLoading();
            try {
                const p = known && known.id === Number(id) ? known : await api('/projects/' + encodeURIComponent(id));
                currentProject = p;
                const entry = { id: p.id, name: p.name, namespace: p.namespace ? p.namespace.full_path || p.namespace.name : '' };
                const index = recent.findIndex(x => String(x.id) === String(entry.id)); if (index >= 0) recent.splice(index, 1); recent.unshift(entry); persist('recent.json', recent.slice(0, 10)); renderSide();
                const [langs, readme] = await Promise.all([
                    api('/projects/' + p.id + '/languages').catch(() => ({})),
                    readmeFor(p).catch(() => '')
                ]);
                setPage(p.path_with_namespace || p.name, p.description || 'GitLab project');
                const starred = stars.has(String(p.id));
                const starCount = Number(p.star_count || 0) + (starred ? 1 : 0);
                content.innerHTML = `<div class='gl-project-head'><div class='gl-project-title'><span class='ns'>${esc(p.namespace ? p.namespace.full_path : '')} /</span><span class='name'>${esc(p.name)}</span><span class='gl-badge'>${p.visibility || 'public'}</span></div><div class='gl-actions'><button data-action='star' class='${starred ? 'on' : ''}'>${ICON.star} ${starred ? 'Starred' : 'Star'} <span>${fmt(starCount)}</span></button><button>${ICON.fork} Fork <span>${fmt(p.forks_count)}</span></button><button>Watch</button><a href='${esc(safe(p.web_url))}' target='_blank' rel='noopener' style='border:1px solid var(--border);border-radius:5px;padding:5px 10px;font-size:12px;color:var(--text)'>Open on GitLab ↗</a></div></div>
                    <div class='gl-tabs'><button class='on'>Project overview</button><button>Repository</button><button>Issues</button><button>Merge requests</button><button>CI/CD</button></div>
                    <div class='gl-readme'><div class='gl-readme-head'>README ${langs && Object.keys(langs)[0] ? `<span style='margin-left:auto'>${langDot(Object.keys(langs)[0])}</span>` : ''}</div><div class='gl-readme-body'>${readme ? markdown(readme) : `<p style='color:var(--muted)'>This project does not have a README yet.</p>`}</div></div>`;
            } catch (e) { error(e); }
        }
        async function readmeFor(p) {
            const branch = p.default_branch || 'main';
            for (const file of ['README.md', 'readme.md', 'README.rst']) {
                const r = await fetch(`${API}/projects/${p.id}/repository/files/${encodeURIComponent(file)}/raw?ref=${encodeURIComponent(branch)}`);
                if (r.ok) return r.text();
            }
            return '';
        }
        function markdown(src) {
            let s = esc(src);
            s = s.replace(/```([\s\S]*?)```/g, (_, code) => `<pre><code>${code}</code></pre>`);
            s = s.replace(/^###### (.*)$/gm, '<h6>$1</h6>').replace(/^##### (.*)$/gm, '<h5>$1</h5>').replace(/^#### (.*)$/gm, '<h4>$1</h4>').replace(/^### (.*)$/gm, '<h3>$1</h3>').replace(/^## (.*)$/gm, '<h2>$1</h2>').replace(/^# (.*)$/gm, '<h1>$1</h1>');
            s = s.replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, `<a href='$2' target='_blank' rel='noopener'>$1</a>`);
            s = s.replace(/^&gt; (.*)$/gm, '<blockquote>$1</blockquote>').replace(/^[-*] (.*)$/gm, '<li>$1</li>');
            return s.split(/\n{2,}/).map(p => /^<(h|pre|ul|ol|li|blockquote)/.test(p.trim()) ? p : `<p>${p.replace(/\n/g, '<br>')}</p>`).join('');
        }
        function offline() { setPage('Offline', 'Reconnect to browse GitLab.'); content.innerHTML = `<div class='gl-empty'><b>You are offline</b>GitLab needs a connection to load projects.</div>`; }
        function error(e) { setPage('Something went wrong', 'GitLab could not complete the request.'); content.innerHTML = `<div class='gl-empty'><b>${esc(e && e.message ? e.message : 'Request failed')}</b>Try again in a moment.</div>`; }
        function setSort(value) { sort = value; el.querySelectorAll('[data-sort]').forEach(b => b.classList.toggle('on', b.dataset.sort === value)); loadExplore(); }

        el.addEventListener('click', (e) => {
            const project = e.target.closest('[data-project]'); if (project) { openProject(project.dataset.project); return; }
            const sortBtn = e.target.closest('[data-sort]'); if (sortBtn) { setSort(sortBtn.dataset.sort); return; }
            const side = e.target.closest('[data-side]'); if (side) { if (side.dataset.side === 'explore') loadExplore(); else query.focus(); return; }
            const nav = e.target.closest('[data-nav]'); if (nav) { query.focus(); return; }
            if (e.target.closest('.gl-brand')) { loadExplore(); return; }
            if (e.target.closest('.gl-user')) { app.notify.info('GitLab', `You are signed in as ${accountName}.`); return; }
            if (e.target.closest('.gl-new')) { app.notify.info('GitLab', 'Creating projects is not available in this build.'); return; }
            if (e.target.closest('[data-action=star]')) {
                const b = e.target.closest('[data-action=star]'); if (!currentProject) return;
                const id = String(currentProject.id);
                if (stars.has(id)) stars.delete(id); else stars.add(id);
                persist('stars.json', [...stars]);
                b.classList.toggle('on', stars.has(id)); b.innerHTML = `${ICON.star} ${stars.has(id) ? 'Starred' : 'Star'} <span>${fmt(Number(currentProject.star_count || 0) + (stars.has(id) ? 1 : 0))}</span>`;
                return;
            }
        });
        query.addEventListener('keydown', (e) => { if (e.key === 'Enter') search(); });
        const onKey = (e) => { if (e.key === '/' && document.activeElement !== query && win.element.offsetParent !== null) { e.preventDefault(); query.focus(); } };
        const onClosed = (e) => { if (e.detail && e.detail.id === win.id) document.removeEventListener('keydown', onKey); };
        document.addEventListener('keydown', onKey);
        window.addEventListener('window-closed', onClosed);
        renderSide();
        loadExplore();
        app.shell.activity.trackAppOpen('gitlab');
    }
    return { launch };
})();

export default GitLab;