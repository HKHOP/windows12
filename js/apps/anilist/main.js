// AniList — native anime and manga discovery with seasonal charts and a local list.
import { createApp } from '../../sdk/index.js';
import NetworkStatus from '../../modules/networkStatus.js';
import AppIcons from '../../modules/appIcons.js';

const API = 'https://graphql.anilist.co';
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const plain = (html) => { try { const d = document.createElement('div'); d.innerHTML = String(html || ''); return (d.textContent || '').replace(/\s+/g, ' ').trim(); } catch { return String(html || '').replace(/<[^>]*>/g, ' '); } };
const titleOf = (m) => (m && m.title && (m.title.english || m.title.romaji || m.title.native)) || 'Untitled';
const coverOf = (m) => (m && m.coverImage && (m.coverImage.extraLarge || m.coverImage.large)) || '';
const typeWord = (t) => t === 'MANGA' ? 'Manga' : 'Anime';

const MEDIA = `id type title{romaji english native} coverImage{extraLarge large color} bannerImage description(asHtml:false) averageScore popularity status episodes chapters volumes format season seasonYear genres`;
const BROWSE = `query($page:Int,$sort:[MediaSort],$type:MediaType,$search:String){Page(page:$page,perPage:30){pageInfo{hasNextPage total} media(sort:$sort,type:$type,isAdult:false,search:$search){${MEDIA}}}}`;
const SEASON = `query($page:Int,$season:MediaSeason,$year:Int,$type:MediaType){Page(page:$page,perPage:30){pageInfo{hasNextPage total} media(sort:POPULARITY_DESC,type:$type,isAdult:false,season:$season,seasonYear:$year){${MEDIA}}}}`;
const DETAIL = `query($id:Int){Media(id:$id){${MEDIA} trailer{id site thumbnail} studios{edges{node{name isAnimationStudio}}} characters(sort:[ROLE,RELEVANCE],perPage:10){nodes{id name{full} image{medium} description}}} relations{edges{relationType(version:2) node{${MEDIA}}}} recommendations(perPage:6,sort:RATING_DESC){nodes{mediaRecommendation{${MEDIA}}}} streamingEpisodes{title thumbnail url site} externalLinks{site url}}}`;

