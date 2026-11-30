// regex101 — native ECMAScript regex tester with matches, explanations and a quick reference.
import { createApp } from '../../sdk/index.js';

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const FLAGS = ['g', 'i', 'm', 's', 'u', 'y'];
const DEFAULT_PATTERN = '[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}';
const DEFAULT_TEXT = 'Contact support@example.com or sales@regex101.dev for help.\nInvalid: not-an-email, user@, @example.com\nMore: alex+news@mail.co.uk';
const SAMPLES = [
    { name: 'Email address', pattern: '[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}', text: DEFAULT_TEXT },
    { name: 'URL', pattern: 'https?:\\/\\/[^\\s]+', text: 'Visit https://regex101.com or http://example.com/path?q=1 for docs.' },
    { name: 'Date (YYYY-MM-DD)', pattern: '\\b\\d{4}-\\d{2}-\\d{2}\\b', text: 'Released 2026-11-29. Previous 2025-01-15. Invalid 2026-1-2.' },
    { name: 'HTML tag', pattern: '<\\/?[a-z][^>]*>', text: '<div class="card"><h2>Hello</h2><p>Native app</p></div>' },
    { name: 'IPv4 address', pattern: '\\b(?:\\d{1,3}\\.){3}\\d{1,3}\\b', text: 'Gateway 192.168.1.1, DNS 8.8.8.8, local 127.0.0.1.' },
    { name: 'Duplicate words', pattern: '\\b(\\w+)\\s+\\1\\b', text: 'This is is a test test of repeated repeated words.' }
];

