// JSON Formatter — native formatter, validator and tree viewer.
import { createApp } from '../../sdk/index.js';

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const CSS = `
.jf{height:100%;display:flex;flex-direction:column;background:#f5f7fa;color:#1f2937;font:13px/1.45 'Segoe UI',Arial,sans-serif;overflow:hidden;container-type:inline-size}.jf *{box-sizing:border-box}.jf button,.jf textarea,.jf select{font:inherit}.jf button{cursor:pointer}
.jf-head{height:56px;flex:none;display:flex;align-items:center;gap:12px;padding:0 18px;background:#1b2537;color:#fff;box-shadow:0 2px 7px rgba(0,0,0,.18);z-index:2}.jf-logo{display:flex;align-items:center;gap:9px;font-size:18px;font-weight:750;letter-spacing:-.3px;white-space:nowrap}.jf-brace{font:900 24px/1 'Cascadia Code','Consolas',monospace;color:#f7df1e;letter-spacing:-5px;margin-right:2px}.jf-head small{font-size:10px;color:#9fb0c7;font-weight:500;letter-spacing:.3px}.jf-grow{flex:1}.jf-head-status{font-size:11px;color:#a8b7cb;white-space:nowrap}
.jf-bar{flex:none;display:flex;align-items:center;gap:7px;flex-wrap:wrap;padding:9px 16px;background:#fff;border-bottom:1px solid #dde4ee;box-shadow:0 1px 3px rgba(20,35,60,.04)}.jf-btn{border:1px solid #cfd9e6;background:#fff;color:#334155;border-radius:6px;padding:7px 11px;font-size:12px;font-weight:650}.jf-btn:hover{background:#f3f6fb}.jf-btn.primary{border-color:#1d4ed8;background:#1d4ed8;color:#fff}.jf-btn.primary:hover{background:#1e40af}.jf-btn.danger{color:#b42318}.jf-sep{width:1px;height:21px;background:#e3e9f1;margin:0 2px}.jf-check{display:flex;align-items:center;gap:5px;font-size:11.5px;color:#5c6b7f;user-select:none}.jf-check input{accent-color:#1d4ed8}.jf-hint{margin-left:auto;font-size:10.5px;color:#94a3b8;white-space:nowrap}
.jf-main{flex:1;display:grid;grid-template-columns:1fr 1fr;gap:12px;min-height:0;padding:12px 14px 14px}.jf-panel{display:flex;flex-direction:column;min-height:0;background:#fff;border:1px solid #dbe3ed;border-radius:8px;overflow:hidden;box-shadow:0 1px 3px rgba(16,24,40,.04)}.jf-panel-head{flex:none;display:flex;align-items:center;gap:8px;padding:0 11px;height:38px;border-bottom:1px solid #e6ecf3;background:#fbfcfe;color:#46566b;font-size:11px;font-weight:750;letter-spacing:.55px;text-transform:uppercase}.jf-panel-head .dot{width:7px;height:7px;border-radius:50%;background:#2563eb}.jf-panel:nth-child(2) .dot{background:#16a34a}.jf-panel-head .right{margin-left:auto;display:flex;gap:2px;align-items:center}.jf-tab{border:0;background:transparent;color:#6b7b90;font-size:11px;font-weight:650;padding:5px 7px;border-radius:4px;text-transform:none;letter-spacing:0}.jf-tab.on{background:#e8effb;color:#1d4ed8}.jf-editor{flex:1;min-height:0;display:flex}.jf-lines{width:45px;flex:none;overflow:hidden;background:#fafcff;border-right:1px solid #edf1f6;color:#a2afc0;font:12px/1.55 'Cascadia Code','Consolas',monospace;text-align:right;padding:10px 7px 10px 0;user-select:none;white-space:pre}.jf-text{flex:1;min-width:0;resize:none;border:0;outline:0;background:#fff;color:#243247;padding:10px 12px;font:12px/1.55 'Cascadia Code','Consolas',monospace;tab-size:2;white-space:pre;overflow:auto}.jf-text::placeholder{color:#aab6c6}.jf-code{flex:1;min-height:0;overflow:auto;margin:0;padding:10px 12px;background:#fff;color:#334155;font:12px/1.55 'Cascadia Code','Consolas',monospace;white-space:pre;tab-size:2}.jf-out-empty{flex:1;display:grid;place-items:center;color:#98a5b6;font-size:12px;padding:24px;text-align:center}.jf-tree{flex:1;min-height:0;overflow:auto;padding:10px 12px;font:12px/1.65 'Cascadia Code','Consolas',monospace}.jf-tree details{margin:0 0 1px 13px}.jf-tree summary{cursor:pointer;list-style:none;color:#334155}.jf-tree summary::-webkit-details-marker{display:none}.jf-tree summary:before{content:'▸';display:inline-block;width:12px;color:#94a3b8;transition:transform .1s}.jf-tree details[open] > summary:before{transform:rotate(90deg)}.jf-key{color:#1d4ed8}.jf-str{color:#b42318}.jf-num{color:#7c3aed}.jf-bool{color:#0369a1}.jf-null{color:#6b7280}.jf-meta{color:#94a3b8;font-size:10px;margin-left:5px}.jf-leaf{margin-left:13px;white-space:pre-wrap;overflow-wrap:anywhere}
.jf-status{flex:none;height:28px;display:flex;align-items:center;gap:8px;padding:0 16px;background:#fff;border-top:1px solid #e0e7f0;color:#6b7b90;font-size:11px}.jf-status .ok{color:#15803d;font-weight:650}.jf-status .bad{color:#b42318;font-weight:650}.jf-status .grow{flex:1}.jf-error{display:none;margin:0 14px 10px;border:1px solid #fecaca;background:#fff1f2;color:#b42318;border-radius:7px;padding:8px 11px;font:12px/1.45 'Cascadia Code','Consolas',monospace;white-space:pre-wrap}.jf-error.on{display:block}
@container(max-width:760px){.jf-head{height:50px;padding:0 12px}.jf-logo{font-size:15px}.jf-logo small{display:none}.jf-head-status{display:none}.jf-bar{padding:8px 10px;gap:5px}.jf-hint{display:none}.jf-main{grid-template-columns:1fr;grid-template-rows:minmax(180px,1fr) minmax(180px,1fr);padding:8px}.jf-lines{width:34px}.jf-code,.jf-text{padding:8px}.jf-status{padding:0 10px}.jf-error{margin:0 8px 8px}}
`;

