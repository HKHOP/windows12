// Web Sudoku — native classic Sudoku with pencil notes, timer and hints.
import { createApp } from '../../sdk/index.js';

const CSS = `
.ws{height:100%;display:flex;flex-direction:column;background:#eef3f8;color:#1f2a38;font:13px/1.45 Arial,'Segoe UI',sans-serif;overflow:hidden;container-type:inline-size}.ws *{box-sizing:border-box}.ws button{font:inherit;cursor:pointer}
.ws-head{flex:none;background:linear-gradient(180deg,#3478b5,#286498);color:#fff;box-shadow:0 2px 8px rgba(16,45,75,.22);z-index:2}.ws-top{height:58px;display:flex;align-items:center;gap:14px;padding:0 20px}.ws-brand{display:flex;align-items:center;gap:9px;font-size:22px;font-weight:800;letter-spacing:-.7px;text-shadow:0 1px 1px rgba(0,0,0,.16)}.ws-mark{width:30px;height:30px;border-radius:5px;background:#fff;color:#286498;display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(3,1fr);gap:1px;padding:3px;box-shadow:0 1px 4px rgba(0,0,0,.2)}.ws-mark i{background:#c9dced;border-radius:1px}.ws-mark i:nth-child(2),.ws-mark i:nth-child(4),.ws-mark i:nth-child(6),.ws-mark i:nth-child(8){background:#3478b5}.ws-brand small{font-size:10px;font-weight:600;opacity:.75;letter-spacing:.7px;text-transform:uppercase;margin-left:5px}.ws-grow{flex:1}.ws-head-stat{font-size:11px;color:#d5e6f5;white-space:nowrap}.ws-head-stat b{color:#fff;font-weight:700}
.ws-main{flex:1;overflow:auto;min-height:0}.ws-wrap{max-width:920px;margin:0 auto;padding:18px 20px 34px}.ws-toolbar{display:flex;align-items:center;gap:9px;flex-wrap:wrap;margin-bottom:12px}.ws-title{font-size:18px;font-weight:750;color:#1d4f7c;letter-spacing:-.3px}.ws-pill{display:inline-flex;align-items:center;gap:5px;border:1px solid #c8d8e8;background:#fff;color:#40617f;border-radius:999px;padding:4px 9px;font-size:10.5px;font-weight:650}.ws-pill .dot{width:6px;height:6px;border-radius:50%;background:#39a36a}.ws-diff{margin-left:auto;display:flex;align-items:center;gap:6px;color:#5e7891;font-size:11px}.ws-select{border:1px solid #c8d8e8;background:#fff;color:#2a4b6a;border-radius:5px;padding:5px 7px;font-size:11px;outline:0}
.ws-layout{display:grid;grid-template-columns:minmax(300px,1fr) 260px;gap:18px;align-items:start}.ws-board-card{background:#fff;border:1px solid #bfd2e4;border-radius:7px;padding:8px;box-shadow:0 3px 14px rgba(18,53,85,.13)}.ws-board{display:grid;grid-template-columns:repeat(9,1fr);aspect-ratio:1/1;width:100%;border:2px solid #1d4f7c;background:#1d4f7c;gap:1px;user-select:none}.ws-cell{position:relative;border:0;background:#fff;min-width:0;min-height:0;padding:0;display:grid;place-items:center;color:#1e5d94;font:500 clamp(18px,5.1cqw,30px)/1 Arial,sans-serif;outline:0}.ws-cell:nth-child(3n){border-right:2px solid #1d4f7c}.ws-cell:nth-child(9n){border-right:0}.ws-cell:nth-child(n+19):nth-child(-n+27),.ws-cell:nth-child(n+46):nth-child(-n+54){border-bottom:2px solid #1d4f7c}.ws-cell.given{color:#172b3e;font-weight:750;background:#f8fbfe}.ws-cell.sel{background:#bcd9f2;box-shadow:inset 0 0 0 3px #2a7fc4;z-index:1}.ws-cell.peer{background:#e6f1fb}.ws-cell.same{background:#d2e7f8}.ws-cell.conflict{color:#c62828}.ws-cell.wrong{color:#c62828}.ws-cell.hinted{color:#1f7a4a}.ws-cell .notes{position:absolute;inset:3px;display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(3,1fr);font:600 clamp(7px,1.65cqw,10px)/1 Arial;color:#5e86a8;pointer-events:none}.ws-cell .notes span{display:grid;place-items:center;opacity:0}.ws-cell .notes span.on{opacity:1}
.ws-side{display:flex;flex-direction:column;gap:11px}.ws-card{background:#fff;border:1px solid #c8d8e8;border-radius:7px;box-shadow:0 2px 7px rgba(18,53,85,.07);padding:11px}.ws-card h3{margin:0 0 8px;font-size:10px;letter-spacing:.8px;text-transform:uppercase;color:#728aa1;font-weight:750}.ws-num-pad{display:grid;grid-template-columns:repeat(3,1fr);gap:5px}.ws-num{border:1px solid #c5d6e6;background:#f9fcff;color:#205579;border-radius:5px;height:42px;font-size:21px;font-weight:650;position:relative}.ws-num:hover{background:#eaf3fb;border-color:#8bb6d8}.ws-num.done{opacity:.28;cursor:default}.ws-num small{position:absolute;right:4px;bottom:2px;font-size:8px;font-weight:600;color:#9aacbd}.ws-actions{display:grid;grid-template-columns:1fr 1fr;gap:5px}.ws-btn{border:1px solid #c5d6e6;background:#fff;color:#385c7b;border-radius:5px;padding:7px 6px;font-size:11px;font-weight:650}.ws-btn:hover{background:#f0f6fb}.ws-btn.on{border-color:#2a7fc4;background:#e0effb;color:#175b91}.ws-btn.wide{grid-column:1/-1}.ws-btn.primary{border-color:#286498;background:#286498;color:#fff}.ws-btn.primary:hover{background:#1e537f}.ws-timer{font:700 27px/1 'Cascadia Code','Consolas',monospace;color:#204f76;text-align:center;letter-spacing:1px;margin:2px 0 6px}.ws-timer-sub{text-align:center;color:#8ba1b5;font-size:10px}.ws-progress{height:5px;border-radius:4px;background:#e4edf5;overflow:hidden;margin-top:8px}.ws-progress i{display:block;height:100%;background:#3d9a68;width:0;transition:width .15s}.ws-stats{display:flex;justify-content:space-between;color:#7b91a6;font-size:10px;margin-top:6px}.ws-stats b{color:#3d5c78}
.ws-overlay{position:absolute;inset:0;background:rgba(240,246,251,.94);display:none;place-items:center;z-index:5;border-radius:6px}.ws-overlay.on{display:grid}.ws-overlay-card{text-align:center;padding:22px 26px;max-width:300px}.ws-overlay-card h2{font-size:21px;margin:0 0 5px;color:#204f76}.ws-overlay-card p{color:#6d8499;font-size:12px;margin:0 0 14px}.ws-overlay-actions{display:flex;gap:7px;justify-content:center}.ws-board-wrap{position:relative}.ws-foot{display:flex;align-items:center;gap:8px;margin-top:9px;color:#8ba1b5;font-size:10px}.ws-foot .grow{flex:1}.ws-msg{color:#4f718d;font-size:11px;min-height:16px}
.ws-loading{position:absolute;inset:0;background:#f5faff;display:grid;place-items:center;z-index:8;border-radius:6px;color:#3f6b8e;font-size:12px}.ws-loading .spin{width:22px;height:22px;border:3px solid #d4e5f2;border-top-color:#2a7fc4;border-radius:50%;animation:wsSpin .8s linear infinite;margin:0 auto 8px}@keyframes wsSpin{to{transform:rotate(360deg)}}
@container(max-width:720px){.ws-top{height:50px;padding:0 12px}.ws-brand{font-size:18px}.ws-brand small,.ws-head-stat{display:none}.ws-wrap{padding:12px}.ws-layout{grid-template-columns:1fr}.ws-side{display:grid;grid-template-columns:1fr 1fr;align-items:start}.ws-side .ws-card:first-child{grid-column:1/-1}.ws-timer{font-size:23px}.ws-num{height:38px}.ws-diff{margin-left:0}.ws-title{font-size:16px}}@container(max-width:440px){.ws-side{grid-template-columns:1fr}.ws-toolbar{gap:6px}.ws-cell{font-size:clamp(17px,7.5cqw,26px)}}
`;

