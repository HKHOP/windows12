// Reddit — native desktop web client.
import { createApp } from '../../sdk/index.js';
import NetworkStatus from '../../modules/networkStatus.js';
import Users from '../../modules/users.js';

const Reddit = (() => {
    const COMMUNITIES = [
        { name: 'AskReddit', members: '54M', color: '#ff4500', desc: 'Ask and answer anything the world is curious about.' },
        { name: 'technology', members: '18M', color: '#0079d3', desc: 'The latest in hardware, software and the companies building them.' },
        { name: 'gaming', members: '42M', color: '#7b68ee', desc: 'News, screenshots and stories from every corner of gaming.' },
        { name: 'worldnews', members: '39M', color: '#e91e63', desc: 'Major stories from around the world, as they happen.' },
        { name: 'movies', members: '34M', color: '#00b894', desc: 'Trailers, reviews and everything happening on the big screen.' },
        { name: 'todayilearned', members: '37M', color: '#f39c12', desc: 'Fascinating facts you did not know you needed today.' },
        { name: 'pics', members: '31M', color: '#8e44ad', desc: 'Photographs worth stopping for, from every corner of the world.' },
        { name: 'science', members: '28M', color: '#16a085', desc: 'New research, discoveries and the people making them.' },
        { name: 'music', members: '29M', color: '#e74c3c', desc: 'New releases, live clips and the music everyone is talking about.' }
    ];
    const DEFAULT_SUBS = ['gaming', 'technology', 'AskReddit', 'worldnews', 'todayilearned'];
    const POPULAR = ['gaming', 'AskReddit', 'pics', 'worldnews', 'technology', 'todayilearned'];
    const MAX_SUBS = 10;
    const SORTS = ['hot', 'new', 'top', 'rising'];
    const TOP_RANGES = { day: { label: 'Today', days: 1 }, week: { label: 'This week', days: 7 }, month: { label: 'This month', days: 30 } };
    const PATHS = {
        search: 'M21 21l-4.35-4.35M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0z',
        up: 'M12 4l7 7h-4v9H9v-9H5l7-7z',
        down: 'M12 20l-7-7h4V4h6v9h4l-7 7z',
        comment: 'M21 12a8 8 0 0 1-8 8H6l-4 3V12a8 8 0 0 1 8-8h3a8 8 0 0 1 8 8z',
        share: 'M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v14',
        save: 'M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1z',
        dots: 'M5 12h.01M12 12h.01M19 12h.01',
        back: 'M19 12H5M12 19l-7-7 7-7',
        link: 'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7'
    };
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const icon = (name, cls = '') => `<svg class='rd-ico ${cls}' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'><path d='${PATHS[name] || ''}'/></svg>`;
    const fmt = (n) => { const v = Number(n) || 0; if (v >= 1000000) return (v / 1000000).toFixed(v >= 10000000 ? 0 : 1).replace('.0', '') + 'M'; if (v >= 1000) return (v / 1000).toFixed(v >= 10000 ? 0 : 1).replace('.0', '') + 'k'; return String(v); };
    const timeAgo = (utc) => {
        const s = Math.max(1, Math.floor(Date.now() / 1000 - (Number(utc) || 0)));
        if (s < 3600) return Math.floor(s / 60) + 'm';
        if (s < 86400) return Math.floor(s / 3600) + 'h';
        if (s < 2592000) return Math.floor(s / 86400) + 'd';
        if (s < 31536000) return Math.floor(s / 2592000) + 'mo';
        return Math.floor(s / 31536000) + 'y';
    };
    const safe = (u) => /^https?:\/\//i.test(String(u || '')) ? u : '';
    const CSS = `
    .rd { --bg:#0b1416; --surface:#0f1a1c; --surface2:#172528; --surface3:#1d2d31; --border:#223236; --border2:#30464c; --text:#d7dadc; --muted:#82959b; --orange:#ff4500; --blue:#24a0ed; height:100%; display:flex; flex-direction:column; overflow:hidden; background:var(--bg); color:var(--text); font:14px/1.45 -apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif; container-type:inline-size; }
    :root[data-theme='light'] .rd { --bg:#f6f8f9; --surface:#fff; --surface2:#f0f2f4; --surface3:#e8ebed; --border:#d6dadd; --border2:#c7ccd0; --text:#1a1a1b; --muted:#65717b; --blue:#0079d3; }
    .rd * { box-sizing:border-box; } .rd button, .rd input { font:inherit; } .rd button { color:inherit; }
    .rd-top { height:56px; flex:none; display:flex; align-items:center; gap:18px; padding:0 20px; background:var(--surface); border-bottom:1px solid var(--border); position:relative; z-index:5; }
    .rd-brand { display:flex; align-items:center; gap:9px; border:0; background:none; cursor:pointer; padding:0; color:var(--text); font-size:21px; font-weight:700; letter-spacing:-.7px; }
    .rd-logo { width:34px; height:34px; border-radius:50%; background:var(--orange); display:grid; place-items:center; flex:none; }
    .rd-logo svg { width:24px; height:24px; }
    .rd-search { flex:1; max-width:690px; margin:0 auto; height:40px; border-radius:20px; background:var(--surface2); border:1px solid transparent; display:flex; align-items:center; gap:9px; padding:0 13px; transition:border-color .15s,background .15s; }
    .rd-search:focus-within { border-color:var(--blue); background:var(--surface); }
    .rd-search .rd-ico { width:18px; height:18px; color:var(--muted); flex:none; }
    .rd-search input { border:0; outline:0; background:transparent; color:var(--text); flex:1; min-width:0; font-size:14px; } .rd-search input::placeholder { color:var(--muted); }
    .rd-kbd { border:1px solid var(--border2); color:var(--muted); border-radius:4px; padding:1px 6px; font-size:11px; }
    .rd-top-actions { display:flex; align-items:center; gap:10px; } .rd-ghost { border:1px solid var(--border2); background:transparent; border-radius:20px; padding:7px 13px; font-size:13px; font-weight:600; cursor:pointer; } .rd-ghost:hover { background:var(--surface2); }
    .rd-avatar { width:34px; height:34px; border-radius:50%; border:0; background:linear-gradient(135deg,#ff8a00,#ff4500); color:#fff; font-weight:700; cursor:pointer; }
    .rd-body { flex:1; min-height:0; display:flex; justify-content:center; overflow:hidden; }
    .rd-nav { width:248px; flex:none; padding:18px 12px; overflow:auto; border-right:1px solid transparent; }
    .rd-nav-links button { width:100%; display:flex; align-items:center; gap:11px; border:0; background:none; border-radius:8px; padding:9px 12px; text-align:left; cursor:pointer; color:var(--text); font-size:14px; } .rd-nav-links button:hover { background:var(--surface2); } .rd-nav-links button.on { background:var(--surface3); font-weight:600; }
    .rd-nav-links .rd-ico { width:19px; height:19px; color:var(--muted); } .rd-nav-links button.on .rd-ico { color:var(--orange); }
    .rd-nav-title { display:flex; align-items:center; justify-content:space-between; margin:22px 10px 8px; color:var(--muted); font-size:11px; font-weight:700; letter-spacing:.7px; text-transform:uppercase; } .rd-plus { border:0; background:none; color:var(--muted); font-size:19px; cursor:pointer; line-height:1; }
    .rd-community { width:100%; display:flex; align-items:center; gap:10px; border:0; background:none; border-radius:8px; padding:7px 10px; cursor:pointer; text-align:left; color:var(--text); } .rd-community:hover { background:var(--surface2); }
    .rd-community-row { display:flex; align-items:center; } .rd-community-row .rd-community { flex:1; min-width:0; } .rd-unsub { border:0; background:none; color:var(--muted); width:22px; height:22px; border-radius:50%; cursor:pointer; opacity:0; font-size:15px; line-height:1; flex:none; } .rd-community-row:hover .rd-unsub, .rd-unsub:focus { opacity:1; } .rd-unsub:hover { background:var(--surface3); color:var(--text); }
    .rd-side-empty { color:var(--muted); font-size:12px; line-height:1.5; padding:7px 10px; }
    .rd-add { display:flex; gap:5px; padding:0 8px 8px; } .rd-add[hidden] { display:none; } .rd-add input { flex:1; min-width:0; border:1px solid var(--border2); border-radius:6px; background:var(--surface); color:var(--text); padding:5px 7px; font-size:12px; outline:0; } .rd-add input:focus { border-color:var(--blue); } .rd-add button { border:0; border-radius:6px; background:var(--orange); color:#fff; padding:0 8px; font-size:11px; font-weight:700; cursor:pointer; } .rd-add button:disabled { opacity:.5; cursor:wait; }
    .rd-cicon { width:28px; height:28px; border-radius:50%; flex:none; display:grid; place-items:center; color:#fff; font-size:13px; font-weight:700; } .rd-cname { font-size:13px; font-weight:600; } .rd-cmeta { font-size:11px; color:var(--muted); }
    .rd-premium { margin:24px 8px 0; padding:14px; border:1px solid var(--border); border-radius:12px; background:linear-gradient(150deg,var(--surface2),var(--surface)); } .rd-premium h4 { margin:0 0 6px; font-size:14px; } .rd-premium p { margin:0 0 11px; font-size:12px; color:var(--muted); line-height:1.5; } .rd-premium button { width:100%; border:0; background:var(--orange); color:#fff; border-radius:16px; padding:7px 10px; font-weight:700; font-size:12px; cursor:pointer; }
    .rd-main { width:100%; max-width:756px; min-width:0; padding:18px 22px 60px; overflow:auto; }
    .rd-feed-head { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:12px; margin-bottom:14px; } .rd-feed-title { display:flex; align-items:center; gap:9px; font-size:19px; font-weight:700; min-width:0; } .rd-dot { width:12px; height:12px; border-radius:50%; background:var(--orange); flex:none; }
    .rd-mobile-nav { display:none; } .rd-mobile-nav button { border:1px solid var(--border); border-radius:18px; background:var(--surface); color:var(--muted); padding:6px 12px; font-size:12px; font-weight:600; white-space:nowrap; cursor:pointer; } .rd-mobile-nav button.on { border-color:var(--orange); color:var(--text); background:rgba(255,69,0,.12); }
    .rd-feed-controls { display:flex; align-items:center; justify-content:flex-end; gap:8px; flex-wrap:wrap; } .rd-members { font-size:11px; font-weight:500; color:var(--muted); white-space:nowrap; }
    .rd-join { border:1px solid var(--orange); border-radius:18px; background:var(--orange); color:#fff; padding:6px 15px; font-size:12px; font-weight:700; cursor:pointer; white-space:nowrap; } .rd-join:hover { filter:brightness(1.08); } .rd-join.joined { border-color:var(--border2); background:transparent; color:var(--text); } .rd-join.joined:hover { background:var(--surface2); }
    .rd-range { border:1px solid var(--border); border-radius:16px; background:var(--surface); color:var(--text); padding:6px 8px; font-size:12px; font-weight:600; cursor:pointer; outline:0; }
    .rd-sort { display:flex; gap:2px; padding:3px; border:1px solid var(--border); border-radius:20px; background:var(--surface); } .rd-sort button { border:0; background:none; border-radius:16px; padding:5px 12px; font-size:12px; font-weight:600; color:var(--muted); cursor:pointer; } .rd-sort button.on { background:var(--surface3); color:var(--text); }
    .rd-compose { display:flex; align-items:center; gap:10px; padding:10px 12px; border:1px solid var(--border); border-radius:12px; background:var(--surface); margin-bottom:14px; } .rd-compose .rd-avatar { width:30px; height:30px; font-size:12px; } .rd-compose input { flex:1; border:0; outline:0; background:transparent; color:var(--text); font-size:13px; } .rd-compose button { border:0; border-radius:16px; background:var(--orange); color:#fff; padding:6px 14px; font-weight:700; font-size:12px; cursor:pointer; opacity:.55; } .rd-compose input:not(:placeholder-shown) + button { opacity:1; }
    .rd-status { display:flex; align-items:center; justify-content:space-between; gap:10px; color:var(--muted); font-size:12px; padding:0 2px 9px; min-height:22px; } .rd-retry { border:0; background:none; color:var(--blue); cursor:pointer; font-weight:600; font-size:12px; }
    .rd-feed { display:flex; flex-direction:column; gap:10px; }
    .rd-post { display:flex; gap:12px; padding:12px 12px 10px; background:var(--surface); border:1px solid var(--border); border-radius:12px; transition:border-color .15s,background .15s; } .rd-post:hover { border-color:var(--border2); }
    .rd-votes { width:38px; flex:none; display:flex; flex-direction:column; align-items:center; gap:2px; color:var(--muted); } .rd-votes button { border:0; background:var(--surface2); border-radius:50%; width:30px; height:30px; display:grid; place-items:center; cursor:pointer; color:var(--muted); padding:0; } .rd-votes button:hover { background:var(--surface3); color:var(--orange); } .rd-votes button.on { color:var(--orange); background:rgba(255,69,0,.14); } .rd-votes .rd-ico { width:18px; height:18px; } .rd-score { font-size:12px; font-weight:700; color:var(--text); padding:2px 0; }
    .rd-post-main { flex:1; min-width:0; } .rd-meta { display:flex; align-items:center; flex-wrap:wrap; gap:6px; color:var(--muted); font-size:12px; } .rd-sub { color:var(--text); font-weight:700; } .rd-title { margin:5px 0 7px; font-size:18px; line-height:1.3; font-weight:700; letter-spacing:-.2px; cursor:pointer; } .rd-title:hover { color:var(--orange); }
    .rd-flair { display:inline-block; border-radius:4px; background:var(--surface3); color:var(--text); font-size:11px; padding:2px 7px; margin-bottom:8px; } .rd-text { color:var(--muted); font-size:13px; line-height:1.55; margin:4px 0 9px; white-space:pre-wrap; }
    .rd-media { border-radius:10px; overflow:hidden; border:1px solid var(--border); background:var(--surface2); margin:4px 0 9px; } .rd-media img { display:block; width:100%; max-height:480px; object-fit:contain; background:#000; }
    .rd-actions { display:flex; align-items:center; flex-wrap:wrap; gap:3px; color:var(--muted); font-size:12px; font-weight:600; } .rd-actions button, .rd-actions a { display:flex; align-items:center; gap:5px; border:0; background:none; color:var(--muted); padding:5px 8px; border-radius:6px; cursor:pointer; text-decoration:none; font-size:12px; font-weight:600; } .rd-actions button:hover, .rd-actions a:hover { background:var(--surface2); color:var(--text); } .rd-actions .rd-ico { width:16px; height:16px; }
    .rd-right { width:312px; flex:none; padding:18px 18px 40px 8px; overflow:auto; } .rd-card { border:1px solid var(--border); border-radius:12px; background:var(--surface); padding:14px; margin-bottom:12px; } .rd-card h3 { margin:0 0 10px; font-size:13px; } .rd-right .rd-community { padding:6px 4px; } .rd-about p { font-size:12px; line-height:1.55; color:var(--muted); margin:0 0 11px; } .rd-about a { color:var(--blue); text-decoration:none; font-size:12px; }
    .rd-loading { display:flex; flex-direction:column; gap:10px; } .rd-skel { height:120px; border-radius:12px; background:linear-gradient(90deg,var(--surface) 25%,var(--surface2) 37%,var(--surface) 63%); background-size:400% 100%; animation:rd-shimmer 1.3s infinite; } @keyframes rd-shimmer { 0%{background-position:100% 0} 100%{background-position:0 0} }
    .rd-empty { padding:40px 20px; text-align:center; color:var(--muted); border:1px dashed var(--border2); border-radius:12px; } .rd-empty strong { display:block; color:var(--text); margin-bottom:5px; }
    .rd-empty-actions { margin-top:14px; } .rd-empty-actions button { border:0; border-radius:18px; background:var(--orange); color:#fff; padding:8px 18px; font-size:12px; font-weight:700; cursor:pointer; }
    .rd-explore-intro { margin:4px 2px 16px; } .rd-explore-intro h1 { font-size:24px; letter-spacing:-.4px; margin:0 0 5px; } .rd-explore-intro p { color:var(--muted); font-size:13px; margin:0; }
    .rd-explore-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10px; } .rd-explore-card { display:flex; flex-direction:column; gap:10px; padding:14px; border:1px solid var(--border); border-radius:12px; background:var(--surface); } .rd-explore-top { display:flex; align-items:center; gap:9px; min-width:0; } .rd-explore-top div { min-width:0; } .rd-explore-top b { display:block; font-size:13px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; } .rd-explore-top div span { font-size:11px; color:var(--muted); } .rd-explore-card p { flex:1; margin:0; color:var(--muted); font-size:12px; line-height:1.5; } .rd-explore-actions { display:flex; align-items:center; gap:7px; } .rd-explore-actions .rd-join { padding:5px 12px; } .rd-view { border:1px solid var(--border2); border-radius:16px; background:transparent; color:var(--text); padding:5px 12px; font-size:12px; font-weight:600; cursor:pointer; } .rd-view:hover { background:var(--surface2); }
    .rd-sub { border:0; background:none; padding:0; font:inherit; font-size:12px; color:var(--text); font-weight:700; cursor:pointer; } .rd-sub:hover { text-decoration:underline; }
    .rd-more { align-self:center; margin:6px 0 10px; border:1px solid var(--border2); background:var(--surface); color:var(--text); border-radius:18px; padding:8px 20px; font-weight:700; font-size:12px; cursor:pointer; } .rd-more:hover { background:var(--surface2); }
    .rd-back { display:inline-flex; align-items:center; gap:7px; border:1px solid var(--border); background:var(--surface); color:var(--text); border-radius:18px; padding:7px 14px; font-weight:600; font-size:12px; cursor:pointer; margin-bottom:12px; } .rd-back .rd-ico { width:16px; height:16px; }
    .rd-detail { background:var(--surface); border:1px solid var(--border); border-radius:12px; padding:16px; margin-bottom:12px; } .rd-detail h1 { font-size:22px; line-height:1.25; margin:0 0 9px; } .rd-detail .rd-meta { margin-bottom:12px; } .rd-detail-body { font-size:14px; line-height:1.65; white-space:pre-wrap; margin:12px 0; } .rd-detail-media img { max-width:100%; max-height:500px; border-radius:10px; display:block; }
    .rd-comments { display:flex; flex-direction:column; gap:9px; } .rd-comment { border-left:2px solid var(--border); padding:7px 0 2px 12px; margin-left:calc(var(--depth) * 14px); } .rd-comment-head { display:flex; align-items:center; gap:6px; font-size:11px; color:var(--muted); margin-bottom:4px; } .rd-comment-head b { color:var(--text); font-size:12px; } .rd-comment-body { font-size:13px; line-height:1.55; white-space:pre-wrap; overflow-wrap:anywhere; } .rd-comment-actions { display:flex; gap:12px; color:var(--muted); font-size:11px; margin-top:5px; }
    @container (max-width: 1060px) { .rd-right { display:none; } .rd-main { max-width:820px; } }
    @container (max-width: 760px) { .rd-nav { display:none; } .rd-mobile-nav { display:flex; gap:6px; overflow-x:auto; padding-bottom:10px; scrollbar-width:none; } .rd-mobile-nav::-webkit-scrollbar { display:none; } .rd-main { padding:14px 12px 50px; } .rd-top { gap:10px; padding:0 12px; } .rd-brand span { display:none; } .rd-ghost { display:none; } .rd-title { font-size:16px; } .rd-search .rd-kbd { display:none; } }
    @container (max-width: 620px) { .rd-feed-head { align-items:flex-start; flex-wrap:wrap; } .rd-feed-controls { width:100%; justify-content:space-between; } .rd-sort button { padding:5px 9px; } .rd-explore-grid { grid-template-columns:1fr; } }
    @container (max-width: 480px) { .rd-top-actions { display:none; } .rd-compose { display:none; } .rd-post { gap:8px; padding:10px; } .rd-votes { width:32px; } .rd-votes button { width:26px; height:26px; } .rd-post .rd-media img { max-height:280px; } .rd-members { display:none; } }
    `;
    function launch() {
        const app = createApp({ id: 'reddit', name: 'Reddit' });
        const account = (Users.getCurrent && Users.getCurrent()) || {};
        const accountName = String(account.name || 'User');
        const accountHandle = accountName.toLowerCase().replace(/[^a-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'user';
        const userInitial = accountName.trim().charAt(0).toUpperCase() || 'U';
        const win = app.window.create({
            title: 'Reddit', icon: app.icon(), width: 1120, height: 740, minWidth: 560, minHeight: 420,
            content: `<div class='rd'>
                <style>${CSS}</style>
                <header class='rd-top'>
                    <button class='rd-brand' title='Reddit home'><span class='rd-logo'><svg viewBox='0 0 24 24' fill='#fff'><circle cx='7' cy='13' r='2.1'/><circle cx='17' cy='13' r='2.1'/><path d='M6 10c1.5-1.3 3.2-2 5-2.1l.7-3 3.1.7' fill='none' stroke='#fff' stroke-width='1.7' stroke-linecap='round'/><path d='M7 17c1.4 1.3 3.1 2 5 2s3.6-.7 5-2' fill='none' stroke='#fff' stroke-width='1.7' stroke-linecap='round'/><circle cx='18.7' cy='9.7' r='1.1'/><circle cx='5.3' cy='9.7' r='1.1'/></svg></span><span>reddit</span></button>
                    <div class='rd-search'>${icon('search')}<input class='rd-q' placeholder='Search communities' aria-label='Search communities'><span class='rd-kbd'>/</span></div>
                    <div class='rd-top-actions'><button class='rd-ghost'>Get App</button><button class='rd-avatar' title='u/${esc(accountHandle)}'>${esc(userInitial)}</button></div>
                </header>
                <div class='rd-body'>
                    <aside class='rd-nav'>
                        <nav class='rd-nav-links'>
                            <button class='on' data-nav='home'>${icon('up')}<span>Home</span></button>
                            <button data-nav='popular'>${icon('link')}<span>Popular</span></button>
                            <button data-nav='explore'>${icon('search')}<span>Explore</span></button>
                            <button data-nav='all'>${icon('comment')}<span>All</span></button>
                        </nav>
                        <div class='rd-nav-title'><span>Your communities</span><button class='rd-plus' title='Add community' aria-label='Add community'>+</button></div>
                        <div class='rd-add' hidden><input class='rd-add-input' maxlength='21' placeholder='Community name' aria-label='Community name'><button class='rd-add-go'>Add</button></div>
                        <div class='rd-communities'></div>
                        <div class='rd-premium'><h4>Reddit Premium</h4><p>The best Reddit experience, with monthly Coins.</p><button>Try Now</button></div>
                    </aside>
                    <main class='rd-main'>
                        <div class='rd-mobile-nav'></div>
                        <div class='rd-feed-head'><div class='rd-feed-title'><span class='rd-dot'></span><span class='rd-current'>Home</span><span class='rd-members'></span><button class='rd-join' hidden>Join</button></div><div class='rd-feed-controls'><div class='rd-sort'>${SORTS.map(s => `<button data-sort='${s}' class='${s === 'hot' ? 'on' : ''}'>${s[0].toUpperCase() + s.slice(1)}</button>`).join('')}</div><select class='rd-range' aria-label='Top posts time range' hidden><option value='day'>Today</option><option value='week'>This week</option><option value='month'>This month</option></select></div></div>
                        <div class='rd-compose'><div class='rd-avatar'>${esc(userInitial)}</div><input class='rd-compose-input' placeholder='Create Post'><button class='rd-compose-btn'>Post</button></div>
                        <div class='rd-status'></div>
                        <div class='rd-feed'></div>
                    </main>
                    <aside class='rd-right'>
                        <div class='rd-card'><h3>Popular communities</h3><div class='rd-trending'></div></div>
                        <div class='rd-card rd-about'><h3>About Reddit</h3><p>Reddit is home to thousands of communities, endless conversation, and authentic human connection.</p><a href='https://www.reddit.com' target='_blank' rel='noopener'>Reddit.com ↗</a></div>
                    </aside>
                </div>
            </div>`
        });
        const el = win.element;
        const feed = el.querySelector('.rd-feed');
        const status = el.querySelector('.rd-status');
        const current = el.querySelector('.rd-current');
        const members = el.querySelector('.rd-members');
        const join = el.querySelector('.rd-join');
        const sortBar = el.querySelector('.rd-sort');
        const rangeBar = el.querySelector('.rd-range');
        const addWrap = el.querySelector('.rd-add');
        const addInput = el.querySelector('.rd-add-input');
        const input = el.querySelector('.rd-q');
        const posts = new Map();
        const saved = new Set(readJson(app, 'saved.json', []));
        const votes = readJson(app, 'votes.json', {});
        const storedSubs = readJson(app, 'subscriptions.json', null);
        let subscriptions = Array.isArray(storedSubs) ? [...new Set(storedSubs.map(canonicalSub).filter(validSub))].slice(0, MAX_SUBS) : DEFAULT_SUBS.slice();
        if (!Array.isArray(storedSubs)) persist('subscriptions.json', subscriptions);
        let currentSub = 'home';
        let currentSort = 'hot';
        let currentTopRange = 'day';
        let currentItems = [];
        let view = 'feed';
        let loadSeq = 0;

        function readJson(application, name, fallback) {
            try { const raw = application.files.read(name); return raw ? JSON.parse(raw) : fallback; } catch { return fallback; }
        }
        function persist(name, value) { try { app.files.write(name, JSON.stringify(value)); } catch { /* storage unavailable */ } }
        function cleanSub(name) { return String(name || '').trim().replace(/^\/?r\//i, '').replace(/\s+/g, ''); }
        function validSub(name) { return /^[A-Za-z0-9_]{2,21}$/.test(name); }
        function canonicalSub(name) { const clean = cleanSub(name); const known = COMMUNITIES.find(c => c.name.toLowerCase() === clean.toLowerCase()); return known ? known.name : clean; }
        function isSubscribed(name) { const clean = cleanSub(name).toLowerCase(); return subscriptions.some(s => cleanSub(s).toLowerCase() === clean); }
        function communityInfo(name) { const clean = cleanSub(name).toLowerCase(); return COMMUNITIES.find(c => c.name.toLowerCase() === clean) || null; }
        function updateHeader() {
            const labels = { home: 'Home', popular: 'Popular', all: 'All', explore: 'Explore' };
            const info = communityInfo(currentSub);
            const isCommunity = !labels[currentSub];
            current.textContent = isCommunity ? `r/${currentSub}` : labels[currentSub];
            members.hidden = !info;
            members.textContent = info ? `${info.members} members` : '';
            join.hidden = !isCommunity;
            if (isCommunity) {
                const joined = isSubscribed(currentSub);
                join.textContent = joined ? 'Joined' : 'Join';
                join.classList.toggle('joined', joined);
                join.dataset.subToggle = currentSub;
                join.title = joined ? `Leave r/${currentSub}` : `Join r/${currentSub}`;
            } else {
                join.removeAttribute('data-sub-toggle');
            }
            sortBar.style.display = currentSub === 'explore' ? 'none' : 'flex';
            rangeBar.hidden = currentSort !== 'top' || currentSub === 'explore';
            el.querySelectorAll('[data-nav]').forEach(b => b.classList.toggle('on', b.dataset.nav === currentSub));
            el.querySelectorAll('.rd-mobile-nav [data-community]').forEach(b => b.classList.toggle('on', cleanSub(b.dataset.community).toLowerCase() === cleanSub(currentSub).toLowerCase()));
        }
        function toggleSubscription(name, forceJoin = false, refresh = true) {
            const clean = cleanSub(name);
            if (!validSub(clean)) { app.notify.info('Reddit', 'Community names use 2–21 letters, numbers or underscores.'); return false; }
            const display = canonicalSub(clean);
            const index = subscriptions.findIndex(s => cleanSub(s).toLowerCase() === display.toLowerCase());
            const joining = forceJoin || index < 0;
            if (joining && index >= 0) return true;
            if (joining && subscriptions.length >= MAX_SUBS) { app.notify.info('Reddit', `You can follow up to ${MAX_SUBS} communities.`); return false; }
            if (joining) subscriptions.push(display); else if (index >= 0) subscriptions.splice(index, 1); else return false;
            persist('subscriptions.json', subscriptions);
            renderCommunities();
            updateHeader();
            if (refresh && view === 'explore') renderExplore();
            else if (refresh && currentSub === 'home' && view === 'feed') load('home');
            app.notify.info('Reddit', joining ? `Joined r/${display}.` : `Left r/${display}.`);
            return true;
        }
        function setStatus(text, retry = false) { status.innerHTML = `<span>${esc(text)}</span>${retry ? `<button class='rd-retry'>Try again</button>` : ''}`; }
        function setLoading() { feed.innerHTML = `<div class='rd-loading'>${'<div class="rd-skel"></div>'.repeat(4)}</div>`; }
        function communityColor(name) { const known = COMMUNITIES.find(c => c.name.toLowerCase() === String(name).toLowerCase()); if (known) return known.color; let h = 0; for (const ch of String(name)) h = (h * 31 + ch.charCodeAt(0)) % 360; return `hsl(${h},55%,48%)`; }
        function postImage(d) {
            const preview = d.preview && d.preview.images && d.preview.images[0];
            const src = preview && preview.resolutions && preview.resolutions.length ? preview.resolutions[Math.min(2, preview.resolutions.length - 1)].url : (preview && preview.source && preview.source.url) || d.thumbnail;
            return safe(String(src || '').replace(/&amp;/g, '&'));
        }
        function voteOf(id) { return Number(votes[id]) || 0; }
        function score(d) { return Math.max(0, (Number(d.score) || 0) + voteOf(d.id)); }
        function isSaved(id) { return saved.has(id); }
        function renderCommunities() {
            const box = el.querySelector('.rd-communities');
            if (!subscriptions.length) { box.innerHTML = `<div class='rd-side-empty'>No communities yet. Join a few to build your home feed.</div>`; }
            else box.innerHTML = subscriptions.map(name => {
                const c = communityInfo(name) || { name, members: '', color: communityColor(name) };
                return `<div class='rd-community-row'><button class='rd-community' data-community='${esc(c.name)}'><span class='rd-cicon' style='background:${c.color}'>${esc(c.name[0])}</span><span><span class='rd-cname'>r/${esc(c.name)}</span>${c.members ? `<br><span class='rd-cmeta'>${esc(c.members)} members</span>` : ''}</span></button><button class='rd-unsub' data-unsub='${esc(c.name)}' title='Leave r/${esc(c.name)}' aria-label='Leave r/${esc(c.name)}'>×</button></div>`;
            }).join('');
            el.querySelector('.rd-trending').innerHTML = POPULAR.slice(0, 5).map((name, i) => { const c = communityInfo(name) || { name }; return `<button class='rd-community' data-community='${esc(c.name)}'><span class='rd-cmeta'>${i + 1}</span><span class='rd-cname'>r/${esc(c.name)}</span></button>`; }).join('');
            const fixed = [['home', 'Home'], ['popular', 'Popular'], ['explore', 'Explore'], ['all', 'All']];
            el.querySelector('.rd-mobile-nav').innerHTML = fixed.map(([key, label]) => `<button data-nav='${key}'>${label}</button>`).join('') + subscriptions.map(name => `<button data-community='${esc(name)}'>r/${esc(name)}</button>`).join('');
        }
        function renderExplore() {
            view = 'explore'; currentItems = []; posts.clear();
            feed.innerHTML = `<div class='rd-explore-intro'><h1>Explore communities</h1><p>Find your people. Join a few and their best posts will show up in Home.</p></div><div class='rd-explore-grid'>${COMMUNITIES.map(c => { const joined = isSubscribed(c.name); return `<div class='rd-explore-card'><div class='rd-explore-top'><span class='rd-cicon' style='background:${c.color}'>${esc(c.name[0])}</span><div><b>r/${esc(c.name)}</b><span>${esc(c.members)} members</span></div></div><p>${esc(c.desc)}</p><div class='rd-explore-actions'><button class='rd-join ${joined ? 'joined' : ''}' data-sub-toggle='${esc(c.name)}'>${joined ? 'Joined' : 'Join'}</button><button class='rd-view' data-community='${esc(c.name)}'>View</button></div></div>`; }).join('')}</div>`;
            setStatus(`${subscriptions.length} joined • ${COMMUNITIES.length} communities to explore`);
            updateHeader();
            el.querySelector('.rd-main').scrollTop = 0;
        }
        function renderHomeEmpty() {
            view = 'feed'; currentItems = []; posts.clear();
            feed.innerHTML = `<div class='rd-empty'><strong>Your home feed is empty</strong>Join a few communities and their posts will appear here.<div class='rd-empty-actions'><button data-nav='explore'>Explore communities</button></div></div>`;
            setStatus('Join communities to build your feed.');
        }
        function renderFeed() {
            if (!currentItems.length) { feed.innerHTML = `<div class='rd-empty'><strong>No posts here yet</strong>Try another community or sort.</div>`; return; }
            feed.innerHTML = currentItems.map(renderPost).join('');
        }
        function renderPost(p) {
            const d = p.data;
            posts.set(d.id, p);
            const v = voteOf(d.id);
            const img = postImage(d);
            const text = d.selftext ? esc(d.selftext.slice(0, 300)) + (d.selftext.length > 300 ? '…' : '') : '';
            return `<article class='rd-post' data-id='${esc(d.id)}'>
                <div class='rd-votes'><button data-vote='1' class='${v === 1 ? 'on' : ''}' title='Upvote' aria-label='Upvote'>${icon('up')}</button><span class='rd-score'>${fmt(score(d))}</span><button data-vote='-1' class='${v === -1 ? 'on' : ''}' title='Downvote' aria-label='Downvote'>${icon('down')}</button></div>
                <div class='rd-post-main'>
                    <div class='rd-meta'><span class='rd-cicon' style='width:20px;height:20px;font-size:10px;background:${communityColor(d.subreddit)}'>${esc((d.subreddit || '?')[0])}</span><button class='rd-sub' data-community='${esc(d.subreddit)}'>r/${esc(d.subreddit)}</button><span>•</span><span>Posted by u/${esc(d.author)}</span><span>${timeAgo(d.created_utc)}</span></div>
                    <h2 class='rd-title'>${esc(d.title)}</h2>
                    ${d.link_flair_text ? `<span class='rd-flair'>${esc(d.link_flair_text)}</span>` : ''}
                    ${text ? `<div class='rd-text'>${text}</div>` : ''}
                    ${img ? `<div class='rd-media'><img loading='lazy' src='${esc(img)}' alt=''></div>` : ''}
                    <div class='rd-actions'>
                        <button data-action='comments'>${icon('comment')} ${fmt(d.num_comments)} Comments</button>
                        <button data-action='share'>${icon('share')} Share</button>
                        <button data-action='save'>${icon('save')} ${isSaved(d.id) ? 'Saved' : 'Save'}</button>
                        <a href='https://www.reddit.com${esc(d.permalink)}' target='_blank' rel='noopener'>Open ↗</a>
                    </div>
                </div>
            </article>`;
        }
        const API = 'https://arctic-shift.photon-reddit.com/api';
        function topAfter() {
            const range = TOP_RANGES[currentTopRange] || TOP_RANGES.day;
            return new Date(Date.now() - range.days * 86400000).toISOString().slice(0, 10);
        }
        async function fetchPosts(sub, limit = 100, useRange = true) {
            const params = new URLSearchParams({ subreddit: sub, limit: String(limit), sort: 'desc' });
            if (currentSort === 'top' && useRange) params.set('after', topAfter());
            const r = await fetch(`${API}/posts/search?${params}`);
            if (!r.ok) throw new Error('HTTP ' + r.status);
            const data = await r.json();
            return (data.data || []).filter(d => d && d.id && d.title && d.removed_by_category == null && !String(d.title).includes('Removed by moderator') && d.selftext !== '[removed]' && d.author !== '[deleted]');
        }
        function rankPosts(items) {
            const now = Date.now() / 1000;
            const aggregate = currentSub === 'home' || currentSub === 'popular' || currentSub === 'all';
            const ranked = items.map(d => {
                const age = Math.max(1, now - Number(d.created_utc || 0)) / 3600;
                const points = score(d), comments = Number(d.num_comments) || 0;
                let weight;
                if (currentSort === 'new') weight = Number(d.created_utc || 0);
                else if (currentSort === 'top') weight = points;
                else if (currentSort === 'rising') weight = (points + comments * 2) / Math.pow(age + 2, 1.5);
                else {
                    const sign = points > 0 ? 1 : 0;
                    weight = Math.log10(Math.max(points, 1)) + sign * Number(d.created_utc || 0) / 45000;
                }
                return { d, weight, points, pinned: !aggregate && d.stickied ? 1 : 0 };
            });
            ranked.sort((a, b) => b.pinned - a.pinned || b.weight - a.weight || b.points - a.points);
            return ranked.map(x => ({ data: x.d }));
        }
        async function load(sub = currentSub) {
            const seq = ++loadSeq;
            currentSub = sub;
            currentItems = []; view = 'feed'; posts.clear();
            updateHeader();
            if (sub === 'explore') { renderExplore(); return; }
            if (!NetworkStatus.isOnline()) { NetworkStatus.showError('Reddit'); setStatus('You are offline. Reconnect to browse Reddit.', true); feed.innerHTML = ''; return; }
            if (sub === 'home' && !subscriptions.length) { renderHomeEmpty(); return; }
            setLoading();
            setStatus('Loading posts…');
            try {
                const aggregate = sub === 'all' || sub === 'popular';
                const subs = sub === 'home' ? subscriptions : aggregate ? POPULAR : [sub];
                const limit = sub === 'home' ? 60 : aggregate ? 40 : 100;
                const batches = await Promise.all(subs.map(s => fetchPosts(s, limit).catch(() => [])));
                if (seq !== loadSeq) return;
                const seen = new Set();
                const merged = [];
                for (const batch of batches) for (const post of batch) { if (!seen.has(post.id)) { seen.add(post.id); merged.push(post); } }
                currentItems = rankPosts(merged).slice(0, 80);
                if (!currentItems.length) throw new Error('No posts are available right now.');
                const label = sub === 'home' ? 'Home' : sub === 'popular' ? 'Popular' : sub === 'all' ? 'All' : `r/${sub}`;
                const range = currentSort === 'top' ? ` • ${TOP_RANGES[currentTopRange].label.toLowerCase()}` : '';
                setStatus(`${label} • ${currentItems.length} posts • ${currentSort}${range}`);
                renderFeed();
                el.querySelector('.rd-main').scrollTop = 0;
            } catch (e) {
                if (seq !== loadSeq) return;
                setStatus('Could not load Reddit. ' + (e && e.message ? e.message : ''), true);
                feed.innerHTML = `<div class='rd-empty'><strong>Nothing to show</strong>Check your connection and try again.</div>`;
            }
        }
        async function openPost(p) {
            const seq = ++loadSeq;
            const d = p.data;
            if (!NetworkStatus.isOnline()) { NetworkStatus.showError('Reddit'); return; }
            view = 'post';
            setStatus(d.title);
            feed.innerHTML = `<div class='rd-loading'>${'<div class="rd-skel"></div>'.repeat(3)}</div>`;
            let comments = [];
            try {
                const r = await fetch(`${API}/comments/search?link_id=t3_${encodeURIComponent(d.id)}&limit=100&sort=desc`);
                if (r.ok) {
                    const data = await r.json();
                    comments = (data.data || []).filter(c => c && c.body && c.body !== '[removed]' && c.body !== '[deleted]' && c.author !== '[deleted]')
                        .sort((a, b) => Number(a.created_utc || 0) - Number(b.created_utc || 0));
                }
            } catch { /* the post is still readable without its comments */ }
            if (seq !== loadSeq) return;
            feed.innerHTML = `<button class='rd-back'>${icon('back')} Back to feed</button>
                <div class='rd-detail'><div class='rd-meta'><span class='rd-cicon' style='width:20px;height:20px;font-size:10px;background:${communityColor(d.subreddit)}'>${esc((d.subreddit || '?')[0])}</span><button class='rd-sub' data-community='${esc(d.subreddit)}'>r/${esc(d.subreddit)}</button><span>•</span><span>Posted by u/${esc(d.author)}</span><span>${timeAgo(d.created_utc)}</span></div>
                <h1>${esc(d.title)}</h1>${d.link_flair_text ? `<span class='rd-flair'>${esc(d.link_flair_text)}</span>` : ''}
                ${d.selftext ? `<div class='rd-detail-body'>${esc(d.selftext)}</div>` : ''}
                ${postImage(d) ? `<div class='rd-detail-media'><img loading='lazy' src='${esc(postImage(d))}' alt=''></div>` : ''}
                <div class='rd-actions' style='margin-top:12px'><span>${fmt(score(d))} points</span><span>${fmt(d.num_comments)} comments</span><a href='https://www.reddit.com${esc(d.permalink)}' target='_blank' rel='noopener'>Open on Reddit ↗</a></div></div>
                <div class='rd-comments'>${comments.length ? comments.map(c => renderComment({ data: c }, Math.min(4, Number(c.depth) || 0))).join('') : `<div class='rd-empty'><strong>No comments yet</strong>Be the first to join the conversation.</div>`}</div>`;
            const back = feed.querySelector('.rd-back');
            back.addEventListener('click', () => { view = 'feed'; renderFeed(); const label = currentSub === 'home' ? 'Home' : currentSub === 'popular' ? 'Popular' : currentSub === 'all' ? 'All' : `r/${currentSub}`; setStatus(`${label} • ${currentItems.length} posts • ${currentSort}`); });
        }
        function renderComment(c, depth) {
            const d = c.data || {};
            if (!d.body || depth > 5) return '';
            const replies = (d.replies && d.replies.data && d.replies.data.children) || [];
            return `<div class='rd-comment' style='--depth:${depth}'><div class='rd-comment-head'><b>u/${esc(d.author || 'deleted')}</b><span>•</span><span>${timeAgo(d.created_utc)}</span><span>•</span><span>${fmt(d.score)} points</span></div><div class='rd-comment-body'>${esc(d.body)}</div><div class='rd-comment-actions'><span>Reply</span><span>Share</span></div>${replies.filter(x => x.kind === 't1').slice(0, 8).map(x => renderComment(x, depth + 1)).join('')}</div>`;
        }
        function toggleSave(d) {
            if (saved.has(d.id)) saved.delete(d.id); else saved.add(d.id);
            persist('saved.json', [...saved]);
            const card = feed.querySelector(`.rd-post[data-id='${String(d.id).replace(/'/g, '')}']`);
            if (card) { const b = card.querySelector('[data-action=save]'); if (b) b.innerHTML = `${icon('save')} ${isSaved(d.id) ? 'Saved' : 'Save'}`; }
            app.notify.info('Reddit', isSaved(d.id) ? 'Post saved.' : 'Post removed from saved.');
        }
        function castVote(d, value) {
            const next = voteOf(d.id) === value ? 0 : value;
            if (next) votes[d.id] = next; else delete votes[d.id];
            persist('votes.json', votes);
            const card = feed.querySelector(`.rd-post[data-id='${String(d.id).replace(/'/g, '')}']`);
            if (card) { card.querySelectorAll('[data-vote]').forEach(b => b.classList.toggle('on', Number(b.dataset.vote) === next)); card.querySelector('.rd-score').textContent = fmt(score(d)); }
        }
        el.addEventListener('click', (e) => {
            const unsub = e.target.closest('[data-unsub]');
            if (unsub) { toggleSubscription(unsub.dataset.unsub); return; }
            const toggle = e.target.closest('[data-sub-toggle]');
            if (toggle) { toggleSubscription(toggle.dataset.subToggle); return; }
            const community = e.target.closest('[data-community]');
            if (community) { load(canonicalSub(community.dataset.community)); return; }
            const nav = e.target.closest('[data-nav]');
            if (nav) { load(nav.dataset.nav); return; }
            const sort = e.target.closest('[data-sort]');
            if (sort) { currentSort = sort.dataset.sort; el.querySelectorAll('[data-sort]').forEach(b => b.classList.toggle('on', b === sort)); rangeBar.hidden = currentSort !== 'top'; load(currentSub); return; }
            if (e.target.closest('.rd-retry')) { if (view === 'feed') load(currentSub); return; }
            if (e.target.closest('.rd-brand')) { load('home'); return; }
            const postEl = e.target.closest('.rd-post');
            if (!postEl) return;
            const p = posts.get(postEl.dataset.id);
            if (!p) return;
            const vote = e.target.closest('[data-vote]');
            if (vote) { castVote(p.data, Number(vote.dataset.vote)); return; }
            const action = e.target.closest('[data-action]');
            if (action) {
                const d = p.data;
                if (action.dataset.action === 'save') toggleSave(d);
                else if (action.dataset.action === 'comments') openPost(p);
                else if (action.dataset.action === 'share') {
                    const url = `https://www.reddit.com${d.permalink}`;
                    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(() => app.notify.info('Reddit', 'Link copied to clipboard.')).catch(() => app.notify.info('Reddit link', url));
                    else app.notify.info('Reddit link', url);
                }
                return;
            }
            openPost(p);
        });
        el.querySelector('.rd-q').addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                const value = cleanSub(input.value);
                if (!validSub(value)) { app.notify.info('Reddit', 'Enter a community name, like gaming or technology.'); return; }
                load(canonicalSub(value));
            }
        });
        rangeBar.addEventListener('change', () => { currentTopRange = rangeBar.value; if (currentSort === 'top') load(currentSub); });
        const addCommunity = async () => {
            if (el.querySelector('.rd-add-go').disabled) return;
            const value = addInput.value.trim();
            if (!value) { addInput.focus(); return; }
            if (!validSub(cleanSub(value))) { app.notify.info('Reddit', 'Community names use 2–21 letters, numbers or underscores.'); return; }
            const display = canonicalSub(value);
            if (!isSubscribed(display)) {
                if (!NetworkStatus.isOnline()) { NetworkStatus.showError('Reddit'); return; }
                const go = el.querySelector('.rd-add-go');
                go.disabled = true;
                const found = await fetchPosts(display, 5, false).then(list => list.length > 0).catch(() => false);
                go.disabled = false;
                if (!found) { app.notify.info('Reddit', `Could not find r/${display}.`); return; }
            }
            if (!toggleSubscription(value, true, false)) return;
            addInput.value = '';
            addWrap.hidden = true;
            load(display);
        };
        el.querySelector('.rd-add-go').addEventListener('click', addCommunity);
        addInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addCommunity(); } else if (e.key === 'Escape') { addWrap.hidden = true; } });
        el.querySelector('.rd-plus').addEventListener('click', () => { addWrap.hidden = !addWrap.hidden; if (!addWrap.hidden) addInput.focus(); });
        const compose = () => { const box = el.querySelector('.rd-compose-input'); if (box.value.trim()) { app.notify.info('Reddit', 'Creating posts is not available in this build yet.'); } else { box.focus(); } };
        el.querySelector('.rd-compose-btn').addEventListener('click', compose);
        el.querySelector('.rd-compose-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') compose(); });
        const onKey = (e) => { if (e.key === '/' && document.activeElement !== input && win.element.offsetParent !== null) { e.preventDefault(); input.focus(); } };
        const onClosed = (e) => { if (e.detail && e.detail.id === win.id) document.removeEventListener('keydown', onKey); };
        document.addEventListener('keydown', onKey);
        window.addEventListener('window-closed', onClosed);
        rangeBar.value = currentTopRange;
        renderCommunities();
        load('home');
        app.shell.activity.trackAppOpen('reddit');
    }
    return { launch };
})();

export default Reddit;