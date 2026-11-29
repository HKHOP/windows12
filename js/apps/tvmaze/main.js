// TVmaze — native TV guide with daily schedules, show search and a next-episode watchlist.
import { createApp } from '../../sdk/index.js';
import NetworkStatus from '../../modules/networkStatus.js';
import AppIcons from '../../modules/appIcons.js';

const API = 'https://api.tvmaze.com';
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safe = (u) => /^https?:\/\//i.test(String(u || '')) ? u : '';
const isoOf = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const todayISO = () => isoOf(new Date());
const prettyDate = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
const shortDate = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
const nextLabel = (ep) => { const code = ep && ep.season && ep.number ? 'S' + String(ep.season).padStart(2, '0') + 'E' + String(ep.number).padStart(2, '0') : ''; if (ep && ep.airdate) return 'Next ' + (code ? code + ' · ' : '') + shortDate(ep.airdate); return code ? 'Next ' + code : 'No upcoming episode'; };
const plain = (html) => { try { const d = document.createElement('div'); d.innerHTML = String(html || ''); return (d.textContent || '').replace(/\s+/g, ' ').trim(); } catch { return String(html || '').replace(/<[^>]*>/g, ' '); } };
const rating = (s) => s && s.rating && s.rating.average ? s.rating.average.toFixed(1) : '';
const network = (s) => (s && (s.network || s.webChannel) && (s.network || s.webChannel).name) || '';