function shuffled(a) { const x = a.slice(); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; }
function usedMask(g, idx) { let mask = 0; const r = Math.floor(idx / 9), c = idx % 9, br = Math.floor(r / 3) * 3, bc = Math.floor(c / 3) * 3; for (let i = 0; i < 9; i++) { const a = g[r * 9 + i]; if (a) mask |= 1 << a; const b = g[i * 9 + c]; if (b) mask |= 1 << b; } for (let rr = br; rr < br + 3; rr++) for (let cc = bc; cc < bc + 3; cc++) { const v = g[rr * 9 + cc]; if (v) mask |= 1 << v; } return mask; }
function popcount(x) { let n = 0; while (x) { x &= x - 1; n++; } return n; }
function countSolutions(g, limit) {
    let count = 0;
    function search() {
        let best = -1, bestMask = 0, bestCount = 10;
        for (let i = 0; i < 81; i++) {
            if (g[i]) continue;
            const avail = 0x3FE & ~usedMask(g, i);
            if (!avail) return;
            const n = popcount(avail);
            if (n < bestCount) { best = i; bestMask = avail; bestCount = n; if (n === 1) break; }
        }
        if (best < 0) { count++; return; }
        for (let n = 1; n <= 9; n++) {
            if (!(bestMask & (1 << n))) continue;
            g[best] = n; search(); g[best] = 0;
            if (count >= limit) return;
        }
    }
    search();
    return count;
}
function solvedGrid() {
    const g = new Int8Array(81);
    function fill() {
        let best = -1, bestMask = 0, bestCount = 10;
        for (let i = 0; i < 81; i++) {
            if (g[i]) continue;
            const avail = 0x3FE & ~usedMask(g, i);
            if (!avail) return false;
            const n = popcount(avail);
            if (n < bestCount) { best = i; bestMask = avail; bestCount = n; }
        }
        if (best < 0) return true;
        const nums = shuffled([1, 2, 3, 4, 5, 6, 7, 8, 9]);
        for (const n of nums) { if (!(bestMask & (1 << n))) continue; g[best] = n; if (fill()) return true; g[best] = 0; }
        return false;
    }
    fill();
    return g;
}
function makePuzzle(target) {
    const solution = solvedGrid();
    const puzzle = Int8Array.from(solution);
    let removed = 0;
    for (const i of shuffled([...Array(81).keys()])) {
        if (removed >= target) break;
        const old = puzzle[i];
        puzzle[i] = 0;
        if (countSolutions(Int8Array.from(puzzle), 2) !== 1) puzzle[i] = old;
        else removed++;
    }
    return { puzzle, solution };
}
const DIFFS = { easy: { label: 'Easy', remove: 40 }, medium: { label: 'Medium', remove: 46 }, hard: { label: 'Hard', remove: 52 }, evil: { label: 'Evil', remove: 56 } };
const fmt = (s) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');