function syntax(text) {
    const re = /("(?:\\u[a-fA-F0-9]{4}|\\[^u]|[^\\"])*"(?:\s*:)?|\b(?:true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+\-]?\d+)?)/g;
    let out = '', last = 0, m;
    while ((m = re.exec(text))) {
        out += esc(text.slice(last, m.index));
        const raw = m[0]; let cls = 'jf-num';
        if (raw.charAt(0) === '"') cls = /:\s*$/.test(raw) ? 'jf-key' : 'jf-str';
        else if (raw === 'true' || raw === 'false') cls = 'jf-bool';
        else if (raw === 'null') cls = 'jf-null';
        out += `<span class='${cls}'>${esc(raw)}</span>`;
        last = m.index + raw.length;
    }
    return out + esc(text.slice(last));
}

function prettyHtml(text) {
    const rows = text.split('\n');
    return rows.map((line, i) => `<span class='jf-meta' style='display:inline-block;width:34px;text-align:right;margin:0 10px 0 0;user-select:none'>${i + 1}</span>${syntax(line)}`).join('\n');
}

function treeHtml(value, depth) {
    if (value === null) return `<span class='jf-null'>null</span>`;
    if (typeof value === 'string') return `<span class='jf-str'>"${esc(value)}"</span>`;
    if (typeof value === 'number') return `<span class='jf-num'>${esc(value)}</span>`;
    if (typeof value === 'boolean') return `<span class='jf-bool'>${value}</span>`;
    if (Array.isArray(value)) {
        if (!value.length) return `<span class='jf-meta'>[ ]</span>`;
        if (depth > 8) return `<span class='jf-meta'>[${value.length} items]</span>`;
        return `<details open><summary><span class='jf-meta'>[ ${value.length} items ]</span></summary>${value.map((v, i) => `<div class='jf-leaf'><span class='jf-meta'>${i}:</span> ${treeHtml(v, depth + 1)}</div>`).join('')}</details>`;
    }
    if (typeof value === 'object') {
        const keys = Object.keys(value);
        if (!keys.length) return `<span class='jf-meta'>{ }</span>`;
        if (depth > 8) return `<span class='jf-meta'>{ ${keys.length} keys }</span>`;
        return `<details open><summary><span class='jf-meta'>{ ${keys.length} keys }</span></summary>${keys.map(k => `<div class='jf-leaf'><span class='jf-key'>"${esc(k)}"</span><span class='jf-meta'>:</span> ${treeHtml(value[k], depth + 1)}</div>`).join('')}</details>`;
    }
    return esc(String(value));
}