const CSS = `
.ani { height:100%; display:flex; flex-direction:column; background:#0b0e16; color:#eef0ff; font:13px/1.45 'Segoe UI',sans-serif; container-type:inline-size; overflow:hidden; } .ani * { box-sizing:border-box; } .ani button,.ani input,.ani select { font:inherit; } .ani button { cursor:pointer; }
.ani-head { background:linear-gradient(100deg,#121527,#19142f 60%,#101522); border-bottom:1px solid #272547; padding:12px 20px; display:flex; align-items:center; gap:14px; flex-wrap:wrap; } .ani-brand { display:flex; align-items:center; gap:9px; } .ani-logo { width:31px; height:31px; border-radius:8px; display:grid; place-items:center; background:linear-gradient(135deg,#6c5ce7,#00cec9); color:#fff; font-size:16px; font-weight:900; box-shadow:0 4px 16px rgba(108,92,231,.4); } .ani-brand b { font-size:18px; letter-spacing:-.4px; } .ani-brand small { display:block; color:#8f8ab7; font-size:9px; letter-spacing:.8px; text-transform:uppercase; } .ani-nav { display:flex; gap:3px; } .ani-nav button { border:0; background:transparent; color:#aaa1ce; padding:7px 11px; border-radius:7px; font-weight:600; } .ani-nav button:hover { background:#242044; color:#fff; } .ani-nav button.on { background:#6c5ce7; color:#fff; }
.ani-type { display:flex; border:1px solid #35305e; border-radius:7px; overflow:hidden; } .ani-type button { border:0; background:#13182a; color:#9a94c8; padding:6px 9px; font-size:11px; } .ani-type button.on { background:#272150; color:#fff; } .ani-search { margin-left:auto; display:flex; align-items:center; background:#080a12; border:1px solid #302b54; border-radius:7px; overflow:hidden; } .ani-search input { width:180px; border:0; outline:0; background:transparent; color:#fff; padding:8px 10px; } .ani-search input::placeholder { color:#6e6893; } .ani-search button { border:0; border-left:1px solid #302b54; background:#211c3d; color:#dcd8ff; padding:8px 10px; font-size:11px; }
.ani-main { flex:1; overflow:auto; } .ani-wrap { max-width:1120px; margin:0 auto; padding:21px 22px 60px; } .ani-title-row { display:flex; align-items:flex-end; gap:12px; flex-wrap:wrap; margin:0 0 15px; } .ani-title-row h1 { margin:0; font-size:24px; line-height:1.1; letter-spacing:-.6px; } .ani-title-row p { margin:0; color:#9690bd; font-size:12px; } .ani-title-row .spacer { flex:1; }
.ani-chips { display:flex; gap:5px; flex-wrap:wrap; } .ani-chip { border:1px solid #322d56; background:#14182a; color:#a9a2d0; border-radius:16px; padding:5px 10px; font-size:11px; } .ani-chip:hover { border-color:#6c5ce7; } .ani-chip.on { border-color:#6c5ce7; background:rgba(108,92,231,.18); color:#fff; }
.ani-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(132px,1fr)); gap:18px 13px; } .ani-card { border:0; padding:0; background:transparent; color:inherit; text-align:left; min-width:0; } .ani-art { display:block; aspect-ratio:2/3; border-radius:8px; overflow:hidden; background:#1c1c32; position:relative; box-shadow:0 6px 16px rgba(0,0,0,.28); } .ani-art img { width:100%; height:100%; object-fit:cover; display:block; } .ani-art .shine { position:absolute; inset:auto 0 0; height:44%; background:linear-gradient(transparent,rgba(7,8,15,.82)); } .ani-score { position:absolute; top:6px; right:6px; border-radius:5px; padding:2px 5px; background:rgba(8,9,18,.86); border:1px solid rgba(0,206,201,.35); color:#7df3ec; font-size:10px; font-weight:700; } .ani-card h3 { font-size:12px; line-height:1.25; margin:7px 1px 2px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; } .ani-card .meta { color:#918bb9; font-size:10px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.ani-hero { position:relative; min-height:230px; border-radius:12px; overflow:hidden; margin:-21px -22px 0; background:#171429; } .ani-hero img { width:100%; height:250px; object-fit:cover; opacity:.52; display:block; } .ani-hero:after { content:''; position:absolute; inset:0; background:linear-gradient(180deg,rgba(11,14,22,.15),rgba(11,14,22,.92)); } .ani-hero .back { position:relative; z-index:2; margin:12px 16px; border:1px solid rgba(255,255,255,.18); border-radius:20px; background:rgba(8,10,18,.55); color:#fff; padding:5px 11px; font-size:11px; }
.ani-detail { position:relative; z-index:2; display:grid; grid-template-columns:175px 1fr; gap:22px; margin-top:-100px; padding:0 10px; } .ani-detail .cover { width:100%; border-radius:9px; overflow:hidden; box-shadow:0 10px 34px rgba(0,0,0,.5); background:#1c1c32; } .ani-detail .cover img { width:100%; display:block; } .ani-detail h1 { margin:0 0 4px; font-size:31px; line-height:1.04; letter-spacing:-1px; } .ani-detail .sub { color:#b6afd7; font-size:12px; margin-bottom:12px; } .ani-stats { display:flex; gap:16px; flex-wrap:wrap; margin:10px 0 14px; } .ani-stat b { display:block; color:#fff; font-size:16px; } .ani-stat span { color:#8f88b1; font-size:9px; text-transform:uppercase; letter-spacing:.7px; } .ani-desc { color:#c4bedf; font-size:13px; line-height:1.65; white-space:pre-line; max-width:760px; margin:0 0 15px; } .ani-actions { display:flex; gap:7px; flex-wrap:wrap; align-items:center; margin:0 0 15px; } .ani-btn { border:1px solid #3a3567; border-radius:6px; background:#191c31; color:#e8e5ff; padding:7px 11px; font-weight:650; text-decoration:none; display:inline-block; } .ani-btn:hover { border-color:#6c5ce7; } .ani-btn.primary { background:#6c5ce7; border-color:#6c5ce7; color:#fff; } .ani-select { border:1px solid #3a3567; border-radius:6px; background:#191c31; color:#e8e5ff; padding:7px 8px; outline:0; }
.ani-genres { display:flex; gap:5px; flex-wrap:wrap; margin:0 0 16px; } .ani-genre { border:1px solid #34305e; border-radius:12px; padding:3px 8px; color:#bdb6e4; font-size:10px; } .ani-section { margin-top:24px; } .ani-section h2 { font-size:16px; margin:0 0 10px; } .ani-people { display:flex; gap:9px; overflow:auto; padding-bottom:6px; } .ani-person { width:82px; flex:none; text-align:center; } .ani-person img { width:58px; height:58px; border-radius:50%; object-fit:cover; background:#24223f; } .ani-person div { color:#d8d2f2; font-size:10px; margin-top:4px; line-height:1.2; } .ani-person small { color:#8f88b1; font-size:9px; display:block; } .ani-links { display:grid; grid-template-columns:repeat(auto-fill,minmax(190px,1fr)); gap:6px; } .ani-link { display:block; padding:7px 9px; border:1px solid #302b54; border-radius:5px; color:#c6c0e7; text-decoration:none; font-size:11px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; } .ani-link:hover { border-color:#6c5ce7; color:#fff; }
.ani-list { display:flex; flex-direction:column; gap:7px; } .ani-row { display:flex; gap:12px; align-items:center; padding:8px; border:1px solid #292645; border-radius:8px; background:#121525; } .ani-row img { width:42px; height:60px; object-fit:cover; border-radius:4px; background:#24223f; flex:none; } .ani-row .main { flex:1; min-width:0; } .ani-row b { display:block; font-size:13px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; } .ani-row small { color:#918bb9; font-size:10px; } .ani-progress { color:#7df3ec; font-size:11px; margin-top:3px; } .ani-row .go { border:0; background:transparent; color:#aaa2d6; font-weight:700; padding:5px; }
.ani-loading,.ani-empty,.ani-error { padding:70px 20px; text-align:center; color:#918bb9; } .ani-empty b,.ani-error b { display:block; color:#fff; font-size:18px; margin-bottom:5px; } .ani-error { color:#f0a8bc; }
@container (max-width:760px) { .ani-head { padding:10px 12px; gap:8px; } .ani-nav { order:3; width:100%; } .ani-nav button { flex:1; } .ani-search { order:2; flex:1; min-width:120px; } .ani-search input { width:100%; } .ani-type { order:2; } .ani-wrap { padding:15px 12px 50px; } .ani-hero { margin:-15px -12px 0; } .ani-detail { grid-template-columns:120px 1fr; gap:15px; margin-top:-70px; } .ani-detail h1 { font-size:23px; } .ani-detail .cover { box-shadow:0 7px 20px rgba(0,0,0,.45); } .ani-grid { grid-template-columns:repeat(auto-fill,minmax(108px,1fr)); gap:14px 10px; } .ani-hero img { height:210px; } }
@container (max-width:480px) { .ani-brand small { display:none; } .ani-type { width:100%; order:4; } .ani-type button { flex:1; } .ani-detail { grid-template-columns:1fr; } .ani-detail .cover { width:130px; } .ani-hero { min-height:170px; } .ani-hero img { height:180px; } }
`;