function launch() {
    const app = createApp({ id: 'websudoku', name: 'Web Sudoku' });
    const existing = app.window.open()[0]; if (existing) { app.window.focus(existing.id); return; }
    const win = app.window.create({ title: 'Web Sudoku', icon: app.icon(), width: 890, height: 780, minWidth: 380, minHeight: 460, content: `<div class='ws'><style>${CSS}</style><header class='ws-head'><div class='ws-top'><div class='ws-brand'><span class='ws-mark'><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span>Web Sudoku<small>classic puzzles</small></div><div class='ws-grow'></div><div class='ws-head-stat'>Difficulty <b data-head-diff>Medium</b></div></div></header><main class='ws-main'><div class='ws-wrap'><div class='ws-toolbar'><span class='ws-title'>Classic Sudoku</span><span class='ws-pill'><span class='dot'></span>Offline</span><div class='ws-diff'>Difficulty<select class='ws-select' data-difficulty><option value='easy'>Easy</option><option value='medium' selected>Medium</option><option value='hard'>Hard</option><option value='evil'>Evil</option></select></div></div><div class='ws-layout'><div class='ws-board-card'><div class='ws-board-wrap'><div class='ws-board' data-board></div><div class='ws-loading' data-loading><div><div class='spin'></div>Generating a puzzle…</div></div><div class='ws-overlay' data-overlay><div class='ws-overlay-card'><h2 data-overlay-title>Paused</h2><p data-overlay-text>The timer is stopped.</p><div class='ws-overlay-actions'><button class='ws-btn primary' data-overlay-action>Resume</button></div></div></div></div><div class='ws-foot'><span class='ws-msg' data-msg>Select a cell, then enter a number.</span><span class='grow'></span><span data-progress-text>0 / 81</span></div></div><aside class='ws-side'><div class='ws-card'><h3>Time</h3><div class='ws-timer' data-timer>0:00</div><div class='ws-timer-sub' data-timer-sub>Medium · 0 mistakes</div><div class='ws-progress'><i data-progress></i></div><div class='ws-stats'><span>Filled <b data-filled>0</b></span><span>Pauses <b data-pauses>0</b></span></div></div><div class='ws-card'><h3>Numbers</h3><div class='ws-num-pad' data-numpad></div><div style='margin-top:6px' class='ws-actions'><button class='ws-btn on' data-notes>Notes</button><button class='ws-btn' data-erase>Erase</button><button class='ws-btn' data-undo>Undo</button><button class='ws-btn' data-hint>Hint</button><button class='ws-btn wide' data-check>Check puzzle</button><button class='ws-btn wide' data-pause>Pause</button><button class='ws-btn primary wide' data-new>New game</button></div></div><div class='ws-card'><h3>How to play</h3><div style='font-size:11px;line-height:1.55;color:#6d8499'>Fill every row, column and 3×3 box with the digits 1–9. Use Notes for pencil marks. Keyboard arrows and 1–9 work too.</div></div></aside></div></div></main></div>` });
    const el = win.element;
    const boardEl = el.querySelector('[data-board]');
    const overlay = el.querySelector('[data-overlay]');
    const loading = el.querySelector('[data-loading]');
    const msgEl = el.querySelector('[data-msg]');
    const numpad = el.querySelector('[data-numpad]');
    const difficultyEl = el.querySelector('[data-difficulty]');
    const state = { puzzle: null, solution: null, values: null, notes: null, selected: -1, notesMode: false, hinted: new Set(), history: [], seconds: 0, paused: false, complete: false, mistakes: 0, pauses: 0, difficulty: 'medium', checkSet: new Set() };
    let timerId = 0, lastSave = 0, genTimer = 0, genSeq = 0;
    function save() {
        if (!state.puzzle) return;
        try { app.files.write('game.json', JSON.stringify({ puzzle: [...state.puzzle], solution: [...state.solution], values: [...state.values], notes: [...state.notes], seconds: state.seconds, difficulty: state.difficulty, mistakes: state.mistakes, complete: state.complete, hinted: [...state.hinted], pauses: state.pauses })); } catch { /* ignore */ }
    }
    function load() {
        try { const s = JSON.parse(app.files.read('game.json') || 'null'); if (!s || !Array.isArray(s.puzzle) || s.puzzle.length !== 81 || !Array.isArray(s.solution) || s.solution.length !== 81 || !Array.isArray(s.values) || s.values.length !== 81) return false; state.puzzle = Int8Array.from(s.puzzle); state.solution = Int8Array.from(s.solution); state.values = Int8Array.from(s.values); state.notes = Uint16Array.from(Array.isArray(s.notes) && s.notes.length === 81 ? s.notes : Array(81).fill(0)); state.seconds = Math.max(0, Number(s.seconds) || 0); state.difficulty = DIFFS[s.difficulty] ? s.difficulty : 'medium'; state.mistakes = Number(s.mistakes) || 0; state.complete = !!s.complete; state.hinted = new Set(Array.isArray(s.hinted) ? s.hinted : []); state.pauses = Number(s.pauses) || 0; return true; } catch { return false; }
    }
    function snapshot() { state.history.push({ values: [...state.values], notes: [...state.notes], mistakes: state.mistakes, hinted: [...state.hinted] }); if (state.history.length > 120) state.history.shift(); }
    function updateNumpad() {
        const counts = Array(10).fill(0); for (const v of state.values) if (v) counts[v]++;
        numpad.innerHTML = Array.from({ length: 9 }, (_, i) => { const n = i + 1; const left = 9 - counts[n]; return `<button class='ws-num${left <= 0 ? ' done' : ''}' data-num='${n}' aria-label='${n}'>${n}<small>${left > 0 ? left : '✓'}</small></button>`; }).join('');
    }
    function conflicts() {
        const bad = new Set();
        const groups = [];
        for (let r = 0; r < 9; r++) groups.push([...Array(9)].map((_, c) => r * 9 + c));
        for (let c = 0; c < 9; c++) groups.push([...Array(9)].map((_, r) => r * 9 + c));
        for (let br = 0; br < 3; br++) for (let bc = 0; bc < 3; bc++) { const g = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) g.push((br * 3 + r) * 9 + bc * 3 + c); groups.push(g); }
        for (const g of groups) { const seen = new Map(); for (const i of g) { const v = state.values[i]; if (!v) continue; if (seen.has(v)) { bad.add(i); bad.add(seen.get(v)); } else seen.set(v, i); } }
        return bad;
    }
    function selectedIndex() { return state.selected; }
    function render(full) {
        if (!state.values) return;
        const bad = conflicts();
        const sel = selectedIndex(); const selVal = sel >= 0 ? state.values[sel] : 0;
        const sr = sel >= 0 ? Math.floor(sel / 9) : -1, sc = sel >= 0 ? sel % 9 : -1;
        const br = sel >= 0 ? Math.floor(sr / 3) * 3 : -1, bc = sel >= 0 ? Math.floor(sc / 3) * 3 : -1;
        boardEl.innerHTML = Array.from({ length: 81 }, (_, i) => {
            const v = state.values[i], given = state.puzzle[i] !== 0;
            const r = Math.floor(i / 9), c = i % 9;
            const peer = sel >= 0 && (r === sr || c === sc || (Math.floor(r / 3) * 3 === br && Math.floor(c / 3) * 3 === bc));
            const classes = ['ws-cell']; if (given) classes.push('given'); if (i === sel) classes.push('sel'); else if (peer) classes.push('peer'); if (v && v === selVal && i !== sel) classes.push('same'); if (bad.has(i) || state.checkSet.has(i)) classes.push('conflict'); if (state.hinted.has(i)) classes.push('hinted');
            const notes = Array.from({ length: 9 }, (_, k) => `<span class='${state.notes[i] & (1 << (k + 1)) ? 'on' : ''}'>${k + 1}</span>`).join('');
            return `<button class='${classes.join(' ')}' data-cell='${i}' aria-label='Row ${r + 1}, column ${c + 1}${v ? ', ' + v : ''}'>${v ? `<span class='val'>${v}</span>` : `<span class='notes'>${notes}</span>`}</button>`;
        }).join('');
        const filled = state.values.filter(Boolean).length;
        el.querySelector('[data-filled]').textContent = filled;
        el.querySelector('[data-progress]').style.width = Math.round(filled / 81 * 100) + '%';
        el.querySelector('[data-progress-text]').textContent = filled + ' / 81';
        el.querySelector('[data-timer]').textContent = fmt(state.seconds);
        el.querySelector('[data-timer-sub]').textContent = DIFFS[state.difficulty].label + ' · ' + state.mistakes + (state.mistakes === 1 ? ' mistake' : ' mistakes');
        el.querySelector('[data-head-diff]').textContent = DIFFS[state.difficulty].label;
        el.querySelector('[data-pauses]').textContent = state.pauses;
        updateNumpad();
        if (state.complete) showOverlay('Solved!', 'You finished this ' + DIFFS[state.difficulty].label.toLowerCase() + ' puzzle in ' + fmt(state.seconds) + '.', 'Play another');
        else if (!state.paused) overlay.classList.remove('on');
    }
    function newGame(diff) {
        if (diff) state.difficulty = diff; difficultyEl.value = state.difficulty; const seq = ++genSeq;
        loading.style.display = 'grid'; overlay.classList.remove('on'); msgEl.textContent = 'Generating a unique puzzle…'; clearTimeout(genTimer);
        genTimer = setTimeout(() => {
            if (seq !== genSeq) return;
            const p = makePuzzle(DIFFS[state.difficulty].remove);
            state.puzzle = p.puzzle; state.solution = p.solution; state.values = Int8Array.from(p.puzzle); state.notes = new Uint16Array(81); state.selected = -1; state.notesMode = false; state.checkSet = new Set(); state.hinted = new Set(); state.history = []; state.seconds = 0; state.paused = false; state.complete = false; state.mistakes = 0; state.pauses = 0; lastSave = 0;
            el.querySelector('[data-notes]').classList.remove('on'); loading.style.display = 'none'; msgEl.textContent = 'Select a cell, then enter a number.'; render(); save();
        }, 40);
    }
    function showOverlay(title, text, action) { el.querySelector('[data-overlay-title]').textContent = title; el.querySelector('[data-overlay-text]').textContent = text; el.querySelector('[data-overlay-action]').textContent = action; overlay.classList.add('on'); }
    function fill(n) {
        const i = state.selected; if (i < 0 || state.puzzle[i] || state.complete || state.paused) return;
        if (state.notesMode) { snapshot(); state.notes[i] ^= 1 << n; state.values[i] = 0; state.hinted.delete(i); state.checkSet = new Set(); msgEl.textContent = 'Pencil note ' + n + ' toggled.'; render(); save(); return; }
        snapshot();
        state.values[i] = n; state.notes[i] = 0; state.hinted.delete(i); state.checkSet = new Set();
        if (n !== state.solution[i]) { state.mistakes++; msgEl.textContent = 'That number does not fit here.'; } else msgEl.textContent = '';
        if (state.values.every((v, k) => v === state.solution[k])) state.complete = true;
        render(); save();
    }
    function erase() { const i = state.selected; if (i < 0 || state.puzzle[i] || state.paused || state.complete) return; snapshot(); state.values[i] = 0; state.notes[i] = 0; state.hinted.delete(i); state.checkSet.delete(i); render(); save(); }
    function undo() { const h = state.history.pop(); if (!h) { msgEl.textContent = 'Nothing to undo.'; return; } state.values = Int8Array.from(h.values); state.notes = Uint16Array.from(h.notes); state.mistakes = h.mistakes; state.hinted = new Set(h.hinted); state.checkSet = new Set(); state.complete = false; render(); save(); }
    function hint() { const i = state.selected >= 0 && !state.values[state.selected] ? state.selected : state.values.findIndex((v, k) => !v); if (i < 0 || state.paused || state.complete) return; snapshot(); state.values[i] = state.solution[i]; state.notes[i] = 0; state.hinted.add(i); msgEl.textContent = 'Filled one cell from the solution.'; if (state.values.every((v, k) => v === state.solution[k])) state.complete = true; render(); save(); }
    function check() { const wrong = new Set(); for (let i = 0; i < 81; i++) if (state.values[i] && state.values[i] !== state.solution[i]) wrong.add(i); state.checkSet = wrong; render(); msgEl.textContent = wrong.size ? wrong.size + ' cell' + (wrong.size === 1 ? ' is' : 's are') + ' incorrect.' : 'Everything you entered is correct.'; }
    function togglePause() { if (state.complete) return; if (!state.paused) { state.paused = true; state.pauses++; showOverlay('Paused', 'The timer is stopped. Take your time.', 'Resume'); save(); } else { state.paused = false; overlay.classList.remove('on'); } }
    function tick() { if (state.paused || state.complete || !state.values) return; state.seconds++; el.querySelector('[data-timer]').textContent = fmt(state.seconds); if (state.seconds - lastSave >= 10) { lastSave = state.seconds; save(); } }
    function selectCell(i) { if (state.paused || state.complete) return; state.selected = i; render(); }
    function move(dr, dc) { let i = state.selected; if (i < 0) i = 40; let r = Math.floor(i / 9), c = i % 9; r = (r + dr + 9) % 9; c = (c + dc + 9) % 9; selectCell(r * 9 + c); }
    load();
    if (!state.puzzle) newGame('medium'); else { difficultyEl.value = state.difficulty; render(); if (state.complete) { showOverlay('Solved!', 'You finished this ' + DIFFS[state.difficulty].label.toLowerCase() + ' puzzle in ' + fmt(state.seconds) + '.', 'Play another'); } }
    el.querySelector('[data-difficulty]').addEventListener('change', (e) => newGame(e.target.value));
    el.querySelector('[data-numpad]').addEventListener('click', (e) => { const b = e.target.closest('[data-num]'); if (b) fill(Number(b.dataset.num)); });
    boardEl.addEventListener('click', (e) => { const c = e.target.closest('[data-cell]'); if (c) selectCell(Number(c.dataset.cell)); });
    el.querySelector('[data-notes]').addEventListener('click', (e) => { state.notesMode = !state.notesMode; e.currentTarget.classList.toggle('on', state.notesMode); msgEl.textContent = state.notesMode ? 'Pencil notes are on.' : 'Pencil notes are off.'; });
    el.querySelector('[data-erase]').addEventListener('click', erase);
    el.querySelector('[data-undo]').addEventListener('click', undo);
    el.querySelector('[data-hint]').addEventListener('click', hint);
    el.querySelector('[data-check]').addEventListener('click', check);
    el.querySelector('[data-pause]').addEventListener('click', togglePause);
    el.querySelector('[data-new]').addEventListener('click', () => newGame(state.difficulty));
    el.querySelector('[data-overlay-action]').addEventListener('click', () => { if (state.complete) newGame(state.difficulty); else togglePause(); });
    el.addEventListener('keydown', (e) => {
        if (e.target.matches('select,textarea,input')) return;
        const mod = e.ctrlKey || e.metaKey || e.altKey;
        if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); return; }
        if (mod) return;
        if (e.key === 'ArrowUp') { e.preventDefault(); move(-1, 0); } else if (e.key === 'ArrowDown') { e.preventDefault(); move(1, 0); } else if (e.key === 'ArrowLeft') { e.preventDefault(); move(0, -1); } else if (e.key === 'ArrowRight') { e.preventDefault(); move(0, 1); } else if (/^[1-9]$/.test(e.key)) { e.preventDefault(); fill(Number(e.key)); } else if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); erase(); } else if (e.key.toLowerCase() === 'n') { e.preventDefault(); el.querySelector('[data-notes]').click(); }
    });
    timerId = setInterval(tick, 1000);
    app.lifecycle.onWindowClose(win.id, () => { clearInterval(timerId); clearTimeout(genTimer); genSeq++; save(); });
}

export default { launch };