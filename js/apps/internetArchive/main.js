// Internet Archive — native search, browsing and playback for archive.org.
import { createApp } from '../../sdk/index.js';
import NetworkStatus from '../../modules/networkStatus.js';
import AppIcons from '../../modules/appIcons.js';

const SEARCH = 'https://archive.org/advancedsearch.php';
const META = 'https://archive.org/metadata/';
const FIELDS = ['identifier', 'title', 'creator', 'year', 'date', 'mediatype', 'downloads', 'description', 'collection'];
const TYPES = [['all', 'All'], ['audio', 'Audio'], ['movies', 'Video'], ['texts', 'Texts'], ['image', 'Images']];
const typeName = (t) => t === 'movies' ? 'video' : t;
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const plain = (html) => { try { const d = document.createElement('div'); d.innerHTML = String(html || ''); return (d.textContent || '').replace(/\s+/g, ' ').trim(); } catch { return String(html || '').replace(/<[^>]*>/g, ' '); } };
const creator = (v) => Array.isArray(v) ? v.slice(0, 3).join(', ') : String(v || '');
const compact = (n) => { n = Number(n) || 0; if (n >= 1e9) return (n / 1e9).toFixed(1) + 'B'; if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M'; if (n >= 1e3) return (n / 1e3).toFixed(1) + 'K'; return String(n); };
const mb = (n) => { n = Number(n) || 0; if (!n) return ''; if (n > 1024 * 1024 * 1024) return (n / 1024 / 1024 / 1024).toFixed(1) + ' GB'; return (n / 1024 / 1024).toFixed(1) + ' MB'; };
const fileUrl = (id, name) => 'https://archive.org/download/' + encodeURIComponent(id) + '/' + String(name || '').split('/').map(encodeURIComponent).join('/');

const CSS = `
.ia { height:100%; display:flex; flex-direction:column; background:#0f1216; color:#f2eee4; font:13px/1.45 'Segoe UI',sans-serif; container-type:inline-size; overflow:hidden; } .ia * { box-sizing:border-box; } .ia button,.ia input { font:inherit; } .ia button { cursor:pointer; }
.ia-head { background:#121820; border-bottom:1px solid #28323d; padding:12px 20px; display:flex; align-items:center; gap:14px; flex-wrap:wrap; } .ia-brand { display:flex; align-items:center; gap:9px; } .ia-logo { width:32px; height:34px; border-radius:4px; display:flex; align-items:flex-end; justify-content:center; gap:2px; padding:5px; background:#f2eee4; } .ia-logo i { display:block; width:3px; height:18px; background:#20364a; border-radius:1px; } .ia-logo i:nth-child(2) { height:23px; } .ia-brand b { display:block; font-size:16px; letter-spacing:-.2px; } .ia-brand small { display:block; color:#8395a5; font-size:9px; letter-spacing:.5px; } .ia-nav { display:flex; gap:2px; } .ia-nav button { border:0; background:transparent; color:#9aacba; padding:7px 10px; border-radius:5px; font-weight:600; } .ia-nav button:hover { background:#1d2934; color:#fff; } .ia-nav button.on { background:#4a90d9; color:#fff; } .ia-search { margin-left:auto; display:flex; background:#090c10; border:1px solid #2b3743; border-radius:5px; overflow:hidden; } .ia-search input { width:200px; border:0; outline:0; background:transparent; color:#fff; padding:8px 10px; } .ia-search input::placeholder { color:#64737f; } .ia-search button { border:0; border-left:1px solid #2b3743; background:#1b2631; color:#e7edf2; padding:8px 11px; font-size:11px; }
.ia-main { flex:1; overflow:auto; } .ia-wrap { max-width:1120px; margin:0 auto; padding:22px 23px 60px; } .ia-title-row { display:flex; align-items:flex-end; gap:12px; margin:0 0 14px; flex-wrap:wrap; } .ia-title-row h1 { margin:0; font-size:24px; line-height:1.1; letter-spacing:-.5px; } .ia-title-row p { margin:0; color:#8999a7; font-size:12px; } .ia-title-row .spacer { flex:1; }
.ia-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(192px,1fr)); gap:15px; } .ia-card { border:1px solid #27323d; border-radius:8px; background:#141b22; padding:0; overflow:hidden; color:inherit; text-align:left; } .ia-card:hover { border-color:#4a90d9; background:#17222c; } .ia-thumb { display:block; aspect-ratio:16/10; background:#1c2833; position:relative; overflow:hidden; } .ia-thumb img { width:100%; height:100%; object-fit:cover; display:block; } .ia-kind { position:absolute; top:6px; left:6px; padding:2px 5px; border-radius:3px; background:rgba(6,10,14,.86); border:1px solid rgba(242,238,228,.18); color:#dbe8f4; font-size:9px; text-transform:uppercase; letter-spacing:.5px; } .ia-card .body { padding:9px 10px 10px; } .ia-card b { display:block; font-size:12.5px; line-height:1.25; height:32px; overflow:hidden; } .ia-card small { display:block; color:#8d9daa; font-size:10px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; margin-top:4px; } .ia-card .stat { color:#6f8495; font-size:9px; margin-top:4px; }
.ia-intro { display:flex; gap:22px; align-items:center; justify-content:space-between; padding:4px 0 20px; border-bottom:1px solid #25303a; margin-bottom:20px; } .ia-intro h1 { font-size:29px; line-height:1.05; margin:0 0 7px; letter-spacing:-.9px; } .ia-intro p { margin:0; color:#9aabba; max-width:590px; line-height:1.6; } .ia-intro .mark { font:700 70px/1 Georgia,serif; color:#4a90d9; opacity:.55; }
.ia-detail { max-width:860px; margin:0 auto; } .ia-back { border:0; background:transparent; color:#79b5f1; padding:0 0 14px; font-weight:650; } .ia-detail h1 { font-size:28px; line-height:1.1; margin:0 0 4px; letter-spacing:-.6px; } .ia-by { color:#9db0bf; margin-bottom:14px; } .ia-by a,.ia-meta a { color:#79b5f1; } .ia-player { background:#070a0d; border:1px solid #28343f; border-radius:7px; padding:10px; margin:14px 0; } .ia-player audio { width:100%; } .ia-player video { width:100%; max-height:430px; display:block; background:#000; border-radius:4px; } .ia-player img { max-width:100%; max-height:500px; display:block; margin:auto; border-radius:3px; } .ia-facts { display:grid; grid-template-columns:repeat(auto-fit,minmax(130px,1fr)); gap:8px; margin:14px 0 18px; } .ia-fact { border:1px solid #28343f; background:#141b22; border-radius:6px; padding:7px 9px; } .ia-fact b { display:block; color:#718493; font-size:9px; text-transform:uppercase; letter-spacing:.6px; margin-bottom:2px; } .ia-fact span { font-size:11px; } .ia-desc { color:#b9c7d2; line-height:1.65; max-width:790px; white-space:pre-line; margin:0 0 18px; } .ia-files { display:flex; flex-direction:column; gap:3px; margin:8px 0 16px; } .ia-file { display:flex; gap:9px; align-items:center; border-bottom:1px solid #202b35; padding:6px 2px; font-size:11px; } .ia-file .name { flex:1; min-width:0; color:#c7d5e0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; } .ia-file .fmt { color:#7d92a3; width:90px; flex:none; } .ia-file a { color:#79b5f1; text-decoration:none; } .ia-actions { display:flex; gap:7px; flex-wrap:wrap; margin:0 0 17px; } .ia-btn { border:1px solid #385164; border-radius:5px; background:#17222c; color:#e0e9f1; padding:7px 11px; text-decoration:none; display:inline-block; font-weight:650; } .ia-btn:hover { border-color:#4a90d9; } .ia-btn.primary { background:#4a90d9; border-color:#4a90d9; color:#fff; }
.ia-video { color:#6d8293; font-size:10px; } .ia-loading,.ia-empty,.ia-error { text-align:center; padding:66px 20px; color:#8d9daa; } .ia-empty b,.ia-error b { display:block; color:#fff; font-size:18px; margin-bottom:5px; } .ia-error { color:#eca8b9; } .ia-more { text-align:center; margin-top:22px; }
@container (max-width:760px) { .ia-head { padding:10px 12px; gap:8px; } .ia-brand small { display:none; } .ia-nav { order:3; width:100%; } .ia-nav button { flex:1; padding:7px 4px; } .ia-search { flex:1; order:2; min-width:130px; } .ia-search input { width:100%; } .ia-wrap { padding:15px 12px 50px; } .ia-intro .mark { display:none; } .ia-intro h1 { font-size:25px; } .ia-grid { grid-template-columns:repeat(auto-fill,minmax(150px,1fr)); gap:10px; } }
@container (max-width:450px) { .ia-detail h1 { font-size:23px; } .ia-file .fmt { width:65px; } .ia-card b { height:30px; } }
`;

function launch() {
    const app = createApp({ id: 'internetArchive', name: 'Internet Archive' });
    const win = app.window.create({ title: 'Internet Archive', icon: app.icon(), width: 1080, height: 770, minWidth: 430, minHeight: 420, content: `<div class='ia'><style>${CSS}</style><header class='ia-head'><div class='ia-brand'><span class='ia-logo'><i></i><i></i><i></i></span><div><b>Internet Archive</b><small>Universal access to all knowledge</small></div></div><nav class='ia-nav'>${TYPES.map(([v, l]) => `<button data-type='${v}' class='${v === 'all' ? 'on' : ''}'>${l}</button>`).join('')}</nav><form class='ia-search'><input class='ia-q' placeholder='Search the Archive' aria-label='Search the Internet Archive'><button type='submit'>Search</button></form></header><main class='ia-main'><div class='ia-wrap'></div></main></div>` });
    const el = win.element;
    const main = el.querySelector('.ia-main');
    const wrap = el.querySelector('.ia-wrap');
    const q = el.querySelector('.ia-q');
    const nav = el.querySelector('.ia-nav');
    let type = 'all';
    let term = '';
    let page = 1;
    let total = 0;
    let docs = [];

    function setType(t) { type = t; nav.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.type === t)); }
    function loading(text) { wrap.innerHTML = `<div class='ia-loading'>${esc(text || 'Loading…')}</div>`; main.scrollTop = 0; }
    function fail(e) { wrap.innerHTML = `<div class='ia-error'><b>Could not reach the Archive</b>${esc(e && e.message ? e.message : 'Check your connection and try again.')}</div>`; }
    function queryFor() {
        if (!term) return type === 'all' ? '(mediatype:audio OR mediatype:movies OR mediatype:texts)' : 'mediatype:' + type;
        return type === 'all' ? '(' + term + ')' : '(' + term + ') AND mediatype:' + type;
    }
    async function searchPage(append) {
        if (!NetworkStatus.isOnline()) { fail(new Error('You are offline')); return; }
        if (!append) { page = 1; docs = []; loading(term ? 'Searching the Archive…' : 'Loading popular items…'); }
        const params = new URLSearchParams({ q: queryFor(), rows: '30', page: String(page), output: 'json', sort: 'downloads desc' });
        FIELDS.forEach(f => params.append('fl[]', f));
        try {
            const r = await fetch(SEARCH + '?' + params.toString());
            if (!r.ok) throw new Error('Archive search returned HTTP ' + r.status);
            const data = await r.json();
            const res = data.response || {};
            docs = append ? docs.concat(res.docs || []) : (res.docs || []); total = res.numFound || docs.length;
            if (append) { const more = wrap.querySelector('[data-more]'); if (more) more.parentElement.remove(); wrap.querySelector('.ia-grid')?.insertAdjacentHTML('beforeend', docs.slice(-30).map(card).join('')); }
            else { const heading = term ? 'Search: ' + term : 'Popular on the Archive'; const sub = total.toLocaleString() + ' items · ' + (type === 'all' ? 'audio, video and texts' : typeName(type)); wrap.innerHTML = (term ? '' : `<section class='ia-intro'><div><h1>Universal access to all knowledge.</h1><p>Search millions of free books, films, recordings and images — then play what you find without leaving the desktop.</p></div><div class='mark'>IA</div></section>`) + `<div class='ia-title-row'><div><h1>${esc(heading)}</h1><p>${esc(sub)}</p></div></div>${docs.length ? `<div class='ia-grid'>${docs.map(card).join('')}</div>` : `<div class='ia-empty'><b>No items found</b>Try another search or a different media type.</div>`}`; main.scrollTop = 0; }
            if (docs.length < total && wrap.querySelector('.ia-grid')) wrap.querySelector('.ia-grid').insertAdjacentHTML('afterend', `<div class='ia-more'><button class='ia-btn' data-more='1'>Load more</button></div>`);
        } catch (e) { if (!append) fail(e); else app.notify.info('Internet Archive', 'Could not load more items.'); }
    }
    function card(d) {
        const id = d.identifier; const title = d.title || id; const c = creator(d.creator || d.creator_name); const when = d.year || (d.date ? String(d.date).slice(0, 4) : ''); const k = d.mediatype || type; const kl = k === 'movies' ? 'video' : k;
        return `<button class='ia-card' data-item='${esc(id)}'><span class='ia-thumb'><img src='https://archive.org/services/img/${encodeURIComponent(id)}' alt='' loading='lazy'><span class='ia-kind'>${esc(kl)}</span></span><span class='body'><b>${esc(title)}</b><small>${esc(c || 'Internet Archive')}${when ? ' · ' + esc(when) : ''}</small><span class='stat'>${compact(d.downloads)} downloads</span></span></button>`;
    }
    async function openItem(id) {
        loading('Opening item…');
        try {
            const r = await fetch(META + encodeURIComponent(id)); if (!r.ok) throw new Error('Archive metadata returned HTTP ' + r.status);
            const data = await r.json(); const m = data.metadata || {}; const files = data.files || [];
            const mediatype = m.mediatype || 'item'; const filesSorted = files.filter(f => f.name && f.format);
            const audio = filesSorted.find(f => /(^|\s)(VBR )?MP3$/i.test(f.format || '') || /\.mp3$/i.test(f.name || ''));
            const video = filesSorted.find(f => /MPEG4|h\.264|WebM|Matroska/i.test(f.format || '') || /\.(mp4|webm|mkv)$/i.test(f.name || ''));
            const image = filesSorted.find(f => /JPEG|PNG/i.test(f.format || '') || /\.(jpe?g|png)$/i.test(f.name || ''));
            let player = '';
            if (mediatype === 'audio' && audio) player = `<div class='ia-player'><audio controls preload='metadata' src='${esc(fileUrl(id, audio.name))}'></audio></div>`;
            else if ((mediatype === 'movies' || mediatype === 'video') && video) player = `<div class='ia-player'><video controls preload='metadata' poster='https://archive.org/services/img/${encodeURIComponent(id)}' src='${esc(fileUrl(id, video.name))}'></video></div>`;
            else if (mediatype === 'image' && image) player = `<div class='ia-player'><img src='${esc(fileUrl(id, image.name))}' alt=''></div>`;
            const desc = plain(m.description || m.summary || '');
            const facts = [['Media type', mediatype], ['Date', m.date || m.publicdate || m.year || '—'], ['Creator', creator(m.creator) || '—'], ['Downloads', compact(m.downloads || 0)], ['Files', files.length]];
            const shown = filesSorted.slice(0, 14);
            wrap.innerHTML = `<div class='ia-detail'><button class='ia-back' data-back='1'>← back</button><h1>${esc(m.title || id)}</h1><div class='ia-by'>${esc(creator(m.creator) || 'Internet Archive')}${m.date ? ' · ' + esc(String(m.date).slice(0, 4)) : ''}</div><div class='ia-actions'><a class='ia-btn primary' href='https://archive.org/details/${encodeURIComponent(id)}' target='_blank' rel='noopener'>Open on archive.org</a>${audio || video ? `<a class='ia-btn' href='${esc(fileUrl(id, (audio || video).name))}' target='_blank' rel='noopener'>Download media</a>` : ''}</div>${player}<div class='ia-facts'>${facts.map(([k, v]) => `<div class='ia-fact'><b>${esc(k)}</b><span>${esc(v)}</span></div>`).join('')}</div>${desc ? `<div class='ia-desc'>${esc(desc.slice(0, 2200))}</div>` : ''}${shown.length ? `<h2 style='font-size:16px;margin:18px 0 6px'>Files</h2><div class='ia-files'>${shown.map(f => `<div class='ia-file'><span class='name'>${esc(f.name)}</span><span class='fmt'>${esc(f.format || '')}</span><span class='ia-video'>${esc(mb(f.size))}</span><a href='${esc(fileUrl(id, f.name))}' target='_blank' rel='noopener'>open</a></div>`).join('')}</div>` : ''}</div>`;
            main.scrollTop = 0;
        } catch (e) { fail(e); }
    }
    function back() { searchPage(false); }

    el.addEventListener('click', (e) => {
        const typeBtn = e.target.closest('[data-type]'); if (typeBtn) { setType(typeBtn.dataset.type); term = ''; q.value = ''; searchPage(false); return; }
        const item = e.target.closest('[data-item]'); if (item) { openItem(item.dataset.item); return; }
        const more = e.target.closest('[data-more]'); if (more) { page += 1; searchPage(true); return; }
        if (e.target.closest('[data-back]')) { back(); return; }
    });
    el.querySelector('.ia-search').addEventListener('submit', (e) => { e.preventDefault(); term = q.value.trim(); searchPage(false); });

    app.shell.activity.trackAppOpen('internetArchive');
    searchPage(false);
}

export default { launch, icon: AppIcons.get('internetArchive') };