function launch() {
    const app = createApp({ id: 'anilist', name: 'AniList' });
    const win = app.window.create({ title: 'AniList', icon: app.icon(), width: 1080, height: 770, minWidth: 430, minHeight: 420, content: `<div class='ani'><style>${CSS}</style><header class='ani-head'><div class='ani-brand'><span class='ani-logo'>A</span><div><b>AniList</b><small>Anime & manga</small></div></div><nav class='ani-nav'><button data-nav='browse' class='on'>Discover</button><button data-nav='season'>Seasonal</button><button data-nav='list'>My list</button></nav><div class='ani-type'><button data-type='ANIME' class='on'>Anime</button><button data-type='MANGA'>Manga</button></div><form class='ani-search'><input class='ani-q' placeholder='Search titles' aria-label='Search titles'><button type='submit'>Search</button></form></header><main class='ani-main'><div class='ani-wrap'></div></main></div>` });
    const el = win.element;
    const main = el.querySelector('.ani-main');
    const wrap = el.querySelector('.ani-wrap');
    const q = el.querySelector('.ani-q');
    const nav = el.querySelector('.ani-nav');
    const typeBar = el.querySelector('.ani-type');
    let view = 'browse';
    let sort = 'TRENDING_DESC';
    let type = 'ANIME';
    let searchTerm = '';
    let list = readList();
    let current = null;

    function readList() { try { const v = JSON.parse(app.files.read('list.json') || '[]'); return Array.isArray(v) ? v.filter(x => x && x.id) : []; } catch { return []; } }
    function saveList() { try { app.files.write('list.json', JSON.stringify(list)); } catch { /* ignore */ } }
    function setNav(v) { view = v; nav.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.nav === v)); }
    function setType(t) { type = t; typeBar.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.type === t)); }
    async function gql(query, variables) {
        if (!NetworkStatus.isOnline()) throw new Error('You are offline');
        const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ query, variables: variables || {} }) });
        const data = await r.json().catch(() => null);
        if (!r.ok || !data || data.errors) throw new Error((data && data.errors && data.errors[0] && data.errors[0].message) || ('AniList returned HTTP ' + r.status));
        return data.data;
    }
    function loading(text) { wrap.innerHTML = `<div class='ani-loading'>${esc(text || 'Loading…')}</div>`; main.scrollTop = 0; }
    function fail(e) { wrap.innerHTML = `<div class='ani-error'><b>Could not load AniList</b>${esc(e && e.message ? e.message : 'Check your connection and try again.')}</div>`; }
    function card(m) { const t = titleOf(m); const c = coverOf(m); const meta = [typeWord(m.type), m.seasonYear || '', m.format || '', m.episodes ? m.episodes + ' eps' : (m.chapters ? m.chapters + ' ch' : '')].filter(Boolean).join(' · '); return `<button class='ani-card' data-media='${m.id}'><span class='ani-art'>${c ? `<img src='${esc(c)}' alt='' loading='lazy'>` : ''}<span class='shine'></span>${m.averageScore ? `<span class='ani-score'>${esc(m.averageScore)}%</span>` : ''}</span><h3>${esc(t)}</h3><div class='meta'>${esc(meta)}</div></button>`; }
    function titleRow(title, sub, extra) { return `<div class='ani-title-row'><div><h1>${esc(title)}</h1><p>${esc(sub || '')}</p></div><div class='spacer'></div>${extra || ''}</div>`; }
    function sortChips() { const opts = [['TRENDING_DESC', 'Trending'], ['POPULARITY_DESC', 'Popular'], ['SCORE_DESC', 'Top rated']]; return `<div class='ani-chips'>${opts.map(([v, l]) => `<button class='ani-chip ${sort === v ? 'on' : ''}' data-sort='${v}'>${l}</button>`).join('')}</div>`; }

    async function browse() {
        setNav('browse'); view = 'browse'; loading('Finding ' + typeWord(type).toLowerCase() + '…');
        try { const data = await gql(BROWSE, { page: 1, sort: [sort], type, search: null }); const items = data.Page.media || []; wrap.innerHTML = titleRow(sort === 'SCORE_DESC' ? 'Top rated' : sort === 'POPULARITY_DESC' ? 'Popular now' : 'Trending now', typeWord(type) + ' · ' + (data.Page.pageInfo.total || items.length).toLocaleString() + ' titles', sortChips()) + `<div class='ani-grid'>${items.map(card).join('')}</div>`; main.scrollTop = 0; } catch (e) { fail(e); }
    }
    function currentSeason() { const m = new Date().getMonth(); const s = m < 3 ? 'WINTER' : m < 6 ? 'SPRING' : m < 9 ? 'SUMMER' : 'FALL'; return { season: s, year: new Date().getFullYear() }; }
    async function seasonal() {
        setNav('season'); view = 'season'; const cs = currentSeason(); loading('Loading this season…');
        try { const data = await gql(SEASON, { page: 1, season: cs.season, year: cs.year, type }); const items = data.Page.media || []; if (!items.length) { await browse(); app.notify.info('AniList', 'No season data yet — showing trending titles.'); return; } wrap.innerHTML = titleRow('This season', cs.season.charAt(0) + cs.season.slice(1).toLowerCase() + ' ' + cs.year + ' · ' + typeWord(type), '') + `<div class='ani-grid'>${items.map(card).join('')}</div>`; main.scrollTop = 0; } catch (e) { fail(e); }
    }
    async function doSearch(term) {
        const text = String(term || '').trim(); if (!text) return; searchTerm = text; q.value = text; view = 'search'; setNav(''); loading('Searching ' + typeWord(type).toLowerCase() + '…');
        try { const data = await gql(BROWSE, { page: 1, sort: ['SEARCH_MATCH'], type, search: text }); const items = data.Page.media || []; wrap.innerHTML = titleRow('Search: ' + text, items.length + ' ' + typeWord(type).toLowerCase() + ' results') + (items.length ? `<div class='ani-grid'>${items.map(card).join('')}</div>` : `<div class='ani-empty'><b>No titles found</b>Try a shorter title.</div>`); main.scrollTop = 0; } catch (e) { fail(e); }
    }
    function listView() {
        setNav('list'); view = 'list';
        if (!list.length) { wrap.innerHTML = titleRow('My list', 'Saved on this account') + `<div class='ani-empty'><b>Your list is empty</b>Open a title and add it to your list.<br><br><button class='ani-btn primary' data-nav='browse'>Discover something</button></div>`; main.scrollTop = 0; return; }
        const groups = [['CURRENT', 'In progress'], ['PLANNING', 'Planning'], ['COMPLETED', 'Completed'], ['PAUSED', 'Paused'], ['DROPPED', 'Dropped']];
        wrap.innerHTML = titleRow('My list', list.length + ' saved titles') + groups.map(([key, label]) => { const items = list.filter(x => (x.status || 'PLANNING') === key); return items.length ? `<h2 class='ani-section' style='margin-top:18px'>${label} <span style='color:#8f88b1;font-size:11px;font-weight:400'>· ${items.length}</span></h2><div class='ani-list'>${items.map(x => `<div class='ani-row'>${x.cover ? `<img src='${esc(x.cover)}' alt=''>` : `<span style='width:42px;height:60px;border-radius:4px;background:#24223f;flex:none'></span>`}<div class='main'><b>${esc(x.title)}</b><small>${esc(typeWord(x.type))}${x.total ? ' · ' + x.total + ' total' : ''}</small>${x.progress ? `<div class='ani-progress'>${x.progress}${x.total ? ' / ' + x.total : ''}</div>` : ''}</div><button class='go' data-media='${x.id}'>Open →</button></div>`).join('')}</div>` : ''; }).join('');
        main.scrollTop = 0;
    }
    function inList(id) { return list.find(x => Number(x.id) === Number(id)); }
    function statusLabel(s, t) { return ({ CURRENT: t === 'MANGA' ? 'Reading' : 'Watching', PLANNING: 'Planning', COMPLETED: 'Completed', PAUSED: 'Paused', DROPPED: 'Dropped' })[s] || 'Planning'; }
    function addToList(m, status) {
        const found = inList(m.id);
        if (found) { if (status) found.status = status; saveList(); return found; }
        const rec = { id: m.id, type: m.type, title: titleOf(m), cover: coverOf(m), total: m.episodes || m.chapters || 0, progress: 0, status: status || 'PLANNING' };
        list.unshift(rec); saveList(); return rec;
    }
    async function detail(id) {
        loading('Opening title…');
        try { const data = await gql(DETAIL, { id: Number(id) }); const m = data.Media; if (!m) throw new Error('Title not found.'); current = m;
            const c = coverOf(m); const banner = m.bannerImage || c; const trailer = m.trailer && m.trailer.site === 'youtube' && m.trailer.id ? `https://www.youtube.com/watch?v=${m.trailer.id}` : '';
            const studios = (m.studios && m.studios.edges || []).filter(x => x.node && x.node.isAnimationStudio).map(x => x.node.name);
            const chars = (m.characters && m.characters.nodes || []).slice(0, 10);
            const rel = (m.relations && m.relations.edges || []).filter(x => x.node).slice(0, 8);
            const recs = (m.recommendations && m.recommendations.nodes || []).map(x => x.mediaRecommendation).filter(Boolean);
            const links = (m.streamingEpisodes || []).filter(x => x.url).slice(0, 6);
            const ext = (m.externalLinks || []).filter(x => x.url).slice(0, 8);
            const inRec = inList(m.id);
            const total = m.episodes || m.chapters || 0;
            const stats = [[m.averageScore ? m.averageScore + '%' : '—', 'Score'], [(m.popularity || 0).toLocaleString(), 'Popularity'], [total || '—', m.type === 'MANGA' ? 'Chapters' : 'Episodes'], [m.status ? m.status.replace(/_/g, ' ') : '—', 'Status']];
            wrap.innerHTML = `<section class='ani-hero'>${banner ? `<img src='${esc(banner)}' alt=''>` : ''}<button class='back' data-back='1'>← back</button></section><div class='ani-detail'><div class='cover'>${c ? `<img src='${esc(c)}' alt=''>` : ''}</div><div><h1>${esc(titleOf(m))}</h1><div class='sub'>${esc(typeWord(m.type))}${m.seasonYear ? ' · ' + esc(m.seasonYear) : ''}${m.format ? ' · ' + esc(m.format) : ''}${studios.length ? ' · ' + esc(studios.join(', ')) : ''}</div><div class='ani-stats'>${stats.map(([v, l]) => `<div class='ani-stat'><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join('')}</div><div class='ani-actions'><button class='ani-btn ${inRec ? '' : 'primary'}' data-add-list='${m.id}'>${inRec ? '✓ On my list' : '+ Add to my list'}</button>${inRec ? `<button class='ani-btn' data-remove-list='${m.id}'>Remove</button><select class='ani-select' data-list-status='${m.id}'>${['CURRENT', 'PLANNING', 'COMPLETED', 'PAUSED', 'DROPPED'].map(s => `<option value='${s}'${inRec.status === s ? ' selected' : ''}>${statusLabel(s, m.type)}</option>`).join('')}</select><button class='ani-btn' data-progress='${m.id}'>+1 ${m.type === 'MANGA' ? 'chapter' : 'episode'}</button>` : ''}${trailer ? `<a class='ani-btn' href='${esc(trailer)}' target='_blank' rel='noopener'>Trailer</a>` : ''}<a class='ani-btn' href='https://anilist.co/${m.type === 'MANGA' ? 'manga' : 'anime'}/${m.id}' target='_blank' rel='noopener'>AniList</a></div><div class='ani-genres'>${(m.genres || []).map(g => `<span class='ani-genre'>${esc(g)}</span>`).join('')}</div><div class='ani-desc'>${esc(plain(m.description) || 'No description yet.')}</div>${chars.length ? `<div class='ani-section'><h2>Characters</h2><div class='ani-people'>${chars.map(ch => `<div class='ani-person'>${ch.image && ch.image.medium ? `<img src='${esc(ch.image.medium)}' alt=''>` : ''}<div>${esc(ch.name && ch.name.full || '')}</div></div>`).join('')}</div></div>` : ''}${rel.length ? `<div class='ani-section'><h2>Related</h2><div class='ani-grid'>${rel.map(x => card(x.node)).join('')}</div></div>` : ''}${recs.length ? `<div class='ani-section'><h2>Recommended</h2><div class='ani-grid'>${recs.map(card).join('')}</div></div>` : ''}${links.length || ext.length ? `<div class='ani-section'><h2>Watch & links</h2><div class='ani-links'>${links.map(x => `<a class='ani-link' href='${esc(x.url)}' target='_blank' rel='noopener'>${esc(x.title || x.site || 'Episode')}${x.site ? ' · ' + esc(x.site) : ''}</a>`).join('')}${ext.map(x => `<a class='ani-link' href='${esc(x.url)}' target='_blank' rel='noopener'>${esc(x.site || 'Link')}</a>`).join('')}</div></div>` : ''}</div></div>`;
            main.scrollTop = 0;
        } catch (e) { fail(e); }
    }
    function back() { if (view === 'list') listView(); else if (view === 'season') seasonal(); else if (view === 'search') doSearch(searchTerm); else browse(); }

    el.addEventListener('click', (e) => {
        const navBtn = e.target.closest('[data-nav]'); if (navBtn) { const v = navBtn.dataset.nav; if (v === 'browse') browse(); else if (v === 'season') seasonal(); else listView(); return; }
        const typeBtn = e.target.closest('[data-type]'); if (typeBtn) { setType(typeBtn.dataset.type); if (view === 'list') listView(); else if (view === 'season') seasonal(); else if (view === 'search') doSearch(searchTerm); else browse(); return; }
        const sortBtn = e.target.closest('[data-sort]'); if (sortBtn) { sort = sortBtn.dataset.sort; browse(); return; }
        const media = e.target.closest('[data-media]'); if (media) { detail(media.dataset.media); return; }
        const add = e.target.closest('[data-add-list]'); if (add && current) { addToList(current, 'PLANNING'); app.notify.info('AniList', 'Added to your list.'); detail(current.id); return; }
        const rem = e.target.closest('[data-remove-list]'); if (rem && current) { list = list.filter(x => Number(x.id) !== Number(current.id)); saveList(); app.notify.info('AniList', 'Removed from your list.'); detail(current.id); return; }
        const prog = e.target.closest('[data-progress]'); if (prog && current) { const rec = inList(current.id); if (rec) { rec.progress = Math.max(0, Number(rec.progress || 0) + 1); if (rec.total && rec.progress > rec.total) rec.progress = rec.total; saveList(); app.notify.info('AniList', 'Progress: ' + rec.progress + (rec.total ? ' / ' + rec.total : '')); } return; }
        if (e.target.closest('[data-back]')) { back(); return; }
    });
    el.addEventListener('change', (e) => { if (e.target.matches('[data-list-status]') && current) { const rec = inList(current.id); if (rec) { rec.status = e.target.value; saveList(); app.notify.info('AniList', 'Moved to ' + statusLabel(rec.status, current.type) + '.'); } } });
    el.querySelector('.ani-search').addEventListener('submit', (e) => { e.preventDefault(); doSearch(q.value); });

    app.shell.activity.trackAppOpen('anilist');
    browse();
}

export default { launch, icon: AppIcons.get('anilist') };