const CSS = `
.rx{height:100%;display:flex;flex-direction:column;background:#1e1e1e;color:#d4d4d4;font:13px/1.45 'Segoe UI',Arial,sans-serif;overflow:hidden;container-type:inline-size}.rx *{box-sizing:border-box}.rx button,.rx input,.rx select,.rx textarea{font:inherit}.rx button{cursor:pointer}
.rx-head{flex:none;display:flex;align-items:center;gap:12px;height:48px;padding:0 16px;background:#252526;border-bottom:1px solid #37373d;z-index:2}.rx-logo{display:flex;align-items:baseline;gap:1px;color:#f0f0f0;font:750 19px/1 'Segoe UI',Arial,sans-serif;letter-spacing:-.6px}.rx-logo b{color:#f8a100;font-weight:750}.rx-logo span{font-size:9px;color:#858585;font-weight:500;letter-spacing:.6px;margin-left:7px;text-transform:uppercase}.rx-head .grow{flex:1}.rx-flavor{display:flex;align-items:center;gap:5px;color:#858585;font-size:10.5px}.rx-flavor select{background:#1e1e1e;color:#cfcfcf;border:1px solid #414141;border-radius:3px;padding:3px 5px;font-size:10.5px;outline:0}.rx-head-btn{border:1px solid #414141;background:#2d2d30;color:#c8c8c8;border-radius:3px;padding:5px 8px;font-size:10.5px}.rx-head-btn:hover{background:#3a3a3d}
.rx-body{flex:1;display:grid;grid-template-columns:minmax(340px,1.15fr) minmax(300px,.85fr);min-height:0}.rx-left{display:flex;flex-direction:column;min-width:0;min-height:0;border-right:1px solid #37373d}.rx-pattern-wrap{flex:none;background:#252526;border-bottom:1px solid #37373d;padding:9px 12px}.rx-pattern-row{display:flex;align-items:center;background:#1e1e1e;border:1px solid #454545;border-radius:3px;overflow:hidden}.rx-pattern-row:focus-within{border-color:#f8a100}.rx-slash{color:#858585;font:14px/1 'Cascadia Code','Consolas',monospace;padding:0 7px;user-select:none}.rx-pattern{flex:1;min-width:0;background:transparent;border:0;outline:0;color:#ce9178;padding:8px 0;font:13px/1.4 'Cascadia Code','Consolas',monospace;letter-spacing:.1px}.rx-flags{display:flex;align-items:center;gap:2px;padding:0 5px 0 0}.rx-flag{width:22px;height:24px;border:1px solid transparent;background:transparent;color:#777;border-radius:2px;font:600 10.5px/1 'Cascadia Code','Consolas',monospace;padding:0}.rx-flag:hover{color:#d4d4d4;background:#2d2d30}.rx-flag.on{color:#1e1e1e;background:#f8a100;border-color:#f8a100}.rx-under{display:flex;align-items:center;gap:6px;margin-top:5px;color:#777;font-size:9.5px}.rx-under .grow{flex:1}.rx-under a,.rx-under button{color:#569cd6;background:none;border:0;padding:0;font-size:9.5px;text-decoration:none;cursor:pointer}.rx-under button:hover{text-decoration:underline}
.rx-editor-head{flex:none;display:flex;align-items:center;gap:7px;padding:6px 12px;background:#252526;border-bottom:1px solid #37373d;color:#858585;font-size:10px;text-transform:uppercase;letter-spacing:.6px}.rx-editor-head .grow{flex:1}.rx-editor-head button{background:none;border:0;color:#8a8a8a;font-size:10px;padding:2px 3px}.rx-editor-head button:hover{color:#d4d4d4}.rx-editor{flex:1;min-height:0;display:flex;flex-direction:column;background:#1e1e1e}.rx-text{flex:1;width:100%;min-height:120px;resize:none;border:0;outline:0;background:#1e1e1e;color:#d4d4d4;padding:9px 12px;font:12.5px/1.65 'Cascadia Code','Consolas',monospace;white-space:pre;tab-size:4;overflow:auto}.rx-text::selection{background:#264f78}.rx-highlight{flex:none;max-height:34%;overflow:auto;border-top:1px solid #37373d;background:#1b1b1b;padding:8px 12px;font:12.5px/1.65 'Cascadia Code','Consolas',monospace;white-space:pre-wrap;word-break:break-word;color:#a8a8a8}.rx-highlight mark{background:rgba(248,161,0,.33);color:#fff;border-radius:2px;padding:0 1px;cursor:pointer}.rx-highlight mark.sel{background:#f8a100;color:#1e1e1e}.rx-highlight mark.err{background:rgba(244,71,71,.35);color:#ffd7d7}.rx-highlight .empty{color:#5e5e5e;font-style:italic}
.rx-right{display:flex;flex-direction:column;min-width:0;min-height:0;background:#252526}.rx-tabs{flex:none;display:flex;height:35px;border-bottom:1px solid #37373d;background:#1e1e1e}.rx-tab{flex:1;border:0;border-right:1px solid #333;background:transparent;color:#858585;font-size:10px;font-weight:600;text-transform:uppercase;letter-spacing:.45px;padding:0 4px}.rx-tab:hover{color:#d4d4d4;background:#252526}.rx-tab.on{color:#f8a100;background:#252526;box-shadow:inset 0 -2px #f8a100}.rx-panel{flex:1;overflow:auto;padding:10px}.rx-status{flex:none;display:flex;align-items:center;gap:8px;height:29px;padding:0 11px;border-top:1px solid #37373d;background:#252526;color:#858585;font-size:10px}.rx-status .grow{flex:1}.rx-status .ok{color:#4ec9b0}.rx-status .bad{color:#f48771}.rx-empty{color:#666;font-size:11px;padding:10px 2px;line-height:1.6}
.rx-error{border:1px solid #5a2e2e;background:#2d1b1b;color:#f48771;border-radius:3px;padding:8px;font:11px/1.5 'Cascadia Code','Consolas',monospace;white-space:pre-wrap}.rx-match{background:#1b1b1b;border:1px solid #37373d;border-radius:3px;margin-bottom:5px;overflow:hidden}.rx-match.on{border-color:#f8a100}.rx-match-head{display:flex;align-items:center;gap:6px;padding:5px 7px;background:#242424;border-bottom:1px solid #333;font-size:10px;color:#858585}.rx-match-head b{color:#f8a100;font-weight:650}.rx-match-head .grow{flex:1}.rx-match-head .idx{color:#666;font:9.5px 'Cascadia Code','Consolas',monospace}.rx-match-val{padding:5px 7px;color:#ce9178;font:11px/1.5 'Cascadia Code','Consolas',monospace;white-space:pre-wrap;word-break:break-word;max-height:110px;overflow:auto}.rx-groups{padding:0 7px 5px}.rx-group{display:flex;gap:6px;font:10.5px/1.55 'Cascadia Code','Consolas',monospace;border-top:1px solid #2c2c2c;padding:2px 0}.rx-group .gn{color:#569cd6;flex:none;min-width:24px}.rx-group .gv{color:#b5cea8;word-break:break-all;white-space:pre-wrap}.rx-group .gv.none{color:#666;font-style:italic}
.rx-expl{width:100%;border-collapse:collapse;font-size:11px}.rx-expl tr{border-bottom:1px solid #303030}.rx-expl td{padding:4px 3px;vertical-align:top}.rx-expl td:first-child{width:38%;color:#f8a100;font:10.5px/1.45 'Cascadia Code','Consolas',monospace;word-break:break-all}.rx-expl td:last-child{color:#b0b0b0;font-size:10.5px;line-height:1.45}.rx-quick h3{margin:10px 0 4px;color:#569cd6;font-size:10px;text-transform:uppercase;letter-spacing:.5px}.rx-quick h3:first-child{margin-top:0}.rx-quick .qrow{display:grid;grid-template-columns:105px 1fr;gap:7px;padding:2px 0;border-bottom:1px solid #2d2d2d;font-size:10.5px}.rx-quick code{color:#ce9178;font:10.5px 'Cascadia Code','Consolas',monospace}.rx-quick span{color:#9a9a9a}.rx-sub{margin-bottom:7px}.rx-sub label{display:block;font-size:9.5px;color:#858585;text-transform:uppercase;letter-spacing:.5px;margin-bottom:3px}.rx-sub input{width:100%;background:#1e1e1e;border:1px solid #414141;border-radius:3px;color:#d4d4d4;padding:6px 7px;outline:0;font:11.5px 'Cascadia Code','Consolas',monospace}.rx-sub input:focus{border-color:#f8a100}.rx-sub-out{background:#1b1b1b;border:1px solid #37373d;border-radius:3px;padding:7px;color:#b5cea8;font:11px/1.55 'Cascadia Code','Consolas',monospace;white-space:pre-wrap;word-break:break-word;min-height:34px;max-height:150px;overflow:auto}
@container(max-width:760px){.rx-head{padding:0 9px;gap:7px;height:43px}.rx-logo{font-size:16px}.rx-logo span{display:none}.rx-flavor{display:none}.rx-head-btn{padding:4px 6px}.rx-body{grid-template-columns:1fr;grid-template-rows:minmax(280px,1fr) minmax(220px,.9fr)}.rx-left{border-right:0;border-bottom:1px solid #37373d}.rx-pattern-wrap{padding:6px 8px}.rx-pattern{font-size:12px}.rx-panel{padding:8px}.rx-highlight{max-height:26%}}@container(max-width:430px){.rx-head-btn[data-copy] {display:none}.rx-tab{font-size:9px;letter-spacing:0}.rx-flag{width:20px}.rx-pattern-row .rx-slash{padding:0 4px}.rx-text{padding:7px 8px;font-size:12px}.rx-expl td:first-child{width:42%}}
`;

