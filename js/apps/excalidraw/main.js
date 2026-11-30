// Excalidraw — native hand-drawn whiteboard with local persistence and PNG export.
import { createApp } from '../../sdk/index.js';

const uid = () => Math.random().toString(36).slice(2, 10);
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const HAND = '"Segoe Print", "Comic Sans MS", cursive';
const STROKE = ['#1e1e1e', '#e03131', '#2f9e44', '#1971c2', '#f08c00', '#7048e8', '#c2255c', '#0c8599'];
const FILL = ['transparent', '#ffc9c9', '#b2f2bb', '#a5d8ff', '#ffec99', '#d0bfff', '#fcc2d7', '#99e9f2'];
const TOOLS = [
    ['select', 'V', 'Selection'], ['hand', '✋', 'Hand'], ['rect', '▭', 'Rectangle'], ['diamond', '◇', 'Diamond'],
    ['ellipse', '◯', 'Ellipse'], ['arrow', '↗', 'Arrow'], ['line', '╱', 'Line'], ['draw', '✎', 'Draw'],
    ['text', 'T', 'Text'], ['eraser', '⌫', 'Eraser']
];

const CSS = `
.ex{height:100%;display:flex;flex-direction:column;background:#fff;color:#1b1b1f;font:13px/1.4 'Segoe UI',Arial,sans-serif;overflow:hidden;container-type:inline-size}.ex *{box-sizing:border-box}.ex button,.ex input,.ex select,.ex textarea{font:inherit}.ex button{cursor:pointer}
.ex-top{height:56px;flex:none;display:flex;align-items:center;gap:7px;padding:0 12px;background:#fff;border-bottom:1px solid #e9e9ed;box-shadow:0 1px 3px rgba(0,0,0,.04);z-index:6}.ex-brand{display:flex;align-items:center;gap:7px;font-size:15px;font-weight:650;color:#1b1b1f;padding:0 4px 0 1px;white-space:nowrap}.ex-logo{width:25px;height:25px;border-radius:6px;background:#6965db;color:#fff;display:grid;place-items:center;font:800 16px/1 'Segoe Print','Comic Sans MS',cursive;transform:rotate(-4deg);box-shadow:0 1px 3px rgba(105,101,219,.35)}.ex-name{width:150px;border:1px solid transparent;background:transparent;color:#1b1b1f;border-radius:5px;padding:5px 7px;font-size:12px;outline:0}.ex-name:hover{border-color:#e3e3e8}.ex-name:focus{border-color:#a8a5e8;background:#fcfcff}.ex-grow{flex:1}.ex-top-btn{display:inline-flex;align-items:center;gap:5px;border:1px solid #e2e2e8;background:#fff;color:#34343a;border-radius:6px;padding:6px 9px;font-size:11.5px;font-weight:600}.ex-top-btn:hover{background:#f5f5f9}.ex-top-btn.primary{border-color:#6965db;background:#6965db;color:#fff}.ex-top-btn.primary:hover{background:#5b57cc}.ex-top-btn.icon{width:30px;height:30px;padding:0;justify-content:center;font-size:16px}.ex-status{font-size:10.5px;color:#8c8c96;white-space:nowrap;margin-right:4px}
.ex-main{flex:1;display:flex;min-height:0;position:relative}.ex-tools{position:absolute;left:12px;top:14px;z-index:5;display:flex;flex-direction:column;gap:2px;padding:4px;background:#fff;border:1px solid #e6e6eb;border-radius:8px;box-shadow:0 3px 12px rgba(0,0,0,.09)}.ex-tool{width:34px;height:34px;border:0;background:transparent;color:#3d3d45;border-radius:5px;display:grid;place-items:center;font-size:16px;position:relative}.ex-tool:hover{background:#f1f1f6}.ex-tool.on{background:#e3e1ff;color:#4f4bc4}.ex-tool .key{position:absolute;right:3px;bottom:1px;font-size:8px;color:#9a9aa5;font-weight:600}.ex-tool.on .key{color:#7975d5}.ex-tool+.ex-tool{border-top:1px solid rgba(0,0,0,.03)}
.ex-canvas-wrap{flex:1;position:relative;min-width:0;min-height:0;overflow:hidden;background:#fff;touch-action:none}.ex-canvas{display:block;width:100%;height:100%;cursor:crosshair}.ex-canvas.select{cursor:default}.ex-canvas.hand{cursor:grab}.ex-canvas.hand:active{cursor:grabbing}.ex-canvas.panning{cursor:grabbing}.ex-text{position:absolute;z-index:4;min-width:120px;min-height:28px;border:1px solid #6965db;outline:0;background:rgba(255,255,255,.96);color:#1b1b1f;border-radius:2px;padding:1px 3px;resize:none;overflow:hidden;font:20px/1.25 'Segoe Print','Comic Sans MS',cursive;white-space:pre;box-shadow:0 0 0 2px rgba(105,101,219,.12)}
.ex-panel{position:absolute;right:12px;top:14px;z-index:5;width:208px;background:#fff;border:1px solid #e6e6eb;border-radius:8px;box-shadow:0 3px 14px rgba(0,0,0,.1);padding:11px}.ex-panel[hidden]{display:none}.ex-panel h3{margin:0 0 8px;font-size:10px;text-transform:uppercase;letter-spacing:.7px;color:#8a8a94;font-weight:700;display:flex;align-items:center}.ex-panel h3 span{margin-left:auto;font-size:9px;color:#aaaab4;text-transform:none;letter-spacing:0}.ex-row{margin-bottom:9px}.ex-label{display:block;font-size:10px;color:#777781;margin-bottom:4px}.ex-swatches{display:flex;gap:4px;flex-wrap:wrap}.ex-swatch{width:20px;height:20px;border-radius:4px;border:1px solid #d6d6dd;padding:0;position:relative}.ex-swatch.on{box-shadow:0 0 0 2px #6965db}.ex-swatch.transparent{background:linear-gradient(135deg,#fff 44%,#e9e9ef 45%,#e9e9ef 55%,#fff 56%)}.ex-seg{display:flex;gap:2px;background:#f2f2f6;border-radius:5px;padding:2px}.ex-seg button{flex:1;border:0;background:transparent;color:#66666f;border-radius:4px;height:25px;font-size:11px}.ex-seg button.on{background:#fff;color:#39393f;box-shadow:0 1px 2px rgba(0,0,0,.1)}.ex-range{width:100%;accent-color:#6965db}.ex-layer{display:flex;gap:4px}.ex-layer button{flex:1;border:1px solid #e2e2e8;background:#fff;border-radius:5px;padding:5px 3px;font-size:10px;color:#55555f}.ex-layer button:hover{background:#f6f6fa}.ex-del{width:100%;border:1px solid #f0c8c8;background:#fff5f5;color:#b42318;border-radius:5px;padding:6px;font-size:11px;font-weight:600}.ex-del:hover{background:#ffe9e9}
.ex-zoombar{position:absolute;left:12px;bottom:12px;z-index:5;display:flex;align-items:center;gap:2px;background:#fff;border:1px solid #e5e5ea;border-radius:7px;box-shadow:0 2px 7px rgba(0,0,0,.07);padding:3px}.ex-zoombar button{width:27px;height:25px;border:0;background:transparent;color:#55555f;border-radius:4px;font-size:15px}.ex-zoombar button:hover{background:#f2f2f7}.ex-zoombar span{min-width:44px;text-align:center;font-size:10.5px;color:#70707a;font-variant-numeric:tabular-nums}.ex-hint{position:absolute;left:50%;bottom:13px;transform:translateX(-50%);z-index:4;color:#9a9aa4;font-size:10px;background:rgba(255,255,255,.86);border:1px solid #ededf1;border-radius:5px;padding:4px 8px;white-space:nowrap;pointer-events:none}.ex-empty{position:absolute;left:50%;top:42%;transform:translate(-50%,-50%);text-align:center;color:#b0b0ba;pointer-events:none;z-index:1}.ex-empty b{display:block;font:22px/1.3 'Segoe Print','Comic Sans MS',cursive;color:#c4c4cd;font-weight:600;margin-bottom:4px}.ex-empty span{font-size:11px}
.ex-toast{position:absolute;right:14px;bottom:14px;z-index:7;background:#1b1b1f;color:#fff;border-radius:6px;padding:7px 11px;font-size:11px;opacity:0;transform:translateY(5px);transition:.15s;pointer-events:none}.ex-toast.on{opacity:1;transform:none}
@container(max-width:640px){.ex-top{height:48px;padding:0 7px;gap:3px}.ex-brand{font-size:13px}.ex-logo{width:22px;height:22px;font-size:14px}.ex-name{display:none}.ex-status{display:none}.ex-top-btn{padding:5px 6px;font-size:10.5px}.ex-top-btn.icon{width:27px;height:27px}.ex-tools{left:7px;top:8px;padding:3px;gap:0}.ex-tool{width:30px;height:30px;font-size:14px}.ex-panel{right:7px;top:8px;width:190px;padding:9px}.ex-hint{display:none}.ex-zoombar{left:7px;bottom:8px}.ex-empty b{font-size:18px}}
`;