function launch() {
    const app = createApp({ id: 'jsonformatter', name: 'JSON Formatter' });
    const existing = app.window.open()[0]; if (existing) { app.window.focus(existing.id); return; }
    const win = app.window.create({ title: 'JSON Formatter', icon: app.icon(), width: 1100, height: 720, minWidth: 420, minHeight: 400, content: `<div class='jf'><style>${CSS}</style><header class='jf-head'><div class='jf-logo'><span class='jf-brace'>{ }</span>JSON Formatter<small>validator &amp; tree viewer</small></div><div class='jf-grow'></div><div class='jf-head-status' data-head-status>Paste JSON to begin</div></header><div class='jf-bar'><button class='jf-btn primary' data-format>Format</button><button class='jf-btn' data-minify>Minify</button><button class='jf-btn' data-validate>Validate</button><div class='jf-sep'></div><button class='jf-btn' data-sample>Sample</button><button class='jf-btn' data-copy>Copy output</button><button class='jf-btn danger' data-clear>Clear</button><label class='jf-check'><input type='checkbox' data-sort>Sort keys</label><span class='jf-hint'>Ctrl+Enter to format · Ctrl+Shift+M to minify</span></div><div class='jf-main'><section class='jf-panel'><div class='jf-panel-head'><span class='dot'></span>Input JSON<div class='right'><span class='jf-meta' data-input-count>0 lines</span></div></div><div class='jf-editor'><div class='jf-lines' data-lines>1</div><textarea class='jf-text' data-input spellcheck='false' placeholder='Paste JSON here…'></textarea></div></section><section class='jf-panel'><div class='jf-panel-head'><span class='dot'></span>Formatted output<div class='right'><button class='jf-tab on' data-view='text'>Text</button><button class='jf-tab' data-view='tree'>Tree</button></div></div><pre class='jf-code' data-output></pre><div class='jf-tree' data-tree hidden></div><div class='jf-out-empty' data-empty>Formatted JSON appears here.</div></section></div><div class='jf-error' data-error></div><footer class='jf-status'><span data-status>Ready</span><span class='grow'></span><span data-stats></span></footer></div>` });
    const el = win.element;
    const input = el.querySelector('[data-input]');
    const output = el.querySelector('[data-output]');
    const tree = el.querySelector('[data-tree]');
    const empty = el.querySelector('[data-empty]');
    const linesEl = el.querySelector('[data-lines]');
    const errorEl = el.querySelector('[data-error]');
    const status = el.querySelector('[data-status]');
    const stats = el.querySelector('[data-stats]');
    let view = 'text', parsed = null, pretty = '', parseOk = false;
    const SAMPLE = JSON.stringify({ name: 'Windows 12', version: '15.22.0', native: true, apps: ['Lichess', 'Web Sudoku', 'Excalidraw'], store: { apps: 215, categories: 24 }, features: { offline: true, accounts: 2 } }, null, 2);
    function setView(v) { view = v; const text = v === 'text'; output.hidden = !text || !pretty; tree.hidden = text || !pretty; empty.hidden = !!pretty; el.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === v)); }
    function setError(msg) { errorEl.textContent = msg || ''; errorEl.classList.toggle('on', !!msg); }
    function syncLines() { const n = input.value ? input.value.split('\n').length : 1; el.querySelector('[data-input-count]').textContent = n + (n === 1 ? ' line' : ' lines'); const nums = []; for (let i = 1; i <= n; i++) nums.push(i); linesEl.textContent = nums.join('\n'); }
    function parse(sort) {
        const raw = input.value.trim();
        if (!raw) { parseOk = false; output.hidden = true; tree.hidden = true; empty.hidden = false; setError('Paste some JSON first.'); status.textContent = 'Waiting for input'; status.className = 'bad'; return null; }
        try {
            const obj = JSON.parse(raw);
            const ordered = sort ? sortKeys(obj) : obj;
            pretty = JSON.stringify(ordered, null, 2);
            parsed = ordered; parseOk = true;
            setError('');
            return ordered;
        } catch (e) {
            parseOk = false; pretty = ''; parsed = null; output.hidden = true; tree.hidden = true; empty.hidden = false;
            const m = /position (\d+)/.exec(String(e && e.message || ''));
            let where = '';
            if (m) { const pos = Number(m[1]); const before = input.value.slice(0, pos); const line = before.split('\n').length; const col = pos - before.lastIndexOf('\n'); where = ` (line ${line}, column ${col})`; }
            setError('Invalid JSON' + where + '\n' + (e && e.message || 'Parse error'));
            status.textContent = 'Invalid JSON'; status.className = 'bad';
            return null;
        }
    }
    function sortKeys(v) { if (Array.isArray(v)) return v.map(sortKeys); if (v && typeof v === 'object') { const o = Object.create(null); for (const k of Object.keys(v).sort()) o[k] = sortKeys(v[k]); return o; } return v; }
    function render(obj, msg) {
        parsed = obj;
        pretty = JSON.stringify(obj, null, 2);
        output.innerHTML = prettyHtml(pretty);
        tree.innerHTML = treeHtml(obj, 0);
        output.hidden = view !== 'text'; tree.hidden = view !== 'tree'; empty.hidden = true;
        const bytes = new Blob([input.value]).size;
        stats.textContent = pretty.split('\n').length + ' lines · ' + (bytes < 1024 ? bytes + ' B' : (bytes / 1024).toFixed(1) + ' KB');
        status.textContent = msg || 'Valid JSON';
        status.className = 'ok';
    }
    function format() { const obj = parse(el.querySelector('[data-sort]').checked); if (parseOk) { render(obj, 'Formatted successfully'); } else { output.hidden = true; tree.hidden = true; empty.hidden = false; } save(); }
    function minify() { const obj = parse(false); if (!parseOk) return; pretty = JSON.stringify(obj); output.textContent = pretty; output.innerHTML = syntax(pretty); tree.hidden = true; output.hidden = false; empty.hidden = true; status.textContent = 'Minified'; status.className = 'ok'; stats.textContent = pretty.length + ' chars'; view = 'text'; el.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === 'text')); save(); }
    function validate() { parse(el.querySelector('[data-sort]').checked); if (parseOk) { status.textContent = 'Valid JSON'; status.className = 'ok'; } }
    function save() { try { app.files.write('session.json', JSON.stringify({ input: input.value, sort: el.querySelector('[data-sort]').checked })); } catch { /* ignore */ } }
    function load() { try { const s = JSON.parse(app.files.read('session.json') || 'null'); if (!s) return; input.value = s.input || ''; el.querySelector('[data-sort]').checked = !!s.sort; } catch { /* empty */ } }
    async function copy() { try { if (!pretty) return; await app.clipboard.writeText(pretty); status.textContent = 'Copied to clipboard'; status.className = 'ok'; } catch { setError('Clipboard access was blocked by the browser.'); } }
    load(); syncLines(); setView('text');
    if (input.value.trim()) format();
    input.addEventListener('input', () => { syncLines(); setError(''); status.textContent = 'Editing…'; status.className = ''; save(); });
    input.addEventListener('scroll', () => { linesEl.scrollTop = input.scrollTop; });
    el.querySelector('[data-format]').addEventListener('click', format);
    el.querySelector('[data-minify]').addEventListener('click', minify);
    el.querySelector('[data-validate]').addEventListener('click', validate);
    el.querySelector('[data-copy]').addEventListener('click', copy);
    el.querySelector('[data-clear]').addEventListener('click', () => { input.value = ''; parsed = null; pretty = ''; parseOk = false; output.innerHTML = ''; tree.innerHTML = ''; output.hidden = true; tree.hidden = true; empty.hidden = false; setError(''); syncLines(); stats.textContent = ''; status.textContent = 'Ready'; status.className = ''; save(); input.focus(); });
    el.querySelector('[data-sample]').addEventListener('click', () => { input.value = SAMPLE; syncLines(); format(); });
    el.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => { setView(b.dataset.view); if (pretty) { output.hidden = view !== 'text'; tree.hidden = view !== 'tree'; empty.hidden = true; } }));
    el.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); format(); } if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'm') { e.preventDefault(); minify(); } });
}

export default { launch };