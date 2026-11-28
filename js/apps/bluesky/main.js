// Bluesky — native AT Protocol client with public discovery, threads and optional sign-in.
import { createApp } from '../../sdk/index.js';
import NetworkStatus from '../../modules/networkStatus.js';
import AppIcons from '../../modules/appIcons.js';

const PUB = 'https://public.api.bsky.app/xrpc';
const HOT = 'at://did:plc:z72i7hdynmk6r22z27h6tvur/app.bsky.feed.generator/whats-hot';
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safe = (u) => /^https?:\/\//i.test(String(u || '')) ? u : '';
const compact = (n) => { n = Number(n) || 0; if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M'; if (n >= 1e3) return (n / 1e3).toFixed(1) + 'K'; return String(n); };
const when = (iso) => { const s = (Date.now() - new Date(iso).getTime()) / 1000; if (s < 60) return 'now'; if (s < 3600) return Math.floor(s / 60) + 'm'; if (s < 86400) return Math.floor(s / 3600) + 'h'; if (s < 604800) return Math.floor(s / 86400) + 'd'; return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); };
const reasonText = (r) => ({ like: 'liked your post', repost: 'reposted your post', follow: 'followed you', mention: 'mentioned you', reply: 'replied to you', quote: 'quoted you' })[r] || r;
const encoder = new TextEncoder(); const decoder = new TextDecoder();
const postMap = new Map();