const CSS = `
.tv { height:100%; display:flex; flex-direction:column; background:#11111a; color:#f5f3ff; font:13px/1.45 'Segoe UI',sans-serif; container-type:inline-size; overflow:hidden; } .tv * { box-sizing:border-box; } .tv button,.tv input,.tv select { font:inherit; } .tv button { cursor:pointer; }
.tv-head { display:flex; align-items:center; gap:14px; padding:12px 18px; background:linear-gradient(100deg,#1a1526,#241a3a 58%,#151521); border-bottom:1px solid #33284d; flex-wrap:wrap; } .tv-brand { display:flex; align-items:center; gap:9px; } .tv-logo { width:32px; height:32px; border-radius:9px; display:grid; place-items:center; background:linear-gradient(135deg,#ff6b35,#ffb703); color:#21150c; font-size:12px; font-weight:900; letter-spacing:-.5px; box-shadow:0 4px 16px rgba(255,107,53,.35); } .tv-name { font-size:17px; font-weight:750; letter-spacing:-.3px; } .tv-name small { display:block; color:#a99bc7; font-size:10px; font-weight:500; letter-spacing:.4px; text-transform:uppercase; }
.tv-nav { display:flex; gap:4px; } .tv-nav button { border:0; background:transparent; color:#b6a9d0; padding:7px 11px; border-radius:7px; font-weight:600; } .tv-nav button:hover { background:#2a2040; color:#fff; } .tv-nav button.on { background:#ff6b35; color:#1b1008; }
.tv-search { margin-left:auto; display:flex; align-items:center; gap:0; background:#0d0c14; border:1px solid #3a2d56; border-radius:8px; overflow:hidden; } .tv-search input { width:190px; border:0; outline:0; background:transparent; color:#fff; padding:8px 11px; } .tv-search input::placeholder { color:#776b91; } .tv-search button { border:0; border-left:1px solid #3a2d56; background:#241a37; color:#e9ddff; padding:8px 11px; font-size:12px; }
.tv-main { flex:1; overflow:auto; } .tv-wrap { max-width:1120px; margin:0 auto; padding:20px 22px 60px; }
.tv-title-row { display:flex; align-items:flex-end; gap:12px; flex-wrap:wrap; margin-bottom:14px; } .tv-title-row h1 { font-size:23px; line-height:1.1; margin:0; letter-spacing:-.5px; } .tv-title-row p { margin:0; color:#a99bc7; font-size:12px; } .tv-spacer { flex:1; }
.tv-days { display:flex; gap:5px; align-items:center; } .tv-days button,.tv-country { border:1px solid #3b2d58; background:#181323; color:#d9cdf2; border-radius:7px; padding:6px 9px; font-size:12px; } .tv-days button:hover { border-color:#ff6b35; } .tv-country { outline:0; }
.tv-schedule { display:flex; flex-direction:column; gap:8px; } .tv-episode { display:flex; gap:12px; align-items:center; padding:9px; border:1px solid #2c2342; border-radius:10px; background:#171322; text-align:left; width:100%; color:inherit; } .tv-episode:hover { border-color:#5b3f86; background:#1d1730; } .tv-episode .poster { width:42px; height:58px; border-radius:6px; object-fit:cover; background:#2b2141; flex:none; } .tv-time { width:58px; flex:none; color:#ffb703; font-size:11px; font-weight:700; } .tv-ep-main { flex:1; min-width:0; } .tv-ep-title { font-size:14px; font-weight:650; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; } .tv-ep-sub { color:#a99bc7; font-size:11px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; } .tv-tag { display:inline-block; padding:2px 6px; border-radius:5px; background:#2b2141; color:#cbb9ee; font-size:10px; }
.tv-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(148px,1fr)); gap:14px; } .tv-card-wrap { position:relative; min-width:0; } .tv-card { width:100%; border:0; padding:0; text-align:left; background:transparent; color:inherit; } .tv-card .art { display:block; width:100%; aspect-ratio:2/3; border-radius:10px; overflow:hidden; background:#241a37; position:relative; box-shadow:0 5px 20px rgba(0,0,0,.25); } .tv-card .art img { width:100%; height:100%; object-fit:cover; display:block; } .tv-card .score { position:absolute; top:7px; right:7px; background:rgba(12,9,18,.86); color:#ffd166; border:1px solid rgba(255,209,102,.35); border-radius:5px; padding:2px 5px; font-size:10px; font-weight:700; } .tv-card h3 { margin:7px 1px 1px; font-size:12px; line-height:1.25; font-weight:650; } .tv-card .meta { color:#9d8fba; font-size:10px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; } .tv-next { color:#ffb703; font-size:9.5px; line-height:1.25; margin-top:3px; min-height:12px; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; } .tv-remove { position:absolute; top:6px; left:6px; z-index:2; width:24px; height:24px; border-radius:50%; border:1px solid #5b416e; background:rgba(16,10,22,.9); color:#f4c8ff; font-size:13px; line-height:1; }
.tv-detail { display:grid; grid-template-columns:250px 1fr; gap:24px; } .tv-poster { width:100%; border-radius:14px; overflow:hidden; background:#241a37; } .tv-poster img { width:100%; display:block; } .tv-detail h1 { margin:0 0 4px; font-size:30px; letter-spacing:-.8px; line-height:1.05; } .tv-detail .sub { color:#bfaedc; margin-bottom:12px; } .tv-actions { display:flex; gap:8px; flex-wrap:wrap; margin:12px 0 18px; } .tv-btn { border:1px solid #4b386a; border-radius:8px; background:#241a37; color:#eee5ff; padding:8px 12px; font-weight:650; } .tv-btn:hover { border-color:#ff8b5e; } .tv-btn.primary { border-color:#ff6b35; background:#ff6b35; color:#1b1008; } .tv-btn.on { background:#382348; border-color:#ff6b35; }
.tv-summary { color:#c9b9df; line-height:1.65; font-size:13px; margin:0 0 16px; max-width:780px; } .tv-facts { display:grid; grid-template-columns:repeat(auto-fit,minmax(130px,1fr)); gap:8px; margin:14px 0 20px; } .tv-fact { background:#171322; border:1px solid #2c2342; border-radius:8px; padding:8px 10px; } .tv-fact b { display:block; color:#8f7ba8; font-size:9px; text-transform:uppercase; letter-spacing:.7px; margin-bottom:2px; } .tv-fact span { color:#eee5ff; font-size:12px; }
.tv-cast { display:flex; gap:10px; overflow:auto; padding-bottom:8px; } .tv-person { width:76px; flex:none; text-align:center; } .tv-person img { width:58px; height:58px; border-radius:50%; object-fit:cover; background:#2b2141; } .tv-person div { font-size:10px; color:#d9cdf2; margin-top:4px; line-height:1.2; } .tv-person small { display:block; color:#88789f; font-size:9px; }
.tv-seasons { display:flex; flex-direction:column; gap:8px; margin-top:8px; } .tv-season { border:1px solid #2c2342; border-radius:9px; background:#161220; overflow:hidden; } .tv-season summary { cursor:pointer; padding:9px 11px; font-weight:650; color:#f1e8ff; } .tv-ep-row { display:flex; gap:10px; padding:7px 12px; border-top:1px solid #251d38; color:#c9b9df; font-size:12px; } .tv-ep-row b { color:#ffcf80; font-weight:600; width:46px; flex:none; } .tv-ep-row span { flex:1; min-width:0; } .tv-ep-row small { color:#88789f; }
.tv-empty,.tv-loading,.tv-error { text-align:center; padding:50px 18px; color:#a99bc7; } .tv-empty b,.tv-error b { display:block; color:#fff; font-size:16px; margin-bottom:5px; } .tv-error { color:#f3b6c6; } .tv-back { border:0; background:transparent; color:#ffb703; padding:0 0 14px; font-size:12px; } .tv-back:hover { text-decoration:underline; } .tv-section-title { margin:26px 0 10px; font-size:15px; }
@container (max-width: 720px) { .tv-head { padding:10px 12px; gap:9px; } .tv-name { font-size:15px; } .tv-nav { order:3; width:100%; } .tv-nav button { flex:1; padding:7px 5px; } .tv-search { flex:1; order:2; min-width:150px; } .tv-search input { width:100%; } .tv-wrap { padding:14px 12px 50px; } .tv-detail { grid-template-columns:130px 1fr; gap:14px; } .tv-detail h1 { font-size:23px; } .tv-grid { grid-template-columns:repeat(auto-fill,minmax(112px,1fr)); gap:10px; } .tv-time { width:48px; } }
@container (max-width: 470px) { .tv-detail { grid-template-columns:1fr; } .tv-poster { width:150px; } .tv-name small { display:none; } .tv-schedule .poster { width:34px; height:48px; } .tv-ep-sub .tv-tag { display:none; } }
`;

