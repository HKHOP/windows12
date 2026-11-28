// Open Library — native book discovery, author pages and a personal reading shelf.
import { createApp } from '../../sdk/index.js';
import NetworkStatus from '../../modules/networkStatus.js';
import AppIcons from '../../modules/appIcons.js';

const API = 'https://openlibrary.org';
const FIELDS = 'key,title,author_name,author_key,first_publish_year,cover_i,edition_count,ia,ebook_access,subject';
const SUBJECTS = [
    { slug: 'fiction', label: 'Fiction', blurb: 'Novels and stories', color: '#b8462e' },
    { slug: 'science', label: 'Science', blurb: 'How the world works', color: '#2f6b57' },
    { slug: 'history', label: 'History', blurb: 'The human record', color: '#8a6338' },
    { slug: 'fantasy', label: 'Fantasy', blurb: 'Other worlds', color: '#5c4a84' },
    { slug: 'biography', label: 'Biography', blurb: 'Real lives', color: '#36617e' },
    { slug: 'poetry', label: 'Poetry', blurb: 'Words that stay', color: '#9c4d6b' }
];
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cover = (id, size) => id ? `https://covers.openlibrary.org/b/id/${id}-${size || 'M'}.jpg` : '';
const plain = (html) => { try { const d = document.createElement('div'); d.innerHTML = String(html || ''); return (d.textContent || '').replace(/\s+/g, ' ').trim(); } catch { return String(html || '').replace(/<[^>]*>/g, ' '); } };
const descText = (d) => typeof d === 'string' ? d : (d && d.value ? d.value : '');

