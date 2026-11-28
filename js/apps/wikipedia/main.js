// Wikipedia — Vector 2022-inspired reader with search, article parsing and a featured home page.
import { createApp } from '../../sdk/index.js';
import NetworkStatus from '../../modules/networkStatus.js';

const Wikipedia = (() => {
    const BASE = 'https://en.wikipedia.org';
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const safe = (u) => /^https?:\/\//i.test(String(u || '')) ? u : '';
    const CSS = `
    .wp { --bg:#fff; --paper:#fff; --text:#202122; --muted:#54595d; --border:#a2a9b1; --soft:#eaecf0; --blue:#3366cc; --red:#d73333; height:100%; overflow:auto; background:var(--bg); color:var(--text); font:14px/1.6 sans-serif; container-type:inline-size; }
    :root[data-theme='dark'] .wp { --bg:#101418; --paper:#101418; --text:#eaecf0; --muted:#a2a9b1; --border:#54595d; --soft:#27292d; --blue:#6e9bf5; --red:#ff8a8a; }
    .wp * { box-sizing:border-box; } .wp button,.wp input { font:inherit; } .wp button { cursor:pointer; color:inherit; } .wp a { color:var(--blue); text-decoration:none; } .wp a:hover { text-decoration:underline; } .wp a.new { color:var(--red); }
    .wp-head { height:66px; display:flex; align-items:center; gap:10px; padding:0 20px; border-bottom:1px solid var(--border); background:var(--paper); position:sticky; top:0; z-index:10; } .wp-brand { display:flex; align-items:center; gap:10px; border:0; background:none; padding:0; } .wp-globe { width:42px; height:42px; } .wp-wordmark { display:flex; flex-direction:column; line-height:1; text-align:left; } .wp-wordmark b { font-family:Georgia,'Times New Roman',serif; font-size:20px; font-weight:400; letter-spacing:1.6px; } .wp-wordmark span { font-size:8px; letter-spacing:1.4px; color:var(--muted); margin-top:4px; text-transform:uppercase; }
    .wp-search { flex:1; max-width:520px; position:relative; margin-left:16px; } .wp-search input { width:100%; height:36px; border:1px solid var(--border); border-radius:2px; background:var(--paper); color:var(--text); padding:0 36px 0 10px; outline:none; font-size:14px; } .wp-search input:focus { border-color:var(--blue); box-shadow:0 0 0 2px rgba(51,102,204,.18); } .wp-search button { position:absolute; right:0; top:0; width:36px; height:36px; border:1px solid var(--border); border-left:0; background:#f8f9fa; color:var(--muted); border-radius:0 2px 2px 0; } :root[data-theme='dark'] .wp-search button { background:#27292d; } .wp-search button svg { width:17px; height:17px; margin-top:3px; }
    .wp-head-actions { margin-left:auto; display:flex; align-items:center; gap:14px; } .wp-head-actions button { border:0; background:none; color:var(--blue); font-size:12px; padding:4px 0; } .wp-lang { border:1px solid var(--border) !important; border-radius:2px; padding:4px 8px !important; color:var(--text) !important; font-size:12px !important; }
    .wp-body { display:flex; max-width:1440px; margin:0 auto; min-height:calc(100% - 66px); } .wp-side { width:170px; flex:none; padding:14px 8px 30px 16px; font-size:12px; } .wp-side-title { color:var(--muted); font-size:11px; padding:8px 8px 4px; border-bottom:1px solid var(--soft); margin-bottom:5px; } .wp-side button { width:100%; display:block; border:0; background:none; color:var(--blue); text-align:left; padding:4px 8px; font-size:12px; } .wp-side button:hover { text-decoration:underline; } .wp-side .wp-side-sub { color:var(--muted); font-size:11px; padding:7px 8px 2px; }
    .wp-main { flex:1; min-width:0; padding:28px 32px 60px; max-width:1100px; } .wp-content { max-width:960px; }
    .wp-title { font-family:Georgia,'Times New Roman',serif; font-size:31px; font-weight:400; line-height:1.25; margin:0; padding-bottom:4px; border-bottom:1px solid var(--border); } .wp-subtitle { color:var(--muted); font-size:12px; margin:7px 0 18px; } .wp-title-wrap { margin-bottom:2px; }
    .wp-toc { border:1px solid var(--border); background:#f8f9fa; padding:11px 14px; margin:0 0 18px; display:inline-block; min-width:240px; max-width:100%; font-size:12px; } :root[data-theme='dark'] .wp-toc { background:#1b1f23; } .wp-toc b { display:block; text-align:center; font-size:12px; margin-bottom:7px; } .wp-toc button { display:block; border:0; background:none; color:var(--blue); text-align:left; padding:2px 0; font-size:12px; } .wp-toc button.l3 { padding-left:15px; font-size:11px; } .wp-toc button:hover { text-decoration:underline; }
    .wiki-body { font-size:14px; line-height:1.65; overflow-wrap:anywhere; } .wiki-body p { margin:0 0 13px; } .wiki-body h2,.wiki-body h3,.wiki-body h4 { font-family:Georgia,'Times New Roman',serif; font-weight:400; margin:22px 0 10px; padding-bottom:4px; border-bottom:1px solid var(--border); line-height:1.3; } .wiki-body h2 { font-size:22px; } .wiki-body h3 { font-size:18px; border-bottom:0; } .wiki-body h4 { font-size:16px; border-bottom:0; } .wiki-body ul,.wiki-body ol { padding-left:26px; margin:0 0 13px; } .wiki-body li { margin-bottom:3px; } .wiki-body blockquote { margin:12px 0 12px 22px; padding-left:12px; border-left:3px solid var(--soft); color:var(--muted); } .wiki-body code,.wiki-body pre { background:#f8f9fa; border:1px solid var(--soft); border-radius:2px; font:12px/1.5 Consolas,monospace; } :root[data-theme='dark'] .wiki-body code,:root[data-theme='dark'] .wiki-body pre { background:#1b1f23; } .wiki-body code { padding:1px 3px; } .wiki-body pre { padding:10px; overflow:auto; }
    .wiki-body img { max-width:100%; height:auto; } .wiki-body figure,.wiki-body .thumb { margin:12px 0; max-width:100%; } .wiki-body .thumbinner { border:1px solid var(--border); padding:4px; background:#f8f9fa; max-width:100%; } :root[data-theme='dark'] .wiki-body .thumbinner { background:#1b1f23; } .wiki-body .thumbcaption { color:var(--muted); font-size:11px; line-height:1.45; padding:5px 3px 2px; } .wiki-body .magnify { display:none; } .wiki-body table { border-collapse:collapse; max-width:100%; font-size:12px; margin:10px 0; } .wiki-body th,.wiki-body td { border:1px solid var(--border); padding:5px 7px; vertical-align:top; } .wiki-body .infobox { float:right; clear:right; width:280px; max-width:44%; margin:0 0 16px 18px; border:1px solid var(--border); background:#f8f9fa; font-size:12px; line-height:1.45; } :root[data-theme='dark'] .wiki-body .infobox { background:#1b1f23; } .wiki-body .infobox th,.wiki-body .infobox td { border:0; padding:4px 7px; } .wiki-body .infobox-title { font-size:15px; text-align:center; padding:7px !important; } .wiki-body .infobox img { max-width:100%; } .wiki-body .infobox caption { font-weight:700; padding:5px; }
    .wiki-body .mw-editsection,.wiki-body .navbox,.wiki-body .vertical-navbox,.wiki-body .sistersitebox,.wiki-body .metadata,.wiki-body .ambox,.wiki-body .mbox-text-span,.wiki-body .hatnote,.wiki-body .rellink,.wiki-body .mw-empty-elt,.wiki-body .noprint { display:none !important; } .wiki-body .reference { font-size:11px; vertical-align:super; line-height:1; } .wiki-body .reflist { font-size:11px; line-height:1.5; } .wiki-body .references { font-size:11px; } .wiki-body .citation { font-size:11px; } .wiki-body .mw-references-wrap { font-size:11px; }
    .wp-search-page h1 { font-family:Georgia,serif; font-size:28px; font-weight:400; margin:0 0 5px; } .wp-search-page .meta { color:var(--muted); font-size:12px; margin-bottom:18px; } .wp-result { padding:12px 0; border-bottom:1px solid var(--soft); max-width:800px; } .wp-result h3 { margin:0 0 3px; font-size:16px; font-weight:600; } .wp-result h3 button { border:0; background:none; padding:0; color:var(--blue); font-size:16px; text-align:left; } .wp-result p { margin:0; color:var(--muted); font-size:13px; line-height:1.5; } .wp-result .searchmatch { font-weight:700; color:var(--text); }
    .wp-home-hero { border:1px solid var(--border); background:#f8f9fa; padding:22px 24px; margin-bottom:22px; } :root[data-theme='dark'] .wp-home-hero { background:#1b1f23; } .wp-home-hero h1 { font-family:Georgia,serif; font-size:30px; font-weight:400; margin:0 0 3px; } .wp-home-hero p { color:var(--muted); margin:0; font-size:13px; } .wp-home-grid { display:grid; grid-template-columns:1fr 1fr; gap:22px; } .wp-home-card { border-top:1px solid var(--border); padding-top:11px; } .wp-home-card h2 { font-family:Georgia,serif; font-size:19px; font-weight:400; margin:0 0 8px; } .wp-home-card p { font-size:13px; line-height:1.55; margin:0 0 10px; } .wp-home-card .thumb { float:right; margin:0 0 8px 12px; width:120px; } .wp-home-card .thumb img { width:100%; border:1px solid var(--border); } .wp-mostread { display:flex; flex-direction:column; gap:7px; } .wp-mostread button { border:0; background:none; color:var(--blue); text-align:left; padding:0; font-size:13px; } .wp-mostread span { color:var(--muted); font-size:11px; } .wp-dyk li { margin-bottom:7px; font-size:13px; }
    @container (max-width: 900px) { .wp-side { display:none; } .wp-main { padding:22px 20px 50px; } .wp-toc { display:none; } } @container (max-width: 620px) { .wp-head { padding:0 10px; gap:8px; height:58px; } .wp-wordmark span { display:none; } .wp-wordmark b { font-size:17px; letter-spacing:1px; } .wp-globe { width:34px; height:34px; } .wp-head-actions { display:none; } .wp-search { margin-left:0; } .wp-search input { font-size:13px; } .wp-main { padding:17px 12px 40px; } .wp-title { font-size:25px; } .wp-home-grid { grid-template-columns:1fr; } .wiki-body .infobox { float:none; width:100%; max-width:100%; margin:12px 0; } }
    `;
    function launch() {
        const app = createApp({ id: 'wikipedia', name: 'Wikipedia' });
        const win = app.window.create({
            title: 'Wikipedia', icon: app.icon(), width: 1200, height: 760, minWidth: 600, minHeight: 440,
            content: `<div class='wp'>
                <style>${CSS}</style>
                <header class='wp-head'><button class='wp-brand'><svg class='wp-globe' viewBox='0 0 50 50'><circle cx='25' cy='25' r='22' fill='none' stroke='#a2a9b1' stroke-width='1.2'/><path d='M3 25h44M25 3c7 6 10 13 10 22s-3 16-10 22M25 3c-7 6-10 13-10 22s3 16 10 22' fill='none' stroke='#a2a9b1' stroke-width='1.1'/><path d='M16 17l3 2 3-1 2 3 3-2 2 3 5-3-2 5-4-1-2 3-3-2-3 3-2-3-3 1 1-5z' fill='#54595d'/></svg><span class='wp-wordmark'><b>WIKIPEDIA</b><span>The Free Encyclopedia</span></span></button>
                    <div class='wp-search'><input class='wp-q' placeholder='Search Wikipedia' aria-label='Search Wikipedia'><button class='wp-go' aria-label='Search'><svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2'><circle cx='11' cy='11' r='7'/><path d='M21 21l-4.3-4.3'/></svg></button></div>
                    <div class='wp-head-actions'><button class='wp-lang'>English</button><button class='wp-donate'>Donate</button><button class='wp-create'>Create account</button><button class='wp-login'>Log in</button></div>
                </header>
                <div class='wp-body'><aside class='wp-side'><div class='wp-side-title'>Navigation</div><button data-home>Main page</button><button data-random>Random article</button><button data-search>Contents</button><div class='wp-side-title'>Contribute</div><button>Help</button><button>Learn to edit</button><button>Community portal</button><button>Recent changes</button><div class='wp-side-title'>Tools</div><button>What links here</button><button>Related changes</button><button>Upload file</button><button>Special pages</button><button>Permanent link</button></aside><main class='wp-main'><div class='wp-content'></div></main></div>
            </div>`
        });
        const el = win.element;
        const content = el.querySelector('.wp-content');
        const query = el.querySelector('.wp-q');

        async function api(path) {
            const r = await fetch(BASE + path, { headers: { Accept: 'application/json' } });
            if (!r.ok) throw new Error('Wikipedia returned HTTP ' + r.status);
            const data = await r.json();
            if (data.error) throw new Error(data.error.info || 'Wikipedia API error');
            return data;
        }
        function loading() { content.innerHTML = `<div style='padding:30px;color:var(--muted);font-size:13px'>Loading…</div>`; }
        function error(e) { content.innerHTML = `<div style='padding:28px;border:1px solid var(--border);background:#f8f9fa'><b style='font-size:15px'>${esc(e && e.message ? e.message : 'Could not load Wikipedia')}</b><p style='color:var(--muted);font-size:13px'>Check your connection and try again.</p></div>`; }
        function sanitize(html) {
            const doc = new DOMParser().parseFromString(html || '', 'text/html');
            doc.querySelectorAll('script,style,link,meta,iframe,form,input,button,noscript').forEach(n => n.remove());
            doc.querySelectorAll('.mw-editsection,.navbox,.vertical-navbox,.sistersitebox,.metadata,.ambox,.mbox-small,.hatnote,.rellink,.mw-empty-elt,.noprint,.mw-jump-link,.mw-indicators').forEach(n => n.remove());
            doc.querySelectorAll('*').forEach(n => {
                for (const attr of [...n.attributes]) {
                    const name = attr.name.toLowerCase();
                    if (name.startsWith('on') || name === 'srcdoc') n.removeAttribute(attr.name);
                    if ((name === 'href' || name === 'src') && /^\s*javascript:/i.test(attr.value)) n.removeAttribute(attr.name);
                }
                if (n.tagName === 'A' && /^https?:/i.test(n.getAttribute('href') || '')) { n.setAttribute('target', '_blank'); n.setAttribute('rel', 'noopener noreferrer'); }
                if (n.tagName === 'IMG') { n.setAttribute('loading', 'lazy'); n.removeAttribute('srcset'); }
            });
            return doc.body.innerHTML;
        }
        function strip(html) { try { return (new DOMParser().parseFromString(html || '', 'text/html').body.textContent || '').replace(/\s+/g, ' ').trim(); } catch { return ''; } }
        function scrollTop() { el.scrollTop = 0; }

        async function loadHome() {
            if (!NetworkStatus.isOnline()) return error(new Error('You are offline'));
            loading();
            try {
                const now = new Date();
                const pad = (n) => String(n).padStart(2, '0');
                const path = `/api/rest_v1/feed/featured/${now.getFullYear()}/${pad(now.getMonth() + 1)}/${pad(now.getDate())}`;
                const data = await api(path);
                const tfa = data.tfa || {};
                const mostread = (data.mostread && data.mostread.articles) || [];
                const news = data.news || [];
                const onthisday = data.onthisday || [];
                const tfaTitle = tfa.titles && (tfa.titles.normalized || tfa.titles.display) || tfa.title || '';
                const tfaThumb = tfa.thumbnail && tfa.thumbnail.source ? `<div class='thumb'><img src='${esc(safe(tfa.thumbnail.source))}' alt=''></div>` : '';
                content.innerHTML = `<div class='wp-home'><div class='wp-home-hero'><h1>Welcome to Wikipedia</h1><p>The free encyclopedia that anyone can edit. ${new Date().toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p></div><div class='wp-home-grid'><section class='wp-home-card'><h2>From today's featured article</h2>${tfaThumb}<p><b><button data-title='${esc(tfaTitle)}' style='border:0;background:none;color:var(--blue);padding:0;font-weight:700;text-align:left'>${esc(tfaTitle)}</button></b></p><p>${esc(tfa.extract || '')}</p></section><section class='wp-home-card'><h2>In the news</h2>${news.slice(0, 5).map(n => `<p style='font-size:13px'>${esc(strip(n.story || n.text || ''))}</p>`).join('') || `<p style='color:var(--muted)'>News is unavailable right now.</p>`}</section></div><div class='wp-home-grid' style='margin-top:20px'><section class='wp-home-card'><h2>Most read</h2><div class='wp-mostread'>${mostread.slice(0, 8).map(a => `<div><button data-title='${esc(a.title)}'>${esc(a.title)}</button><br><span>${Number(a.views || 0).toLocaleString()} views</span></div>`).join('')}</div></section><section class='wp-home-card'><h2>On this day</h2>${onthisday.slice(0, 4).map(o => `<p style='font-size:13px'><b>${esc(o.year)}</b> — ${esc(strip(o.text || ''))}</p>`).join('') || `<p style='color:var(--muted)'>Historical events are unavailable.</p>`}</section></div></div>`;
                scrollTop();
            } catch { fallbackHome(); }
        }
        function fallbackHome() {
            content.innerHTML = `<div class='wp-home'><div class='wp-home-hero'><h1>Welcome to Wikipedia</h1><p>The free encyclopedia that anyone can edit.</p></div><div class='wp-home-grid'><section class='wp-home-card'><h2>Explore</h2><p>Search millions of articles, or start with one of these entries.</p><div class='wp-mostread'><div><button data-title='English Wikipedia'>English Wikipedia</button><br><span>the free encyclopedia</span></div><div><button data-title='World Wide Web'>World Wide Web</button><br><span>information system</span></div><div><button data-title='Artificial intelligence'>Artificial intelligence</button><br><span>field of computer science</span></div><div><button data-title='Solar System'>Solar System</button><br><span>planetary system</span></div></div></section><section class='wp-home-card'><h2>Today's featured article</h2><p style='color:var(--muted)'>The daily feed is unavailable right now. Use the search bar above to find any article.</p></section></div></div>`;
            scrollTop();
        }
        async function search(q) {
            if (!q.trim()) return loadHome();
            if (!NetworkStatus.isOnline()) return error(new Error('You are offline'));
            loading();
            try {
                const p = new URLSearchParams({ action: 'query', list: 'search', srsearch: q, srlimit: '20', format: 'json', origin: '*' });
                const data = await api('/w/api.php?' + p);
                const items = (data.query && data.query.search) || [];
                content.innerHTML = `<div class='wp-search-page'><h1>Search results</h1><div class='meta'>Results for <b>${esc(q)}</b></div>${items.map(r => `<div class='wp-result'><h3><button data-title='${esc(r.title)}'>${esc(r.title)}</button></h3><p>${sanitize(r.snippet || '')}</p></div>`).join('') || `<p style='color:var(--muted)'>No results found.</p>`}</div>`;
                scrollTop();
            } catch (e) { error(e); }
        }
        async function openArticle(title) {
            if (!title) return;
            if (!NetworkStatus.isOnline()) return error(new Error('You are offline'));
            loading(); query.value = title;
            try {
                const p = new URLSearchParams({ action: 'parse', page: title, prop: 'text|sections|displaytitle', format: 'json', origin: '*', disableeditsection: '1', redirects: '1' });
                const data = await api('/w/api.php?' + p);
                const parse = data.parse; if (!parse) throw new Error('Article not found.');
                const html = sanitize(parse.text && parse.text['*']);
                const display = parse.displaytitle || parse.title;
                const sections = (parse.sections || []).filter(s => Number(s.toclevel) <= 2 && s.line !== 'References' && s.line !== 'External links');
                const toc = sections.length ? `<div class='wp-toc'><b>Contents</b>${sections.map(s => `<button class='${Number(s.toclevel) > 1 ? 'l3' : ''}' data-anchor='${esc(s.anchor)}'>${esc(s.line)}</button>`).join('')}</div>` : '';
                content.innerHTML = `<div class='wp-title-wrap'><h1 class='wp-title'>${sanitize(display)}</h1></div><div class='wp-subtitle'>From Wikipedia, the free encyclopedia</div>${toc}<div class='wiki-body'>${html}</div>`;
                scrollTop();
            } catch (e) { error(e); }
        }
        async function random() {
            if (!NetworkStatus.isOnline()) return error(new Error('You are offline'));
            try {
                const r = await fetch(BASE + '/api/rest_v1/page/random/summary'); if (!r.ok) throw new Error('HTTP ' + r.status);
                const d = await r.json(); if (d.titles && d.titles.canonical) openArticle(d.titles.canonical);
            } catch (e) { error(e); }
        }

        el.addEventListener('click', (e) => {
            const a = e.target.closest('a');
            if (a) {
                const href = a.getAttribute('href') || '';
                if (href.startsWith('/wiki/')) { e.preventDefault(); const t = decodeURIComponent(href.slice(6).split('#')[0]).replace(/_/g, ' '); openArticle(t); return; }
                if (href.startsWith('#')) { e.preventDefault(); const id = href.slice(1); const target = content.querySelector('[id="' + CSS.escape(id) + '"]'); if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
            }
            const title = e.target.closest('[data-title]'); if (title) { openArticle(title.dataset.title); return; }
            const anchor = e.target.closest('[data-anchor]'); if (anchor) { const target = content.querySelector('[id="' + CSS.escape(anchor.dataset.anchor) + '"]'); if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
            if (e.target.closest('[data-home]')) { loadHome(); return; }
            if (e.target.closest('[data-random]')) { random(); return; }
            if (e.target.closest('[data-search]')) { query.focus(); return; }
            if (e.target.closest('.wp-brand')) { loadHome(); return; }
            if (e.target.closest('.wp-go')) { search(query.value); return; }
            if (e.target.closest('.wp-lang')) { app.notify.info('Wikipedia', 'Only English Wikipedia is available in this build.'); return; }
            if (e.target.closest('.wp-donate')) { app.notify.info('Wikipedia', 'Donations are handled on wikipedia.org.'); return; }
            if (e.target.closest('.wp-create') || e.target.closest('.wp-login')) { app.notify.info('Wikipedia', 'Editing is not available in this build.'); return; }
        });
        query.addEventListener('keydown', (e) => { if (e.key === 'Enter') search(query.value); });
        const onKey = (e) => { if (e.key === '/' && document.activeElement !== query && win.element.offsetParent !== null) { e.preventDefault(); query.focus(); } };
        const onClosed = (e) => { if (e.detail && e.detail.id === win.id) document.removeEventListener('keydown', onKey); };
        document.addEventListener('keydown', onKey);
        window.addEventListener('window-closed', onClosed);
        loadHome();
        app.shell.activity.trackAppOpen('wikipedia');
    }
    return { launch };
})();

export default Wikipedia;