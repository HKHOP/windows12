// Diff Checker — native side-by-side text comparison.
import { createApp } from '../../sdk/index.js';

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const CSS = `
.dc{height:100%;display:flex;flex-direction:column;background:#f4f6f9;color:#17202a;font:13px/1.45 'Segoe UI',Arial,sans-serif;overflow:hidden;container-type:inline-size}.dc *{box-sizing:border-box}.dc button,.dc textarea,.dc input{font:inherit}.dc button{cursor:pointer}
.dc-head{height:54px;flex:none;display:flex;align-items:center;gap:18px;padding:0 20px;background:#172b4d;color:#fff;box-shadow:0 2px 8px rgba(0,0,0,.18);z-index:3}.dc-brand{display:flex;align-items:center;gap:9px;font-size:19px;font-weight:750;letter-spacing:-.4px;white-space:nowrap}.dc-mark{width:28px;height:28px;border-radius:7px;background:linear-gradient(135deg,#3b82f6,#22c55e);display:grid;place-items:center;font-size:14px;font-weight:900;color:#fff;box-shadow:inset 0 0 0 1px rgba(255,255,255,.22)}.dc-brand small{font-size:10px;font-weight:500;opacity:.58;letter-spacing:.3px;margin-left:2px}.dc-nav{display:flex;gap:2px;align-items:center}.dc-nav span{font-size:12px;color:#aebdd2;padding:6px 9px;border-radius:6px}.dc-nav span.on{background:rgba(255,255,255,.1);color:#fff}.dc-head .grow{flex:1}.dc-head-action{border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.07);color:#fff;border-radius:7px;padding:7px 12px;font-size:12px}.dc-head-action:hover{background:rgba(255,255,255,.14)}
.dc-main{flex:1;overflow:auto;min-height:0}.dc-wrap{max-width:1260px;margin:0 auto;padding:24px 26px 46px}.dc-hero{margin:2px 0 18px}.dc-hero h1{font-size:24px;line-height:1.1;margin:0 0 5px;letter-spacing:-.6px;color:#10233f}.dc-hero p{margin:0;color:#637083;font-size:12.5px}
.dc-panes{display:grid;grid-template-columns:1fr 1fr;gap:14px}.dc-pane{background:#fff;border:1px solid #d7dee8;border-radius:9px;overflow:hidden;box-shadow:0 2px 5px rgba(23,43,77,.05);display:flex;flex-direction:column;min-height:270px}.dc-pane-head{display:flex;align-items:center;gap:8px;padding:9px 12px;border-bottom:1px solid #e5eaf1;background:#fbfcfe;color:#41516a;font-size:11px;font-weight:750;text-transform:uppercase;letter-spacing:.7px}.dc-dot{width:7px;height:7px;border-radius:50%;background:#ef4444}.dc-pane:nth-child(2) .dc-dot{background:#22c55e}.dc-pane textarea{flex:1;min-height:230px;resize:none;border:0;outline:0;padding:12px 14px;background:#fff;color:#1e293b;font:12.5px/1.55 'Cascadia Code','Consolas',monospace;tab-size:4}.dc-pane textarea::placeholder{color:#a7b2c1}
.dc-tools{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:13px}.dc-primary{border:0;border-radius:7px;background:#2563eb;color:#fff;padding:9px 17px;font-weight:700;box-shadow:0 2px 6px rgba(37,99,235,.28)}.dc-primary:hover{background:#1d4ed8}.dc-primary:disabled{opacity:.55;cursor:default}.dc-ghost{border:1px solid #cfd8e5;border-radius:7px;background:#fff;color:#40516a;padding:8px 12px}.dc-ghost:hover{background:#f4f7fb}.dc-opt{display:flex;align-items:center;gap:6px;color:#596981;font-size:12px;user-select:none}.dc-opt input{accent-color:#2563eb}.dc-grow{flex:1}.dc-count{color:#8b98a9;font-size:11px;white-space:nowrap}
.dc-result{display:none}.dc-result.on{display:block}.dc-edit.off{display:none}.dc-result-head{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:10px}.dc-result-head h2{font-size:18px;margin:0;letter-spacing:-.3px;color:#10233f}.dc-stats{display:flex;gap:6px;margin-left:4px}.dc-stat{border-radius:5px;padding:3px 7px;font-size:11px;font-weight:750}.dc-stat.add{background:#dcfce7;color:#166534}.dc-stat.del{background:#fee2e2;color:#991b1b}.dc-diff-wrap{background:#fff;border:1px solid #d7dee8;border-radius:9px;overflow:hidden;box-shadow:0 2px 8px rgba(23,43,77,.06)}.dc-diff-scroll{overflow:auto;max-height:calc(100vh - 250px);min-height:280px}.dc-diff{min-width:760px;font:12px/1.55 'Cascadia Code','Consolas',monospace}.dc-row{display:grid;grid-template-columns:44px minmax(310px,1fr) 44px minmax(310px,1fr);min-height:22px}.dc-row:hover{filter:brightness(.985)}.dc-ln{padding:2px 7px 2px 0;text-align:right;color:#93a0b1;background:#fafbfd;border-right:1px solid #edf1f6;user-select:none;font-size:10.5px}.dc-code{padding:1px 10px;white-space:pre;overflow-wrap:normal;color:#253244;min-width:0}.dc-row.del .dc-code.left{background:#ffecec;box-shadow:inset 3px 0 #ef4444}.dc-row.add .dc-code.right{background:#e9fbef;box-shadow:inset 3px 0 #22c55e}.dc-row.del .dc-ln.left{background:#fff5f5;color:#c26a6a}.dc-row.add .dc-ln.right{background:#f4fff7;color:#4c9a66}.dc-row.empty .dc-code{background:#f7f9fc}.dc-row.empty .dc-ln{color:#c3ccd7}.dc-inline{background:rgba(239,68,68,.18);border-radius:2px}.dc-row.add .dc-inline{background:rgba(34,197,94,.2)}.dc-same{color:#8896a8}
.dc-empty{text-align:center;padding:60px 20px;color:#7b8899}.dc-empty b{display:block;color:#2b3a4e;font-size:16px;margin-bottom:5px}.dc-err{display:none;margin-top:10px;border:1px solid #fecaca;background:#fff1f2;color:#b42318;border-radius:7px;padding:8px 11px;font-size:12px}.dc-err.on{display:block}
@container(max-width:760px){.dc-head{padding:0 12px;gap:10px}.dc-brand{font-size:16px}.dc-brand small,.dc-nav{display:none}.dc-wrap{padding:16px 12px 36px}.dc-hero h1{font-size:21px}.dc-panes{grid-template-columns:1fr}.dc-pane{min-height:190px}.dc-pane textarea{min-height:150px}.dc-count{display:none}.dc-diff-scroll{max-height:calc(100vh - 280px)}.dc-row{grid-template-columns:34px minmax(240px,1fr) 34px minmax(240px,1fr)}.dc-code{padding:1px 7px}}
`;