function tokenize(pattern) {
    const out = []; let i = 0, group = 0;
    const push = (token, desc) => out.push({ token, desc });
    const takeClass = () => { let s = '['; i++; if (pattern[i] === '^') { s += '^'; i++; } while (i < pattern.length && pattern[i] !== ']') { if (pattern[i] === '\\' && i + 1 < pattern.length) { s += pattern[i] + pattern[i + 1]; i += 2; } else { s += pattern[i++]; } } if (pattern[i] === ']') { s += ']'; i++; } return s; };
    while (i < pattern.length) { const ch = pattern[i];
        if (ch === '\\') { const nx = pattern[i + 1] || ''; const tok = ch + nx; let desc = 'Escaped literal ' + JSON.stringify(nx);
            if ('dDwWsSbB'.includes(nx)) desc = nx === 'd' ? 'Digit (0–9)' : nx === 'D' ? 'Not a digit' : nx === 'w' ? 'Word character (letter, digit or _)' : nx === 'W' ? 'Not a word character' : nx === 's' ? 'Whitespace' : nx === 'S' ? 'Not whitespace' : nx === 'b' ? 'Word boundary' : 'Not a word boundary';
            else if (nx === 'n') desc = 'Newline'; else if (nx === 'r') desc = 'Carriage return'; else if (nx === 't') desc = 'Tab'; else if (nx === 'f') desc = 'Form feed'; else if (nx === 'v') desc = 'Vertical tab'; else if (nx === '0') desc = 'Null character';
            else if (nx === 'x' || nx === 'u') { const len = nx === 'x' ? 2 : 4; const hex = pattern.slice(i + 2, i + 2 + len); if (hex.length === len) { push('\\' + nx + hex, 'Character U+' + hex.toUpperCase()); i += 2 + len; continue; } }
            else if (nx === 'p' || nx === 'P') { const close = pattern.indexOf('}', i + 3); if (pattern[i + 2] === '{' && close > 0) { push(pattern.slice(i, close + 1), 'Unicode property'); i = close + 1; continue; } }
            push(tok, desc); i += 2; continue; }
        if (ch === '[') { const tok = takeClass(); const body = tok.slice(1, -1); push(tok, body.startsWith('^') ? 'Character class — any character not in the set' : 'Character class — any character in the set'); continue; }
        if (ch === '(') { let tok = '('; let desc = 'Capturing group';
            if (pattern.startsWith('(?:', i)) { tok = '(?:'; desc = 'Non-capturing group'; i += 3; } else if (pattern.startsWith('(?=', i)) { tok = '(?='; desc = 'Positive lookahead'; i += 3; } else if (pattern.startsWith('(?!', i)) { tok = '(?!'; desc = 'Negative lookahead'; i += 3; } else if (pattern.startsWith('(?<=', i)) { tok = '(?<='; desc = 'Positive lookbehind'; i += 4; } else if (pattern.startsWith('(?<!', i)) { tok = '(?<!'; desc = 'Negative lookbehind'; i += 4; } else if (pattern.startsWith('(?<', i)) { const close = pattern.indexOf('>', i + 3); if (close > 0) { tok = pattern.slice(i, close + 1); desc = 'Named capturing group ' + JSON.stringify(pattern.slice(i + 3, close)); i = close + 1; } else { i++; } } else { group++; desc = 'Capturing group #' + group; i++; }
            push(tok, desc); continue; }
        if (ch === ')') { push(')', 'End of group'); i++; continue; }
        if (ch === '|') { push('|', 'Alternation — match either side'); i++; continue; }
        if (ch === '^') { push('^', 'Start of string or line'); i++; continue; }
        if (ch === '$') { push('$', 'End of string or line'); i++; continue; }
        if (ch === '.') { push('.', 'Any character except a line break (unless s flag)'); i++; continue; }
        if ('*+?'.includes(ch)) { let tok = ch, desc = ch === '*' ? 'Zero or more times' : ch === '+' ? 'One or more times' : 'Optional — zero or one time'; if (pattern[i + 1] === '?') { tok += '?'; desc += ' (lazy)'; i++; } push(tok, desc); i++; continue; }
        if (ch === '{') { const close = pattern.indexOf('}', i); if (close > 0) { let tok = pattern.slice(i, close + 1), desc = 'Repeat ' + tok.slice(1, -1) + ' times'; if (pattern[close + 1] === '?') { tok += '?'; desc += ' (lazy)'; close++; } push(tok, desc); i = close + 1; continue; } }
        push(ch, 'Literal ' + JSON.stringify(ch)); i++;
    }
    return out;
}

