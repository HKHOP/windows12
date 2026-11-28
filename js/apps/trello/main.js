// Trello — native board with drag-and-drop cards, labels, checklists and card details.
import { createApp } from '../../sdk/index.js';
import Users from '../../modules/users.js';

const Trello = (() => {
    const LABELS = {
        green: { name: 'Priority', color: '#61bd4f' },
        yellow: { name: 'Design', color: '#f2d600' },
        orange: { name: 'Bug', color: '#ff9f1a' },
        red: { name: 'Blocked', color: '#eb5a46' },
        purple: { name: 'Research', color: '#c377e0' },
        blue: { name: 'Engineering', color: '#0079bf' }
    };
    const MEMBERS = [
        { name: 'Ada', color: '#0079bf' },
        { name: 'Lin', color: '#61bd4f' },
        { name: 'Kai', color: '#c377e0' },
        { name: 'Mira', color: '#ff9f1a' }
    ];
    const uid = () => (crypto.randomUUID ? crypto.randomUUID().slice(0, 8) : Math.random().toString(36).slice(2, 10));
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const clone = (v) => JSON.parse(JSON.stringify(v));

    function seed() {
        return {
            title: 'Windows 12 Roadmap', starred: true,
            lists: [
                { id: uid(), name: 'To Do', cards: [
                    { id: uid(), text: 'Design the new Start menu', desc: 'Explore a calmer, more compact layout for the Start menu and pinning flow.', labels: ['yellow', 'purple'], due: '2026-12-04', members: ['Ada', 'Mira'], checklist: [{ text: 'Audit current layout', done: true }, { text: 'Sketch compact variant', done: true }, { text: 'Test search integration', done: false }], comments: [{ by: 'Mira', text: 'The compact variant feels much faster to scan.' }, { by: 'Ada', text: 'Let us keep the recommended row on wide screens.' }] },
                    { id: uid(), text: 'Ship dark mode for Settings', desc: 'Make every settings page use the theme tokens instead of hard-coded colors.', labels: ['blue'], due: '2026-12-08', members: ['Lin'], checklist: [{ text: 'Accounts pages', done: true }, { text: 'Apps pages', done: false }, { text: 'About page', done: false }], comments: [] },
                    { id: uid(), text: 'Investigate touchpad gestures', desc: 'Three-finger swipe should switch virtual desktops on supported devices.', labels: ['purple'], due: '', members: ['Kai'], checklist: [], comments: [] }
                ] },
                { id: uid(), name: 'Doing', cards: [
                    { id: uid(), text: 'Wallpaper fix for virtual desktops', desc: 'Paint the gradient before the image so a desktop switch never drops the wallpaper.', labels: ['orange', 'green'], due: '2026-11-29', members: ['Ada', 'Lin'], checklist: [{ text: 'Reproduce on switch', done: true }, { text: 'Centralise painting helper', done: true }, { text: 'Verify image + preset', done: false }], comments: [{ by: 'Lin', text: 'Reproduced on boot and on every desktop switch.' }] },
                    { id: uid(), text: 'Package build cache', desc: 'Avoid rebuilding every archive when only one store app changes.', labels: ['blue'], due: '', members: ['Kai'], checklist: [{ text: 'Measure current build', done: true }, { text: 'Add per-app change detection', done: false }], comments: [] }
                ] },
                { id: uid(), name: 'Done', cards: [
                    { id: uid(), text: 'Ex/port import flow', desc: 'Restore the missing Users import and verify the import screen opens.', labels: ['green'], due: '2026-11-26', members: ['Mira'], checklist: [{ text: 'Fix import', done: true }, { text: 'Verify both scopes', done: true }], comments: [] },
                    { id: uid(), text: 'Open local HTML in Browser', desc: 'Route every file entry point through associations and decode stored HTML.', labels: ['green'], due: '2026-11-27', members: ['Ada'], checklist: [{ text: 'Desktop icons', done: true }, { text: 'Start menu + search', done: true }, { text: 'Taskbar pins', done: true }], comments: [] }
                ] }
            ]
        };
    }

    function load(app) {
        try {
            const raw = app.files.read('board.json');
            if (raw) {
                const data = JSON.parse(raw);
                if (data && Array.isArray(data.lists)) {
                    if (!data.title) data.title = 'Windows 12 Roadmap';
                    for (const list of data.lists) {
                        if (!list.id) list.id = uid();
                        for (const card of list.cards || []) {
                            if (!card.id) card.id = uid();
                            card.labels = Array.isArray(card.labels) ? card.labels : [];
                            card.members = Array.isArray(card.members) ? card.members : [];
                            card.checklist = Array.isArray(card.checklist) ? card.checklist : [];
                            card.comments = Array.isArray(card.comments) ? card.comments : [];
                        }
                    }
                    return data;
                }
            }
        } catch { /* corrupt board -> seed */ }
        return seed();
    }
    function save(app, board) { try { app.files.write('board.json', JSON.stringify(board)); } catch { /* storage unavailable */ } }
    function adoptOwner(board, name) {
        let changed = false;
        for (const list of board.lists || []) for (const card of list.cards || []) {
            const members = (card.members || []).map(m => m === 'Ada' ? name : m);
            if (members.some((m, i) => m !== card.members[i])) { card.members = members; changed = true; }
            const comments = (card.comments || []).map(c => c.by === 'Ada' ? { ...c, by: name } : c);
            if (comments.some((c, i) => c.by !== (card.comments[i] || {}).by)) { card.comments = comments; changed = true; }
        }
        return changed;
    }

    function launch() {
        const app = createApp({ id: 'trello', name: 'Trello' });
        const account = (Users.getCurrent && Users.getCurrent()) || {};
        const accountName = String(account.name || 'User');
        const userInitial = accountName.trim().charAt(0).toUpperCase() || 'U';
        MEMBERS[0].name = accountName;
        const board = load(app);
        if (adoptOwner(board, accountName)) save(app, board);
        const win = app.window.create({
            title: 'Trello', icon: app.icon(), width: 1180, height: 760, minWidth: 620, minHeight: 460,
            content: `<div class='tr'>
                <style>
                .tr { height:100%; display:flex; flex-direction:column; overflow:hidden; color:#172b4d; background:linear-gradient(145deg,#0c66a8 0%,#0079bf 45%,#0a5f9a 100%); font:14px/1.4 -apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif; container-type:inline-size; }
                .tr * { box-sizing:border-box; } .tr button,.tr input,.tr textarea { font:inherit; } .tr button { cursor:pointer; }
                .tr::before { content:''; position:fixed; width:480px; height:480px; border-radius:50%; background:rgba(255,255,255,.05); right:-160px; top:-180px; pointer-events:none; } .tr::after { content:''; position:fixed; width:340px; height:340px; border-radius:50%; background:rgba(255,255,255,.04); left:28%; bottom:-220px; pointer-events:none; }
                .tr-top { height:48px; flex:none; display:flex; align-items:center; gap:8px; padding:0 10px; background:rgba(0,0,0,.24); backdrop-filter:blur(8px); color:#fff; position:relative; z-index:3; }
                .tr-logo { width:26px; height:26px; border-radius:5px; background:#fff; display:grid; place-items:center; flex:none; } .tr-logo svg { width:18px; height:18px; } .tr-word { font-size:19px; font-weight:800; letter-spacing:-.6px; margin-right:10px; }
                .tr-top button { border:0; background:rgba(255,255,255,.12); color:#fff; border-radius:5px; padding:6px 10px; font-size:13px; font-weight:600; } .tr-top button:hover { background:rgba(255,255,255,.2); }
                .tr-search { flex:1; max-width:380px; position:relative; } .tr-search input { width:100%; height:30px; border:1px solid rgba(255,255,255,.35); background:rgba(255,255,255,.15); color:#fff; border-radius:5px; padding:0 10px 0 30px; outline:none; font-size:13px; } .tr-search input:focus { background:#fff; color:#172b4d; } .tr-search input::placeholder { color:rgba(255,255,255,.8); } .tr-search svg { position:absolute; left:9px; top:7px; width:16px; height:16px; opacity:.8; }
                .tr-top .tr-create { background:#fff; color:#172b4d; } .tr-avatar { width:28px; height:28px; border-radius:50%; display:grid; place-items:center; font-size:11px; font-weight:800; color:#fff; background:#c377e0; border:0; padding:0 !important; }
                .tr-board { flex:1; min-height:0; display:flex; flex-direction:column; position:relative; z-index:1; }
                .tr-board-head { flex:none; padding:13px 18px 9px; display:flex; align-items:flex-start; gap:11px; flex-wrap:wrap; }
                .tr-title { margin:0; font-size:20px; line-height:1.15; color:#fff; font-weight:700; letter-spacing:-.3px; outline:none; border-radius:4px; padding:1px 3px; } .tr-title:focus { background:rgba(255,255,255,.18); } .tr-title-row { display:flex; align-items:center; gap:8px; }
                .tr-star { border:0; background:transparent; color:#ffe066; font-size:20px; padding:0 2px; line-height:1; } .tr-head-meta { display:flex; align-items:center; gap:7px; color:rgba(255,255,255,.9); font-size:12px; margin-top:5px; } .tr-head-meta button { border:0; background:rgba(255,255,255,.16); color:#fff; border-radius:4px; padding:3px 7px; font-size:12px; }
                .tr-members { display:flex; margin-left:2px; } .tr-mini-avatar { width:24px; height:24px; border-radius:50%; border:2px solid #0079bf; margin-left:-6px; display:grid; place-items:center; font-size:9px; font-weight:800; color:#fff; }
                .tr-head-actions { margin-left:auto; display:flex; gap:7px; align-items:center; } .tr-head-actions button { border:0; background:rgba(255,255,255,.16); color:#fff; border-radius:4px; padding:6px 10px; font-size:12px; font-weight:600; } .tr-head-actions button:hover { background:rgba(255,255,255,.25); }
                .tr-lists { flex:1; min-height:0; display:flex; align-items:flex-start; gap:11px; overflow:auto; padding:5px 18px 24px; align-items:flex-start; }
                .tr-list { width:272px; min-width:272px; max-height:100%; display:flex; flex-direction:column; background:#ebecf0; border-radius:10px; box-shadow:0 4px 14px rgba(9,30,66,.16); } .tr-list.drag-over { outline:2px solid #fff; }
                .tr-list-head { display:flex; align-items:center; gap:6px; padding:10px 10px 6px; } .tr-list-name { flex:1; min-width:0; font-weight:700; font-size:14px; color:#172b4d; border:0; background:transparent; padding:4px 5px; border-radius:4px; outline:none; text-overflow:ellipsis; } .tr-list-name:focus { background:#fff; } .tr-list-count { font-size:11px; color:#5e6c84; } .tr-list-menu { border:0; background:transparent; color:#5e6c84; font-size:18px; line-height:1; padding:2px 5px; border-radius:4px; }
                .tr-cards { display:flex; flex-direction:column; gap:7px; padding:1px 9px 7px; overflow:auto; min-height:4px; }
                .tr-card { background:#fff; border-radius:8px; box-shadow:0 1px 1px rgba(9,30,66,.25),0 0 1px rgba(9,30,66,.3); padding:8px 9px; cursor:pointer; transition:background .12s,box-shadow .12s; } .tr-card:hover { background:#f7f8f9; box-shadow:0 2px 5px rgba(9,30,66,.22); } .tr-card.dragging { opacity:.45; transform:rotate(2deg); }
                .tr-labels { display:flex; gap:3px; flex-wrap:wrap; margin-bottom:5px; } .tr-label { height:8px; min-width:38px; border-radius:4px; } .tr-card-title { font-size:13px; line-height:1.4; color:#172b4d; overflow-wrap:anywhere; }
                .tr-card-foot { display:flex; align-items:center; gap:9px; margin-top:6px; color:#5e6c84; font-size:11px; flex-wrap:wrap; } .tr-chip { display:inline-flex; align-items:center; gap:3px; padding:1px 4px; border-radius:3px; } .tr-chip.due { background:#ebecf0; } .tr-chip.due.late { background:#eb5a46; color:#fff; } .tr-chip.done { background:#61bd4f; color:#fff; } .tr-card-avatar { width:22px; height:22px; border-radius:50%; display:grid; place-items:center; color:#fff; font-size:9px; font-weight:800; margin-left:auto; }
                .tr-add-card { margin:0 9px 9px; border:0; background:transparent; color:#5e6c84; text-align:left; padding:7px 8px; border-radius:6px; font-size:13px; } .tr-add-card:hover { background:rgba(9,30,66,.08); color:#172b4d; }
                .tr-composer { margin:0 9px 9px; display:flex; flex-direction:column; gap:5px; } .tr-composer textarea { width:100%; min-height:58px; resize:vertical; border:0; border-radius:6px; box-shadow:0 0 0 2px #0079bf; padding:7px 8px; font-size:13px; outline:none; color:#172b4d; } .tr-composer-actions { display:flex; gap:6px; } .tr-composer-actions button { border:0; border-radius:4px; padding:5px 11px; font-size:12px; font-weight:700; background:#0079bf; color:#fff; } .tr-composer-actions .cancel { background:transparent; color:#5e6c84; }
                .tr-add-list { width:272px; min-width:272px; border:0; background:rgba(255,255,255,.18); color:#fff; border-radius:10px; padding:11px 12px; text-align:left; font-size:13px; font-weight:600; } .tr-add-list:hover { background:rgba(255,255,255,.26); } .tr-add-list-input { width:272px; min-width:272px; background:#fff; border-radius:10px; padding:8px; display:flex; flex-direction:column; gap:6px; } .tr-add-list-input input { border:2px solid #0079bf; border-radius:5px; padding:6px 8px; outline:none; font-size:13px; color:#172b4d; } .tr-add-list-input div { display:flex; gap:6px; } .tr-add-list-input button { border:0; border-radius:4px; padding:6px 10px; background:#0079bf; color:#fff; font-weight:700; font-size:12px; } .tr-add-list-input .cancel { background:transparent; color:#5e6c84; }
                .tr-empty-filter { color:#fff; background:rgba(0,0,0,.18); padding:18px 22px; border-radius:10px; font-size:13px; }
                .tr-detail { position:absolute; top:0; right:0; bottom:0; width:390px; max-width:92%; background:#f4f5f7; box-shadow:-8px 0 24px rgba(9,30,66,.24); transform:translateX(102%); transition:transform .2s ease; z-index:4; display:flex; flex-direction:column; } .tr-detail.open { transform:translateX(0); }
                .tr-detail-head { display:flex; align-items:center; justify-content:space-between; padding:12px 16px; border-bottom:1px solid #dfe1e6; } .tr-detail-head h3 { margin:0; font-size:15px; } .tr-close { border:0; background:transparent; color:#5e6c84; font-size:24px; line-height:1; }
                .tr-detail-body { padding:16px; overflow:auto; display:flex; flex-direction:column; gap:14px; } .tr-detail label { display:block; font-size:11px; font-weight:700; color:#5e6c84; text-transform:uppercase; letter-spacing:.5px; margin-bottom:5px; } .tr-detail input[type=text], .tr-detail input[type=date], .tr-detail textarea { width:100%; border:2px solid transparent; background:#fff; box-shadow:0 1px 2px rgba(9,30,66,.2); border-radius:5px; padding:7px 8px; color:#172b4d; outline:none; font-size:13px; } .tr-detail input:focus, .tr-detail textarea:focus { border-color:#0079bf; } .tr-detail textarea { min-height:92px; resize:vertical; line-height:1.5; } .tr-detail-title { font-size:17px !important; font-weight:700; }
                .tr-label-picker { display:flex; flex-wrap:wrap; gap:6px; } .tr-label-option { border:2px solid transparent; border-radius:4px; padding:4px 8px; font-size:11px; font-weight:700; color:#fff; opacity:.55; } .tr-label-option.on { opacity:1; border-color:#172b4d; }
                .tr-check { display:flex; align-items:center; gap:8px; padding:5px 0; font-size:13px; } .tr-check input { accent-color:#0079bf; } .tr-check span.done { text-decoration:line-through; color:#97a0af; }
                .tr-detail-actions { display:flex; gap:8px; padding-top:4px; } .tr-detail-actions button { border:0; border-radius:4px; padding:7px 12px; font-size:12px; font-weight:700; background:#0079bf; color:#fff; } .tr-detail-actions .danger { background:#eb5a46; } .tr-detail-actions .plain { background:#dfe1e6; color:#172b4d; margin-left:auto; }
                .tr-comments { display:flex; flex-direction:column; gap:8px; } .tr-comment { display:flex; gap:8px; font-size:12px; } .tr-comment .tr-mini-avatar { border-color:#f4f5f7; margin:0; flex:none; } .tr-comment b { display:block; font-size:12px; } .tr-comment p { margin:1px 0 0; color:#172b4d; line-height:1.45; } .tr-comment-input { display:flex; gap:6px; } .tr-comment-input input { flex:1; } .tr-comment-input button { border:0; border-radius:4px; background:#0079bf; color:#fff; padding:0 10px; font-size:12px; font-weight:700; }
                @container (max-width: 760px) { .tr-board-head { padding:10px 12px 6px; } .tr-lists { padding:4px 12px 20px; } .tr-head-actions .tr-share { display:none; } .tr-top .tr-create { display:none; } .tr-detail { width:100%; max-width:100%; } }
                </style>
                <header class='tr-top'>
                    <span class='tr-logo'><svg viewBox='0 0 24 24'><rect x='3' y='3' width='18' height='18' rx='3' fill='#0079bf'/><rect x='6.5' y='6.5' width='4.5' height='11' rx='1' fill='#fff'/><rect x='13' y='6.5' width='4.5' height='7' rx='1' fill='#fff'/></svg></span>
                    <span class='tr-word'>Trello</span>
                    <button>Boards</button><button>Templates</button>
                    <div class='tr-search'><svg viewBox='0 0 24 24' fill='none' stroke='#fff' stroke-width='2'><circle cx='11' cy='11' r='7'/><path d='M21 21l-4.3-4.3'/></svg><input class='tr-filter' placeholder='Search cards'></div>
                    <button class='tr-create'>Create</button><button class='tr-avatar' title='${esc(accountName)}'>${esc(userInitial)}</button>
                </header>
                <div class='tr-board'>
                    <div class='tr-board-head'>
                        <div><div class='tr-title-row'><h1 class='tr-title' contenteditable='true' spellcheck='false'>${esc(board.title)}</h1><button class='tr-star' title='Star board'>${board.starred ? '★' : '☆'}</button></div>
                        <div class='tr-head-meta'><button>Board</button><span>◉ Visible to Workspace</span><span class='tr-members'>${MEMBERS.map(m => `<span class='tr-mini-avatar' title='${esc(m.name)}' style='background:${m.color}'>${esc(m.name[0])}</span>`).join('')}</span></div></div>
                        <div class='tr-head-actions'><button class='tr-share'>Share</button><button class='tr-filter-btn'>Filter</button><button>⚙</button></div>
                    </div>
                    <div class='tr-lists'></div>
                    <aside class='tr-detail'></aside>
                </div>
            </div>`
        });
        const el = win.element;
        const listsEl = el.querySelector('.tr-lists');
        const detail = el.querySelector('.tr-detail');
        const filter = el.querySelector('.tr-filter');
        let dragCard = null;
        let filterText = '';
        let activeCard = null;
        let draft = null;

        function findCard(id) {
            for (const list of board.lists) { const card = list.cards.find(c => c.id === id); if (card) return { list, card }; }
            return null;
        }
        function dueMeta(card) {
            if (!card.due) return '';
            const date = new Date(card.due + 'T12:00:00');
            const late = date < new Date() && date.toDateString() !== new Date().toDateString();
            return `<span class='tr-chip due ${late ? 'late' : ''}'>◷ ${date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>`;
        }
        function checkMeta(card) {
            if (!card.checklist.length) return '';
            const done = card.checklist.filter(i => i.done).length;
            const complete = done === card.checklist.length;
            return `<span class='tr-chip ${complete ? 'done' : ''}'>☑ ${done}/${card.checklist.length}</span>`;
        }
        function renderCard(card) {
            const labels = card.labels.map(k => LABELS[k]).filter(Boolean);
            const member = card.members.length ? MEMBERS.find(m => m.name === card.members[0]) : null;
            return `<div class='tr-card' draggable='true' data-card='${esc(card.id)}'><div class='tr-labels'>${labels.map(l => `<span class='tr-label' style='background:${l.color}' title='${esc(l.name)}'></span>`).join('')}</div><div class='tr-card-title'>${esc(card.text)}</div><div class='tr-card-foot'>${dueMeta(card)}${checkMeta(card)}${card.comments.length ? `<span class='tr-chip'>☵ ${card.comments.length}</span>` : ''}${card.desc ? `<span class='tr-chip'>≡</span>` : ''}${member ? `<span class='tr-card-avatar' title='${esc(member.name)}' style='background:${member.color}'>${member.name[0]}</span>` : ''}</div></div>`;
        }
        function render() {
            const q = filterText.toLowerCase();
            listsEl.innerHTML = board.lists.map(list => {
                const cards = q ? list.cards.filter(c => (c.text + ' ' + c.desc + ' ' + c.labels.join(' ')).toLowerCase().includes(q)) : list.cards;
                return `<section class='tr-list' data-list='${esc(list.id)}'><div class='tr-list-head'><input class='tr-list-name' value='${esc(list.name)}' data-list-name='${esc(list.id)}' aria-label='List name'><span class='tr-list-count'>${cards.length}</span><button class='tr-list-menu' title='List actions'>⋯</button></div><div class='tr-cards'>${cards.map(renderCard).join('')}</div><button class='tr-add-card' data-add-card='${esc(list.id)}'>+ Add a card</button></section>`;
            }).join('') + `<button class='tr-add-list'>+ Add another list</button>`;
            if (q && !board.lists.some(l => l.cards.some(c => (c.text + ' ' + c.desc + ' ' + c.labels.join(' ')).toLowerCase().includes(q)))) listsEl.insertAdjacentHTML('afterbegin', `<div class='tr-empty-filter'>No cards match “${esc(filterText)}”.</div>`);
        }
        function addCard(listId, text) {
            const list = board.lists.find(l => l.id === listId);
            if (!list || !text.trim()) return;
            list.cards.push({ id: uid(), text: text.trim(), desc: '', labels: [], due: '', members: [], checklist: [], comments: [] });
            save(app, board); render();
        }
        function openComposer(listId) {
            const list = listsEl.querySelector(`[data-list='${listId}']`);
            if (!list) return;
            const add = list.querySelector('.tr-add-card');
            add.outerHTML = `<div class='tr-composer'><textarea placeholder='Enter a title or paste a link…'></textarea><div class='tr-composer-actions'><button class='save'>Add card</button><button class='cancel'>Cancel</button></div></div>`;
            const box = list.querySelector('.tr-composer');
            const ta = box.querySelector('textarea');
            ta.focus();
            const close = () => { box.outerHTML = `<button class='tr-add-card' data-add-card='${listId}'>+ Add a card</button>`; };
            box.querySelector('.save').addEventListener('click', () => { const text = ta.value.trim(); if (text) addCard(listId, text); else { save(app, board); render(); } });
            box.querySelector('.cancel').addEventListener('click', close);
            ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); box.querySelector('.save').click(); } if (e.key === 'Escape') close(); });
        }
        function addList() {
            const add = listsEl.querySelector('.tr-add-list');
            add.outerHTML = `<div class='tr-add-list-input'><input placeholder='Enter list title…'><div><button class='save'>Add list</button><button class='cancel'>Cancel</button></div></div>`;
            const box = listsEl.querySelector('.tr-add-list-input');
            const input = box.querySelector('input'); input.focus();
            const close = () => { box.outerHTML = `<button class='tr-add-list'>+ Add another list</button>`; };
            const commit = () => { const name = input.value.trim(); if (name) { board.lists.push({ id: uid(), name, cards: [] }); save(app, board); render(); } else close(); };
            box.querySelector('.save').addEventListener('click', commit);
            box.querySelector('.cancel').addEventListener('click', close);
            input.addEventListener('keydown', e => { if (e.key === 'Enter') commit(); if (e.key === 'Escape') close(); });
        }
        function moveCard(cardId, targetListId, beforeCardId) {
            const found = findCard(cardId);
            const target = board.lists.find(l => l.id === targetListId);
            if (!found || !target) return;
            const from = found.list.cards;
            const index = from.findIndex(c => c.id === cardId);
            if (index < 0) return;
            const [card] = from.splice(index, 1);
            let at = target.cards.length;
            if (beforeCardId) { const i = target.cards.findIndex(c => c.id === beforeCardId); if (i >= 0) at = i; }
            target.cards.splice(at, 0, card);
            save(app, board); render();
        }

        function openDetail(card) {
            activeCard = card.id;
            draft = clone(card);
            detail.classList.add('open');
            detail.innerHTML = `<div class='tr-detail-head'><h3>Card details</h3><button class='tr-close' aria-label='Close'>×</button></div><div class='tr-detail-body'>
                <div><label>Title</label><input type='text' class='tr-detail-title' value='${esc(draft.text)}'></div>
                <div><label>Description</label><textarea class='tr-detail-desc' placeholder='Add a more detailed description…'>${esc(draft.desc)}</textarea></div>
                <div><label>Labels</label><div class='tr-label-picker'>${Object.entries(LABELS).map(([key, l]) => `<button class='tr-label-option ${draft.labels.includes(key) ? 'on' : ''}' data-label='${key}' style='background:${l.color}'>${l.name}</button>`).join('')}</div></div>
                <div><label>Due date</label><input type='date' class='tr-detail-due' value='${esc(draft.due)}'></div>
                <div><label>Members</label><div class='tr-label-picker'>${MEMBERS.map(m => `<button class='tr-label-option ${draft.members.includes(m.name) ? 'on' : ''}' data-member='${esc(m.name)}' style='background:${m.color}'>${esc(m.name)}</button>`).join('')}</div></div>
                <div><label>Checklist</label>${draft.checklist.length ? draft.checklist.map((item, i) => `<label class='tr-check'><input type='checkbox' data-check='${i}' ${item.done ? 'checked' : ''}><span class='${item.done ? 'done' : ''}'>${esc(item.text)}</span></label>`).join('') : `<div style='color:#5e6c84;font-size:12px'>No checklist items.</div>`}<div class='tr-comment-input' style='margin-top:6px'><input class='tr-new-check' placeholder='Add checklist item…'><button class='tr-add-check'>Add</button></div></div>
                <div><label>Comments</label><div class='tr-comments'>${draft.comments.map(c => `<div class='tr-comment'><span class='tr-mini-avatar' style='background:${(MEMBERS.find(m => m.name === c.by) || MEMBERS[0]).color}'>${esc((c.by || '?')[0])}</span><div><b>${esc(c.by)}</b><p>${esc(c.text)}</p></div></div>`).join('') || `<div style='color:#5e6c84;font-size:12px'>No comments yet.</div>`}</div><div class='tr-comment-input' style='margin-top:8px'><input class='tr-new-comment' placeholder='Write a comment…'><button class='tr-add-comment'>Send</button></div></div>
                <div class='tr-detail-actions'><button class='tr-save'>Save</button><button class='danger tr-delete'>Delete card</button><button class='plain tr-close2'>Close</button></div>
            </div>`;
            const close = () => { detail.classList.remove('open'); activeCard = null; draft = null; };
            detail.querySelector('.tr-close').addEventListener('click', close);
            detail.querySelector('.tr-close2').addEventListener('click', close);
            detail.querySelectorAll('[data-label]').forEach(b => b.addEventListener('click', () => { const key = b.dataset.label; if (draft.labels.includes(key)) draft.labels = draft.labels.filter(x => x !== key); else draft.labels.push(key); b.classList.toggle('on'); }));
            detail.querySelectorAll('[data-member]').forEach(b => b.addEventListener('click', () => { const name = b.dataset.member; if (draft.members.includes(name)) draft.members = draft.members.filter(x => x !== name); else draft.members.push(name); b.classList.toggle('on'); }));
            detail.querySelectorAll('[data-check]').forEach(b => b.addEventListener('change', () => { draft.checklist[Number(b.dataset.check)].done = b.checked; b.nextElementSibling.classList.toggle('done', b.checked); }));
            detail.querySelector('.tr-add-check').addEventListener('click', () => { const input = detail.querySelector('.tr-new-check'); const text = input.value.trim(); if (text) { draft.checklist.push({ text, done: false }); openDetailDraft(); } });
            detail.querySelector('.tr-new-check').addEventListener('keydown', e => { if (e.key === 'Enter') detail.querySelector('.tr-add-check').click(); });
            detail.querySelector('.tr-add-comment').addEventListener('click', () => { const input = detail.querySelector('.tr-new-comment'); const text = input.value.trim(); if (text) { draft.comments.push({ by: accountName, text }); openDetailDraft(); } });
            detail.querySelector('.tr-new-comment').addEventListener('keydown', e => { if (e.key === 'Enter') detail.querySelector('.tr-add-comment').click(); });
            detail.querySelector('.tr-save').addEventListener('click', () => { commitDetail(); });
            detail.querySelector('.tr-delete').addEventListener('click', () => { const f = findCard(activeCard); if (f) { f.list.cards = f.list.cards.filter(c => c.id !== activeCard); } detail.classList.remove('open'); activeCard = null; draft = null; save(app, board); render(); app.notify.info('Trello', 'Card deleted.'); });
            function openDetailDraft() {
                const title = detail.querySelector('.tr-detail-title').value;
                const desc = detail.querySelector('.tr-detail-desc').value;
                const due = detail.querySelector('.tr-detail-due').value;
                draft.text = title; draft.desc = desc; draft.due = due;
                if (findCard(activeCard)) openDetail(draft);
            }
            function commitDetail() {
                const f = findCard(activeCard);
                if (!f) return;
                draft.text = detail.querySelector('.tr-detail-title').value.trim() || draft.text;
                draft.desc = detail.querySelector('.tr-detail-desc').value;
                draft.due = detail.querySelector('.tr-detail-due').value;
                Object.assign(f.card, draft);
                save(app, board); render(); openDetail(f.card);
            }
        }

        el.addEventListener('click', (e) => {
            const card = e.target.closest('.tr-card');
            if (card && !dragCard) { const f = findCard(card.dataset.card); if (f) openDetail(f.card); return; }
            const addCardBtn = e.target.closest('[data-add-card]'); if (addCardBtn) { openComposer(addCardBtn.dataset.addCard); return; }
            if (e.target.closest('.tr-add-list')) { addList(); return; }
            if (e.target.closest('.tr-create')) { openComposer(board.lists[0] && board.lists[0].id); return; }
            if (e.target.closest('.tr-filter-btn')) { filter.focus(); return; }
            if (e.target.closest('.tr-star')) { board.starred = !board.starred; save(app, board); e.target.closest('.tr-star').textContent = board.starred ? '★' : '☆'; return; }
            if (e.target.closest('.tr-share')) { app.notify.info('Trello', 'Board links are not available in this build.'); return; }
        });
        el.addEventListener('dragstart', (e) => { const card = e.target.closest('.tr-card'); if (!card) return; dragCard = card.dataset.card; card.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragCard); });
        el.addEventListener('dragend', (e) => { const card = e.target.closest('.tr-card'); if (card) card.classList.remove('dragging'); dragCard = null; el.querySelectorAll('.tr-list.drag-over').forEach(x => x.classList.remove('drag-over')); });
        el.addEventListener('dragover', (e) => { const list = e.target.closest('.tr-list'); if (!list || !dragCard) return; e.preventDefault(); list.classList.add('drag-over'); });
        el.addEventListener('dragleave', (e) => { const list = e.target.closest('.tr-list'); if (list && !list.contains(e.relatedTarget)) list.classList.remove('drag-over'); });
        el.addEventListener('drop', (e) => { const list = e.target.closest('.tr-list'); if (!list || !dragCard) return; e.preventDefault(); list.classList.remove('drag-over'); const before = e.target.closest('.tr-card'); moveCard(dragCard, list.dataset.list, before ? before.dataset.card : null); dragCard = null; });
        el.addEventListener('input', (e) => { if (e.target.classList.contains('tr-filter')) { filterText = e.target.value; render(); } });
        el.addEventListener('change', (e) => { if (e.target.classList.contains('tr-list-name')) { const list = board.lists.find(l => l.id === e.target.dataset.listName); if (list) { list.name = e.target.value.trim() || list.name; save(app, board); render(); } } });
        el.querySelector('.tr-title').addEventListener('blur', (e) => { board.title = e.target.textContent.trim() || 'Untitled board'; save(app, board); e.target.textContent = board.title; });
        render();
        app.shell.activity.trackAppOpen('trello');
    }
    return { launch };
})();

export default Trello;