function diffLines(a, b, ignoreWs, ignoreCase) {
    const norm = (s) => { let v = String(s); if (ignoreWs) v = v.replace(/\s+/g, ' ').trim(); if (ignoreCase) v = v.toLowerCase(); return v; };
    const n = a.length, m = b.length; const na = a.map(norm), nb = b.map(norm);
    if (n * m > 9000000) {
        const out = []; let i = 0, j = 0;
        while (i < n && j < m && na[i] === nb[j]) { out.push({ t: 'eq', l: i++, r: j++ }); }
        while (i < n && j < m) { out.push({ t: 'del', l: i++ }); out.push({ t: 'add', r: j++ }); }
        while (i < n) out.push({ t: 'del', l: i++ });
        while (j < m) out.push({ t: 'add', r: j++ });
        return out;
    }
    const w = m + 1;
    const dp = new Uint32Array((n + 1) * w);
    for (let i = n - 1; i >= 0; i--) {
        for (let j = m - 1; j >= 0; j--) {
            dp[i * w + j] = na[i] === nb[j] ? dp[(i + 1) * w + j + 1] + 1 : Math.max(dp[(i + 1) * w + j], dp[i * w + j + 1]);
        }
    }
    const out = [];
    let i = 0, j = 0;
    while (i < n && j < m) {
        if (na[i] === nb[j]) { out.push({ t: 'eq', l: i++, r: j++ }); }
        else if (dp[(i + 1) * w + j] >= dp[i * w + j + 1]) out.push({ t: 'del', l: i++ });
        else out.push({ t: 'add', r: j++ });
    }
    while (i < n) out.push({ t: 'del', l: i++ });
    while (j < m) out.push({ t: 'add', r: j++ });
    return out;
}