const CSS = `
.ol { height:100%; display:flex; flex-direction:column; background:#fbf7ef; color:#2f2a25; font:13px/1.5 'Segoe UI',sans-serif; container-type:inline-size; overflow:hidden; } .ol * { box-sizing:border-box; } .ol button,.ol input { font:inherit; } .ol button { cursor:pointer; }
.ol-head { background:#20342e; color:#f8f0df; padding:13px 22px; display:flex; align-items:center; gap:18px; flex-wrap:wrap; border-bottom:4px solid #b8462e; } .ol-brand { display:flex; align-items:center; gap:10px; min-width:180px; } .ol-mark { width:34px; height:34px; border-radius:5px; background:#f8f0df; color:#20342e; display:grid; place-items:center; font:700 18px Georgia,serif; } .ol-brand b { display:block; font:600 18px/1.1 Georgia,serif; letter-spacing:-.2px; } .ol-brand small { display:block; color:#b9c9c0; font-size:9px; letter-spacing:.7px; text-transform:uppercase; margin-top:2px; }
.ol-nav { display:flex; gap:3px; } .ol-nav button { border:0; background:transparent; color:#c9d8d0; padding:7px 11px; border-radius:4px; font-weight:600; } .ol-nav button:hover { background:#2b463e; color:#fff; } .ol-nav button.on { background:#f8f0df; color:#20342e; }
.ol-search { margin-left:auto; display:flex; background:#fbf7ef; border-radius:5px; overflow:hidden; min-width:230px; } .ol-search input { flex:1; min-width:0; border:0; outline:0; background:transparent; color:#20342e; padding:9px 11px; } .ol-search input::placeholder { color:#8a8175; } .ol-search button { border:0; background:#b8462e; color:#fff; padding:0 13px; font-weight:650; }
.ol-main { flex:1; overflow:auto; } .ol-wrap { max-width:1080px; margin:0 auto; padding:24px 24px 60px; }
.ol-hero { display:flex; gap:24px; align-items:flex-end; margin:2px 0 22px; flex-wrap:wrap; } .ol-hero h1 { font:600 34px/1.02 Georgia,serif; letter-spacing:-1.2px; margin:0 0 8px; max-width:560px; } .ol-hero p { margin:0; max-width:540px; color:#6d6257; font-size:13px; line-height:1.6; } .ol-hero .rule { width:74px; height:4px; background:#b8462e; border-radius:2px; margin:0 0 14px; }
.ol-subjects { display:grid; grid-template-columns:repeat(3,1fr); gap:10px; margin:0 0 28px; } .ol-subject { border:0; text-align:left; border-radius:8px; padding:13px 15px; color:#fff; min-height:91px; position:relative; overflow:hidden; } .ol-subject:after { content:''; position:absolute; width:90px; height:90px; border:1px solid rgba(255,255,255,.25); border-radius:50%; right:-30px; bottom:-45px; } .ol-subject b { display:block; font:600 17px Georgia,serif; margin-bottom:3px; } .ol-subject span { font-size:10px; opacity:.82; text-transform:uppercase; letter-spacing:.6px; }
.ol-title-row { display:flex; align-items:flex-end; gap:12px; margin:0 0 14px; flex-wrap:wrap; } .ol-title-row h2 { font:600 22px/1.1 Georgia,serif; margin:0; letter-spacing:-.4px; } .ol-title-row p { margin:0; color:#7d7165; font-size:12px; } .ol-title-row .spacer { flex:1; } .ol-more { border:1px solid #c9bda9; background:transparent; color:#574a3e; border-radius:4px; padding:7px 12px; font-weight:600; } .ol-more:hover { border-color:#b8462e; color:#b8462e; }
.ol-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(142px,1fr)); gap:19px 15px; } .ol-card { position:relative; min-width:0; } .ol-book { width:100%; border:0; padding:0; background:transparent; text-align:left; color:inherit; } .ol-cover { display:block; width:100%; aspect-ratio:2/3; border-radius:3px 6px 6px 3px; overflow:hidden; background:#e5dccb; box-shadow:3px 4px 0 #d8ccb8, 0 8px 18px rgba(64,48,30,.12); position:relative; } .ol-cover img { width:100%; height:100%; object-fit:cover; display:block; } .ol-cover .fallback { width:100%; height:100%; display:flex; align-items:center; justify-content:center; padding:14px; text-align:center; font:600 15px/1.2 Georgia,serif; color:#6f6152; background:linear-gradient(135deg,#efe5d4,#dfd1ba); } .ol-book h3 { font:600 13px/1.25 Georgia,serif; margin:9px 1px 2px; } .ol-book .by { color:#7c6e5f; font-size:10.5px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; } .ol-quick { position:absolute; top:7px; right:7px; width:27px; height:27px; border-radius:50%; border:1px solid rgba(255,255,255,.7); background:rgba(32,52,46,.88); color:#fff; font-size:16px; line-height:1; box-shadow:0 2px 8px rgba(0,0,0,.25); } .ol-quick.on { background:#b8462e; border-color:#b8462e; }
.ol-list { display:flex; flex-direction:column; gap:2px; } .ol-row { display:flex; align-items:center; gap:12px; padding:9px 0; border-bottom:1px solid #e3d9c8; } .ol-row img,.ol-row .mini { width:34px; height:50px; object-fit:cover; border-radius:2px 3px 3px 2px; background:#e5dccb; flex:none; } .ol-row .mini { display:grid; place-items:center; color:#8a7a66; font-size:9px; text-align:center; } .ol-row .main { flex:1; min-width:0; } .ol-row b { display:block; font:600 14px Georgia,serif; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; } .ol-row small { color:#7c6e5f; } .ol-row .go { border:0; background:transparent; color:#b8462e; font-weight:700; padding:7px; }
.ol-detail { display:grid; grid-template-columns:240px 1fr; gap:32px; align-items:start; } .ol-detail .cover { width:100%; border-radius:3px 8px 8px 3px; overflow:hidden; box-shadow:7px 8px 0 #e1d5c2, 0 14px 30px rgba(60,45,28,.16); background:#e5dccb; } .ol-detail .cover img { width:100%; display:block; } .ol-detail .cover .fallback { width:100%; aspect-ratio:2/3; padding:24px; } .ol-detail h1 { font:600 34px/1.05 Georgia,serif; letter-spacing:-.8px; margin:0 0 7px; } .ol-detail .authors { color:#6d5c4c; font-size:14px; margin-bottom:14px; } .ol-detail .authors button { border:0; background:none; color:#b8462e; padding:0; font:inherit; text-decoration:underline; text-decoration-color:#d9a99c; } .ol-badges { display:flex; gap:6px; flex-wrap:wrap; margin:0 0 17px; } .ol-badge { border:1px solid #d6c8b3; background:#f4ecdc; color:#625446; border-radius:20px; padding:3px 9px; font-size:10px; } .ol-actions { display:flex; gap:8px; flex-wrap:wrap; margin:0 0 21px; } .ol-btn { border:1px solid #c7b89f; border-radius:4px; background:transparent; color:#4f4235; padding:8px 13px; font-weight:650; text-decoration:none; display:inline-block; } .ol-btn:hover { border-color:#b8462e; color:#b8462e; } .ol-btn.primary { background:#b8462e; border-color:#b8462e; color:#fff; } .ol-btn.on { background:#20342e; border-color:#20342e; color:#fff; } .ol-desc { font:15px/1.7 Georgia,serif; color:#463b30; max-width:720px; white-space:pre-line; } .ol-subhead { font:600 17px Georgia,serif; margin:26px 0 9px; padding-bottom:6px; border-bottom:1px solid #d9cdbb; } .ol-subjects-list { display:flex; gap:6px; flex-wrap:wrap; } .ol-subject-chip { border:1px solid #d4c6b0; background:#f7efe1; border-radius:3px; padding:4px 8px; color:#695b4b; font-size:11px; } .ol-subject-chip:hover { border-color:#b8462e; color:#b8462e; }
.ol-author-head { display:flex; gap:22px; align-items:center; margin-bottom:24px; } .ol-author-head .photo { width:110px; height:110px; border-radius:50%; object-fit:cover; background:#e5dccb; } .ol-author-head h1 { margin:0 0 4px; } .ol-author-head p { margin:0; color:#6d5c4c; } .ol-author-bio { font:15px/1.7 Georgia,serif; color:#463b30; max-width:760px; white-space:pre-line; }
.ol-loading,.ol-empty,.ol-error { padding:62px 20px; text-align:center; color:#807263; } .ol-empty b,.ol-error b { display:block; color:#3b3027; font:600 20px Georgia,serif; margin-bottom:6px; } .ol-error { color:#9c3f36; } .ol-back { border:0; background:transparent; color:#b8462e; padding:0 0 16px; font-weight:650; } .ol-back:hover { text-decoration:underline; } .ol-foot { margin-top:38px; padding-top:13px; border-top:1px solid #d9cdbb; color:#8b7e6f; font-size:10px; } .ol-foot a { color:#7c6e5f; }
@container (max-width:760px) { .ol-head { padding:10px 13px; gap:9px; } .ol-brand { min-width:0; } .ol-brand b { font-size:16px; } .ol-nav { order:3; width:100%; } .ol-nav button { flex:1; } .ol-search { flex:1; order:2; min-width:150px; } .ol-wrap { padding:17px 13px 50px; } .ol-hero h1 { font-size:28px; } .ol-subjects { grid-template-columns:repeat(2,1fr); } .ol-detail { grid-template-columns:130px 1fr; gap:18px; } .ol-detail h1 { font-size:25px; } .ol-detail .cover { box-shadow:4px 5px 0 #e1d5c2; } .ol-author-head .photo { width:74px; height:74px; } .ol-grid { grid-template-columns:repeat(auto-fill,minmax(116px,1fr)); gap:16px 11px; } }
@container (max-width:470px) { .ol-detail { grid-template-columns:1fr; } .ol-detail .cover { width:150px; } .ol-subject { min-height:78px; padding:10px 12px; } .ol-subject b { font-size:15px; } .ol-hero h1 { font-size:25px; } .ol-search button { padding:0 9px; } }
`;