function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
const jitter = (seed, n) => { const v = Math.sin(seed * (n + 1) * 12.9898) * 43758.5453; return v - Math.floor(v); };
const bounds = (el) => {
    if (el.type === 'line' || el.type === 'arrow') { const xs = el.points.map(p => p[0]), ys = el.points.map(p => p[1]); return { x: Math.min(...xs) - 5, y: Math.min(...ys) - 5, w: Math.max(...xs) - Math.min(...xs) + 10, h: Math.max(...ys) - Math.min(...ys) + 10 }; }
    if (el.type === 'draw') { const xs = el.points.map(p => p[0]), ys = el.points.map(p => p[1]); return { x: Math.min(...xs) - 5, y: Math.min(...ys) - 5, w: Math.max(...xs) - Math.min(...xs) + 10, h: Math.max(...ys) - Math.min(...ys) + 10 }; }
    return { x: el.x, y: el.y, w: el.w || 40, h: el.h || 32 };
};
const inside = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
function distSeg(px, py, x1, y1, x2, y2) { const dx = x2 - x1, dy = y2 - y1; const len = dx * dx + dy * dy; let t = len ? ((px - x1) * dx + (py - y1) * dy) / len : 0; t = clamp(t, 0, 1); const x = x1 + t * dx, y = y1 + t * dy; return Math.hypot(px - x, py - y); }