const QUICK = [
    ['Character classes', [['\\d', 'digit (0–9)'], ['\\w', 'word character (a–z, A–Z, 0–9, _)'], ['\\s', 'whitespace'], ['.', 'any character except newline'], ['[abc]', 'any of a, b or c'], ['[^abc]', 'not a, b or c']]],
    ['Anchors', [['^', 'start of string/line'], ['$', 'end of string/line'], ['\\b', 'word boundary'], ['\\B', 'not a word boundary']]],
    ['Quantifiers', [['*', '0 or more'], ['+', '1 or more'], ['?', '0 or 1'], ['{n}', 'exactly n'], ['{n,}', 'n or more'], ['{n,m}', 'between n and m'], ['*?', 'lazy match']]],
    ['Groups', [['(...)', 'capturing group'], ['(?:...)', 'non-capturing group'], ['(?<name>...)', 'named group'], ['(?=...)', 'positive lookahead'], ['(?!...)', 'negative lookahead'], ['(?<=...)', 'positive lookbehind'], ['(?<!...)', 'negative lookbehind'], ['|', 'alternation']]],
    ['Escapes', [['\\n', 'newline'], ['\\t', 'tab'], ['\\.', 'literal dot'], ['\\xhh', 'hex character'], ['\\uHHHH', 'unicode character'], ['\\p{L}', 'unicode property']]]
];