const CSS = `
.bsky { position:relative; height:100%; display:flex; flex-direction:column; background:#0a0f18; color:#eaf2ff; font:13px/1.45 'Segoe UI',sans-serif; container-type:inline-size; overflow:hidden; } .bsky * { box-sizing:border-box; } .bsky button,.bsky input,.bsky textarea { font:inherit; } .bsky button { cursor:pointer; }
.bsky-head { background:#0d1520; border-bottom:1px solid #223146; padding:11px 18px; display:flex; align-items:center; gap:12px; flex-wrap:wrap; } .bsky-brand { display:flex; align-items:center; gap:8px; } .bsky-logo { width:31px; height:31px; border-radius:9px; display:grid; place-items:center; background:#1185fe; color:#fff; font-size:19px; font-weight:900; font-family:Georgia,serif; } .bsky-brand b { font-size:17px; letter-spacing:-.3px; } .bsky-brand small { display:block; color:#7890ab; font-size:9px; letter-spacing:.6px; text-transform:uppercase; } .bsky-nav { display:flex; gap:2px; } .bsky-nav button { border:0; background:transparent; color:#a8bad0; padding:7px 10px; border-radius:6px; font-weight:600; } .bsky-nav button:hover { background:#182539; color:#fff; } .bsky-nav button.on { color:#fff; background:#1b3554; } .bsky-search { margin-left:auto; display:flex; background:#070b11; border:1px solid #283b52; border-radius:6px; overflow:hidden; } .bsky-search input { width:180px; border:0; outline:0; background:transparent; color:#fff; padding:8px 10px; } .bsky-search input::placeholder { color:#657b92; } .bsky-search button { border:0; border-left:1px solid #283b52; background:#142133; color:#dbe9f9; padding:8px 10px; font-size:11px; } .bsky-signin { border:1px solid #2d5681; background:#12243a; color:#ddecff; padding:7px 11px; border-radius:6px; font-weight:650; max-width:150px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; } .bsky-compose { border:0; background:#1185fe; color:#fff; padding:7px 12px; border-radius:6px; font-weight:700; }
.bsky-main { flex:1; overflow:auto; } .bsky-feed { max-width:690px; margin:0 auto; padding:16px 14px 70px; } .bsky-feed-head { display:flex; align-items:flex-end; gap:10px; padding:6px 4px 13px; border-bottom:1px solid #223146; margin-bottom:5px; } .bsky-feed-head h1 { margin:0; font-size:21px; line-height:1.1; letter-spacing:-.45px; } .bsky-feed-head p { margin:0; color:#8299b1; font-size:11px; } .bsky-feed-head .spacer { flex:1; } .bsky-iconbtn { border:1px solid #2a3e55; background:#101c2b; color:#a9c2da; border-radius:6px; padding:6px 9px; font-size:11px; } .bsky-iconbtn:hover { border-color:#1185fe; color:#fff; }
.bsky-post { padding:13px 4px 9px; border-bottom:1px solid #1c2a3b; } .bsky-repost { color:#7f97ae; font-size:10px; margin:0 0 5px 24px; } .bsky-post-top { display:flex; gap:9px; align-items:flex-start; } .bsky-avatar { width:36px; height:36px; border-radius:50%; object-fit:cover; background:#1c2c40; flex:none; display:grid; place-items:center; color:#88a8c6; font-weight:800; font-size:12px; } .bsky-author { border:0; background:transparent; color:inherit; padding:0; text-align:left; min-width:0; } .bsky-author b { display:block; font-size:13px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; } .bsky-author small { display:block; color:#7f97ae; font-size:11px; } .bsky-time { margin-left:auto; color:#6d849b; font-size:10px; white-space:nowrap; } .bsky-body { margin-left:45px; } .bsky-text { color:#dce8f5; font-size:13.5px; line-height:1.55; white-space:pre-wrap; overflow-wrap:anywhere; cursor:pointer; } .bsky-text a { color:#6eb8ff; text-decoration:none; } .bsky-text a:hover { text-decoration:underline; } .bsky-text .mention { border:0; background:transparent; color:#6eb8ff; padding:0; font:inherit; } .bsky-embed { margin-top:9px; border:1px solid #263b52; border-radius:9px; overflow:hidden; background:#0d1724; } .bsky-images { display:grid; gap:2px; } .bsky-images.one { grid-template-columns:1fr; } .bsky-images.two { grid-template-columns:1fr 1fr; } .bsky-images.three,.bsky-images.four { grid-template-columns:1fr 1fr; } .bsky-images img { width:100%; max-height:420px; object-fit:cover; display:block; background:#152337; } .bsky-external { display:flex; gap:10px; padding:9px; text-decoration:none; color:inherit; } .bsky-external img { width:86px; height:86px; object-fit:cover; border-radius:5px; flex:none; background:#17263a; } .bsky-external b { display:block; font-size:12px; margin-bottom:3px; } .bsky-external small { color:#8fa8bf; font-size:10px; display:block; line-height:1.35; max-height:43px; overflow:hidden; } .bsky-external i { color:#63819c; font-size:9px; font-style:normal; } .bsky-quote { margin-top:9px; border:1px solid #2a4058; border-radius:8px; padding:9px; background:#0d1724; } .bsky-quote b { font-size:11px; } .bsky-quote p { margin:3px 0 0; color:#b8cee1; font-size:11px; line-height:1.4; } .bsky-video { padding:9px; display:flex; gap:10px; align-items:center; color:#aac5dd; text-decoration:none; } .bsky-video img { width:90px; height:58px; object-fit:cover; border-radius:5px; }
.bsky-actions { display:flex; gap:18px; margin:8px 0 0 45px; align-items:center; color:#728ba3; font-size:11px; } .bsky-act { border:0; background:transparent; color:inherit; padding:2px 0; display:flex; align-items:center; gap:4px; font-size:11px; } .bsky-act:hover { color:#6eb8ff; } .bsky-act.on { color:#f0528a; } .bsky-act.repost.on { color:#31c48d; } .bsky-act .glyph { font-size:14px; line-height:1; }
.bsky-signin-panel { max-width:520px; margin:55px auto; background:#0e1927; border:1px solid #243b54; border-radius:10px; padding:25px; text-align:center; } .bsky-signin-panel h2 { margin:0 0 7px; font-size:21px; } .bsky-signin-panel p { color:#8fa7be; line-height:1.6; margin:0 0 17px; } .bsky-people { display:flex; flex-direction:column; } .bsky-person { display:flex; gap:11px; align-items:center; padding:12px 5px; border-bottom:1px solid #1c2a3b; } .bsky-person .main { flex:1; min-width:0; } .bsky-person b { display:block; font-size:13px; } .bsky-person small { color:#7f97ae; display:block; font-size:11px; } .bsky-person p { margin:3px 0 0; color:#a8bed2; font-size:11px; line-height:1.4; max-height:32px; overflow:hidden; } .bsky-person button.go { border:1px solid #2d4b6a; background:#122439; color:#bcd6ee; border-radius:5px; padding:5px 9px; font-size:11px; }
.bsky-notif { display:flex; gap:10px; padding:11px 5px; border-bottom:1px solid #1c2a3b; align-items:flex-start; } .bsky-notif img { width:32px; height:32px; border-radius:50%; object-fit:cover; background:#1c2c40; flex:none; } .bsky-notif .main { flex:1; min-width:0; } .bsky-notif b { font-size:12px; } .bsky-notif small { color:#7f97ae; font-size:11px; display:block; } .bsky-notif p { margin:3px 0 0; color:#b8cee1; font-size:12px; line-height:1.4; }
.bsky-profile { border-bottom:1px solid #223146; margin-bottom:5px; } .bsky-banner { height:145px; background:linear-gradient(110deg,#12345a,#0e6070 55%,#2d1c4e); position:relative; overflow:hidden; } .bsky-banner img { width:100%; height:100%; object-fit:cover; display:block; } .bsky-profile-info { padding:0 15px 14px; } .bsky-profile-avatar { width:68px; height:68px; border-radius:50%; border:3px solid #0a0f18; margin-top:-36px; object-fit:cover; background:#1c2c40; display:block; } .bsky-profile-info h1 { font-size:21px; margin:5px 0 1px; line-height:1.1; } .bsky-profile-info .handle { color:#7f97ae; } .bsky-profile-info p { color:#c1d4e7; line-height:1.5; margin:8px 0; white-space:pre-line; } .bsky-profile-stats { display:flex; gap:15px; color:#8199b0; font-size:11px; } .bsky-profile-stats b { color:#e8f2fc; } .bsky-thread { padding-left:0; } .bsky-replies { margin-left:28px; border-left:1px solid #203247; padding-left:8px; } .bsky-replies .bsky-post { padding-top:9px; } .bsky-replies .bsky-body { margin-left:43px; } .bsky-replies .bsky-actions { margin-left:43px; }
.bsky-overlay { position:absolute; inset:0; z-index:20; background:rgba(3,6,11,.75); display:flex; align-items:center; justify-content:center; padding:18px; } .bsky-overlay[hidden] { display:none; } .bsky-modal { width:100%; max-width:430px; background:#0e1927; border:1px solid #2a4260; border-radius:10px; box-shadow:0 20px 60px rgba(0,0,0,.55); padding:19px; } .bsky-modal h2 { margin:0 0 4px; font-size:19px; } .bsky-modal p { color:#89a1b8; font-size:11px; line-height:1.5; margin:0 0 14px; } .bsky-modal label { display:block; color:#9db4ca; font-size:10px; text-transform:uppercase; letter-spacing:.5px; margin:10px 0 4px; } .bsky-modal input,.bsky-modal textarea { width:100%; border:1px solid #2b4561; border-radius:5px; background:#08101a; color:#eef6ff; padding:8px 9px; outline:0; } .bsky-modal input:focus,.bsky-modal textarea:focus { border-color:#1185fe; } .bsky-modal textarea { min-height:118px; resize:vertical; line-height:1.5; } .bsky-modal .row { display:flex; gap:7px; align-items:center; margin-top:14px; } .bsky-modal .row .spacer { flex:1; } .bsky-modal .error { color:#f295ab; font-size:11px; min-height:16px; margin-top:8px; } .bsky-btn { border:1px solid #304c69; border-radius:5px; background:#142337; color:#e1edf9; padding:7px 11px; font-weight:650; } .bsky-btn.primary { background:#1185fe; border-color:#1185fe; color:#fff; } .bsky-btn:disabled { opacity:.5; cursor:wait; } .bsky-count { color:#7890a7; font-size:10px; text-align:right; } .bsky-loading,.bsky-empty,.bsky-error { text-align:center; padding:55px 18px; color:#8fa7be; } .bsky-empty b,.bsky-error b { display:block; color:#fff; font-size:17px; margin-bottom:5px; } .bsky-error { color:#f0a8bc; }
@container (max-width:720px) { .bsky-head { padding:10px 11px; gap:8px; } .bsky-brand small { display:none; } .bsky-nav { order:3; width:100%; } .bsky-nav button { flex:1; } .bsky-search { order:2; flex:1; min-width:110px; } .bsky-search input { width:100%; } .bsky-feed { padding:12px 10px 60px; } .bsky-signin { order:2; } .bsky-compose { order:2; } .bsky-replies { margin-left:10px; padding-left:4px; } }
@container (max-width:470px) { .bsky-compose { padding:7px 9px; } .bsky-signin { max-width:105px; } .bsky-body { margin-left:0; margin-top:7px; } .bsky-actions { margin-left:0; } .bsky-avatar { width:32px; height:32px; } .bsky-feed-head h1 { font-size:19px; } .bsky-external img { width:65px; height:65px; } }
`;