function launch() {
    const app = createApp({ id: 'excalidraw', name: 'Excalidraw' });
    const existing = app.window.open()[0]; if (existing) { app.window.focus(existing.id); return; }
    const win = app.window.create({ title: 'Excalidraw', icon: app.icon(), width: 1180, height: 760, minWidth: 420, minHeight: 400, content: `<div class='ex'><style>${CSS}</style><header class='ex-top'><div class='ex-brand'><span class='ex-logo'>E</span>Excalidraw</div><input class='ex-name' data-name value='Untitled drawing' maxlength='60' spellcheck='false'><div class='ex-grow'></div><span class='ex-status' data-save>Saved locally</span><button class='ex-top-btn icon' data-undo title='Undo (Ctrl+Z)'>↶</button><button class='ex-top-btn icon' data-redo title='Redo (Ctrl+Y)'>↷</button><button class='ex-top-btn' data-export>Export PNG</button><button class='ex-top-btn primary' data-new>New</button></header><main class='ex-main'><div class='ex-tools' data-tools>${TOOLS.map(([id, icon, name]) => `<button class='ex-tool${id === 'select' ? ' on' : ''}' data-tool='${id}' title='${name} (${id === 'select' ? 'V' : id === 'hand' ? 'H' : id === 'rect' ? 'R' : id === 'diamond' ? 'D' : id === 'ellipse' ? 'O' : id === 'arrow' ? 'A' : id === 'line' ? 'L' : id === 'draw' ? 'P' : id === 'text' ? 'T' : 'E'})'><span>${icon}</span><span class='key'>${id === 'select' ? 'V' : id === 'hand' ? 'H' : id === 'rect' ? 'R' : id === 'diamond' ? 'D' : id === 'ellipse' ? 'O' : id === 'arrow' ? 'A' : id === 'line' ? 'L' : id === 'draw' ? 'P' : id === 'text' ? 'T' : 'E'}</span></button>`).join('')}</div><div class='ex-canvas-wrap' data-wrap><canvas class='ex-canvas select' data-canvas></canvas><div class='ex-empty' data-empty><b>Start drawing</b><span>Pick a tool or press R for a rectangle</span></div><aside class='ex-panel' data-panel hidden><h3>Element <span data-el-type></span></h3><div class='ex-row'><span class='ex-label'>Stroke</span><div class='ex-swatches' data-stroke-swatches>${STROKE.map(c => `<button class='ex-swatch${c === '#1e1e1e' ? ' on' : ''}' data-stroke='${c}' style='background:${c}' title='${c}'></button>`).join('')}</div></div><div class='ex-row'><span class='ex-label'>Background</span><div class='ex-swatches' data-fill-swatches>${FILL.map(c => `<button class='ex-swatch${c === 'transparent' ? ' transparent on' : ''}' data-fill='${c}' style='${c === 'transparent' ? '' : 'background:' + c}' title='${c}'></button>`).join('')}</div></div><div class='ex-row'><span class='ex-label'>Fill style</span><div class='ex-seg' data-fillstyle><button data-fs='solid' class='on'>Solid</button><button data-fs='hachure'>Hachure</button><button data-fs='cross'>Cross</button></div></div><div class='ex-row'><span class='ex-label'>Stroke width</span><div class='ex-seg' data-width><button data-w='1'>1</button><button data-w='2' class='on'>2</button><button data-w='4'>4</button></div></div><div class='ex-row'><span class='ex-label'>Stroke style</span><div class='ex-seg' data-dash><button data-dash='solid' class='on'>Solid</button><button data-dash='dashed'>Dashed</button><button data-dash='dotted'>Dotted</button></div></div><div class='ex-row'><span class='ex-label'>Roughness</span><div class='ex-seg' data-rough><button data-r='0'>Architect</button><button data-r='1' class='on'>Artist</button><button data-r='2'>Cartoonist</button></div></div><div class='ex-row'><span class='ex-label'>Opacity <span data-opacity-label style='float:right;color:#6965db'>100%</span></span><input class='ex-range' type='range' min='20' max='100' value='100' data-opacity></div><div class='ex-layer'><button data-layer='back'>Send back</button><button data-layer='front'>Bring front</button></div><br><button class='ex-del' data-delete>Delete element</button></aside><div class='ex-zoombar'><button data-zoom-out>−</button><span data-zoom>100%</span><button data-zoom-in>+</button><button data-zoom-reset title='Reset zoom'>⌂</button></div><div class='ex-hint'>Scroll to pan · Ctrl + scroll to zoom · V selection · R rectangle</div><div class='ex-toast' data-toast></div></div></main></div>` });
    const el = win.element;
    const wrap = el.querySelector('[data-wrap]');
    const canvas = el.querySelector('[data-canvas]');
    const ctx = canvas.getContext('2d');
    const panel = el.querySelector('[data-panel]');
    const empty = el.querySelector('[data-empty]');
    const toast = el.querySelector('[data-toast]');
    const nameEl = el.querySelector('[data-name]');
    const state = { tool: 'select', elements: [], selected: null, camera: { x: 80, y: 80, zoom: 1 }, draft: null, drag: null, history: [], redo: [], drawing: false, space: false, editing: null, name: 'Untitled drawing' };
    let dirtyTimer = 0, toastTimer = 0, raf = 0;
    function saveNow() {
        try { app.files.write('drawing.json', JSON.stringify({ elements: state.elements, camera: state.camera, name: state.name })); el.querySelector('[data-save]').textContent = 'Saved locally'; } catch { el.querySelector('[data-save]').textContent = 'Save failed'; }
    }
    function saveSoon() { el.querySelector('[data-save]').textContent = 'Saving…'; clearTimeout(dirtyTimer); dirtyTimer = setTimeout(saveNow, 450); }
    function load() {
        try {
            const s = JSON.parse(app.files.read('drawing.json') || 'null');
            if (!s) return;
            if (Array.isArray(s.elements)) state.elements = s.elements.filter(e => e && e.type);
            if (s.camera && Number.isFinite(s.camera.zoom)) state.camera = { x: Number(s.camera.x) || 0, y: Number(s.camera.y) || 0, zoom: clamp(Number(s.camera.zoom) || 1, .1, 4) };
            if (s.name) { state.name = s.name; nameEl.value = s.name; }
        } catch { /* start fresh */ }
    }
    function snapshot() { state.history.push(JSON.stringify(state.elements)); if (state.history.length > 80) state.history.shift(); state.redo.length = 0; }
    function undo() { if (!state.history.length) return; state.redo.push(JSON.stringify(state.elements)); state.elements = JSON.parse(state.history.pop()); state.selected = null; syncPanel(); queue(); saveSoon(); }
    function redo() { if (!state.redo.length) return; state.history.push(JSON.stringify(state.elements)); state.elements = JSON.parse(state.redo.pop()); state.selected = null; syncPanel(); queue(); saveSoon(); }
    function queue() { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; render(); }); }
    function toastMsg(t) { toast.textContent = t; toast.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('on'), 1600); }
    function resize() { const r = wrap.getBoundingClientRect(); const dpr = window.devicePixelRatio || 1; canvas.width = Math.max(1, Math.round(r.width * dpr)); canvas.height = Math.max(1, Math.round(r.height * dpr)); queue(); }
    function world(e) { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left - state.camera.x) / state.camera.zoom, y: (e.clientY - r.top - state.camera.y) / state.camera.zoom }; }
    function screen(p) { return { x: p.x * state.camera.zoom + state.camera.x, y: p.y * state.camera.zoom + state.camera.y }; }
    function setTool(t) { state.tool = t; el.querySelectorAll('[data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === t)); canvas.className = 'ex-canvas' + (t === 'select' ? ' select' : t === 'hand' ? ' hand' : ''); canvas.style.cursor = t === 'text' ? 'text' : t === 'hand' || t === 'select' ? '' : 'crosshair'; if (t !== 'select') { state.selected = null; syncPanel(); } queue(); }
    function selEl() { return state.elements.find(e => e.id === state.selected) || null; }
    function syncPanel() {
        const s = selEl();
        if (!s) { panel.hidden = true; return; }
        panel.hidden = false;
        el.querySelector('[data-el-type]').textContent = s.type;
        el.querySelectorAll('[data-stroke]').forEach(b => b.classList.toggle('on', b.dataset.stroke === s.stroke));
        el.querySelectorAll('[data-fill]').forEach(b => b.classList.toggle('on', b.dataset.fill === s.fill));
        el.querySelectorAll('[data-fs]').forEach(b => b.classList.toggle('on', b.dataset.fs === (s.fillStyle || 'solid')));
        el.querySelectorAll('[data-w]').forEach(b => b.classList.toggle('on', +b.dataset.w === s.strokeWidth));
        el.querySelectorAll('[data-dash]').forEach(b => b.classList.toggle('on', b.dataset.dash === (s.dash || 'solid')));
        el.querySelectorAll('[data-r]').forEach(b => b.classList.toggle('on', +b.dataset.r === (s.roughness || 0)));
        el.querySelector('[data-opacity]').value = Math.round((s.opacity == null ? 1 : s.opacity) * 100);
        el.querySelector('[data-opacity-label]').textContent = Math.round((s.opacity == null ? 1 : s.opacity) * 100) + '%';
    }
    function applyProp(key, value) { const s = selEl(); if (!s) return; snapshot(); s[key] = value; syncPanel(); queue(); saveSoon(); }
    function shapePath(c, elm) {
        if (elm.type === 'rect') c.rect(elm.x, elm.y, elm.w, elm.h);
        else if (elm.type === 'ellipse') c.ellipse(elm.x + elm.w / 2, elm.y + elm.h / 2, Math.abs(elm.w / 2), Math.abs(elm.h / 2), 0, 0, Math.PI * 2);
        else if (elm.type === 'diamond') { c.moveTo(elm.x + elm.w / 2, elm.y); c.lineTo(elm.x + elm.w, elm.y + elm.h / 2); c.lineTo(elm.x + elm.w / 2, elm.y + elm.h); c.lineTo(elm.x, elm.y + elm.h / 2); c.closePath(); }
    }
    function fillShape(c, elm) { c.beginPath(); shapePath(c, elm); }
    function hachure(c, elm) {
        const b = bounds(elm), gap = 7, cross = elm.fillStyle === 'cross';
        c.save(); c.beginPath(); shapePath(c, elm); c.clip();
        c.strokeStyle = elm.stroke; c.globalAlpha = (elm.opacity == null ? 1 : elm.opacity) * .55; c.lineWidth = Math.max(.7, elm.strokeWidth * .55);
        for (let i = -b.h; i < b.w + b.h; i += gap) { c.beginPath(); c.moveTo(b.x + i, b.y); c.lineTo(b.x + i + b.h, b.y + b.h); c.stroke(); if (cross) { c.beginPath(); c.moveTo(b.x + i, b.y + b.h); c.lineTo(b.x + i + b.h, b.y); c.stroke(); } }
        c.restore();
    }
    function roughStroke(c, elm, path, seed) {
        const rough = elm.roughness == null ? 1 : elm.roughness;
        c.save(); c.strokeStyle = elm.stroke; c.globalAlpha = elm.opacity == null ? 1 : elm.opacity; c.lineWidth = elm.strokeWidth || 2;
        c.lineCap = 'round'; c.lineJoin = 'round';
        if ((elm.dash || 'solid') === 'dashed') c.setLineDash([Math.max(6, (elm.strokeWidth || 2) * 4), Math.max(4, (elm.strokeWidth || 2) * 3)]);
        else if ((elm.dash || 'solid') === 'dotted') c.setLineDash([1, Math.max(4, (elm.strokeWidth || 2) * 3)]);
        if (rough === 0) { path(c, 0); c.restore(); return; }
        const amp = rough === 2 ? 2.4 : 1.2;
        for (let k = 0; k < 2; k++) { c.save(); c.translate((jitter(seed, k) - .5) * amp, (jitter(seed, k + 7) - .5) * amp); path(c, k); c.restore(); }
        c.restore();
    }
    function drawElement(c, elm, isDraft) {
        const seed = hash(elm.id || 'draft');
        c.save(); c.globalAlpha = elm.opacity == null ? 1 : elm.opacity;
        if (elm.type === 'text') {
            c.fillStyle = elm.stroke || '#1e1e1e'; c.font = (elm.fontSize || 20) + 'px ' + HAND; c.textBaseline = 'top';
            (elm.text || '').split('\n').forEach((line, i) => c.fillText(line, elm.x, elm.y + i * (elm.fontSize || 20) * 1.25));
            c.restore(); return;
        }
        if (elm.type === 'line' || elm.type === 'arrow') {
            const pts = elm.points;
            roughStroke(c, elm, (cc) => { cc.beginPath(); cc.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) cc.lineTo(pts[i][0], pts[i][1]); cc.stroke(); }, seed);
            if (elm.type === 'arrow' && pts.length > 1) {
                const a = pts[pts.length - 2], b = pts[pts.length - 1]; const ang = Math.atan2(b[1] - a[1], b[0] - a[0]); const len = 11 + (elm.strokeWidth || 2) * 2;
                c.save(); c.strokeStyle = elm.stroke; c.lineWidth = elm.strokeWidth || 2; c.lineCap = 'round';
                c.beginPath(); c.moveTo(b[0] - Math.cos(ang - .45) * len, b[1] - Math.sin(ang - .45) * len); c.lineTo(b[0], b[1]); c.lineTo(b[0] - Math.cos(ang + .45) * len, b[1] - Math.sin(ang + .45) * len); c.stroke(); c.restore();
            }
            c.restore(); return;
        }
        if (elm.type === 'draw') {
            const pts = elm.points; if (!pts || !pts.length) { c.restore(); return; }
            roughStroke(c, elm, (cc) => { cc.beginPath(); cc.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) cc.lineTo(pts[i][0], pts[i][1]); cc.stroke(); }, seed);
            c.restore(); return;
        }
        if (elm.fill && elm.fill !== 'transparent') { c.fillStyle = elm.fill; c.globalAlpha = (elm.opacity == null ? 1 : elm.opacity) * .7; fillShape(c, elm); c.fill(); c.globalAlpha = elm.opacity == null ? 1 : elm.opacity; }
        if (elm.fill && elm.fill !== 'transparent' && elm.fillStyle && elm.fillStyle !== 'solid') hachure(c, elm);
        const path = (cc) => { if (elm.type === 'rect') cc.rect(elm.x, elm.y, elm.w, elm.h); else if (elm.type === 'ellipse') cc.ellipse(elm.x + elm.w / 2, elm.y + elm.h / 2, Math.abs(elm.w / 2), Math.abs(elm.h / 2), 0, 0, Math.PI * 2); else if (elm.type === 'diamond') { cc.moveTo(elm.x + elm.w / 2, elm.y); cc.lineTo(elm.x + elm.w, elm.y + elm.h / 2); cc.lineTo(elm.x + elm.w / 2, elm.y + elm.h); cc.lineTo(elm.x, elm.y + elm.h / 2); cc.closePath(); } };
        roughStroke(c, elm, (cc) => { cc.beginPath(); path(cc); cc.stroke(); }, seed);
        c.restore();
    }
    function render() {
        const dpr = window.devicePixelRatio || 1; const w = canvas.width / dpr, h = canvas.height / dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
        const z = state.camera.zoom; const step = 20 * z; if (step > 7) { ctx.fillStyle = '#d8d8df'; for (let x = ((state.camera.x % step) + step) % step; x < w; x += step) for (let y = ((state.camera.y % step) + step) % step; y < h; y += step) { ctx.beginPath(); ctx.arc(x, y, z > 1.5 ? 1.4 : 1, 0, Math.PI * 2); ctx.fill(); } }
        ctx.setTransform(dpr * z, 0, 0, dpr * z, dpr * state.camera.x, dpr * state.camera.y);
        for (const e of state.elements) drawElement(ctx, e);
        if (state.draft) drawElement(ctx, state.draft, true);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const s = selEl();
        if (s) { const b = bounds(s); const p = screen(b); const q = screen({ x: b.x + b.w, y: b.y + b.h }); const pad = 6; ctx.strokeStyle = '#6965db'; ctx.lineWidth = 1; ctx.setLineDash([4, 3]); ctx.strokeRect(p.x - pad, p.y - pad, q.x - p.x + pad * 2, q.y - p.y + pad * 2); ctx.setLineDash([]); ctx.fillStyle = '#fff'; ctx.strokeStyle = '#6965db'; for (const [x, y] of [[q.x, q.y]]) { ctx.beginPath(); ctx.rect(x - 4, y - 4, 8, 8); ctx.fill(); ctx.stroke(); } }
        el.querySelector('[data-zoom]').textContent = Math.round(z * 100) + '%';
        empty.hidden = state.elements.length > 0 || !!state.draft;
    }
    function hit(w) {
        for (let i = state.elements.length - 1; i >= 0; i--) {
            const e = state.elements[i];
            if (e.type === 'line' || e.type === 'arrow') { for (let k = 1; k < e.points.length; k++) if (distSeg(w.x, w.y, e.points[k - 1][0], e.points[k - 1][1], e.points[k][0], e.points[k][1]) < 8 / state.camera.zoom + e.strokeWidth) return e; }
            else if (e.type === 'draw') { if (e.points.some(p => Math.hypot(w.x - p[0], w.y - p[1]) < 8 / state.camera.zoom + e.strokeWidth)) return e; }
            else if (inside(bounds(e), w.x, w.y)) return e;
        }
        return null;
    }
    function onResizeHandle(w) { const s = selEl(); if (!s || s.points || s.type === 'text') return false; const b = bounds(s); const q = { x: b.x + b.w, y: b.y + b.h }; return Math.abs(w.x - q.x) * state.camera.zoom < 9 && Math.abs(w.y - q.y) * state.camera.zoom < 9; }
    function startText(w, edit) {
        if (state.editing) return;
        let cancelled = false;
        const ta = document.createElement('textarea'); ta.className = 'ex-text'; ta.value = edit ? (edit.text || '') : '';
        const p = screen(w); ta.style.left = (p.x - 3) + 'px'; ta.style.top = (p.y - 2) + 'px'; ta.style.width = Math.max(140, (edit ? edit.w : 160)) + 'px'; ta.style.height = Math.max(34, (edit ? edit.h : 30)) + 'px';
        wrap.appendChild(ta); ta.focus(); if (edit) ta.select();
        state.editing = { ta, x: edit ? edit.x : w.x, y: edit ? edit.y : w.y, id: edit ? edit.id : null };
        const commit = () => {
            if (cancelled || !state.editing) return; const text = ta.value.replace(/\r/g, ''); const id = state.editing.id; const x = state.editing.x, y = state.editing.y;
            ta.remove(); state.editing = null; render();
            if (!text.trim()) { if (id) { snapshot(); state.elements = state.elements.filter(e => e.id !== id); state.selected = null; syncPanel(); queue(); saveSoon(); } return; }
            const fontSize = 20; const lines = text.split('\n'); ctx.font = fontSize + 'px ' + HAND; const width = Math.max(...lines.map(l => ctx.measureText(l).width)) + 10; const height = lines.length * fontSize * 1.25 + 4;
            if (id) { snapshot(); const e = state.elements.find(v => v.id === id); if (e) { e.text = text; e.w = width; e.h = height; } state.selected = id; }
            else { snapshot(); const e = { id: uid(), type: 'text', x, y, w: width, h: height, text, fontSize, stroke: '#1e1e1e', fill: 'transparent', strokeWidth: 2, roughness: 0, opacity: 1 }; state.elements.push(e); state.selected = e.id; }
            syncPanel(); queue(); saveSoon();
        };
        ta.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') { ev.preventDefault(); cancelled = true; ta.remove(); state.editing = null; render(); } else if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); ta.blur(); } });
        ta.addEventListener('blur', commit, { once: true });
    }
    function pointerDown(e) {
        if (e.button === 1 || state.space || state.tool === 'hand') { state.drag = { mode: 'pan', sx: e.clientX, sy: e.clientY, cx: state.camera.x, cy: state.camera.y }; canvas.classList.add('panning'); canvas.setPointerCapture(e.pointerId); return; }
        if (e.button !== 0) return;
        const w = world(e);
        if (state.editing) { state.editing.ta.blur(); return; }
        if (state.tool === 'text') { startText(w, null); return; }
        if (state.tool === 'eraser') { const h = hit(w); if (h) { snapshot(); state.elements = state.elements.filter(x => x.id !== h.id); state.selected = null; syncPanel(); queue(); saveSoon(); } return; }
        if (state.tool === 'select') {
            if (onResizeHandle(w)) { const s = selEl(); snapshot(); state.drag = { mode: 'resize', id: s.id, ox: w.x, oy: w.y, ow: s.w, oh: s.h }; canvas.setPointerCapture(e.pointerId); return; }
            const h = hit(w); if (h) { state.selected = h.id; syncPanel(); state.drag = { mode: 'move', id: h.id, ox: w.x, oy: w.y, ex: h.x, ey: h.y, points: h.points ? h.points.map(p => [p[0], p[1]]) : null }; snapshot(); canvas.setPointerCapture(e.pointerId); queue(); return; }
            state.selected = null; syncPanel(); queue(); return;
        }
        if (state.tool === 'draw') { state.draft = { id: uid(), type: 'draw', x: 0, y: 0, w: 0, h: 0, points: [[w.x, w.y]], stroke: '#1e1e1e', fill: 'transparent', strokeWidth: 2, roughness: 1, opacity: 1 }; state.drawing = true; canvas.setPointerCapture(e.pointerId); return; }
        if (state.tool === 'line' || state.tool === 'arrow') { state.draft = { id: uid(), type: state.tool, x: 0, y: 0, w: 0, h: 0, points: [[w.x, w.y], [w.x, w.y]], stroke: '#1e1e1e', fill: 'transparent', strokeWidth: 2, roughness: 1, opacity: 1 }; state.drawing = true; canvas.setPointerCapture(e.pointerId); return; }
        state.draft = { id: uid(), type: state.tool, x: w.x, y: w.y, w: 0, h: 0, stroke: '#1e1e1e', fill: 'transparent', fillStyle: 'solid', strokeWidth: 2, dash: 'solid', roughness: 1, opacity: 1 }; state.drawing = true; canvas.setPointerCapture(e.pointerId);
    }
    function pointerMove(e) {
        if (!state.drag && !state.drawing) return;
        const w = world(e);
        if (state.drag) {
            if (state.drag.mode === 'pan') { state.camera.x = state.drag.cx + e.clientX - state.drag.sx; state.camera.y = state.drag.cy + e.clientY - state.drag.sy; queue(); return; }
            const s = state.elements.find(x => x.id === state.drag.id); if (!s) return;
            if (state.drag.mode === 'move') { const dx = w.x - state.drag.ox, dy = w.y - state.drag.oy; s.x = state.drag.ex + dx; s.y = state.drag.ey + dy; if (s.points) s.points = state.drag.points.map(p => [p[0] + dx, p[1] + dy]); }
            else if (state.drag.mode === 'resize') { s.w = Math.max(8, state.drag.ow + w.x - state.drag.ox); s.h = Math.max(8, state.drag.oh + w.y - state.drag.oy); }
            queue(); return;
        }
        if (state.draft) {
            if (state.draft.type === 'draw') state.draft.points.push([w.x, w.y]);
            else if (state.draft.type === 'line' || state.draft.type === 'arrow') state.draft.points[1] = [w.x, w.y];
            else { state.draft.w = w.x - state.draft.x; state.draft.h = w.y - state.draft.y; }
            queue();
        }
    }
    function pointerUp() {
        if (state.drag) { const moved = state.drag.mode !== 'pan'; state.drag = null; canvas.classList.remove('panning'); if (moved) saveSoon(); queue(); return; }
        if (state.draft) {
            const d = state.draft; let keep = true;
            if (d.type === 'line' || d.type === 'arrow') keep = Math.hypot(d.points[1][0] - d.points[0][0], d.points[1][1] - d.points[0][1]) > 4;
            else if (d.type === 'draw') keep = d.points.length > 1;
            else { if (d.w < 0) { d.x += d.w; d.w = -d.w; } if (d.h < 0) { d.y += d.h; d.h = -d.h; } keep = d.w > 3 && d.h > 3; }
            if (keep) { snapshot(); state.elements.push(d); state.selected = d.id; syncPanel(); saveSoon(); }
            state.draft = null; state.drawing = false; queue();
        }
    }
    function zoomAt(factor, cx, cy) { const z = clamp(state.camera.zoom * factor, .1, 4); const r = canvas.getBoundingClientRect(); const px = (cx == null ? r.width / 2 : cx - r.left), py = (cy == null ? r.height / 2 : cy - r.top); state.camera.x = px - (px - state.camera.x) * (z / state.camera.zoom); state.camera.y = py - (py - state.camera.y) * (z / state.camera.zoom); state.camera.zoom = z; queue(); }
    function downloadPng() {
        if (!state.elements.length) { toastMsg('Draw something first.'); return; }
        const all = state.elements.map(bounds); const minX = Math.min(...all.map(b => b.x)) - 24, minY = Math.min(...all.map(b => b.y)) - 24, maxX = Math.max(...all.map(b => b.x + b.w)) + 24, maxY = Math.max(...all.map(b => b.y + b.h)) + 24;
        const s = 2, c = document.createElement('canvas'); c.width = Math.ceil((maxX - minX) * s); c.height = Math.ceil((maxY - minY) * s);
        const cc = c.getContext('2d'); cc.scale(s, s); cc.fillStyle = '#fff'; cc.fillRect(0, 0, maxX - minX, maxY - minY); cc.translate(-minX, -minY);
        for (const e of state.elements) drawElement(cc, e);
        c.toBlob((blob) => { if (!blob) { toastMsg('Could not export PNG.'); return; } const a = document.createElement('a'); const url = URL.createObjectURL(blob); a.href = url; a.download = (state.name || 'excalidraw') + '.png'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); toastMsg('PNG exported'); }, 'image/png');
    }
    function clearAll() { if (!state.elements.length) return; snapshot(); state.elements = []; state.selected = null; syncPanel(); queue(); saveSoon(); toastMsg('Canvas cleared'); }
    load();
    resize();
    syncPanel();
    const ro = new ResizeObserver(resize); ro.observe(wrap);
    canvas.addEventListener('pointerdown', pointerDown);
    canvas.addEventListener('pointermove', pointerMove);
    canvas.addEventListener('pointerup', pointerUp);
    canvas.addEventListener('pointercancel', pointerUp);
    canvas.addEventListener('dblclick', (e) => { const w = world(e); const h = hit(w); if (h && h.type === 'text') { state.selected = h.id; syncPanel(); startText(w, h); } });
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (e.ctrlKey || e.metaKey) zoomAt(e.deltaY < 0 ? 1.12 : .89, e.clientX, e.clientY); else { state.camera.x -= e.deltaX; state.camera.y -= e.deltaY; queue(); } }, { passive: false });
    el.querySelector('[data-tools]').addEventListener('click', (e) => { const b = e.target.closest('[data-tool]'); if (b) setTool(b.dataset.tool); });
    el.querySelector('[data-undo]').addEventListener('click', undo);
    el.querySelector('[data-redo]').addEventListener('click', redo);
    el.querySelector('[data-zoom-in]').addEventListener('click', () => zoomAt(1.15));
    el.querySelector('[data-zoom-out]').addEventListener('click', () => zoomAt(.87));
    el.querySelector('[data-zoom-reset]').addEventListener('click', () => { state.camera.zoom = 1; queue(); });
    el.querySelector('[data-export]').addEventListener('click', downloadPng);
    el.querySelector('[data-new]').addEventListener('click', async () => {
        if (state.elements.length) { const ok = await app.dialogs.confirm('New drawing', 'Clear the current canvas and start over? You can undo this.'); if (!ok) return; }
        clearAll();
    });
    nameEl.addEventListener('input', () => { state.name = nameEl.value || 'Untitled drawing'; saveSoon(); });
    el.querySelector('[data-stroke-swatches]').addEventListener('click', (e) => { const b = e.target.closest('[data-stroke]'); if (b) applyProp('stroke', b.dataset.stroke); });
    el.querySelector('[data-fill-swatches]').addEventListener('click', (e) => { const b = e.target.closest('[data-fill]'); if (b) applyProp('fill', b.dataset.fill); });
    el.querySelector('[data-fillstyle]').addEventListener('click', (e) => { const b = e.target.closest('[data-fs]'); if (b) applyProp('fillStyle', b.dataset.fs); });
    el.querySelector('[data-width]').addEventListener('click', (e) => { const b = e.target.closest('[data-w]'); if (b) applyProp('strokeWidth', +b.dataset.w); });
    el.querySelector('[data-dash]').addEventListener('click', (e) => { const b = e.target.closest('[data-dash]'); if (b) applyProp('dash', b.dataset.dash); });
    el.querySelector('[data-rough]').addEventListener('click', (e) => { const b = e.target.closest('[data-r]'); if (b) applyProp('roughness', +b.dataset.r); });
    el.querySelector('[data-opacity]').addEventListener('input', (e) => { const s = selEl(); if (!s) return; s.opacity = +e.target.value / 100; el.querySelector('[data-opacity-label]').textContent = e.target.value + '%'; queue(); saveSoon(); });
    el.querySelector('.ex-layer').addEventListener('click', (e) => { const b = e.target.closest('[data-layer]'); const s = selEl(); if (!b || !s) return; snapshot(); state.elements = state.elements.filter(x => x.id !== s.id); if (b.dataset.layer === 'front') state.elements.push(s); else state.elements.unshift(s); queue(); saveSoon(); });
    el.querySelector('[data-delete]').addEventListener('click', () => { const s = selEl(); if (!s) return; snapshot(); state.elements = state.elements.filter(x => x.id !== s.id); state.selected = null; syncPanel(); queue(); saveSoon(); });
    const onKeyUp = (e) => { if (!app.window.isFocused(win.id)) return; if (e.code === 'Space') { state.space = false; canvas.className = 'ex-canvas' + (state.tool === 'select' ? ' select' : state.tool === 'hand' ? ' hand' : ''); canvas.style.cursor = state.tool === 'text' ? 'text' : state.tool === 'hand' || state.tool === 'select' ? '' : 'crosshair'; } };
    const onBlur = () => { state.space = false; canvas.classList.remove('hand'); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    function onKey(e) {
        if (!app.window.isFocused(win.id)) return;
        const tag = (e.target && e.target.tagName) || ''; if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        if (tag === 'BUTTON' && (e.code === 'Space' || e.key === 'Enter')) return;
        if (e.code === 'Space') { e.preventDefault(); state.space = true; canvas.classList.add('hand'); return; }
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); saveNow(); toastMsg('Saved locally'); return; }
        if (e.key === 'Delete' || e.key === 'Backspace') { const s = selEl(); if (s) { e.preventDefault(); snapshot(); state.elements = state.elements.filter(x => x.id !== s.id); state.selected = null; syncPanel(); queue(); saveSoon(); } return; }
        if (e.key === 'Escape') { state.draft = null; state.drawing = false; state.selected = null; syncPanel(); queue(); return; }
        const map = { v: 'select', h: 'hand', r: 'rect', d: 'diamond', o: 'ellipse', a: 'arrow', l: 'line', p: 'draw', t: 'text', e: 'eraser' };
        if (map[e.key.toLowerCase()] && !e.ctrlKey && !e.metaKey) setTool(map[e.key.toLowerCase()]);
    }
    app.lifecycle.onWindowClose(win.id, () => { clearTimeout(dirtyTimer); clearTimeout(toastTimer); cancelAnimationFrame(raf); ro.disconnect(); document.removeEventListener('keydown', onKey); document.removeEventListener('keyup', onKeyUp); window.removeEventListener('blur', onBlur); saveNow(); });
}

export default { launch };