// Hacker News — native reader with ranked feeds, discussions and threaded comments.
import { createApp } from '../../sdk/index.js';
import NetworkStatus from '../../modules/networkStatus.js';

const HackerNews = (() => {
    const API = 'https://hacker-news.firebaseio.com/v0';
    const ALGOLIA = 'https://hn.algolia.com/api/v1';
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const safe = (u) => /^https?:\/\//i.test(String(u || '')) ? u : '';
    const timeAgo = (seconds) => { const s = Math.max(1, Math.floor(Date.now() / 1000 - Number(seconds || 0))); if (s < 3600) return Math.floor(s / 60) + ' minutes ago'; if (s < 86400) return Math.floor(s / 3600) + ' hours ago'; if (s < 2592000) return Math.floor(s / 86400) + ' days ago'; if (s < 31536000) return Math.floor(s / 2592000) + ' months ago'; return Math.floor(s / 31536000) + ' years ago'; };
    const domain = (url) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } };
    const CSS = `
    .hn { height:100%; overflow:auto; background:#f6f6ef; color:#000; font:13px/1.35 Verdana,Geneva,sans-serif; container-type:inline-size; } .hn * { box-sizing:border-box; } .hn button,.hn input { font:inherit; } .hn button { cursor:pointer; } .hn a { color:#000; text-decoration:none; } .hn a:hover { text-decoration:underline; }
    .hn-head { background:#ff6600; padding:2px 4px; display:flex; align-items:center; gap:4px; min-height:26px; flex-wrap:wrap; } .hn-logo { width:18px; height:18px; background:#fff; color:#ff6600; display:grid; place-items:center; font-size:15px; font-weight:700; border:1px solid #fff; line-height:1; } .hn-name { font-weight:700; font-size:14px; margin-right:5px; } .hn-head nav { display:flex; align-items:center; gap:2px; flex-wrap:wrap; } .hn-head nav button { border:0; background:none; color:#000; padding:1px 4px; font-size:12px; } .hn-head nav button:hover { text-decoration:underline; } .hn-login { margin-left:auto; border:0; background:none; color:#000; font-size:12px; padding:1px 5px; } .hn-head .hn-sep { color:#000; opacity:.55; }
    .hn-wrap { max-width:980px; margin:0 auto; padding:8px 7px 50px; } .hn-list { background:#f6f6ef; } .hn-story { display:flex; align-items:flex-start; gap:7px; padding:4px 2px; min-height:38px; } .hn-rank { width:25px; flex:none; text-align:right; color:#828282; font-size:12px; padding-top:3px; } .hn-vote { width:14px; flex:none; padding:0; margin-top:1px; border:0; background:none; color:#828282; font-size:10px; } .hn-vote:hover { color:#ff6600; } .hn-story-main { flex:1; min-width:0; } .hn-title { font-size:13px; line-height:1.3; color:#000; } .hn-title button { border:0; background:none; padding:0; color:#000; font-size:13px; text-align:left; line-height:1.35; } .hn-title button:hover { text-decoration:underline; } .hn-site { color:#828282; font-size:11px; margin-left:3px; } .hn-sub { color:#828282; font-size:11px; margin-top:2px; line-height:1.35; } .hn-sub a { color:#828282; } .hn-sub a:hover { text-decoration:underline; } .hn-sub .hn-user { color:#828282; }
    .hn-more { border:0; background:none; color:#ff6600; padding:12px 5px; font-size:13px; } .hn-more:hover { text-decoration:underline; } .hn-footer { border-top:1px solid #ff6600; margin-top:14px; padding-top:10px; text-align:center; color:#828282; font-size:11px; line-height:1.8; } .hn-footer a { color:#828282; }
    .hn-detail-title { font-size:15px; line-height:1.35; margin:6px 0 3px; } .hn-detail-title a { color:#000; } .hn-detail-meta { color:#828282; font-size:11px; margin-bottom:12px; } .hn-story-text { margin:8px 0 14px; color:#000; font-size:13px; line-height:1.5; overflow-wrap:anywhere; } .hn-story-text p { margin:0 0 10px; } .hn-story-text pre { background:#eee; padding:8px; overflow:auto; font-size:12px; } .hn-story-text code { background:#eee; padding:1px 3px; } .hn-story-text a { color:#000; text-decoration:underline; }
    .hn-comments-head { border-top:1px solid #ff6600; padding-top:10px; margin-top:15px; font-size:12px; color:#828282; } .hn-comment { padding:4px 0 2px; } .hn-comment-row { display:flex; gap:3px; align-items:flex-start; } .hn-collapse { width:14px; flex:none; border:0; background:none; color:#828282; padding:0; margin-top:1px; font-size:10px; } .hn-comment-body { min-width:0; flex:1; } .hn-comment-meta { color:#828282; font-size:11px; line-height:1.3; } .hn-comment-meta button { border:0; background:none; color:#828282; padding:0; font-size:11px; } .hn-comment-meta button:hover { text-decoration:underline; } .hn-comment-text { margin:3px 0 4px; font-size:12px; line-height:1.5; overflow-wrap:anywhere; } .hn-comment-text p { margin:0 0 9px; } .hn-comment-text pre { background:#eee; padding:7px; overflow:auto; font-size:11px; } .hn-comment-text code { background:#eee; padding:1px 3px; } .hn-comment-text a { color:#000; text-decoration:underline; } .hn-kids { margin-left:14px; border-left:1px solid #ddd; padding-left:5px; } .hn-kids.hidden { display:none; } .hn-reply { border:0; background:none; color:#828282; font-size:11px; padding:0 0 4px; }
    .hn-loading { padding:22px; color:#828282; text-align:center; font-size:12px; } .hn-error { padding:28px; border:1px solid #ddd; background:#fff; color:#555; text-align:center; font-size:12px; } .hn-error b { display:block; color:#000; margin-bottom:5px; } .hn-comments-page .hn-crow { padding:7px 0; border-bottom:1px solid #e0e0d8; } .hn-comments-page .hn-crow b { font-weight:400; color:#000; font-size:12px; } .hn-comments-page .hn-crow .story { color:#828282; font-size:11px; } .hn-comments-page .hn-crow .txt { font-size:12px; color:#333; margin-top:3px; line-height:1.45; }
    @container (max-width: 540px) { .hn-wrap { padding:6px 4px 40px; } .hn-rank { width:20px; } .hn-sub { font-size:10px; } }
    `;
    function launch() {
        const app = createApp({ id: 'hackerNews', name: 'Hacker News' });
        const win = app.window.create({
            title: 'Hacker News', icon: app.icon(), width: 1040, height: 740, minWidth: 520, minHeight: 400,
            content: `<div class='hn'><style>${CSS}</style><header class='hn-head'><span class='hn-logo'>Y</span><span class='hn-name'>Hacker News</span><nav><button data-feed='new'>new</button><span class='hn-sep'>|</span><button data-feed='past'>past</button><span class='hn-sep'>|</span><button data-feed='comments'>comments</button><span class='hn-sep'>|</span><button data-feed='ask'>ask</button><span class='hn-sep'>|</span><button data-feed='show'>show</button><span class='hn-sep'>|</span><button data-feed='jobs'>jobs</button><span class='hn-sep'>|</span><button data-feed='submit'>submit</button></nav><button class='hn-login'>login</button></header><div class='hn-wrap'><div class='hn-list'></div></div></div>`
        });
        const el = win.element;
        const list = el.querySelector('.hn-list');
        const cache = new Map();
        let feed = 'top';
        let ids = [];
        let visible = 30;
        let stories = [];
        let commentCount = 0;

        async function item(id) {
            if (cache.has(id)) return cache.get(id);
            const r = await fetch(`${API}/item/${id}.json`);
            if (!r.ok) throw new Error('Hacker News returned HTTP ' + r.status);
            const data = await r.json(); cache.set(id, data); return data;
        }
        function sanitize(html) {
            const doc = new DOMParser().parseFromString(html || '', 'text/html');
            doc.querySelectorAll('script,iframe,object,embed,form,style,link,meta,img').forEach(n => n.remove());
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
        function loading() { list.innerHTML = `<div class='hn-loading'>Loading…</div>`; }
        function error(e) { list.innerHTML = `<div class='hn-error'><b>${esc(e && e.message ? e.message : 'Could not load Hacker News')}</b>Check your connection and try again.</div>`; }
        function storyRow(story, index) {
            if (!story || story.deleted || story.dead) return '';
            const link = story.url ? `<a href='${esc(safe(story.url))}' target='_blank' rel='noopener'>${esc(story.title)}</a>` : `<button data-story='${story.id}'>${esc(story.title)}</button>`;
            const site = story.url ? `<span class='hn-site'>(${esc(domain(story.url))})</span>` : '';
            return `<div class='hn-story'><span class='hn-rank'>${index + 1}.</span><button class='hn-vote' title='upvote'>▲</button><div class='hn-story-main'><div class='hn-title'>${link}${site}</div><div class='hn-sub'>${story.score || 0} points by <span class='hn-user'>${esc(story.by || 'unknown')}</span> ${timeAgo(story.time)} <span class='hn-sep'>|</span> <button data-story='${story.id}' style='border:0;background:none;color:#828282;padding:0;font-size:11px'>${story.descendants || 0} comments</button></div></div></div>`;
        }
        async function loadFeed(next) {
            feed = next || feed;
            if (feed === 'submit') { app.notify.info('Hacker News', 'Submitting stories is not available in this build.'); return; }
            if (feed === 'comments') return loadCommentsPage();
            if (!NetworkStatus.isOnline()) return error(new Error('You are offline'));
            loading();
            const endpoint = feed === 'new' ? 'newstories' : feed === 'past' ? 'beststories' : feed === 'ask' ? 'askstories' : feed === 'show' ? 'showstories' : feed === 'jobs' ? 'jobstories' : 'topstories';
            try {
                const r = await fetch(`${API}/${endpoint}.json`); if (!r.ok) throw new Error('Hacker News returned HTTP ' + r.status);
                ids = await r.json(); visible = 30;
                const slice = ids.slice(0, visible);
                stories = (await Promise.all(slice.map(id => item(id).catch(() => null)))).filter(Boolean);
                renderFeed();
            } catch (e) { error(e); }
        }
        function renderFeed() {
            list.style.display = '';
            list.innerHTML = `<div class='hn-list'>${stories.map(storyRow).join('')}</div>${visible < ids.length ? `<button class='hn-more'>More</button>` : ''}<div class='hn-footer'><a href='https://news.ycombinator.com' target='_blank' rel='noopener'>Guidelines</a> | <a href='https://news.ycombinator.com/newsfaq.html' target='_blank' rel='noopener'>FAQ</a> | <a href='https://news.ycombinator.com/lists' target='_blank' rel='noopener'>Lists</a> | <a href='https://github.com/HackerNews/API' target='_blank' rel='noopener'>API</a><br>Consider applying for YC's upcoming batch.</div>`;
        }
        async function more() {
            visible += 30;
            const slice = ids.slice(0, visible);
            try { stories = (await Promise.all(slice.map(id => item(id).catch(() => null)))).filter(Boolean); renderFeed(); } catch (e) { error(e); }
        }
        function commentHTML(c, depth, kids) {
            return `<div class='hn-comment' data-comment='${c.id}'><div class='hn-comment-row'><button class='hn-collapse' data-collapse='${c.id}' title='collapse'>[−]</button><div class='hn-comment-body'><div class='hn-comment-meta'>${esc(c.by || 'unknown')} ${timeAgo(c.time)} <span class='hn-sep'>|</span> <button data-reply='${c.id}'>reply</button></div><div class='hn-comment-text'>${sanitize(c.text)}</div></div></div>${kids || ''}</div>`;
        }
        async function loadBranch(idsToLoad, depth) {
            if (!idsToLoad || !idsToLoad.length || depth > 4 || commentCount > 60) return '';
            const children = await Promise.all(idsToLoad.slice(0, 8).map(id => item(id).catch(() => null)));
            let html = '';
            for (const c of children) {
                if (!c || c.deleted || c.dead || commentCount > 60) continue;
                commentCount++;
                const kids = c.kids && c.kids.length && commentCount < 60 ? await loadBranch(c.kids, depth + 1) : '';
                html += commentHTML(c, depth, kids ? `<div class='hn-kids'>${kids}</div>` : '');
            }
            return html;
        }
        async function openStory(id) {
            if (!NetworkStatus.isOnline()) return error(new Error('You are offline'));
            loading();
            try {
                const s = await item(id); if (!s) throw new Error('Story not found.');
                commentCount = 0;
                const comments = await loadBranch(s.kids || [], 0);
                list.innerHTML = `<div class='hn-detail'><div class='hn-detail-title'>${s.url ? `<a href='${esc(safe(s.url))}' target='_blank' rel='noopener'>${esc(s.title)}</a>` : esc(s.title)}</div><div class='hn-detail-meta'>${s.score || 0} points by ${esc(s.by || 'unknown')} ${timeAgo(s.time)} | ${s.descendants || 0} comments</div>${s.text ? `<div class='hn-story-text'>${sanitize(s.text)}</div>` : ''}<div class='hn-comments-head'>${commentCount} comments shown${s.descendants > commentCount ? ` of ${s.descendants}` : ''}</div><div class='hn-comments'>${comments || `<div class='hn-loading'>No comments yet.</div>`}</div><div class='hn-footer'><button class='hn-more hn-back'>← back to ${esc(feed)}</button></div></div>`;
            } catch (e) { error(e); }
        }
        async function loadCommentsPage() {
            if (!NetworkStatus.isOnline()) return error(new Error('You are offline'));
            loading();
            try {
                const r = await fetch(`${ALGOLIA}/search_by_date?tags=comment&hitsPerPage=30`); if (!r.ok) throw new Error('Hacker News search returned HTTP ' + r.status);
                const data = await r.json();
                const rows = (data.hits || []).map(h => `<div class='hn-crow'><b>${esc(h.author || 'unknown')}</b> <span class='story'>on <a href='#' data-story='${esc(h.story_id)}'>${esc(h.story_title || h.title || 'a story')}</a> ${timeAgo(Math.floor(new Date(h.created_at).getTime() / 1000))}</span><div class='txt'>${esc((h.comment_text || '').replace(/<[^>]+>/g, ' ').slice(0, 260))}</div></div>`).join('');
                list.innerHTML = `<div class='hn-comments-page'>${rows || `<div class='hn-loading'>No comments found.</div>`}</div><div class='hn-footer'><button class='hn-more hn-back'>← back to top</button></div>`;
            } catch (e) { error(e); }
        }

        el.addEventListener('click', (e) => {
            const feedBtn = e.target.closest('[data-feed]'); if (feedBtn) { if (feedBtn.dataset.feed === 'submit') { app.notify.info('Hacker News', 'Submitting stories is not available in this build.'); return; } loadFeed(feedBtn.dataset.feed); return; }
            const story = e.target.closest('[data-story]'); if (story) { e.preventDefault(); openStory(story.dataset.story); return; }
            if (e.target.closest('.hn-more:not(.hn-back)')) { more(); return; }
            if (e.target.closest('.hn-back')) { loadFeed(feed === 'comments' ? 'top' : feed); return; }
            if (e.target.closest('.hn-login')) { app.notify.info('Hacker News', 'Login is not available in this build.'); return; }
            if (e.target.closest('.hn-vote')) { app.notify.info('Hacker News', 'Voting is not available in this build.'); return; }
            const collapse = e.target.closest('[data-collapse]'); if (collapse) { const wrap = collapse.closest('.hn-comment'); const kids = wrap && wrap.querySelector(':scope > .hn-kids'); if (kids) kids.classList.toggle('hidden'); collapse.textContent = kids && kids.classList.contains('hidden') ? '[+]' : '[−]'; return; }
            const reply = e.target.closest('[data-reply]'); if (reply) { app.notify.info('Hacker News', 'Replying is not available in this build.'); return; }
            if (e.target.closest('[data-fetch]')) { loadFeed(e.target.dataset.fetch); return; }
        });
        loadFeed('top');
        app.shell.activity.trackAppOpen('hackerNews');
    }
    return { launch };
})();

export default HackerNews;