function launch() {
    const app = createApp({ id: 'bluesky', name: 'Bluesky' });
    const win = app.window.create({ title: 'Bluesky', icon: app.icon(), width: 980, height: 770, minWidth: 420, minHeight: 420, content: `<div class='bsky'><style>${CSS}</style><header class='bsky-head'><div class='bsky-brand'><span class='bsky-logo'>b</span><div><b>Bluesky</b><small>Social, on your terms</small></div></div><nav class='bsky-nav'><button data-nav='discover' class='on'>Discover</button><button data-nav='following'>Following</button><button data-nav='notifications'>Notifications</button></nav><form class='bsky-search'><input class='bsky-q' placeholder='Search Bluesky' aria-label='Search Bluesky'><button type='submit'>Search</button></form><button class='bsky-signin' data-signin='1'>Sign in</button><button class='bsky-compose' data-compose='1'>Post</button></header><main class='bsky-main'><div class='bsky-feed'></div></main><div class='bsky-overlay' hidden></div></div>` });
    const el = win.element;
    const main = el.querySelector('.bsky-main');
    const feed = el.querySelector('.bsky-feed');
    const nav = el.querySelector('.bsky-nav');
    const q = el.querySelector('.bsky-q');
    const overlay = el.querySelector('.bsky-overlay');
    const authBtn = el.querySelector('.bsky-signin');
    let session = readSession();
    let view = 'discover';
    let term = '';
    let renderState = null;

    function readSession() { try { const v = JSON.parse(app.files.read('session.json') || 'null'); return v && v.accessJwt && v.did ? v : null; } catch { return null; } }
    function saveSession() { try { app.files.write('session.json', session ? JSON.stringify(session) : ''); } catch { /* ignore */ } }
    function clearSession() { session = null; saveSession(); updateAuth(); }
    function updateAuth() { authBtn.textContent = session ? '@' + session.handle : 'Sign in'; authBtn.title = session ? 'Signed in as @' + session.handle : 'Sign in with an app password'; }
    function setNav(v) { view = v; nav.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.nav === v)); }
    function loading(text) { feed.innerHTML = `<div class='bsky-loading'>${esc(text || 'Loading…')}</div>`; main.scrollTop = 0; }
    function fail(e) { feed.innerHTML = `<div class='bsky-error'><b>Could not load Bluesky</b>${esc(e && e.message ? e.message : 'Check your connection and try again.')}</div>`; }

    async function refreshSession() {
        if (!session || !session.refreshJwt) throw new Error('Sign in again');
        const r = await fetch(session.pds + '/xrpc/com.atproto.server.refreshSession', { method: 'POST', headers: { Authorization: 'Bearer ' + session.refreshJwt } });
        if (!r.ok) throw new Error('Session expired');
        const d = await r.json();
        session = { ...session, ...d, pds: session.pds }; saveSession(); updateAuth();
    }
    async function request(method, params, opts) {
        opts = opts || {};
        if (!NetworkStatus.isOnline()) throw new Error('You are offline');
        const base = opts.auth ? (session && session.pds) : 'https://public.api.bsky.app';
        if (!base) throw new Error('Sign in first');
        const build = () => {
            let url = base + '/xrpc/' + method;
            if (params) { const usp = new URLSearchParams(); Object.keys(params).forEach(k => { if (params[k] != null) usp.append(k, String(params[k])); }); url += '?' + usp.toString(); }
            const headers = {}; if (opts.auth && session) headers.Authorization = 'Bearer ' + session.accessJwt;
            const init = { method: opts.body ? 'POST' : 'GET', headers };
            if (opts.body) { headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(opts.body); }
            return fetch(url, init);
        };
        let r = await build();
        if (r.status === 401 && opts.auth && session && session.refreshJwt) {
            try { await refreshSession(); r = await build(); } catch { clearSession(); throw new Error('Session expired — sign in again.'); }
        }
        const data = await r.json().catch(() => null);
        if (!r.ok || !data) throw new Error((data && (data.message || data.error)) || ('Bluesky returned HTTP ' + r.status));
        return data;
    }
    async function resolvePds(handle) {
        try {
            const r = await fetch(PUB + '/com.atproto.identity.resolveHandle?handle=' + encodeURIComponent(handle)); if (!r.ok) return 'https://bsky.social';
            const did = (await r.json()).did;
            if (did && did.startsWith('did:plc:')) { const doc = await (await fetch('https://plc.directory/' + did)).json(); const svc = (doc.service || []).find(s => s.id === '#atproto_pds'); if (svc && svc.serviceEndpoint) return svc.serviceEndpoint.replace(/\/$/, ''); }
        } catch { /* use the entryway */ }
        return 'https://bsky.social';
    }

    function facetHtml(text, facets) {
        if (!facets || !facets.length) return esc(text);
        const bytes = encoder.encode(text); let out = ''; let pos = 0;
        const list = facets.slice().sort((a, b) => a.index.byteStart - b.index.byteStart);
        for (const f of list) {
            const start = Math.max(pos, Number(f.index.byteStart) || 0); const end = Math.min(bytes.length, Number(f.index.byteEnd) || start);
            if (start > pos) out += esc(decoder.decode(bytes.slice(pos, start)));
            const label = decoder.decode(bytes.slice(start, end)); const feat = (f.features || [])[0] || {}; const t = feat.$type || '';
            if (t.endsWith('#link') && safe(feat.uri)) out += `<a href='${esc(safe(feat.uri))}' target='_blank' rel='noopener'>${esc(label)}</a>`;
            else if (t.endsWith('#mention')) out += `<button class='mention' data-actor='${esc(feat.did || label.replace(/^@/, ''))}'>${esc(label)}</button>`;
            else if (t.endsWith('#tag')) out += `<button class='mention' data-search='${esc(label.replace(/^#/, ''))}'>${esc(label)}</button>`;
            else out += esc(label);
            pos = Math.max(pos, end);
        }
        if (pos < bytes.length) out += esc(decoder.decode(bytes.slice(pos)));
        return out;
    }
    function mediaHtml(embed) {
        if (!embed) return '';
        if (embed.$type === 'app.bsky.embed.images#view') return `<div class='bsky-embed'><div class='bsky-images ${embed.images && embed.images.length === 1 ? 'one' : embed.images.length === 2 ? 'two' : 'four'}'>${(embed.images || []).slice(0, 4).map(im => `<img src='${esc(im.thumb || im.fullsize || '')}' alt='${esc(im.alt || '')}' loading='lazy'>`).join('')}</div></div>`;
        if (embed.$type === 'app.bsky.embed.external#view') { const e = embed.external || {}; return `<a class='bsky-embed bsky-external' href='${esc(safe(e.uri))}' target='_blank' rel='noopener'>${e.thumb ? `<img src='${esc(e.thumb)}' alt=''>` : ''}<div><b>${esc(e.title || 'External link')}</b><small>${esc(e.description || '')}</small><i>${esc((() => { try { return new URL(e.uri).hostname; } catch { return ''; } })())}</i></div></a>`; }
        if (embed.$type === 'app.bsky.embed.video#view') return `<a class='bsky-embed bsky-video' href='https://bsky.app' target='_blank' rel='noopener'>${embed.thumbnail ? `<img src='${esc(embed.thumbnail)}' alt=''>` : ''}<span>Video${embed.alt ? ' · ' + esc(embed.alt) : ''}</span></a>`;
        if (embed.$type === 'app.bsky.embed.record#view') { const r = embed.record || {}; const val = r.value || {}; return `<div class='bsky-embed bsky-quote'><b>@${esc(r.author && r.author.handle || 'bluesky')}</b><p>${esc(val.text || 'Quoted post')}</p></div>`; }
        if (embed.$type === 'app.bsky.embed.recordWithMedia#view') return mediaHtml(embed.media) + mediaHtml({ $type: 'app.bsky.embed.record#view', record: embed.record });
        return '';
    }
    function postCard(item) {
        const p = item.post || item; if (!p || !p.author) return ''; postMap.set(p.uri, p);
        const author = p.author; const av = author.avatar ? `<img class='bsky-avatar' src='${esc(author.avatar)}' alt='' loading='lazy'>` : `<span class='bsky-avatar'>${esc((author.displayName || author.handle || '?').slice(0, 1).toUpperCase())}</span>`;
        const text = p.record && p.record.text || '';
        return `<article class='bsky-post'>${item.reason && item.reason.$type && item.reason.$type.endsWith('#reasonRepost') ? `<div class='bsky-repost'>↻ Reposted by @${esc((item.reason.by && item.reason.by.handle) || 'someone')}</div>` : ''}<div class='bsky-post-top'>${av}<button class='bsky-author' data-actor='${esc(author.did || author.handle)}'><b>${esc(author.displayName || author.handle)}</b><small>@${esc(author.handle)}</small></button><span class='bsky-time'>${esc(when(p.indexedAt))}</span></div><div class='bsky-body'><div class='bsky-text' data-open='${esc(p.uri)}'>${facetHtml(text, p.record && p.record.facets)}</div>${mediaHtml(p.embed)}<div class='bsky-actions'><button class='bsky-act' data-open='${esc(p.uri)}'><span class='glyph'>◌</span><span>${compact(p.replyCount)}</span></button><button class='bsky-act repost ${p.viewer && p.viewer.repost ? 'on' : ''}' data-repost='${esc(p.uri)}'><span class='glyph'>↻</span><span>${compact(p.repostCount)}</span></button><button class='bsky-act ${p.viewer && p.viewer.like ? 'on' : ''}' data-like='${esc(p.uri)}'><span class='glyph'>♥</span><span>${compact(p.likeCount)}</span></button></div></div></article>`;
    }
    function paintFeed(title, sub, items) {
        renderState = { kind: 'feed', title, sub, items }; feed.innerHTML = `<div class='bsky-feed-head'><div><h1>${esc(title)}</h1><p>${esc(sub || '')}</p></div><div class='spacer'></div>${session ? `<button class='bsky-iconbtn' data-signout='1'>Sign out</button>` : `<button class='bsky-iconbtn' data-signin='1'>Sign in</button>`}</div><div class='bsky-thread'>${(items || []).map(postCard).join('')}</div>`; main.scrollTop = 0;
    }
    function paintState() { if (!renderState) return; const y = main.scrollTop; if (renderState.kind === 'feed') paintFeed(renderState.title, renderState.sub, renderState.items); else if (renderState.kind === 'people') paintPeople(renderState.title, renderState.actors); else if (renderState.kind === 'profile') paintProfile(renderState.profile, renderState.items); else if (renderState.kind === 'notifications') paintNotifications(renderState.items); else if (renderState.kind === 'thread') paintThread(renderState.thread); main.scrollTop = y; }
    function paintPeople(title, actors) {
        renderState = { kind: 'people', title, actors }; feed.innerHTML = `<div class='bsky-feed-head'><div><h1>${esc(title)}</h1><p>People on Bluesky</p></div></div><div class='bsky-people'>${(actors || []).map(a => `<div class='bsky-person'>${a.avatar ? `<img class='bsky-avatar' src='${esc(a.avatar)}' alt=''>` : `<span class='bsky-avatar'>${esc((a.displayName || a.handle || '?').slice(0, 1).toUpperCase())}</span>`}<div class='main'><b>${esc(a.displayName || a.handle)}</b><small>@${esc(a.handle)}</small>${a.description ? `<p>${esc(a.description)}</p>` : ''}</div><button class='go' data-actor='${esc(a.did)}'>View</button></div>`).join('') || `<div class='bsky-empty'><b>No people found</b>Try another name.</div>`}</div>`; main.scrollTop = 0;
    }
    function paintProfile(profile, items) { renderState = { kind: 'profile', profile, items }; feed.innerHTML = `<div class='bsky-profile'><div class='bsky-banner'>${profile.banner ? `<img src='${esc(profile.banner)}' alt=''>` : ''}</div><div class='bsky-profile-info'>${profile.avatar ? `<img class='bsky-profile-avatar' src='${esc(profile.avatar)}' alt=''>` : `<div class='bsky-profile-avatar'></div>`}<h1>${esc(profile.displayName || profile.handle)}</h1><div class='handle'>@${esc(profile.handle)}</div>${profile.description ? `<p>${esc(profile.description)}</p>` : ''}<div class='bsky-profile-stats'><span><b>${compact(profile.followersCount)}</b> followers</span><span><b>${compact(profile.followsCount)}</b> following</span><span><b>${compact(profile.postsCount)}</b> posts</span></div></div></div><div class='bsky-thread'>${(items || []).map(postCard).join('')}</div>`; main.scrollTop = 0; }
    function paintNotifications(items) { renderState = { kind: 'notifications', items }; feed.innerHTML = `<div class='bsky-feed-head'><div><h1>Notifications</h1><p>${items.length} recent</p></div><div class='spacer'></div><button class='bsky-iconbtn' data-signout='1'>Sign out</button></div>${(items || []).map(n => `<div class='bsky-notif'>${n.author && n.author.avatar ? `<img src='${esc(n.author.avatar)}' alt=''>` : `<span class='bsky-avatar'>${esc(((n.author && (n.author.handle || '?')) || '?').slice(0, 1).toUpperCase())}</span>`}<div class='main'><b>${esc((n.author && (n.author.displayName || n.author.handle)) || 'Someone')}</b><small>${esc(reasonText(n.reason))} · ${esc(when(n.indexedAt))}</small>${n.record && n.record.text ? `<p>${esc(n.record.text)}</p>` : ''}</div>${n.reason === 'follow' ? `<button class='bsky-iconbtn' data-actor='${esc(n.author && n.author.did || '')}'>View</button>` : `<button class='bsky-iconbtn' data-open='${esc((n.record && n.record.subject && n.record.subject.uri) || n.uri || '')}'>Open</button>`}</div>`).join('') || `<div class='bsky-empty'><b>All quiet</b>Follows, replies and likes will appear here.</div>`}`; main.scrollTop = 0; }
    function replyTree(node, depth) {
        if (!node || !node.post || depth > 4) return '';
        const kids = (node.replies || []).slice(0, 4);
        return `<div class='bsky-replies'>${postCard({ post: node.post })}${kids.map(k => replyTree(k, depth + 1)).join('')}</div>`;
    }
    function paintThread(thread) { renderState = { kind: 'thread', thread }; feed.innerHTML = `<div class='bsky-feed-head'><div><h1>Thread</h1><p>Conversation on Bluesky</p></div><div class='spacer'></div><button class='bsky-iconbtn' data-nav='discover'>← Discover</button></div><div class='bsky-thread'>${thread ? `${postCard({ post: thread.post })}${(thread.replies || []).slice(0, 8).map(r => replyTree(r, 1)).join('')}` : `<div class='bsky-empty'><b>Post unavailable</b>It may have been deleted.</div>`}</div>`; main.scrollTop = 0; }

    async function discover() { setNav('discover'); loading('Loading what’s hot…'); try { const d = await request('app.bsky.feed.getFeed', { feed: HOT, limit: 50 }); paintFeed('Discover', 'What the Bluesky network is talking about', d.feed || []); } catch (e) { fail(e); } }
    async function following() { setNav('following'); if (!session) { signInPanel('Your following feed', 'Sign in with an app password to read the people you follow.'); return; } loading('Loading your following feed…'); try { const d = await request('app.bsky.feed.getTimeline', { limit: 50 }, { auth: true }); paintFeed('Following', 'From people you follow', d.feed || []); } catch (e) { fail(e); } }
    async function notifications() { setNav('notifications'); if (!session) { signInPanel('Your notifications', 'Sign in to see follows, replies, mentions and likes.'); return; } loading('Loading notifications…'); try { const d = await request('app.bsky.notification.listNotifications', { limit: 40 }, { auth: true }); paintNotifications(d.notifications || []); } catch (e) { fail(e); } }
    async function search(term) {
        const text = String(term || '').trim(); if (!text) return; term = text; q.value = text; setNav(''); loading('Searching…');
        try { if (session) { try { const d = await request('app.bsky.feed.searchPosts', { q: text, limit: 30, sort: 'latest' }, { auth: true }); paintFeed('Search: ' + text, (d.posts || []).length + ' posts', (d.posts || []).map(p => ({ post: p }))); } catch { const d = await request('app.bsky.actor.searchActors', { q: text, limit: 30 }); paintPeople('People: ' + text, d.actors || []); app.notify.info('Bluesky', 'Post search is unavailable — showing people instead.'); } } else { const d = await request('app.bsky.actor.searchActors', { q: text, limit: 30 }); paintPeople('Search: ' + text, d.actors || []); } } catch (e) { fail(e); }
    }
    async function profile(actor) { setNav(''); loading('Loading profile…'); try { const [p, f] = await Promise.all([request('app.bsky.actor.getProfile', { actor }), request('app.bsky.feed.getAuthorFeed', { actor, limit: 30, filter: 'posts_no_replies' })]); paintProfile(p, f.feed || []); } catch (e) { fail(e); } }
    async function thread(uri) { setNav(''); loading('Loading thread…'); try { const d = await request('app.bsky.feed.getPostThread', { uri, depth: 4, parentHeight: 0 }); paintThread(d.thread); } catch (e) { fail(e); } }
    function signInPanel(title, text) { renderState = null; feed.innerHTML = `<div class='bsky-signin-panel'><h2>${esc(title)}</h2><p>${esc(text)}</p><button class='bsky-btn primary' data-signin='1'>Sign in to Bluesky</button></div>`; main.scrollTop = 0; }

    function openModal(html) { overlay.innerHTML = html; overlay.hidden = false; const input = overlay.querySelector('input,textarea'); if (input) setTimeout(() => input.focus(), 30); }
    function closeModal() { overlay.hidden = true; overlay.innerHTML = ''; }
    function signInModal() { openModal(`<div class='bsky-modal'><h2>Sign in to Bluesky</h2><p>Use an app password from Settings → App passwords. Your password is never stored; only the session tokens stay on this account.</p><form data-form='signin'><label for='bsky-handle'>Handle</label><input id='bsky-handle' name='handle' placeholder='you.bsky.social' autocomplete='username' required><label for='bsky-pass'>App password</label><input id='bsky-pass' name='password' type='password' placeholder='xxxx-xxxx-xxxx-xxxx' autocomplete='current-password' required><div class='error'></div><div class='row'><button type='button' class='bsky-btn' data-close='1'>Cancel</button><div class='spacer'></div><button class='bsky-btn primary' type='submit'>Sign in</button></div></form></div>`); }
    function composeModal() { if (!session) { signInModal(); return; } openModal(`<div class='bsky-modal'><h2>New post</h2><p>Share something with your followers.</p><form data-form='compose'><textarea name='text' maxlength='300' placeholder='What’s up?'></textarea><div class='row'><span class='bsky-count'>0 / 300</span><div class='spacer'></div><button type='button' class='bsky-btn' data-close='1'>Cancel</button><button class='bsky-btn primary' type='submit'>Post</button></div><div class='error'></div></form></div>`); }

    async function submitSignIn(form) {
        const handle = form.handle.value.trim().replace(/^@/, ''); const password = form.password.value; const err = form.querySelector('.error'); const btn = form.querySelector('[type=submit]');
        if (!handle || !password) { err.textContent = 'Enter your handle and app password.'; return; }
        btn.disabled = true; err.textContent = 'Connecting…';
        try { const pds = await resolvePds(handle); const r = await fetch(pds + '/xrpc/com.atproto.server.createSession', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ identifier: handle, password }) }); const d = await r.json().catch(() => null); if (!r.ok || !d || !d.accessJwt) throw new Error((d && (d.message || d.error)) || 'Could not sign in.'); session = { did: d.did, handle: d.handle || handle, accessJwt: d.accessJwt, refreshJwt: d.refreshJwt, pds }; saveSession(); updateAuth(); closeModal(); app.notify.info('Bluesky', 'Signed in as @' + session.handle + '.'); following(); } catch (e) { err.textContent = e.message || 'Could not sign in.'; btn.disabled = false; }
    }
    async function submitCompose(form) {
        const text = form.text.value.trim(); const err = form.querySelector('.error'); const btn = form.querySelector('[type=submit]');
        if (!text) { err.textContent = 'Write something first.'; return; }
        if (Array.from(text).length > 300) { err.textContent = 'Posts can be at most 300 characters.'; return; }
        btn.disabled = true; err.textContent = 'Posting…';
        try { await request('com.atproto.repo.createRecord', null, { auth: true, body: { repo: session.did, collection: 'app.bsky.feed.post', record: { $type: 'app.bsky.feed.post', text, createdAt: new Date().toISOString() } } }); closeModal(); app.notify.info('Bluesky', 'Posted.'); following(); } catch (e) { err.textContent = e.message || 'Could not post.'; btn.disabled = false; }
    }

    async function toggleLike(uri) {
        const p = postMap.get(uri); if (!p) return; if (!session) { signInModal(); return; }
        try { if (p.viewer && p.viewer.like) { const rkey = p.viewer.like.split('/').pop(); await request('com.atproto.repo.deleteRecord', null, { auth: true, body: { repo: session.did, collection: 'app.bsky.feed.like', rkey } }); p.viewer.like = null; p.likeCount = Math.max(0, Number(p.likeCount || 1) - 1); } else { const d = await request('com.atproto.repo.createRecord', null, { auth: true, body: { repo: session.did, collection: 'app.bsky.feed.like', record: { subject: { uri: p.uri, cid: p.cid }, createdAt: new Date().toISOString() } } }); p.viewer = p.viewer || {}; p.viewer.like = d.uri; p.likeCount = Number(p.likeCount || 0) + 1; } paintState(); } catch (e) { app.notify.info('Bluesky', e.message || 'Could not update like.'); }
    }
    async function toggleRepost(uri) {
        const p = postMap.get(uri); if (!p) return; if (!session) { signInModal(); return; }
        try { if (p.viewer && p.viewer.repost) { const rkey = p.viewer.repost.split('/').pop(); await request('com.atproto.repo.deleteRecord', null, { auth: true, body: { repo: session.did, collection: 'app.bsky.feed.repost', rkey } }); p.viewer.repost = null; p.repostCount = Math.max(0, Number(p.repostCount || 1) - 1); } else { const d = await request('com.atproto.repo.createRecord', null, { auth: true, body: { repo: session.did, collection: 'app.bsky.feed.repost', record: { subject: { uri: p.uri, cid: p.cid }, createdAt: new Date().toISOString() } } }); p.viewer = p.viewer || {}; p.viewer.repost = d.uri; p.repostCount = Number(p.repostCount || 0) + 1; } paintState(); } catch (e) { app.notify.info('Bluesky', e.message || 'Could not repost.'); }
    }

    el.addEventListener('click', (e) => {
        if (e.target.closest('a')) return;
        const navBtn = e.target.closest('[data-nav]'); if (navBtn) { const v = navBtn.dataset.nav; if (v === 'following') following(); else if (v === 'notifications') notifications(); else discover(); return; }
        if (e.target.closest('[data-signin]')) { signInModal(); return; }
        if (e.target.closest('[data-compose]')) { composeModal(); return; }
        if (e.target.closest('[data-close]')) { closeModal(); return; }
        if (e.target.closest('[data-signout]')) { clearSession(); app.notify.info('Bluesky', 'Signed out.'); discover(); return; }
        const actor = e.target.closest('[data-actor]'); if (actor) { profile(actor.dataset.actor); return; }
        const searchTag = e.target.closest('[data-search]'); if (searchTag) { search(searchTag.dataset.search); return; }
        const like = e.target.closest('[data-like]'); if (like) { e.stopPropagation(); toggleLike(like.dataset.like); return; }
        const repost = e.target.closest('[data-repost]'); if (repost) { e.stopPropagation(); toggleRepost(repost.dataset.repost); return; }
        const open = e.target.closest('[data-open]'); if (open) { thread(open.dataset.open); return; }
    });
    overlay.addEventListener('click', (e) => { if (e.target === overlay || e.target.closest('[data-close]')) closeModal(); });
    overlay.addEventListener('input', (e) => { if (e.target.name === 'text') { const c = overlay.querySelector('.bsky-count'); if (c) c.textContent = Array.from(e.target.value).length + ' / 300'; } });
    overlay.addEventListener('submit', (e) => { e.preventDefault(); const form = e.target; if (form.dataset.form === 'signin') submitSignIn(form); else if (form.dataset.form === 'compose') submitCompose(form); });
    el.querySelector('.bsky-search').addEventListener('submit', (e) => { e.preventDefault(); search(q.value); });

    updateAuth();
    app.shell.activity.trackAppOpen('bluesky');
    discover();
}

export default { launch, icon: AppIcons.get('bluesky') };