function launch() {
    const app = createApp({ id: 'openLibrary', name: 'Open Library' });
    const win = app.window.create({ title: 'Open Library', icon: app.icon(), width: 1070, height: 760, minWidth: 430, minHeight: 420, content: `<div class='ol'><style>${CSS}</style><header class='ol-head'><div class='ol-brand'><span class='ol-mark'>O</span><div><b>Open Library</b><small>A project of the Internet Archive</small></div></div><nav class='ol-nav'><button data-nav='browse' class='on'>Browse</button><button data-nav='shelf'>My shelf</button></nav><form class='ol-search'><input class='ol-q' placeholder='Search books, authors, subjects' aria-label='Search books'><button type='submit'>Search</button></form></header><main class='ol-main'><div class='ol-wrap'></div></main></div>` });
    const el = win.element;
    const main = el.querySelector('.ol-main');
    const wrap = el.querySelector('.ol-wrap');
    const q = el.querySelector('.ol-q');
    const nav = el.querySelector('.ol-nav');
    const bookMap = new Map();
    let view = 'browse';
    let lastSearch = '';
    let lastLabel = '';
    let lastPage = 1;
    let totalFound = 0;
    let searchDocs = [];
    let shelf = readShelf();

    function readShelf() { try { const v = JSON.parse(app.files.read('shelf.json') || '[]'); return Array.isArray(v) ? v.filter(b => b && b.key) : []; } catch { return []; } }
    function saveShelf() { try { app.files.write('shelf.json', JSON.stringify(shelf)); } catch { /* ignore */ } }
    function inShelf(key) { return shelf.some(b => b.key === key); }
    function setNav(v) { view = v; nav.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.nav === v)); }
    async function api(url) {
        if (!NetworkStatus.isOnline()) throw new Error('You are offline');
        const r = await fetch(url);
        if (!r.ok) throw new Error('Open Library returned HTTP ' + r.status);
        return r.json();
    }
    function loading(text) { wrap.innerHTML = `<div class='ol-loading'>${esc(text || 'Loading…')}</div>`; main.scrollTop = 0; }
    function fail(e) { wrap.innerHTML = `<div class='ol-error'><b>Could not reach the library</b>${esc(e && e.message ? e.message : 'Check your connection and try again.')}</div>`; }
    function record(doc) {
        const coverId = Number(doc.cover_i) > 0 ? doc.cover_i : (doc.covers || []).find(n => Number(n) > 0) || '';
        const rec = { key: doc.key, title: doc.title || 'Untitled', author: [].concat(doc.author_name || []).slice(0, 2).join(', '), year: doc.first_publish_year || '', cover: coverId, ia: doc.ia && doc.ia[0] || '' };
        bookMap.set(rec.key, doc);
        return rec;
    }
    function card(doc) {
        const b = record(doc); const on = inShelf(b.key); const src = cover(b.cover, 'M');
        return `<div class='ol-card'><button class='ol-book' data-book='${esc(b.key)}'><span class='ol-cover'>${src ? `<img src='${esc(src)}' alt='' loading='lazy'>` : `<span class='fallback'>${esc(b.title)}</span>`}</span><h3>${esc(b.title)}</h3><div class='by'>${esc(b.author || 'Unknown author')}${b.year ? ' · ' + b.year : ''}</div></button><button class='ol-quick ${on ? 'on' : ''}' data-add='${esc(b.key)}' title='${on ? 'Remove from shelf' : 'Add to shelf'}'>${on ? '✓' : '+'}</button></div>`;
    }
    function row(doc) { const b = record(doc); return `<div class='ol-row'><button class='go' data-book='${esc(b.key)}'>${b.cover ? `<img src='${esc(cover(b.cover, 'S'))}' alt=''>` : `<span class='mini'>BOOK</span>`}</button><div class='main'><b>${esc(b.title)}</b><small>${esc(b.author || 'Unknown author')}${b.year ? ' · ' + b.year : ''}</small></div><button class='go' data-book='${esc(b.key)}'>Open →</button></div>`; }
    function titleRow(title, sub, extra) { return `<div class='ol-title-row'><div><h2>${esc(title)}</h2><p>${esc(sub || '')}</p></div><div class='spacer'></div>${extra || ''}</div>`; }
    function setShelf(key) {
        const existing = shelf.findIndex(x => x.key === key);
        if (existing >= 0) { shelf.splice(existing, 1); saveShelf(); app.notify.info('Open Library', 'Removed from your shelf.'); return { key }; }
        const doc = bookMap.get(key); if (!doc) return null;
        const b = record(doc); shelf.unshift(b); saveShelf(); app.notify.info('Open Library', 'Added to your shelf.'); return b;
    }

    async function browse() {
        setNav('browse'); view = 'browse';
        loading('Opening the library…');
        try {
            const url = `${API}/search.json?q=subject%3Afiction&sort=editions&limit=12&fields=${FIELDS}`;
            const data = await api(url); const docs = data.docs || [];
            wrap.innerHTML = `<section class='ol-hero'><div><div class='rule'></div><h1>Every book has a way in.</h1><p>Search millions of works, wander through subjects, follow an author, and keep the books you want to read on your own shelf.</p></div></section><section class='ol-subjects'>${SUBJECTS.map(s => `<button class='ol-subject' style='background:${s.color}' data-subject='${s.slug}'><b>${esc(s.label)}</b><span>${esc(s.blurb)}</span></button>`).join('')}</section>${titleRow('Well-read fiction', 'Popular works from Open Library')}<div class='ol-grid'>${docs.map(card).join('')}</div><div class='ol-foot'>Book data and covers from <a href='https://openlibrary.org' target='_blank' rel='noopener'>Open Library</a>, a project of the Internet Archive.</div>`;
            main.scrollTop = 0;
        } catch (e) { fail(e); }
    }
    async function search(term, label, page) {
        const text = String(term || '').trim(); if (!text) return;
        lastSearch = text; lastLabel = label || ('Search: ' + text); lastPage = page || 1;
        view = 'search'; setNav(''); q.value = text;
        loading('Searching the shelves…');
        try {
            const url = `${API}/search.json?q=${encodeURIComponent(text)}&page=${lastPage}&limit=30&fields=${FIELDS}`;
            const data = await api(url); const docs = data.docs || []; totalFound = data.numFound || docs.length;
            searchDocs = lastPage === 1 ? docs : searchDocs.concat(docs);
            wrap.innerHTML = titleRow(lastLabel, totalFound.toLocaleString() + ' works') + (searchDocs.length ? `<div class='ol-grid'>${searchDocs.map(card).join('')}</div>${lastPage * 30 < totalFound ? `<div style='text-align:center;margin-top:24px'><button class='ol-more' data-more='1'>Load more</button></div>` : ''}` : `<div class='ol-empty'><b>No books found</b>Try a title, author or a broader subject.</div>`);
            main.scrollTop = 0;
        } catch (e) { fail(e); }
    }
    function shelfView() {
        setNav('shelf'); view = 'shelf';
        wrap.innerHTML = titleRow('My shelf', shelf.length + (shelf.length === 1 ? ' book saved on this account' : ' books saved on this account')) + (shelf.length ? `<div class='ol-grid'>${shelf.map(b => `<div class='ol-card'><button class='ol-book' data-book='${esc(b.key)}'><span class='ol-cover'>${b.cover ? `<img src='${esc(cover(b.cover, 'M'))}' alt='' loading='lazy'>` : `<span class='fallback'>${esc(b.title)}</span>`}</span><h3>${esc(b.title)}</h3><div class='by'>${esc(b.author || 'Unknown author')}</div></button><button class='ol-quick on' data-add='${esc(b.key)}' title='Remove from shelf'>✓</button></div>`).join('')}</div>` : `<div class='ol-empty'><b>Your shelf is empty</b>Use the + button on any book to keep it here.<br><br><button class='ol-btn primary' data-nav='browse'>Browse the library</button></div>`);
        main.scrollTop = 0;
    }
    async function detail(key, fallback) {
        loading('Fetching the book…');
        try {
            const work = await api(API + key + '.json');
            const doc = fallback || bookMap.get(key) || {};
            const authors = (work.authors || []).slice(0, 4);
            const authorData = await Promise.all(authors.map(a => api(API + a.author.key + '.json').catch(() => null)));
            const names = authorData.filter(Boolean).map(a => ({ key: a.key, name: a.name }));
            const coverId = (work.covers && work.covers.find(n => Number(n) > 0)) || doc.cover_i;
            const desc = plain(descText(work.description) || 'No description is available for this work yet.');
            const subjects = (work.subjects || doc.subject || []).slice(0, 18);
            const ia = (doc.ia || work.ia || [])[0];
            const on = inShelf(key);
            wrap.innerHTML = `<button class='ol-back' data-back='1'>← back</button><div class='ol-detail'><div class='cover'>${coverId ? `<img src='${esc(cover(coverId, 'L'))}' alt=''>` : `<div class='fallback'>${esc(work.title || 'Untitled')}</div>`}</div><div><h1>${esc(work.title || 'Untitled')}</h1><div class='authors'>${names.length ? names.map(n => `<button data-author='${esc(n.key)}'>${esc(n.name)}</button>`).join(', ') : 'Unknown author'}</div><div class='ol-badges'>${work.first_publish_date ? `<span class='ol-badge'>${esc(work.first_publish_date)}</span>` : ''}${doc.edition_count ? `<span class='ol-badge'>${esc(doc.edition_count)} editions</span>` : ''}${ia ? `<span class='ol-badge'>Readable online</span>` : ''}</div><div class='ol-actions'><button class='ol-btn ${on ? 'on' : 'primary'}' data-add='${esc(key)}'>${on ? '✓ On my shelf' : '+ Add to my shelf'}</button>${ia ? `<a class='ol-btn' href='https://archive.org/details/${encodeURIComponent(ia)}' target='_blank' rel='noopener'>Read / borrow</a>` : ''}<a class='ol-btn' href='https://openlibrary.org${esc(key)}' target='_blank' rel='noopener'>Open Library page</a></div><div class='ol-desc'>${esc(desc)}</div>${subjects.length ? `<h2 class='ol-subhead'>Subjects</h2><div class='ol-subjects-list'>${subjects.map(s => `<button class='ol-subject-chip' data-subject-term='${esc(s)}'>${esc(s)}</button>`).join('')}</div>` : ''}</div></div>`;
            main.scrollTop = 0;
        } catch (e) { fail(e); }
    }
    async function author(key) {
        loading('Fetching the author…');
        try {
            const a = await api(API + key + '.json');
            const works = await api(API + key + '/works.json?limit=24');
            const bio = plain(typeof a.bio === 'string' ? a.bio : (a.bio && a.bio.value) || '');
            const photo = a.photos && a.photos[0] ? `https://covers.openlibrary.org/a/id/${a.photos[0]}-M.jpg` : '';
            wrap.innerHTML = `<button class='ol-back' data-back='1'>← back</button><div class='ol-author-head'>${photo ? `<img class='photo' src='${esc(photo)}' alt=''>` : '<div class="photo"></div>'}<div><h1>${esc(a.name || 'Author')}</h1><p>${a.birth_date ? esc(a.birth_date) : ''}${a.death_date ? ' – ' + esc(a.death_date) : ''}</p></div></div>${bio ? `<div class='ol-author-bio'>${esc(bio)}</div>` : ''}<h2 class='ol-subhead'>Works</h2><div class='ol-list'>${(works.entries || []).map(w => `<div class='ol-row'><button class='go' data-book='${esc(w.key)}'>${w.covers && w.covers[0] ? `<img src='${esc(cover(w.covers[0], 'S'))}' alt=''>` : '<span class="mini">BOOK</span>'}</button><div class='main'><b>${esc(w.title)}</b><small>${esc(w.first_publish_year || '')}</small></div><button class='go' data-book='${esc(w.key)}'>Open →</button></div>`).join('') || `<div class='ol-empty'>No works listed.</div>`}</div>`;
            main.scrollTop = 0;
        } catch (e) { fail(e); }
    }
    function back() { if (view === 'shelf') shelfView(); else if (view === 'search') search(lastSearch, lastLabel, 1); else browse(); }

    el.addEventListener('click', (e) => {
        const navBtn = e.target.closest('[data-nav]'); if (navBtn) { if (navBtn.dataset.nav === 'shelf') shelfView(); else browse(); return; }
        const subject = e.target.closest('[data-subject]'); if (subject) { const s = SUBJECTS.find(x => x.slug === subject.dataset.subject); search('subject:' + subject.dataset.subject, s ? s.label : subject.dataset.subject); return; }
        const term = e.target.closest('[data-subject-term]'); if (term) { search('subject:"' + term.dataset.subjectTerm + '"', term.dataset.subjectTerm); return; }
        const add = e.target.closest('[data-add]'); if (add) { e.stopPropagation(); const b = setShelf(add.dataset.add); if (view === 'shelf') { shelfView(); return; } if (b) { const on = inShelf(b.key); add.classList.toggle('on', on); add.textContent = on ? '✓' : '+'; } return; }
        const book = e.target.closest('[data-book]'); if (book) { detail(book.dataset.book, bookMap.get(book.dataset.book)); return; }
        const auth = e.target.closest('[data-author]'); if (auth) { author(auth.dataset.author); return; }
        if (e.target.closest('[data-more]')) { search(lastSearch, lastLabel, lastPage + 1); return; }
        if (e.target.closest('[data-back]')) { back(); return; }
    });
    el.querySelector('.ol-search').addEventListener('submit', (e) => { e.preventDefault(); search(q.value); });

    app.shell.activity.trackAppOpen('openLibrary');
    browse();
}

export default { launch, icon: AppIcons.get('openLibrary') };