function launch() {
    const app = createApp({ id: 'tvmaze', name: 'TVmaze' });
    const win = app.window.create({ title: 'TVmaze', icon: app.icon(), width: 1060, height: 760, minWidth: 430, minHeight: 420, content: `<div class='tv'><style>${CSS}</style><header class='tv-head'><div class='tv-brand'><span class='tv-logo'>TV</span><div class='tv-name'>TVmaze<small>What to watch</small></div></div><nav class='tv-nav'><button data-nav='today' class='on'>Today</button><button data-nav='new'>New shows</button><button data-nav='watch'>Watchlist</button></nav><form class='tv-search'><input class='tv-q' placeholder='Search shows' aria-label='Search shows'><button type='submit'>Search</button></form></header><main class='tv-main'><div class='tv-wrap'></div></main></div>` });
    const el = win.element;
    const main = el.querySelector('.tv-main');
    const wrap = el.querySelector('.tv-wrap');
    const q = el.querySelector('.tv-q');
    const nav = el.querySelector('.tv-nav');
    let view = 'today';
    let day = todayISO();
    let country = 'US';
    let searchTerm = '';
    let watch = readWatch();
    let watchRun = 0;
    const nextCache = new Map();

    function readWatch() {
        try { const v = JSON.parse(app.files.read('watchlist.json') || '[]'); return Array.isArray(v) ? v.filter(s => s && s.id) : []; } catch { return []; }
    }
    function saveWatch() { try { app.files.write('watchlist.json', JSON.stringify(watch)); } catch { /* ignore */ } }
    function isWatched(id) { return watch.some(s => Number(s.id) === Number(id)); }
    function trimShow(s) { return { id: s.id, name: s.name, image: s.image || null, premiered: s.premiered || '', status: s.status || '', rating: s.rating || null, network: s.network || null, webChannel: s.webChannel || null }; }
    async function api(path) {
        if (!NetworkStatus.isOnline()) throw new Error('You are offline');
        const r = await fetch(API + path);
        if (!r.ok) throw new Error('TVmaze returned HTTP ' + r.status);
        return r.json();
    }
    function setNav(v) { view = v; nav.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.nav === v)); }
    function loading(text) { wrap.innerHTML = `<div class='tv-loading'>${esc(text || 'Loading…')}</div>`; main.scrollTop = 0; }
    function fail(e) { wrap.innerHTML = `<div class='tv-error'><b>Could not load the guide</b>${esc(e && e.message ? e.message : 'Check your connection and try again.')}</div>`; }
    function poster(s, cls) { if (s && s.image && s.image.medium) return `<img class='${cls || ''}' src='${esc(s.image.medium)}' alt='' loading='lazy'>`; return `<span class='${cls || ''}' style='display:grid;place-items:center;width:100%;height:100%;color:#8e79ad;font-weight:800;background:#2b2141'>${esc((s && s.name || 'TV').slice(0,2).toUpperCase())}</span>`; }
    function card(s, note) { const r = rating(s); return `<div class='tv-card-wrap'><button class='tv-card' data-show='${s.id}'><span class='art'>${poster(s)}${r ? `<span class='score'>★ ${esc(r)}</span>` : ''}</span><h3>${esc(s.name)}</h3><div class='meta'>${esc((s.premiered || '').slice(0,4))}${network(s) ? ' · ' + esc(network(s)) : ''}</div>${note ? `<div class='tv-next'>${esc(note)}</div>` : ''}</button></div>`; }
    function watchCard(s) { return `<div class='tv-card-wrap'><button class='tv-remove' data-remove='${s.id}' title='Remove from watchlist'>×</button>${card(s, nextLabel(s.next))}</div>`; }
    async function nextFor(id) { const hit = nextCache.get(id); if (hit && Date.now() - hit.at < 600000) return hit.ep; const d = await api('/shows/' + encodeURIComponent(id) + '?embed[]=nextepisode'); const ep = d._embedded && d._embedded.nextepisode || null; nextCache.set(id, { ep, at: Date.now() }); return ep; }
    async function mapLimit(items, limit, fn) { const out = new Array(items.length); let i = 0; async function worker() { while (i < items.length) { const at = i++; out[at] = await fn(items[at], at); } } await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker)); return out; }
    function titleRow(title, sub, extra) { return `<div class='tv-title-row'><div><h1>${esc(title)}</h1><p>${esc(sub || '')}</p></div><div class='tv-spacer'></div>${extra || ''}</div>`; }

    async function loadToday() {
        setNav('today');
        loading('Loading today’s schedule…');
        try {
            const rows = await api('/schedule?country=' + encodeURIComponent(country) + '&date=' + encodeURIComponent(day));
            const list = (rows || []).filter(x => x && x.show);
            const extra = `<div class='tv-days'><button data-day='-1' title='Previous day'>‹</button><button data-day='today'>Today</button><button data-day='1' title='Next day'>›</button><select class='tv-country' aria-label='Country'><option value='US'${country === 'US' ? ' selected' : ''}>US</option><option value='GB'${country === 'GB' ? ' selected' : ''}>UK</option><option value='CA'${country === 'CA' ? ' selected' : ''}>Canada</option><option value='AU'${country === 'AU' ? ' selected' : ''}>Australia</option></select></div>`;
            wrap.innerHTML = titleRow('On TV', prettyDate(day), extra) + (list.length ? `<div class='tv-schedule'>${list.map(x => {
                const s = x.show; const t = x.airtime || '';
                return `<button class='tv-episode' data-show='${s.id}'>${poster(s, 'poster')}<span class='tv-time'>${esc(t || '—')}</span><span class='tv-ep-main'><span class='tv-ep-title'>${esc(s.name)}</span><span class='tv-ep-sub'>${x.number ? 'S' + String(x.season).padStart(2, '0') + 'E' + String(x.number).padStart(2, '0') + ' · ' : ''}${esc(x.name || 'New episode')}${network(s) ? ` <span class='tv-tag'>${esc(network(s))}</span>` : ''}</span></span></button>`;
            }).join('')}</div>` : `<div class='tv-empty'><b>Nothing scheduled</b>Try another day or country.</div>`);
        } catch (e) { fail(e); }
    }
    async function loadNew() {
        setNav('new'); loading('Loading new shows…');
        try { const rows = await api('/shows?page=0'); const list = (rows || []).slice(0, 36); wrap.innerHTML = titleRow('New shows', 'Freshly added to TVmaze') + `<div class='tv-grid'>${list.map(card).join('')}</div>`; } catch (e) { fail(e); }
    }
    async function loadWatch() {
        setNav('watch');
        const run = ++watchRun;
        if (!watch.length) {
            wrap.innerHTML = titleRow('Watchlist', 'No shows saved on this account') + `<div class='tv-empty'><b>Your watchlist is empty</b>Open a show and choose Add to watchlist.<br><br><button class='tv-btn' data-nav='today'>Browse today’s schedule</button></div>`;
            main.scrollTop = 0;
            return;
        }
        const saved = watch.slice();
        wrap.innerHTML = titleRow('Watchlist', saved.length + (saved.length === 1 ? ' show' : ' shows') + ' · checking upcoming episodes…') + `<div class='tv-loading'>Looking up the next episode of each show…</div>`;
        main.scrollTop = 0;
        const enriched = await mapLimit(saved, 3, async (s) => {
            try { return { ...s, next: await nextFor(s.id) }; } catch { return { ...s, next: null }; }
        });
        if (run !== watchRun || view !== 'watch') return;
        enriched.sort((a, b) => { const ad = a.next && a.next.airdate || '9999-12-31'; const bd = b.next && b.next.airdate || '9999-12-31'; return ad === bd ? String(a.name).localeCompare(String(b.name)) : ad.localeCompare(bd); });
        wrap.innerHTML = titleRow('Watchlist', saved.length + (saved.length === 1 ? ' show' : ' shows') + ' · next episodes first') + `<div class='tv-grid'>${enriched.map(watchCard).join('')}</div>`;
        main.scrollTop = 0;
    }
    async function doSearch(term) {
        const qq = String(term || '').trim(); if (!qq) return;
        searchTerm = qq; q.value = qq; view = 'search';
        nav.querySelectorAll('button').forEach(b => b.classList.remove('on'));
        loading('Searching shows…');
        try { const rows = await api('/search/shows?q=' + encodeURIComponent(qq)); const list = (rows || []).map(x => x.show).filter(Boolean); wrap.innerHTML = titleRow('Search: ' + qq, list.length + ' results') + (list.length ? `<div class='tv-grid'>${list.map(card).join('')}</div>` : `<div class='tv-empty'><b>No shows found</b>Try a shorter title.</div>`); } catch (e) { fail(e); }
    }
    async function openShow(id) {
        loading('Loading show…');
        try {
            const s = await api('/shows/' + encodeURIComponent(id) + '?embed[]=cast&embed[]=episodes');
            currentShow = s;
            const watched = isWatched(s.id);
            const cast = (s._embedded && s._embedded.cast || []).slice(0, 12);
            const eps = (s._embedded && s._embedded.episodes || []);
            const seasons = {}; for (const ep of eps) { const k = ep.season || 0; (seasons[k] = seasons[k] || []).push(ep); }
            const seasonHtml = Object.keys(seasons).sort((a, b) => a - b).map(k => `<details class='tv-season'${k == Object.keys(seasons)[0] ? ' open' : ''}><summary>Season ${esc(k)} <span style='color:#88789f;font-weight:400'>· ${seasons[k].length} episodes</span></summary>${seasons[k].map(ep => `<div class='tv-ep-row'><b>E${String(ep.number || 0).padStart(2, '0')}</b><span>${esc(ep.name || 'Episode ' + ep.number)} <small>${esc(ep.airdate || '')}</small></span></div>`).join('')}</details>`).join('');
            const facts = [['Premiered', s.premiered || '—'], ['Status', s.status || '—'], ['Network', network(s) || '—'], ['Rating', rating(s) ? rating(s) + ' / 10' : '—'], ['Runtime', s.averageRuntime ? s.averageRuntime + ' min' : (s.runtime ? s.runtime + ' min' : '—')], ['Genres', (s.genres || []).join(', ') || '—']];
            wrap.innerHTML = `<button class='tv-back' data-back='1'>← back</button><div class='tv-detail'><div>${s.image && s.image.original ? `<div class='tv-poster'><img src='${esc(s.image.original)}' alt=''></div>` : `<div class='tv-poster'>${poster(s)}</div>`}</div><div><h1>${esc(s.name)}</h1><div class='sub'>${esc((s.premiered || '').slice(0, 4))}${network(s) ? ' · ' + esc(network(s)) : ''}</div><div class='tv-actions'><button class='tv-btn ${watched ? 'on' : 'primary'}' data-watch='${s.id}'>${watched ? '✓ In watchlist' : '+ Add to watchlist'}</button>${safe(s.officialSite) ? `<a class='tv-btn' href='${esc(safe(s.officialSite))}' target='_blank' rel='noopener'>Official site</a>` : ''}<a class='tv-btn' href='${esc(s.url || 'https://www.tvmaze.com/shows/' + s.id)}' target='_blank' rel='noopener'>TVmaze</a></div><p class='tv-summary'>${esc(plain(s.summary) || 'No summary yet.')}</p><div class='tv-facts'>${facts.map(([k, v]) => `<div class='tv-fact'><b>${esc(k)}</b><span>${esc(v)}</span></div>`).join('')}</div>${cast.length ? `<h2 class='tv-section-title'>Cast</h2><div class='tv-cast'>${cast.map(c => `<div class='tv-person'>${c.person && c.person.image && c.person.image.medium ? `<img src='${esc(c.person.image.medium)}' alt=''>` : '<div style="width:58px;height:58px;border-radius:50%;background:#2b2141;margin:auto"></div>'}<div>${esc(c.person && c.person.name || '')}<small>${esc(c.character && c.character.name || '')}</small></div></div>`).join('')}</div>` : ''}${eps.length ? `<h2 class='tv-section-title'>Episodes <span style='color:#88789f;font-size:11px;font-weight:400'>${eps.length} total</span></h2><div class='tv-seasons'>${seasonHtml}</div>` : ''}</div></div>`;
            main.scrollTop = 0;
        } catch (e) { fail(e); }
    }
    function back() { if (view === 'watch') loadWatch(); else if (view === 'search') doSearch(searchTerm); else if (view === 'new') loadNew(); else loadToday(); }
    function toggleWatch(id) {
        const existing = watch.find(s => Number(s.id) === Number(id));
        if (existing) { watch = watch.filter(s => Number(s.id) !== Number(id)); app.notify.info('TVmaze', 'Removed from your watchlist.'); }
        else { const s = currentShow || { id }; watch.unshift(trimShow(s)); app.notify.info('TVmaze', 'Added to your watchlist.'); }
        saveWatch();
        const btn = wrap.querySelector('[data-watch]'); if (btn) { const on = isWatched(id); btn.classList.toggle('on', on); btn.classList.toggle('primary', !on); btn.textContent = on ? '✓ In watchlist' : '+ Add to watchlist'; }
        if (view === 'watch') loadWatch();
    }
    let currentShow = null;

    el.addEventListener('click', (e) => {
        const navBtn = e.target.closest('[data-nav]'); if (navBtn) { const v = navBtn.dataset.nav; if (v === 'today') loadToday(); else if (v === 'new') loadNew(); else loadWatch(); return; }
        const showBtn = e.target.closest('[data-show]'); if (showBtn) { currentShow = null; openShow(showBtn.dataset.show); return; }
        const remove = e.target.closest('[data-remove]'); if (remove) { e.stopPropagation(); watch = watch.filter(s => Number(s.id) !== Number(remove.dataset.remove)); saveWatch(); loadWatch(); return; }
        const watchBtn = e.target.closest('[data-watch]'); if (watchBtn) { toggleWatch(watchBtn.dataset.watch); return; }
        const dayBtn = e.target.closest('[data-day]'); if (dayBtn) { if (dayBtn.dataset.day === 'today') day = todayISO(); else { const d = new Date(day + 'T12:00:00'); d.setDate(d.getDate() + Number(dayBtn.dataset.day)); day = isoOf(d); } loadToday(); return; }
        const backBtn = e.target.closest('[data-back]'); if (backBtn) { back(); return; }
    });
    el.addEventListener('change', (e) => { if (e.target.classList.contains('tv-country')) { country = e.target.value; loadToday(); } });
    el.querySelector('.tv-search').addEventListener('submit', (e) => { e.preventDefault(); doSearch(q.value); });

    app.shell.activity.trackAppOpen('tvmaze');
    loadToday();
}

export default { launch, icon: AppIcons.get('tvmaze') };