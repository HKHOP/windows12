// Google Translate — two-panel translator with language swap, history, saved phrases and speech.
import { createApp } from '../../sdk/index.js';
import NetworkStatus from '../../modules/networkStatus.js';

const GoogleTranslate = (() => {
    const LANGS = [
        ['en', 'English'], ['es', 'Spanish'], ['fr', 'French'], ['de', 'German'], ['it', 'Italian'], ['pt', 'Portuguese'], ['ru', 'Russian'], ['ja', 'Japanese'], ['ko', 'Korean'], ['zh-CN', 'Chinese (Simplified)'], ['ar', 'Arabic'], ['hi', 'Hindi'], ['tr', 'Turkish'], ['nl', 'Dutch'], ['pl', 'Polish'], ['sv', 'Swedish'], ['id', 'Indonesian'], ['vi', 'Vietnamese'], ['th', 'Thai'], ['uk', 'Ukrainian'], ['he', 'Hebrew'], ['cs', 'Czech'], ['da', 'Danish'], ['fi', 'Finnish'], ['no', 'Norwegian'], ['el', 'Greek'], ['ro', 'Romanian'], ['hu', 'Hungarian'], ['fa', 'Persian'], ['bn', 'Bengali'], ['ta', 'Tamil'], ['ur', 'Urdu']
    ];
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const CSS = `
    .gt { --bg:#fff; --soft:#f8f9fa; --border:#dadce0; --text:#202124; --muted:#5f6368; --blue:#1a73e8; --blue2:#4285f4; height:100%; display:flex; flex-direction:column; overflow:hidden; background:var(--bg); color:var(--text); font:14px/1.5 Roboto,Arial,sans-serif; container-type:inline-size; }
    :root[data-theme='dark'] .gt { --bg:#202124; --soft:#292a2d; --border:#3c4043; --text:#e8eaed; --muted:#9aa0a6; --blue:#8ab4f8; --blue2:#8ab4f8; }
    .gt * { box-sizing:border-box; } .gt button,.gt input,.gt textarea,.gt select { font:inherit; } .gt button { cursor:pointer; color:inherit; } .gt a { color:var(--blue); text-decoration:none; }
    .gt-top { height:60px; flex:none; display:flex; align-items:center; gap:18px; padding:0 20px; border-bottom:1px solid var(--border); background:var(--bg); } .gt-brand { display:flex; align-items:center; gap:8px; border:0; background:none; padding:0; } .gt-brand svg { width:26px; height:26px; } .gt-brand b { font-size:20px; font-weight:400; color:#4285f4; letter-spacing:-.2px; } .gt-brand b span { color:var(--muted); font-size:15px; margin-left:2px; } .gt-top nav { display:flex; gap:4px; } .gt-top nav button { border:0; background:none; color:var(--muted); padding:8px 11px; border-radius:5px; font-size:13px; } .gt-top nav button.on { color:var(--blue); background:rgba(26,115,232,.08); font-weight:500; } :root[data-theme='dark'] .gt-top nav button.on { background:rgba(138,180,248,.12); } .gt-top nav button:hover { background:var(--soft); } .gt-head-right { margin-left:auto; display:flex; align-items:center; gap:9px; } .gt-head-right button { border:1px solid var(--border); background:var(--bg); color:var(--blue); border-radius:4px; padding:6px 11px; font-size:12px; font-weight:500; } .gt-head-right .gt-apps { border:0; color:var(--muted); font-size:18px; padding:4px; }
    .gt-main { flex:1; min-height:0; display:flex; flex-direction:column; overflow:auto; padding:0 22px; } .gt-panels { position:relative; display:grid; grid-template-columns:1fr 1fr; gap:0; max-width:1220px; width:100%; margin:22px auto 0; border:1px solid var(--border); border-radius:8px; overflow:hidden; background:var(--bg); }
    .gt-panel { display:flex; flex-direction:column; min-height:250px; } .gt-panel + .gt-panel { border-left:1px solid var(--border); } .gt-langbar { display:flex; align-items:center; gap:5px; padding:12px 17px 7px; flex:none; } .gt-source-lang,.gt-target-lang { border:0; background:none; color:var(--text); font-size:15px; font-weight:500; outline:none; cursor:pointer; max-width:190px; } .gt-source-lang:hover,.gt-target-lang:hover { color:var(--blue); } .gt-langbar .gt-more { border:0; background:none; color:var(--muted); font-size:17px; padding:0 3px; } .gt-langbar .gt-detect { color:var(--muted); font-size:12px; margin-left:2px; }
    .gt-area { flex:1; position:relative; padding:0 17px 10px; } .gt-source { width:100%; height:210px; border:0; outline:none; resize:none; background:transparent; color:var(--text); font-size:24px; line-height:1.45; padding:4px 0; } :root[data-theme='dark'] .gt-source { color:#e8eaed; } .gt-source::placeholder { color:var(--muted); } .gt-target { width:100%; min-height:210px; padding:4px 38px 4px 0; font-size:24px; line-height:1.45; white-space:pre-wrap; overflow-wrap:anywhere; color:var(--text); } .gt-target.placeholder { color:var(--muted); font-size:22px; } .gt-target-loading { color:var(--muted); font-size:14px; } .gt-clear { position:absolute; right:15px; top:3px; border:0; background:none; color:var(--muted); font-size:20px; padding:2px 5px; display:none; } .gt-clear.on { display:block; }
    .gt-toolbar { display:flex; align-items:center; gap:3px; padding:6px 12px 12px; flex:none; } .gt-tool { width:36px; height:36px; border:0; background:none; border-radius:50%; color:var(--muted); display:grid; place-items:center; } .gt-tool:hover { background:var(--soft); color:var(--text); } .gt-tool svg { width:19px; height:19px; } .gt-tool.on { color:var(--blue); background:rgba(26,115,232,.08); } .gt-spacer { flex:1; } .gt-count { color:var(--muted); font-size:11px; margin-right:6px; } .gt-translate-btn { border:0; background:#1a73e8; color:#fff; border-radius:4px; padding:8px 17px; font-size:13px; font-weight:500; } .gt-translate-btn:hover { background:#1765cc; } .gt-translate-btn:disabled { opacity:.5; cursor:default; }
    .gt-swap { position:absolute; left:50%; top:50%; transform:translate(-50%,-50%); z-index:3; width:38px; height:38px; border-radius:50%; border:1px solid var(--border); background:var(--bg); color:var(--muted); display:grid; place-items:center; box-shadow:0 1px 3px rgba(60,64,67,.2); } .gt-swap:hover { background:var(--soft); color:var(--text); } .gt-swap svg { width:18px; height:18px; }
    .gt-lower { max-width:1220px; width:100%; margin:17px auto 30px; border-top:1px solid var(--border); } .gt-tabs { display:flex; gap:0; } .gt-tabs button { border:0; background:none; color:var(--muted); font-size:13px; padding:11px 14px; border-bottom:2px solid transparent; } .gt-tabs button.on { color:var(--blue); border-color:var(--blue); font-weight:500; } .gt-tabs button:hover { color:var(--text); } .gt-lower-body { max-height:190px; overflow:auto; padding:4px 0; } .gt-entry { display:flex; align-items:flex-start; gap:12px; padding:9px 10px; border-bottom:1px solid var(--soft); cursor:pointer; } .gt-entry:hover { background:var(--soft); } .gt-entry-main { flex:1; min-width:0; } .gt-entry-source { font-size:13px; color:var(--text); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; } .gt-entry-target { font-size:12px; color:var(--muted); margin-top:2px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; } .gt-entry .del { border:0; background:none; color:var(--muted); font-size:17px; padding:2px 5px; } .gt-entry .del:hover { color:#d93025; } .gt-empty { color:var(--muted); padding:20px 9px; font-size:13px; } .gt-status { font-size:12px; color:var(--muted); padding:7px 10px 0; min-height:24px; } .gt-error { color:#d93025; }
    @container (max-width: 760px) { .gt-top { padding:0 12px; gap:9px; } .gt-top nav { display:none; } .gt-main { padding:0 10px; } .gt-panels { margin-top:12px; grid-template-columns:1fr; } .gt-panel + .gt-panel { border-left:0; border-top:1px solid var(--border); } .gt-source { font-size:20px; height:150px; } .gt-target { min-height:120px; font-size:20px; } .gt-swap { top:50%; transform:translate(-50%,-50%) rotate(90deg); } .gt-lower { margin-top:10px; } } @container (max-width: 480px) { .gt-top .gt-brand b { font-size:17px; } .gt-top .gt-brand b span { display:none; } .gt-head-right button { display:none; } .gt-lower-body { max-height:150px; } }
    `;
    function launch() {
        const app = createApp({ id: 'googleTranslate', name: 'Google Translate' });
        const win = app.window.create({
            title: 'Google Translate', icon: app.icon(), width: 1120, height: 740, minWidth: 560, minHeight: 430,
            content: `<div class='gt'>
                <style>${CSS}</style>
                <header class='gt-top'><button class='gt-brand'><svg viewBox='0 0 24 24'><path d='M3 5h8v2H7.4c.5 2.1 1.5 3.7 2.8 4.9-1.2.9-2.7 1.7-4.2 2.2l-.7-1.9c1.2-.4 2.3-1 3.2-1.7-1-1.2-1.7-2.6-2.1-4.2H3V5zm12 2h2.1l2.9 8h-2l-.6-1.8h-3.7L12.9 15h-2L15 7zm-.7 4.5h2.5l-1.2-3.5-1.3 3.5z' fill='#4285f4'/><path d='M3 17h8v2H3z' fill='#34a853'/></svg><b>Translate <span>Google</span></b></button><nav><button class='on'>Translate</button><button>Documents</button><button>Websites</button><button>Apps</button></nav><div class='gt-head-right'><button class='gt-signin'>Sign in</button><button class='gt-apps'>⋮⋮</button></div></header>
                <div class='gt-main'><div class='gt-panels'><section class='gt-panel'><div class='gt-langbar'><select class='gt-source-lang'>${LANGS.map(([c, n]) => `<option value='${c}'>${esc(n)}</option>`).join('')}</select><span class='gt-detect'>Detect language</span></div><div class='gt-area'><textarea class='gt-source' maxlength='5000' placeholder='Text' aria-label='Source text'></textarea><button class='gt-clear' title='Clear'>×</button></div><div class='gt-toolbar'><button class='gt-tool' title='Listen' data-speak='source'>◖</button><button class='gt-tool' title='Microphone'>◉</button><button class='gt-tool' title='Camera'>▣</button><div class='gt-spacer'></div><span class='gt-count'>0 / 5000</span><button class='gt-translate-btn'>Translate</button></div></section><button class='gt-swap' title='Swap languages'>⇄</button><section class='gt-panel'><div class='gt-langbar'><select class='gt-target-lang'>${LANGS.map(([c, n]) => `<option value='${c}'>${esc(n)}</option>`).join('')}</select><button class='gt-more'>⋮</button></div><div class='gt-area'><div class='gt-target placeholder'>Translation</div></div><div class='gt-toolbar'><button class='gt-tool' title='Listen' data-speak='target'>◖</button><button class='gt-tool' title='Copy' data-copy>▣</button><button class='gt-tool gt-save' title='Save translation'>☆</button><div class='gt-spacer'></div><span class='gt-status'></span></div></section></div>
                    <div class='gt-lower'><div class='gt-tabs'><button class='on' data-tab='history'>History</button><button data-tab='saved'>Saved</button><button data-tab='phrasebook'>Phrasebook</button></div><div class='gt-lower-body'></div></div>
                </div>
            </div>`
        });
        const el = win.element;
        const source = el.querySelector('.gt-source');
        const target = el.querySelector('.gt-target');
        const fromSel = el.querySelector('.gt-source-lang');
        const toSel = el.querySelector('.gt-target-lang');
        const count = el.querySelector('.gt-count');
        const status = el.querySelector('.gt-status');
        const lower = el.querySelector('.gt-lower-body');
        const translateBtn = el.querySelector('.gt-translate-btn');
        const clearBtn = el.querySelector('.gt-clear');
        const saveBtn = el.querySelector('.gt-save');
        let history = readJson('history.json', []);
        let saved = readJson('phrasebook.json', []);
        let tab = 'history';
        let current = null;
        let autoTimer = 0;
        let requestToken = 0;
        let translating = false;

        function readJson(name, fallback) { try { const raw = app.files.read(name); return raw ? JSON.parse(raw) : fallback; } catch { return fallback; } }
        function persist(name, value) { try { app.files.write(name, JSON.stringify(value)); } catch { /* storage unavailable */ } }
        function setStatus(text, isError) { status.textContent = text || ''; status.classList.toggle('gt-error', !!isError); }
        function setTarget(text) { target.textContent = text || 'Translation'; target.classList.toggle('placeholder', !text); }
        function updateSave() { saveBtn.classList.toggle('on', !!(current && saved.some(s => s.source === current.source && s.from === current.from && s.to === current.to))); saveBtn.textContent = current && saved.some(s => s.source === current.source && s.from === current.from && s.to === current.to) ? '★' : '☆'; }
        function addHistory() {
            if (!current) return;
            history = history.filter(h => !(h.source === current.source && h.from === current.from && h.to === current.to));
            history.unshift({ ...current, at: Date.now() }); history = history.slice(0, 50);
            persist('history.json', history); renderLower();
        }
        function chunkText(text) {
            const chunks = []; let rest = text;
            while (rest.length > 450) {
                let cut = Math.max(rest.lastIndexOf('. ', 450), rest.lastIndexOf('\n', 450), rest.lastIndexOf(' ', 450));
                if (cut < 120) cut = 450;
                chunks.push(rest.slice(0, cut + 1)); rest = rest.slice(cut + 1);
            }
            if (rest.trim()) chunks.push(rest);
            return chunks;
        }
        async function translateText(text) {
            const from = fromSel.value, to = toSel.value;
            if (from === to) return text;
            const pieces = chunkText(text);
            const out = [];
            for (const piece of pieces) {
                const p = new URLSearchParams({ q: piece, langpair: from + '|' + to });
                const r = await fetch('https://api.mymemory.translated.net/get?' + p);
                if (!r.ok) throw new Error('Translation service returned HTTP ' + r.status);
                const data = await r.json();
                if (data.responseStatus && Number(data.responseStatus) !== 200) throw new Error(data.responseDetails || 'Translation failed.');
                const translated = data.responseData && data.responseData.translatedText;
                if (!translated) throw new Error('No translation returned.');
                out.push(String(translated).replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&'));
            }
            return out.join(' ');
        }
        async function runTranslate() {
            const text = source.value.trim();
            if (!text) { current = null; setTarget(''); updateSave(); setStatus(''); return; }
            if (!NetworkStatus.isOnline()) { setStatus('You are offline.', true); return; }
            const token = ++requestToken;
            translating = true; translateBtn.disabled = true; setStatus('Translating…');
            target.classList.add('gt-target-loading'); target.textContent = 'Translating…'; target.classList.remove('placeholder');
            try {
                const translated = await translateText(text);
                if (token !== requestToken) return;
                current = { source: text, translated, from: fromSel.value, to: toSel.value };
                setTarget(translated);
                addHistory(); updateSave(); setStatus('');
            } catch (e) { if (token === requestToken) { setTarget(''); setStatus(e.message || 'Translation failed.', true); } }
            finally { if (token === requestToken) { translating = false; translateBtn.disabled = false; target.classList.remove('gt-target-loading'); } }
        }
        function renderLower() {
            const items = tab === 'history' ? history : saved;
            if (!items.length) {
                lower.innerHTML = tab === 'history' ? `<div class='gt-empty'>Your translation history will appear here.</div>` : `<div class='gt-empty'>No saved phrases yet. Use the star in the translation panel.</div>`; return;
            }
            lower.innerHTML = items.map((h, i) => `<div class='gt-entry' data-entry='${i}'><div class='gt-entry-main'><div class='gt-entry-source'>${esc(h.source)}</div><div class='gt-entry-target'>${esc(h.translated)}</div></div><button class='del' data-del='${i}' title='Delete'>×</button></div>`).join('');
        }
        function restore(h) {
            if (!h) return;
            source.value = h.source; fromSel.value = h.from; toSel.value = h.to; current = { source: h.source, translated: h.translated, from: h.from, to: h.to };
            setTarget(h.translated); count.textContent = `${source.value.length} / 5000`; clearBtn.classList.add('on'); updateSave(); setStatus('');
        }
        function copyText(text) {
            if (!text) return;
            navigator.clipboard.writeText(text).then(() => app.notify.info('Google Translate', 'Copied to clipboard.')).catch(() => app.notify.info('Google Translate', 'Could not copy text.'));
        }
        function speak(text, lang) {
            if (!text) return;
            if (!('speechSynthesis' in window)) { app.notify.info('Google Translate', 'Speech is not available.'); return; }
            speechSynthesis.cancel();
            const utter = new SpeechSynthesisUtterance(text); utter.lang = lang; speechSynthesis.speak(utter);
        }

        source.addEventListener('input', () => {
            count.textContent = `${source.value.length} / 5000`;
            clearBtn.classList.toggle('on', source.value.length > 0);
            source.style.height = 'auto'; source.style.height = Math.min(260, Math.max(150, source.scrollHeight)) + 'px';
            clearTimeout(autoTimer);
            if (!source.value.trim()) { current = null; setTarget(''); updateSave(); setStatus(''); return; }
            autoTimer = setTimeout(runTranslate, 800);
        });
        source.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); runTranslate(); } });
        translateBtn.addEventListener('click', runTranslate);
        clearBtn.addEventListener('click', () => { source.value = ''; current = null; setTarget(''); count.textContent = '0 / 5000'; clearBtn.classList.remove('on'); updateSave(); setStatus(''); source.focus(); });
        el.querySelector('.gt-swap').addEventListener('click', () => {
            const oldFrom = fromSel.value; fromSel.value = toSel.value; toSel.value = oldFrom;
            if (current && current.translated) { source.value = current.translated; count.textContent = `${source.value.length} / 5000`; }
            current = null; setTarget(''); updateSave(); setStatus(''); if (source.value.trim()) runTranslate();
        });
        saveBtn.addEventListener('click', () => {
            if (!current) return;
            const index = saved.findIndex(s => s.source === current.source && s.from === current.from && s.to === current.to);
            if (index >= 0) saved.splice(index, 1); else saved.unshift({ ...current, at: Date.now() });
            persist('phrasebook.json', saved); updateSave(); if (tab !== 'history') renderLower();
        });
        el.querySelector('[data-copy]').addEventListener('click', () => copyText(current && current.translated || target.textContent));
        el.querySelector('[data-speak=source]').addEventListener('click', () => speak(source.value, fromSel.value));
        el.querySelector('[data-speak=target]').addEventListener('click', () => speak(current && current.translated || target.textContent, toSel.value));
        el.querySelectorAll('.gt-tabs button').forEach(b => b.addEventListener('click', () => { tab = b.dataset.tab; el.querySelectorAll('.gt-tabs button').forEach(x => x.classList.toggle('on', x === b)); renderLower(); }));
        lower.addEventListener('click', (e) => {
            const del = e.target.closest('[data-del]'); if (del) { e.stopPropagation(); const i = Number(del.dataset.del); if (tab === 'history') history.splice(i, 1); else saved.splice(i, 1); persist(tab === 'history' ? 'history.json' : 'phrasebook.json', tab === 'history' ? history : saved); renderLower(); return; }
            const entry = e.target.closest('[data-entry]'); if (entry) { const items = tab === 'history' ? history : saved; restore(items[Number(entry.dataset.entry)]); }
        });
        [fromSel, toSel].forEach(sel => sel.addEventListener('change', () => { if (source.value.trim()) runTranslate(); }));
        el.querySelector('.gt-signin').addEventListener('click', () => app.notify.info('Google Translate', 'Sign-in is not available in this build.'));
        el.querySelector('.gt-apps').addEventListener('click', () => app.notify.info('Google Translate', 'Google apps are not available in this build.'));
        const onClosed = (e) => { if (e.detail && e.detail.id === win.id) { clearTimeout(autoTimer); requestToken++; if ('speechSynthesis' in window) speechSynthesis.cancel(); } };
        window.addEventListener('window-closed', onClosed);
        fromSel.value = 'en'; toSel.value = 'es'; renderLower(); updateSave();
        app.shell.activity.trackAppOpen('googleTranslate');
    }
    return { launch };
})();

export default GoogleTranslate;