function launch() {
    const app = createApp({ id: 'regex101', name: 'regex101' });
    const existing = app.window.open()[0]; if (existing) { app.window.focus(existing.id); return; }
    const win = app.window.create({ title: 'regex101', icon: app.icon(), width: 1220, height: 820, minWidth: 420, minHeight: 480, content: `<div class='rx'><style>${CSS}</style><header class='rx-head'><div class='rx-logo'>regex<b>101</b><span>native</span></div><div class='grow'></div><div class='rx-flavor'>Flavor <select data-flavor><option>ECMAScript (JavaScript)</option></select></div><button class='rx-head-btn' data-copy>Copy pattern</button></header><div class='rx-body'><section class='rx-left'><div class='rx-pattern-wrap'><div class='rx-pattern-row'><span class='rx-slash'>/</span><input class='rx-pattern' data-pattern spellcheck='false' autocomplete='off' aria-label='Regular expression'><span class='rx-slash'>/</span><span class='rx-flags'>${FLAGS.map(f => `<button class='rx-flag' data-flag='${f}' title='${f}'>${f}</button>`).join('')}</span></div><div class='rx-under'><select class='rx-select' data-sample style='background:#1e1e1e;color:#aaa;border:1px solid #414141;border-radius:3px;font-size:10px;padding:2px 4px'><option value=''>Load a sample…</option>${SAMPLES.map((s, i) => `<option value='${i}'>${esc(s.name)}</option>`).join('')}</select><span class='grow'></span><span data-stats></span></div></div><div class='rx-editor-head'>Test string <span class='grow'></span><button data-clear-text>Clear</button></div><div class='rx-editor'><textarea class='rx-text' data-text spellcheck='false' aria-label='Test string'></textarea><div class='rx-highlight' data-highlight></div></div></section><aside class='rx-right'><div class='rx-tabs'><button class='rx-tab on' data-tab='match'>Match information</button><button class='rx-tab' data-tab='explain'>Explanation</button><button class='rx-tab' data-tab='ref'>Quick reference</button></div><div class='rx-panel' data-panel></div><div class='rx-status'><span data-status>Ready</span><span class='grow'></span><span data-count></span></div></aside></div></div>` });
    const el = win.element;
    const patternEl = el.querySelector('[data-pattern]'), textEl = el.querySelector('[data-text]'), highlightEl = el.querySelector('[data-highlight]'), panelEl = el.querySelector('[data-panel]'), statusEl = el.querySelector('[data-status]'), countEl = el.querySelector('[data-count]'), statsEl = el.querySelector('[data-stats]');
    const state = { pattern: DEFAULT_PATTERN, text: DEFAULT_TEXT, flags: { g: true, i: false, m: false, s: false, u: false, y: false }, tab: 'match', matches: [], error: '', selected: 0, elapsed: 0, replace: '', timer: 0 };
    let copyTimer = 0;
    function flagString(all = false) { return FLAGS.filter(f => state.flags[f] || (all && f === 'g')).join(''); }
    function regex() { return new RegExp(state.pattern, flagString(true)); }
    function scan() {
        const t0 = performance.now(); state.matches = []; state.error = ''; state.elapsed = 0;
        if (!state.pattern) { state.elapsed = performance.now() - t0; return; }
        let re; try { re = regex(); } catch (err) { state.error = err.message; state.elapsed = performance.now() - t0; return; }
        const global = state.flags.g; let m, guard = 0;
        while ((m = re.exec(state.text)) !== null) {
            state.matches.push({ index: m.index, value: m[0], groups: m.slice(1), named: m.groups || null });
            if (!global) break; if (m[0] === '') { re.lastIndex++; if (re.lastIndex > state.text.length) break; }
            if (++guard > 5000) break;
        }
        state.elapsed = performance.now() - t0;
        if (state.selected >= state.matches.length) state.selected = 0;
    }
    function highlight() {
        const src = state.text; if (!src) { highlightEl.innerHTML = `<span class='empty'>No test string.</span>`; return; }
        if (state.error) { highlightEl.innerHTML = `<span class='err'>${esc(state.error)}</span>`; return; }
        if (!state.matches.length) { highlightEl.textContent = src; return; }
        let out = '', last = 0;
        state.matches.forEach((m, i) => { out += esc(src.slice(last, m.index)); const v = m.value === '' ? '&#8203;' : esc(m.value); out += `<mark class='${i === state.selected ? 'sel' : ''}' data-match='${i}'>${v}</mark>`; last = m.index + m.value.length; });
        out += esc(src.slice(last)); highlightEl.innerHTML = out;
    }
    function groupsHtml(m) {
        let rows = '';
        m.groups.forEach((g, i) => { rows += `<div class='rx-group'><span class='gn'>${i + 1}</span><span class='gv${g == null ? ' none' : ''}'>${g == null ? 'undefined' : esc(g === '' ? '(empty)' : g)}</span></div>`; });
        if (m.named) Object.keys(m.named).forEach(k => { const v = m.named[k]; rows += `<div class='rx-group'><span class='gn'>${esc(k)}</span><span class='gv${v == null ? ' none' : ''}'>${v == null ? 'undefined' : esc(v === '' ? '(empty)' : v)}</span></div>`; });
        return rows;
    }
    function matchPanel() {
        let html = `<div class='rx-sub'><label>Substitution</label><input data-replace placeholder='Replace with (use $1, $&amp;…)' value='${esc(state.replace)}' spellcheck='false'><div class='rx-sub-out' data-replace-out>${esc(replaceResult()) || '<span style="color:#666">Substitution preview</span>'}</div></div>`;
        if (state.error) return html + `<div class='rx-error'>${esc(state.error)}</div>`;
        if (!state.matches.length) return html + `<div class='rx-empty'>No matches.${state.text ? ' Try a different pattern or test string.' : ' Add a test string to begin.'}</div>`;
        html += `<div class='rx-empty' style='padding:0 0 7px'>${state.matches.length} match${state.matches.length === 1 ? '' : 'es'} found</div>`;
        state.matches.forEach((m, i) => { html += `<div class='rx-match${i === state.selected ? ' on' : ''}' data-match='${i}'><div class='rx-match-head'><b>Match ${i + 1}</b><span class='idx'>index ${m.index}</span><span class='grow'></span></div><div class='rx-match-val'>${m.value === '' ? '(empty match)' : esc(m.value)}</div>${groupsHtml(m) ? `<div class='rx-groups'>${groupsHtml(m)}</div>` : ''}</div>`; });
        return html;
    }
    function replaceResult() {
        if (!state.pattern) return state.text;
        try { const re = new RegExp(state.pattern, flagString(false)); return state.text.replace(re, state.replace); } catch { return ''; }
    }
    function explainPanel() {
        if (state.error) return `<div class='rx-error'>${esc(state.error)}</div>`;
        if (!state.pattern) return `<div class='rx-empty'>Write a pattern to see it explained token by token.</div>`;
        const tokens = tokenize(state.pattern);
        return `<table class='rx-expl'>${tokens.map(t => `<tr><td>${esc(t.token)}</td><td>${esc(t.desc)}</td></tr>`).join('')}</table><div class='rx-empty' style='padding-top:9px'>JavaScript flavor${flagString() ? ' · flags ' + esc(flagString()) : ''}. Regex101's PCRE2 features may differ.</div>`;
    }
    function refPanel() {
        return `<div class='rx-quick'>${QUICK.map(([title, rows]) => `<h3>${esc(title)}</h3>${rows.map(([code, desc]) => `<div class='qrow'><code>${esc(code)}</code><span>${esc(desc)}</span></div>`).join('')}`).join('')}</div>`;
    }
    function panel() { panelEl.innerHTML = state.tab === 'match' ? matchPanel() : state.tab === 'explain' ? explainPanel() : refPanel(); }
    function status() {
        statusEl.textContent = state.error ? 'Invalid regular expression' : state.matches.length ? `${state.matches.length} match${state.matches.length === 1 ? '' : 'es'}` : 'No matches';
        statusEl.className = state.error ? 'bad' : state.matches.length ? 'ok' : '';
        countEl.textContent = state.pattern ? `${state.elapsed.toFixed(2)} ms · ${state.matches.length} match${state.matches.length === 1 ? '' : 'es'}` : 'Ready';
        statsEl.textContent = state.error ? '' : `${state.matches.length} match${state.matches.length === 1 ? '' : 'es'}`;
    }
    function refresh() { scan(); highlight(); panel(); status(); }
    function schedule() { clearTimeout(state.timer); state.timer = setTimeout(refresh, 140); }
    function syncFlags() { el.querySelectorAll('[data-flag]').forEach(b => { b.classList.toggle('on', !!state.flags[b.dataset.flag]); b.setAttribute('aria-pressed', state.flags[b.dataset.flag] ? 'true' : 'false'); }); }
    patternEl.value = state.pattern; textEl.value = state.text; syncFlags(); refresh();
    patternEl.addEventListener('input', () => { state.pattern = patternEl.value; state.selected = 0; schedule(); });
    textEl.addEventListener('input', () => { state.text = textEl.value; state.selected = 0; schedule(); });
    el.querySelectorAll('[data-flag]').forEach(b => b.addEventListener('click', () => { const f = b.dataset.flag; state.flags[f] = !state.flags[f]; syncFlags(); state.selected = 0; refresh(); }));
    el.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { state.tab = b.dataset.tab; el.querySelectorAll('[data-tab]').forEach(x => x.classList.toggle('on', x === b)); panel(); }));
    el.querySelector('[data-sample]').addEventListener('change', (e) => { const s = SAMPLES[+e.target.value]; if (!s) return; state.pattern = s.pattern; state.text = s.text; state.selected = 0; patternEl.value = s.pattern; textEl.value = s.text; e.target.value = ''; refresh(); });
    el.querySelector('[data-clear-text]').addEventListener('click', () => { state.text = ''; textEl.value = ''; state.selected = 0; refresh(); textEl.focus(); });
    async function copyPattern() { try { await app.clipboard.writeText('/' + state.pattern + '/' + flagString()); statusEl.textContent = 'Pattern copied'; statusEl.className = 'ok'; clearTimeout(copyTimer); copyTimer = setTimeout(() => { if (el.isConnected) status(); }, 1400); } catch { statusEl.textContent = 'Clipboard access was blocked'; statusEl.className = 'bad'; } }
    el.querySelector('[data-copy]').addEventListener('click', copyPattern);
    el.querySelector('[data-panel]').addEventListener('click', (e) => { const m = e.target.closest('[data-match]'); if (m) { state.selected = +m.dataset.match; highlight(); panel(); } });
    el.querySelector('[data-highlight]').addEventListener('click', (e) => { const m = e.target.closest('[data-match]'); if (m) { state.selected = +m.dataset.match; highlight(); panel(); } });
    el.querySelector('[data-panel]').addEventListener('input', (e) => { if (e.target.matches('[data-replace]')) { state.replace = e.target.value; const out = e.target.parentElement.querySelector('[data-replace-out]'); if (out) out.textContent = replaceResult(); } });
    el.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); clearTimeout(state.timer); refresh(); } if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); clearTimeout(state.timer); refresh(); } });
    try { const saved = JSON.parse(app.files.read('session.json') || 'null'); if (saved && typeof saved.pattern === 'string') { state.pattern = saved.pattern; state.text = typeof saved.text === 'string' ? saved.text : state.text; state.replace = saved.replace || ''; if (saved.flags) FLAGS.forEach(f => { if (typeof saved.flags[f] === 'boolean') state.flags[f] = saved.flags[f]; }); patternEl.value = state.pattern; textEl.value = state.text; syncFlags(); refresh(); } } catch { /* ignore */ }
    app.lifecycle.onWindowClose(win.id, () => { clearTimeout(state.timer); clearTimeout(copyTimer); try { app.files.write('session.json', JSON.stringify({ pattern: state.pattern, text: state.text, flags: state.flags, replace: state.replace })); } catch { /* ignore */ } });
}

export default { launch };