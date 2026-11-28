// Stack Overflow — native question browser with search, tags, users, saved posts and answers.
import { createApp } from '../../sdk/index.js';
import NetworkStatus from '../../modules/networkStatus.js';
import Users from '../../modules/users.js';

const StackOverflow = (() => {
    const API = 'https://api.stackexchange.com/2.3';
    const SITE = 'stackoverflow';
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const fmt = (n) => { const v = Number(n) || 0; if (v >= 1000000) return (v / 1000000).toFixed(1).replace('.0', '') + 'm'; if (v >= 1000) return (v / 1000).toFixed(1).replace('.0', '') + 'k'; return String(v); };
    const safe = (u) => /^https?:\/\//i.test(String(u || '')) ? u : '';
    const timeAgo = (seconds) => { const s = Math.max(1, Math.floor(Date.now() / 1000 - Number(seconds || 0))); if (s < 3600) return Math.floor(s / 60) + ' mins ago'; if (s < 86400) return Math.floor(s / 3600) + ' hours ago'; if (s < 2592000) return Math.floor(s / 86400) + ' days ago'; if (s < 31536000) return Math.floor(s / 2592000) + ' months ago'; return Math.floor(s / 31536000) + ' years ago'; };
    const ICON = {
        logo: `<svg viewBox='0 0 32 37' fill='none'><path d='M26 25v6H7v-6H3v9h26v-9h-3z' fill='#bcbbbb'/><path d='M8.5 23.2l13.2 2.7.6-3.3-13.2-2.7-.6 3.3zm1.8-6.3l12.2 5.7 1.4-3-12.2-5.7-1.4 3zm3.5-6l10.3 8.6 2.1-2.5-10.3-8.6-2.1 2.5zm6.9-6.4l-2.6 1.9 7.9 10.8 2.6-1.9-7.9-10.8zM8 29.9h13.5v-3.3H8v3.3z' fill='#f48024'/></svg>`,
        search: `<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2'><circle cx='11' cy='11' r='7'/><path d='M21 21l-4.3-4.3'/></svg>`,
        home: `<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.8'><path d='M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1v-9z'/></svg>`,
        question: `<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.8'><path d='M4 4h16v12H8l-4 4V4z'/><path d='M9 8h6M9 11h4'/></svg>`,
        tag: `<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.8'><path d='M3 12V4h8l10 10-8 8L3 12z'/><circle cx='8' cy='8' r='1.5'/></svg>`,
        user: `<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.8'><circle cx='12' cy='8' r='4'/><path d='M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8'/></svg>`,
        bookmark: `<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.8'><path d='M6 3h12v18l-6-4-6 4V3z'/></svg>`,
        check: `<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2.4'><path d='M5 12l5 5L20 7'/></svg>`
    };
    const CSS = `
    .so { --bg:#f8f9f9; --paper:#fff; --border:#d6d9dc; --text:#232629; --muted:#6a737c; --orange:#f48024; --blue:#0074cc; --tagbg:#e1ecf4; --tagtext:#39739d; --code:#f6f6f6; height:100%; display:flex; flex-direction:column; overflow:hidden; background:var(--bg); color:var(--text); font:13px/1.5 -apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif; container-type:inline-size; }
    :root[data-theme='dark'] .so { --bg:#1b1b1b; --paper:#242424; --border:#3f3f3f; --text:#e4e6e8; --muted:#9a9c9e; --blue:#6cb6e8; --tagbg:#303d47; --tagtext:#9cc4dd; --code:#2b2b2b; }
    .so * { box-sizing:border-box; } .so button,.so input,.so textarea { font:inherit; } .so button { cursor:pointer; color:inherit; } .so a { color:var(--blue); text-decoration:none; } .so a:hover { text-decoration:underline; }
    .so-top { height:50px; flex:none; display:flex; align-items:center; gap:19px; padding:0 18px; background:#f8f9f9; border-top:3px solid var(--orange); box-shadow:0 1px 3px rgba(0,0,0,.08); position:relative; z-index:4; } :root[data-theme='dark'] .so-top { background:#242424; } .so-brand { display:flex; align-items:center; gap:5px; border:0; background:none; padding:0; } .so-brand svg { width:28px; height:32px; } .so-brand b { font-size:17px; font-weight:500; color:var(--text); letter-spacing:-.3px; } .so-brand b span { font-weight:700; }
    .so-top nav { display:flex; gap:3px; } .so-top nav button { border:0; background:none; color:var(--muted); border-radius:3px; padding:6px 8px; font-size:12px; } .so-top nav button:hover { background:#e3e6e8; color:var(--text); } :root[data-theme='dark'] .so-top nav button:hover { background:#3a3a3a; }
    .so-search { flex:1; max-width:640px; position:relative; margin-left:auto; } .so-search input { width:100%; height:34px; border:1px solid #babfc4; border-radius:3px; padding:0 34px 0 10px; background:var(--paper); color:var(--text); outline:none; font-size:13px; } .so-search input:focus { border-color:#6bbbf7; box-shadow:0 0 0 3px rgba(107,187,247,.25); } .so-search svg { position:absolute; right:9px; top:8px; width:17px; height:17px; color:var(--muted); } .so-avatar { width:32px; height:32px; border-radius:3px; border:0; background:#0074cc; color:#fff; font-weight:700; font-size:12px; margin-left:5px; }
    .so-body { flex:1; min-height:0; display:flex; } .so-side { width:164px; flex:none; padding:24px 0 40px; border-right:1px solid var(--border); background:var(--bg); overflow:auto; } .so-side button { width:100%; display:flex; align-items:center; gap:7px; border:0; background:none; color:var(--text); text-align:left; padding:7px 10px 7px 18px; font-size:13px; } .so-side button:hover { background:#e3e6e8; } :root[data-theme='dark'] .so-side button:hover { background:#303030; } .so-side button.on { background:#f1f2f3; font-weight:700; border-right:3px solid var(--orange); } :root[data-theme='dark'] .so-side button.on { background:#303030; } .so-side svg { width:17px; height:17px; color:var(--muted); } .so-side .so-side-title { margin:17px 18px 6px; color:var(--muted); font-size:11px; text-transform:uppercase; letter-spacing:.4px; } .so-side .so-side-title:first-child { margin-top:0; } .so-side .so-tag-link { color:var(--muted); font-size:12px; display:block; text-align:left; padding:4px 18px; border:0; background:none; } .so-side .so-tag-link:hover { color:var(--blue); }
    .so-main { flex:1; min-width:0; overflow:auto; padding:24px 28px 70px; } .so-content { max-width:1020px; } .so-head { display:flex; align-items:flex-start; gap:15px; margin-bottom:14px; } .so-h1 { margin:0; font-size:27px; line-height:1.3; font-weight:400; color:var(--text); } .so-count { color:var(--muted); font-size:12px; margin-top:4px; } .so-ask { margin-left:auto; background:#0a95ff; color:#fff; border:1px solid #0074cc; border-radius:3px; padding:8px 13px; font-size:13px; box-shadow:inset 0 1px 0 rgba(255,255,255,.35); } .so-ask:hover { background:#0074cc; }
    .so-toolbar { display:flex; align-items:center; gap:10px; flex-wrap:wrap; border-bottom:1px solid var(--border); padding-bottom:10px; margin-bottom:14px; } .so-sort { display:flex; margin-left:auto; border:1px solid #babfc4; border-radius:3px; overflow:hidden; } .so-sort button { border:0; border-left:1px solid #babfc4; background:var(--paper); color:var(--muted); padding:5px 9px; font-size:12px; } .so-sort button:first-child { border-left:0; } .so-sort button.on { background:#e3e6e8; color:var(--text); } :root[data-theme='dark'] .so-sort button.on { background:#3a3a3a; } .so-filter-tag { color:var(--muted); font-size:12px; } .so-filter-tag b { color:var(--tagtext); background:var(--tagbg); border-radius:3px; padding:2px 6px; font-weight:400; }
    .so-list { border:1px solid var(--border); border-radius:3px; background:var(--paper); } .so-item { display:flex; gap:15px; padding:15px 16px; border-bottom:1px solid var(--border); cursor:pointer; } .so-item:last-child { border-bottom:0; } .so-item:hover { background:#fbfbfb; } :root[data-theme='dark'] .so-item:hover { background:#2a2a2a; } .so-stats { width:78px; flex:none; display:flex; flex-direction:column; align-items:flex-end; gap:5px; color:var(--muted); font-size:11px; } .so-stat { display:flex; align-items:center; gap:4px; } .so-stat b { font-weight:500; color:var(--text); } .so-stat.answers.accepted { color:#2f6f44; } .so-stat.answers.accepted b { color:#2f6f44; } .so-q { flex:1; min-width:0; } .so-q h3 { margin:0 0 4px; font-size:16px; line-height:1.35; font-weight:400; } .so-q h3 button { border:0; background:none; color:var(--blue); padding:0; text-align:left; font-size:16px; } .so-q h3 button:hover { color:#0a95ff; } .so-excerpt { margin:0 0 8px; color:var(--muted); font-size:12px; line-height:1.45; overflow:hidden; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; } .so-tags { display:flex; gap:5px; flex-wrap:wrap; } .so-tag { background:var(--tagbg); color:var(--tagtext); border-radius:3px; padding:2px 6px; font-size:11px; border:0; } .so-tag:hover { background:#d0e3f1; } .so-q-foot { display:flex; align-items:center; gap:8px; margin-top:12px; color:var(--muted); font-size:11px; } .so-q-foot .who { display:flex; align-items:center; gap:5px; margin-left:auto; } .so-q-foot img { width:16px; height:16px; border-radius:2px; }
    .so-detail { max-width:980px; } .so-back { border:0; background:none; color:var(--muted); padding:0; margin-bottom:14px; font-size:12px; } .so-back:hover { color:var(--text); } .so-title { font-size:26px; font-weight:400; line-height:1.3; margin:0 0 8px; } .so-detail-meta { color:var(--muted); font-size:12px; padding-bottom:14px; border-bottom:1px solid var(--border); margin-bottom:17px; } .so-post { display:flex; gap:16px; padding-bottom:19px; border-bottom:1px solid var(--border); margin-bottom:18px; } .so-votes { width:52px; flex:none; display:flex; flex-direction:column; align-items:center; gap:4px; color:var(--muted); } .so-votes button { border:1px solid transparent; background:none; color:#babfc4; font-size:28px; line-height:24px; padding:0; } .so-votes button:hover { color:var(--muted); } .so-votes .n { font-size:22px; color:var(--text); } .so-votes .bookmark { border:0; font-size:21px; margin-top:8px; color:#babfc4; } .so-votes .bookmark.on { color:var(--orange); } .so-post-body { flex:1; min-width:0; overflow-wrap:anywhere; font-size:14px; line-height:1.55; } .so-post-body p { margin:0 0 12px; } .so-post-body h1,.so-post-body h2,.so-post-body h3 { font-size:18px; margin:16px 0 8px; } .so-post-body code { background:var(--code); padding:2px 5px; border-radius:2px; font:12px/1.5 Consolas,monospace; } .so-post-body pre { background:var(--code); border-radius:4px; padding:12px; overflow:auto; } .so-post-body pre code { padding:0; background:none; } .so-post-body img { max-width:100%; } .so-post-body blockquote { margin:10px 0; padding:0 12px; border-left:4px solid #e3e6e8; color:var(--muted); } .so-post-body a { color:var(--blue); } .so-post-foot { display:flex; align-items:flex-start; gap:8px; margin-top:18px; padding:6px 8px; background:#f1f8ff; border-radius:3px; } :root[data-theme='dark'] .so-post-foot { background:#2d3741; } .so-post-foot img { width:32px; height:32px; border-radius:3px; } .so-post-foot .name { color:var(--blue); font-size:12px; } .so-post-foot .rep { color:var(--muted); font-size:12px; font-weight:700; }
    .so-answers-title { font-size:19px; font-weight:400; margin:0 0 14px; } .so-answer { display:flex; gap:16px; padding:18px 0; border-bottom:1px solid var(--border); } .so-answer .accepted { border:1px solid #2f6f44; color:#2f6f44; background:#e9f5ee; border-radius:3px; padding:5px 4px; font-size:10px; display:flex; flex-direction:column; align-items:center; gap:2px; } :root[data-theme='dark'] .so-answer .accepted { background:#1e3a29; } .so-answer .accepted svg { width:18px; height:18px; } .so-answer-form { border:1px solid var(--border); border-radius:3px; padding:16px; margin-top:24px; background:var(--paper); } .so-answer-form h3 { margin:0 0 10px; font-size:17px; font-weight:400; } .so-answer-form textarea { width:100%; min-height:130px; border:1px solid #babfc4; border-radius:3px; padding:9px; resize:vertical; background:var(--paper); color:var(--text); outline:none; font-size:13px; } .so-answer-form textarea:focus { border-color:#6bbbf7; box-shadow:0 0 0 3px rgba(107,187,247,.22); } .so-answer-form button { margin-top:9px; background:#0a95ff; color:#fff; border:1px solid #0074cc; border-radius:3px; padding:7px 11px; font-size:12px; }
    .so-tag-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(230px,1fr)); gap:12px; } .so-tag-card { border:1px solid var(--border); background:var(--paper); border-radius:3px; padding:12px; } .so-tag-card .so-tag { font-size:12px; } .so-tag-card p { color:var(--muted); font-size:12px; margin:7px 0 0; line-height:1.45; } .so-user-row { display:flex; align-items:center; gap:12px; border-bottom:1px solid var(--border); padding:12px 4px; } .so-user-row img { width:42px; height:42px; border-radius:3px; } .so-user-row b { color:var(--blue); font-weight:400; } .so-user-row .rep { color:var(--muted); font-size:12px; }
    .so-empty { padding:45px; text-align:center; border:1px dashed var(--border); border-radius:3px; color:var(--muted); background:var(--paper); } .so-empty b { display:block; color:var(--text); margin-bottom:5px; } .so-loading { display:flex; flex-direction:column; gap:8px; } .so-skel { height:94px; border:1px solid var(--border); background:linear-gradient(90deg,var(--paper) 25%,#eef0f1 37%,var(--paper) 63%); background-size:400% 100%; animation:so-shimmer 1.1s infinite; } @keyframes so-shimmer { 0%{background-position:100% 0} 100%{background-position:0 0} }
    @container (max-width: 760px) { .so-side { display:none; } .so-main { padding:18px 13px 50px; } .so-top nav { display:none; } } @container (max-width: 520px) { .so-top { padding:0 10px; gap:10px; } .so-brand b { display:none; } .so-main { padding:14px 9px 40px; } .so-item { padding:12px 10px; gap:9px; } .so-stats { width:55px; } .so-q h3, .so-q h3 button { font-size:14px; } .so-title { font-size:21px; } }
    `;
    function launch() {
        const app = createApp({ id: 'stackOverflow', name: 'Stack Overflow' });
        const account = (Users.getCurrent && Users.getCurrent()) || {};
        const accountName = String(account.name || 'User');
        const userInitial = accountName.trim().charAt(0).toUpperCase() || 'U';
        const win = app.window.create({
            title: 'Stack Overflow', icon: app.icon(), width: 1160, height: 760, minWidth: 580, minHeight: 440,
            content: `<div class='so'>
                <style>${CSS}</style>
                <header class='so-top'><button class='so-brand'>${ICON.logo}<b>stack<span>overflow</span></b></button><nav><button>About</button><button>Products</button><button>For Teams</button></nav><div class='so-search'>${ICON.search}<input class='so-q' placeholder='Search…' aria-label='Search Stack Overflow'></div><button class='so-avatar' title='${esc(accountName)}'>${esc(userInitial)}</button></header>
                <div class='so-body'><aside class='so-side'><button data-side='home' class='on'>${ICON.home}<span>Home</span></button><button data-side='questions'>${ICON.question}<span>Questions</span></button><button data-side='tags'>${ICON.tag}<span>Tags</span></button><button data-side='users'>${ICON.user}<span>Users</span></button><button data-side='saves'>${ICON.bookmark}<span>Saves</span></button><div class='so-side-title'>Popular tags</div><div class='so-side-tags'></div></aside>
                <main class='so-main'><div class='so-content'></div></main></div>
            </div>`
        });
        const el = win.element;
        const content = el.querySelector('.so-content');
        const search = el.querySelector('.so-q');
        const saved = new Set(readJson('saved.json', []));
        let mode = 'questions';
        let sort = 'activity';
        let tag = '';

        function readJson(name, fallback) { try { const raw = app.files.read(name); return raw ? JSON.parse(raw) : fallback; } catch { return fallback; } }
        function persist(name, value) { try { app.files.write(name, JSON.stringify(value)); } catch { /* storage unavailable */ } }
        async function api(path) {
            const r = await fetch(API + path);
            if (!r.ok) throw new Error('Stack Exchange returned HTTP ' + r.status);
            const data = await r.json();
            if (data.error_message) throw new Error(data.error_message);
            return data;
        }
        function setLoading() { content.innerHTML = `<div class='so-loading'>${'<div class="so-skel"></div>'.repeat(5)}</div>`; }
        function setSide(active) { el.querySelectorAll('[data-side]').forEach(b => b.classList.toggle('on', b.dataset.side === active)); }
        function strip(html) { try { const doc = new DOMParser().parseFromString(html || '', 'text/html'); return (doc.body.textContent || '').replace(/\s+/g, ' ').trim(); } catch { return String(html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); } }
        function sanitize(html) {
            const doc = new DOMParser().parseFromString(html || '', 'text/html');
            doc.querySelectorAll('script,iframe,object,embed,form,style,link,meta').forEach(n => n.remove());
            doc.querySelectorAll('*').forEach(n => {
                for (const attr of [...n.attributes]) {
                    const name = attr.name.toLowerCase();
                    if (name.startsWith('on') || name === 'srcdoc') n.removeAttribute(attr.name);
                    if ((name === 'href' || name === 'src') && /^\s*javascript:/i.test(attr.value)) n.removeAttribute(attr.name);
                }
                if (n.tagName === 'A') { n.setAttribute('target', '_blank'); n.setAttribute('rel', 'noopener noreferrer'); }
            });
            return doc.body.innerHTML;
        }
        function tagBtn(t) { return `<button class='so-tag' data-tag='${esc(t)}'>${esc(t)}</button>`; }
        function questionRow(q) {
            const accepted = q.accepted_answer_id || q.is_answered;
            return `<div class='so-item' data-question='${q.question_id}'><div class='so-stats'><span class='so-stat'><b>${fmt(q.score)}</b> votes</span><span class='so-stat answers ${accepted ? 'accepted' : ''}'><b>${fmt(q.answer_count)}</b> ${q.accepted_answer_id ? '✓' : ''} answers</span><span class='so-stat'><b>${fmt(q.view_count)}</b> views</span></div><div class='so-q'><h3><button data-question='${q.question_id}'>${esc(q.title)}</button></h3><p class='so-excerpt'>${esc(strip(q.body).slice(0, 240))}</p><div class='so-tags'>${(q.tags || []).map(tagBtn).join('')}</div><div class='so-q-foot'><span>asked ${timeAgo(q.creation_date)}</span><span class='who'>${q.owner && q.owner.profile_image ? `<img src='${esc(safe(q.owner.profile_image))}' alt=''>` : ''}<span>${esc(q.owner ? q.owner.display_name : 'unknown')}</span><span>${fmt(q.owner ? q.owner.reputation : 0)}</span></span></div></div></div>`;
        }
        async function loadQuestions(nextSort, nextTag) {
            mode = 'questions'; if (nextSort) sort = nextSort; if (nextTag !== undefined) tag = nextTag;
            setSide(tag ? 'questions' : 'questions');
            if (!NetworkStatus.isOnline()) return offline();
            setLoading();
            try {
                const p = new URLSearchParams({ site: SITE, order: 'desc', sort: sort === 'hot' ? 'hot' : sort, pagesize: '30', filter: 'withbody' });
                if (tag) p.set('tagged', tag);
                const data = await api('/questions?' + p);
                content.innerHTML = `<div class='so-head'><div><h1 class='so-h1'>${tag ? `Questions tagged ${esc(tag)}` : sort === 'week' ? 'This week\'s top questions' : sort === 'month' ? 'This month\'s top questions' : 'All Questions'}</h1><div class='so-count'>${fmt(data.total || data.items.length)} questions</div></div><button class='so-ask'>Ask Question</button></div><div class='so-toolbar'>${tag ? `<span class='so-filter-tag'>Filtered by <b>${esc(tag)}</b></span><button data-clear-tag style='border:0;background:none;color:var(--muted);font-size:11px'>clear</button>` : ''}<div class='so-sort'>${[['activity', 'Interesting'], ['hot', 'Hot'], ['week', 'Week'], ['month', 'Month']].map(([k, l]) => `<button data-sort='${k}' class='${sort === k ? 'on' : ''}'>${l}</button>`).join('')}</div></div><div class='so-list'>${(data.items || []).map(questionRow).join('') || `<div class='so-empty'><b>No questions found</b>Try another tag or search.</div>`}</div>`;
            } catch (e) { error(e); }
        }
        async function loadSearch(q) {
            mode = 'search'; setSide('questions');
            if (!q) return loadQuestions('activity', '');
            if (!NetworkStatus.isOnline()) return offline();
            setLoading();
            try {
                const p = new URLSearchParams({ site: SITE, order: 'desc', sort: 'relevance', q, pagesize: '30', filter: 'withbody' });
                const data = await api('/search/advanced?' + p);
                content.innerHTML = `<div class='so-head'><div><h1 class='so-h1'>Search results</h1><div class='so-count'>Results for “${esc(q)}”</div></div><button class='so-ask'>Ask Question</button></div><div class='so-list'>${(data.items || []).map(questionRow).join('') || `<div class='so-empty'><b>No results</b>Try a different search.</div>`}</div>`;
            } catch (e) { error(e); }
        }
        async function openQuestion(id) {
            if (!NetworkStatus.isOnline()) return offline();
            setLoading();
            try {
                const [qData, aData] = await Promise.all([
                    api(`/questions/${id}?site=${SITE}&filter=withbody`),
                    api(`/questions/${id}/answers?site=${SITE}&order=desc&sort=votes&filter=withbody&pagesize=30`)
                ]);
                const q = (qData.items || [])[0]; if (!q) throw new Error('Question not found.');
                const answers = aData.items || [];
                const isSaved = saved.has(String(id));
                content.innerHTML = `<div class='so-detail'><button class='so-back'>← Back to questions</button><h1 class='so-title'>${esc(q.title)}</h1><div class='so-detail-meta'>Asked ${timeAgo(q.creation_date)} · Viewed ${fmt(q.view_count)} times · Active ${timeAgo(q.last_activity_date)}</div><div class='so-post'><div class='so-votes'><button title='Up vote'>▲</button><span class='n'>${fmt(q.score)}</span><button title='Down vote'>▼</button><button class='bookmark ${isSaved ? 'on' : ''}' data-save='${q.question_id}' title='Save'>${ICON.bookmark}</button></div><div class='so-post-body'>${sanitize(q.body)}<div class='so-post-foot'>${q.owner && q.owner.profile_image ? `<img src='${esc(safe(q.owner.profile_image))}' alt=''>` : ''}<div><div class='name'>${esc(q.owner ? q.owner.display_name : 'unknown')}</div><div class='rep'>${fmt(q.owner ? q.owner.reputation : 0)}</div></div></div></div></div><div class='so-tags'>${(q.tags || []).map(tagBtn).join('')}</div><h2 class='so-answers-title'>${answers.length} ${answers.length === 1 ? 'Answer' : 'Answers'}</h2>${answers.map(a => `<div class='so-answer'><div class='so-votes'>${a.is_accepted ? `<span class='accepted'>${ICON.check}<span>accepted</span></span>` : ''}<button>▲</button><span class='n'>${fmt(a.score)}</span><button>▼</button></div><div class='so-post-body'>${sanitize(a.body)}<div class='so-post-foot'>${a.owner && a.owner.profile_image ? `<img src='${esc(safe(a.owner.profile_image))}' alt=''>` : ''}<div><div class='name'>${esc(a.owner ? a.owner.display_name : 'unknown')}</div><div class='rep'>${fmt(a.owner ? a.owner.reputation : 0)}</div></div></div></div></div>`).join('') || `<div class='so-empty'><b>No answers yet</b>Be the first to answer.</div>`}<div class='so-answer-form'><h3>Your Answer</h3><textarea placeholder='Share your knowledge…'></textarea><button class='so-post-answer'>Post Your Answer</button></div></div>`;
            } catch (e) { error(e); }
        }
        async function loadTags() {
            mode = 'tags'; setSide('tags');
            if (!NetworkStatus.isOnline()) return offline();
            setLoading();
            try {
                const data = await api(`/tags?site=${SITE}&order=desc&sort=popular&pagesize=40`);
                content.innerHTML = `<div class='so-head'><div><h1 class='so-h1'>Tags</h1><div class='so-count'>A tag is a keyword that categorizes your question.</div></div></div><div class='so-tag-grid'>${(data.items || []).map(t => `<div class='so-tag-card'><button class='so-tag' data-tag='${esc(t.name)}'>${esc(t.name)}</button><p>${esc(t.name)} questions: ${fmt(t.count)} · ${t.has_synonyms ? 'has synonyms' : 'no synonyms'}</p></div>`).join('')}</div>`;
            } catch (e) { error(e); }
        }
        async function loadUsers() {
            mode = 'users'; setSide('users');
            if (!NetworkStatus.isOnline()) return offline();
            setLoading();
            try {
                const data = await api(`/users?site=${SITE}&order=desc&sort=reputation&pagesize=30`);
                content.innerHTML = `<div class='so-head'><div><h1 class='so-h1'>Users</h1><div class='so-count'>Top users by reputation</div></div></div><div class='so-list' style='padding:0 12px'>${(data.items || []).map(u => `<div class='so-user-row'><img src='${esc(safe(u.profile_image))}' alt=''><div><b>${esc(u.display_name)}</b><div class='rep'>${fmt(u.reputation)} reputation · ${fmt(u.badge_counts ? (u.badge_counts.gold + u.badge_counts.silver + u.badge_counts.bronze) : 0)} badges</div></div></div>`).join('')}</div>`;
            } catch (e) { error(e); }
        }
        async function loadSaved() {
            mode = 'saves'; setSide('saves');
            const ids = [...saved];
            if (!ids.length) { content.innerHTML = `<div class='so-head'><div><h1 class='so-h1'>Saves</h1><div class='so-count'>Questions you have bookmarked.</div></div></div><div class='so-empty'><b>No saved questions yet</b>Open a question and select the bookmark icon.</div>`; return; }
            if (!NetworkStatus.isOnline()) return offline();
            setLoading();
            try {
                const data = await api(`/questions/${ids.slice(0, 50).join(';')}?site=${SITE}&filter=withbody`);
                content.innerHTML = `<div class='so-head'><div><h1 class='so-h1'>Saves</h1><div class='so-count'>${ids.length} saved questions</div></div></div><div class='so-list'>${(data.items || []).map(questionRow).join('')}</div>`;
            } catch (e) { error(e); }
        }
        async function loadSideTags() {
            try {
                const data = await api(`/tags?site=${SITE}&order=desc&sort=popular&pagesize=8`);
                el.querySelector('.so-side-tags').innerHTML = (data.items || []).map(t => `<button class='so-tag-link' data-tag='${esc(t.name)}'>${esc(t.name)}</button>`).join('');
            } catch { /* sidebar tags are optional */ }
        }
        function offline() { setSide(mode); content.innerHTML = `<div class='so-empty'><b>You are offline</b>Stack Overflow needs a connection to load questions.</div>`; }
        function error(e) { content.innerHTML = `<div class='so-empty'><b>${esc(e && e.message ? e.message : 'Request failed')}</b>Try again in a moment.</div>`; }

        el.addEventListener('click', (e) => {
            const q = e.target.closest('[data-question]'); if (q) { openQuestion(q.dataset.question); return; }
            const t = e.target.closest('[data-tag]'); if (t) { search.value = `[${t.dataset.tag}]`; loadQuestions('activity', t.dataset.tag); return; }
            const s = e.target.closest('[data-sort]'); if (s) { loadQuestions(s.dataset.sort); return; }
            if (e.target.closest('[data-clear-tag]')) { search.value = ''; loadQuestions('activity', ''); return; }
            const side = e.target.closest('[data-side]'); if (side) { const v = side.dataset.side; if (v === 'questions') loadQuestions(sort, tag); else if (v === 'tags') loadTags(); else if (v === 'users') loadUsers(); else if (v === 'saves') loadSaved(); else loadQuestions('activity', ''); return; }
            if (e.target.closest('.so-brand')) { search.value = ''; loadQuestions('activity', ''); return; }
            if (e.target.closest('.so-ask')) { app.notify.info('Stack Overflow', 'Asking questions is not available in this build.'); return; }
            if (e.target.closest('.so-post-answer')) { app.notify.info('Stack Overflow', 'Posting answers is not available in this build.'); return; }
            if (e.target.closest('.so-back')) { if (mode === 'saves') loadSaved(); else loadQuestions(sort, tag); return; }
            if (e.target.closest('[data-save]')) {
                const b = e.target.closest('[data-save]'); const id = String(b.dataset.save);
                if (saved.has(id)) saved.delete(id); else saved.add(id);
                persist('saved.json', [...saved]); b.classList.toggle('on', saved.has(id));
                return;
            }
        });
        search.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const q = search.value.trim(); if (q.startsWith('[') && q.endsWith(']')) loadQuestions('activity', q.slice(1, -1)); else loadSearch(q); } });
        const onKey = (e) => { if (e.key === '/' && document.activeElement !== search && win.element.offsetParent !== null) { e.preventDefault(); search.focus(); } };
        const onClosed = (e) => { if (e.detail && e.detail.id === win.id) document.removeEventListener('keydown', onKey); };
        document.addEventListener('keydown', onKey);
        window.addEventListener('window-closed', onClosed);
        loadQuestions('activity', '');
        loadSideTags();
        app.shell.activity.trackAppOpen('stackOverflow');
    }
    return { launch };
})();

export default StackOverflow;