function launch() {
    const app = createApp({ id: 'diffchecker', name: 'Diff Checker' });
    const existing = app.window.open()[0]; if (existing) { app.window.focus(existing.id); return; }
    const win = app.window.create({ title: 'Diff Checker', icon: app.icon(), width: 1080, height: 760, minWidth: 430, minHeight: 430, content: `<div class='dc'><style>${CSS}</style><header class='dc-head'><div class='dc-brand'><span class='dc-mark'>≠</span>Diff Checker<small>text comparison</small></div><nav class='dc-nav'><span class='on'>Text</span><span>Files</span><span>Images</span></nav><div class='grow'></div><button class='dc-head-action' data-edit>Edit text</button></header><main class='dc-main'><div class='dc-wrap'><section class='dc-edit'><div class='dc-hero'><h1>Compare text differences</h1><p>Paste the original and changed text, then find every added and removed line.</p></div><div class='dc-panes'><div class='dc-pane'><div class='dc-pane-head'><span class='dc-dot'></span>Original text</div><textarea data-side='left' spellcheck='false' placeholder='Paste the original text here…'></textarea></div><div class='dc-pane'><div class='dc-pane-head'><span class='dc-dot'></span>Changed text</div><textarea data-side='right' spellcheck='false' placeholder='Paste the changed text here…'></textarea></div></div><div class='dc-tools'><button class='dc-primary' data-compare>Find Difference</button><button class='dc-ghost' data-sample>Load sample</button><button class='dc-ghost' data-clear>Clear</button><label class='dc-opt'><input type='checkbox' data-ignore-ws>Ignore whitespace</label><label class='dc-opt'><input type='checkbox' data-ignore-case>Ignore case</label><div class='dc-grow'></div><span class='dc-count' data-count></span></div><div class='dc-err' data-err></div></section><section class='dc-result' data-result><div class='dc-result-head'><h2>Difference</h2><div class='dc-stats'><span class='dc-stat add' data-added>0 added</span><span class='dc-stat del' data-removed>0 removed</span></div><div class='dc-grow'></div><button class='dc-ghost' data-edit>← Edit text</button><button class='dc-ghost' data-copy>Copy diff</button></div><div class='dc-diff-wrap'><div class='dc-diff-scroll'><div class='dc-diff' data-diff></div></div></div></section></div></main></div>` });
    const el = win.element;
    const left = el.querySelector('[data-side=left]'), right = el.querySelector('[data-side=right]');
    const edit = el.querySelector('.dc-edit'), result = el.querySelector('[data-result]');
    const diffEl = el.querySelector('[data-diff]');
    const errEl = el.querySelector('[data-err]');
    let lastDiff = null, lastA = [], lastB = [];
    const SAMPLE_A = ['The quick brown fox jumps over the lazy dog.', 'Windows 12 is a desktop environment in the browser.', 'It ships native apps that work offline.', 'Store apps are installed into the virtual filesystem.'].join('\n');
    const SAMPLE_B = ['The quick brown fox jumps over the lazy dog.', 'Windows 12 is a desktop environment that runs in the browser.', 'It ships native apps that work offline.', 'Store apps are installed into the virtual filesystem.', 'Diffs make changes easy to review.'].join('\n');
    function countLines(v) { return v ? v.replace(/\r\n/g, '\n').split('\n').length : 0; }
    function updateCount() { el.querySelector('[data-count]').textContent = countLines(left.value) + ' / ' + countLines(right.value) + ' lines'; }
    function save() { try { app.files.write('session.json', JSON.stringify({ left: left.value, right: right.value, ws: el.querySelector('[data-ignore-ws]').checked, ic: el.querySelector('[data-ignore-case]').checked })); } catch { /* storage unavailable */ } }
    function load() { try { const s = JSON.parse(app.files.read('session.json') || 'null'); if (!s) return; left.value = s.left || ''; right.value = s.right || ''; el.querySelector('[data-ignore-ws]').checked = !!s.ws; el.querySelector('[data-ignore-case]').checked = !!s.ic; } catch { /* start empty */ } }
    function error(msg) { errEl.textContent = msg || ''; errEl.classList.toggle('on', !!msg); }
    function showEdit() { edit.classList.remove('off'); result.classList.remove('on'); el.querySelector('.dc-main').scrollTop = 0; left.focus(); }
    function showResult() { edit.classList.add('off'); result.classList.add('on'); el.querySelector('.dc-main').scrollTop = 0; }
    function lineHtml(line, num, side, type) { return `<div class='dc-ln ${side}'>${num}</div><div class='dc-code ${side}'>${line === '' ? ' ' : esc(line)}</div>`; }
    function render() {
        const a = left.value.replace(/\r\n/g, '\n').split('\n');
        const b = right.value.replace(/\r\n/g, '\n').split('\n');
        if (left.value === '' && right.value === '') { lastDiff = null; error('Paste some text into both sides to compare.'); showEdit(); return; }
        error('');
        const ignoreWs = el.querySelector('[data-ignore-ws]').checked;
        const ignoreCase = el.querySelector('[data-ignore-case]').checked;
        lastA = a; lastB = b; lastDiff = diffLines(a, b, ignoreWs, ignoreCase);
        let added = 0, removed = 0, html = '';
        for (const op of lastDiff) {
            if (op.t === 'eq') html += `<div class='dc-row'>${lineHtml(a[op.l], op.l + 1, 'left', 'eq')}${lineHtml(b[op.r], op.r + 1, 'right', 'eq')}</div>`;
            else if (op.t === 'del') { removed++; html += `<div class='dc-row del'>${lineHtml(a[op.l], op.l + 1, 'left', 'del')}<div class='dc-ln right'></div><div class='dc-code right'></div></div>`; }
            else { added++; html += `<div class='dc-row add'><div class='dc-ln left'></div><div class='dc-code left'></div>${lineHtml(b[op.r], op.r + 1, 'right', 'add')}</div>`; }
        }
        diffEl.innerHTML = html;
        el.querySelector('[data-added]').textContent = added + ' added';
        el.querySelector('[data-removed]').textContent = removed + ' removed';
        showResult(); save();
    }
    function unified() {
        if (!lastDiff) return '';
        const out = [];
        for (const op of lastDiff) { if (op.t === 'eq') out.push('  ' + lastA[op.l]); else if (op.t === 'del') out.push('- ' + lastA[op.l]); else out.push('+ ' + lastB[op.r]); }
        return out.join('\n');
    }
    let copyTimer = 0;
    async function copyDiff() { try { await app.clipboard.writeText(unified()); el.querySelector('[data-copy]').textContent = 'Copied'; clearTimeout(copyTimer); copyTimer = setTimeout(() => { const b = el.querySelector('[data-copy]'); if (b) b.textContent = 'Copy diff'; }, 1400); } catch { error('Clipboard access was blocked by the browser.'); } }
    load(); updateCount();
    let saveTimer = 0;
    const schedule = () => { updateCount(); clearTimeout(saveTimer); saveTimer = setTimeout(save, 300); };
    left.addEventListener('input', schedule); right.addEventListener('input', schedule);
    el.querySelectorAll('[data-ignore-ws],[data-ignore-case]').forEach(x => x.addEventListener('change', schedule));
    el.querySelector('[data-compare]').addEventListener('click', render);
    el.querySelector('[data-sample]').addEventListener('click', () => { left.value = SAMPLE_A; right.value = SAMPLE_B; updateCount(); save(); render(); });
    el.querySelector('[data-clear]').addEventListener('click', () => { left.value = ''; right.value = ''; lastDiff = null; error(''); updateCount(); save(); showEdit(); left.focus(); });
    el.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', showEdit));
    el.querySelector('[data-copy]').addEventListener('click', copyDiff);
    el.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); render(); } });
    app.lifecycle.onWindowClose(win.id, () => { clearTimeout(saveTimer); clearTimeout(copyTimer); save(); });
}

export default { launch };