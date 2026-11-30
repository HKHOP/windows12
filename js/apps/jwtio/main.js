// JWT.io — native JWT debugger with local HMAC and public-key verification.
import { createApp } from '../../sdk/index.js';

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SAMPLE = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';

const CSS = `
.jwt{height:100%;display:flex;flex-direction:column;background:#1b1b2f;color:#f4f1ff;font:13px/1.45 'Segoe UI',Arial,sans-serif;overflow:hidden;container-type:inline-size}.jwt *{box-sizing:border-box}.jwt button,.jwt textarea,.jwt input,.jwt select{font:inherit}.jwt button{cursor:pointer}
.jwt-head{height:57px;flex:none;display:flex;align-items:center;gap:16px;padding:0 20px;background:#151526;border-bottom:1px solid #2d2b4a;box-shadow:0 2px 12px rgba(0,0,0,.2);z-index:2}.jwt-brand{display:flex;align-items:center;gap:8px;font-size:20px;font-weight:800;letter-spacing:-.5px}.jwt-brand b{color:#fff}.jwt-brand i{font-style:normal;color:#b29bff}.jwt-brand span{font-size:10px;font-weight:600;letter-spacing:.8px;text-transform:uppercase;color:#8d84b4;margin-left:4px}.jwt-nav{display:flex;gap:2px;align-items:center}.jwt-nav span{padding:6px 9px;border-radius:6px;color:#a9a3c8;font-size:12px}.jwt-nav span.on{background:#292646;color:#fff}.jwt-grow{flex:1}.jwt-local{font-size:10.5px;color:#7e769e;display:flex;align-items:center;gap:5px}.jwt-local:before{content:'';width:6px;height:6px;border-radius:50%;background:#37d67a}
.jwt-main{flex:1;overflow:auto;padding:16px 18px 26px;min-height:0}.jwt-intro{display:flex;align-items:flex-end;gap:12px;flex-wrap:wrap;margin:0 0 13px}.jwt-intro h1{font-size:19px;margin:0;letter-spacing:-.3px}.jwt-intro p{margin:0;color:#9b94bb;font-size:11.5px}.jwt-grid{display:grid;grid-template-columns:minmax(260px,1.05fr) minmax(260px,1fr) minmax(240px,.92fr);gap:12px;align-items:start}
.jwt-panel{background:#23213a;border:1px solid #373359;border-radius:9px;overflow:hidden;box-shadow:0 3px 14px rgba(0,0,0,.14)}.jwt-ph{height:34px;display:flex;align-items:center;gap:7px;padding:0 11px;background:#292646;border-bottom:1px solid #3a3660;color:#d8d2f2;font-size:10.5px;font-weight:750;text-transform:uppercase;letter-spacing:.65px}.jwt-ph .dot{width:7px;height:7px;border-radius:50%;background:#e44d77}.jwt-ph .dot.p{background:#a259ff}.jwt-ph .dot.s{background:#37d6c8}.jwt-ph .right{margin-left:auto;display:flex;align-items:center;gap:5px}.jwt-mini{border:0;background:transparent;color:#a9a3c8;font-size:10px;text-transform:none;letter-spacing:0;padding:4px 5px;border-radius:4px}.jwt-mini:hover{background:#373359;color:#fff}
.jwt-token-preview{padding:11px 12px 8px;font:11.5px/1.6 'Cascadia Code','Consolas',monospace;word-break:break-all;overflow-wrap:anywhere;border-bottom:1px solid #363152}.jwt-token-preview .h{color:#ff6b8b}.jwt-token-preview .p{color:#c39bff}.jwt-token-preview .s{color:#5ee6dc}.jwt-token{width:100%;height:170px;resize:vertical;border:0;outline:0;background:#1d1b31;color:#e9e5ff;padding:11px 12px;font:11.5px/1.6 'Cascadia Code','Consolas',monospace;word-break:break-all}.jwt-token::placeholder{color:#6f688f}.jwt-actions{display:flex;gap:6px;padding:8px 10px;border-top:1px solid #363152;flex-wrap:wrap}.jwt-btn{border:1px solid #4d4776;background:#302c4e;color:#e8e3ff;border-radius:6px;padding:6px 9px;font-size:11px;font-weight:650}.jwt-btn:hover{background:#3b3660}.jwt-btn.primary{border-color:#8b5cf6;background:#7c3aed;color:#fff}.jwt-btn.primary:hover{background:#6d28d9}
.jwt-json{max-height:220px;overflow:auto;margin:0;padding:10px 11px;background:#1d1b31;color:#dcd6f7;font:11.5px/1.6 'Cascadia Code','Consolas',monospace;white-space:pre;tab-size:2}.jwt-json .k{color:#9db7ff}.jwt-json .s{color:#ff9caf}.jwt-json .n{color:#c39bff}.jwt-json .b{color:#5ee6dc}.jwt-json .z{color:#8d84b4}.jwt-json .ln{display:inline-block;width:27px;color:#5f587e;user-select:none;text-align:right;margin-right:9px}.jwt-msg{display:none;margin:0 10px 9px;border:1px solid #6d3a51;background:#3a2030;color:#ffb8c6;border-radius:6px;padding:7px 9px;font-size:11px;line-height:1.45}.jwt-msg.on{display:block}.jwt-ok{margin:0 10px 9px;border:1px solid #27634c;background:#173a31;color:#7ff0b2;border-radius:6px;padding:7px 9px;font-size:11px;display:none}.jwt-ok.on{display:block}
.jwt-verify{display:flex;flex-direction:column}.jwt-field{padding:9px 10px 0}.jwt-label{display:block;font-size:10px;text-transform:uppercase;letter-spacing:.55px;color:#9b94bb;margin-bottom:4px}.jwt-select,.jwt-input,.jwt-key{width:100%;border:1px solid #443e6b;background:#1d1b31;color:#eeeaff;border-radius:6px;padding:7px 8px;outline:0;font-size:11.5px}.jwt-select:focus,.jwt-input:focus,.jwt-key:focus{border-color:#8b5cf6}.jwt-key{height:88px;resize:vertical;font-family:'Cascadia Code','Consolas',monospace;font-size:10.5px;margin-top:4px}.jwt-check{display:flex;align-items:center;gap:5px;color:#b8b1d6;font-size:10.5px;margin-top:5px;user-select:none}.jwt-check input{accent-color:#8b5cf6}.jwt-verify .jwt-btn.primary{margin:10px}.jwt-foot{padding:10px 10px 12px;color:#80789f;font-size:10px;line-height:1.5;border-top:1px solid #332e51;margin-top:10px}
.jwt-hide{display:none!important}.jwt-token-preview .empty{color:#70688f}.jwt-link{color:#c39bff;cursor:pointer;text-decoration:underline;text-underline-offset:2px;background:none;border:0;padding:0;font-size:10px}
@container(max-width:900px){.jwt-grid{grid-template-columns:1fr 1fr}.jwt-panel.verify{grid-column:1/-1}.jwt-intro h1{font-size:17px}}@container(max-width:620px){.jwt-head{padding:0 12px;gap:8px}.jwt-brand{font-size:16px}.jwt-brand span,.jwt-local{display:none}.jwt-nav span{padding:5px 6px;font-size:11px}.jwt-main{padding:10px}.jwt-grid{grid-template-columns:1fr}.jwt-panel.verify{grid-column:auto}.jwt-token{height:130px}.jwt-json{max-height:180px}.jwt-intro p{display:none}}
`;

function b64urlBytes(s) { const t = String(s).replace(/-/g, '+').replace(/_/g, '/'); const pad = t.length % 4 ? '='.repeat(4 - t.length % 4) : ''; const bin = atob(t + pad); const out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out; }
function b64urlText(s) { return new TextDecoder().decode(b64urlBytes(s)); }
function b64stdBytes(s) { const bin = atob(String(s)); const out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out; }
function pemBytes(pem) { const body = String(pem).replace(/-----[^-]+-----/g, '').replace(/\s+/g, ''); return b64stdBytes(body); }
function jsonHtml(value) {
    let text; try { text = JSON.stringify(value, null, 2); } catch { text = String(value); }
    const lines = text.split('\n');
    const token = /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+\-]?\d+)?/g;
    return lines.map((line, i) => {
        let out = '', last = 0, m;
        while ((m = token.exec(line))) {
            out += esc(line.slice(last, m.index));
            if (m[1]) out += `<span class='${m[2] ? 'k' : 's'}'>${esc(m[1])}</span>${esc(m[2] || '')}`;
            else if (m[3] === 'true' || m[3] === 'false') out += `<span class='b'>${m[3]}</span>`;
            else if (m[3] === 'null') out += `<span class='z'>null</span>`;
            else out += `<span class='n'>${esc(m[0])}</span>`;
            last = m.index + m[0].length;
        }
        return `<span class='ln'>${i + 1}</span>${out + esc(line.slice(last))}`;
    }).join('\n');
}
function parseToken(token) {
    const parts = String(token || '').trim().split('.');
    if (parts.length !== 3) return { error: 'A JWT has three parts separated by dots.' };
    let header, payload;
    try { header = JSON.parse(b64urlText(parts[0])); } catch { return { error: 'The header is not valid Base64URL JSON.' }; }
    try { payload = JSON.parse(b64urlText(parts[1])); } catch { return { error: 'The payload is not valid Base64URL JSON.' }; }
    return { header, payload, parts };
}
async function verifyToken(alg, secret, isBase64, pem, token) {
    const parts = String(token).trim().split('.');
    if (parts.length !== 3) throw new Error('Invalid token.');
    if (!window.crypto || !crypto.subtle) throw new Error('Web Crypto is not available in this browser.');
    const data = new TextEncoder().encode(parts[0] + '.' + parts[1]);
    const sig = b64urlBytes(parts[2]);
    if (/^HS(256|384|512)$/.test(alg)) {
        const hash = { HS256: 'SHA-256', HS384: 'SHA-384', HS512: 'SHA-512' }[alg];
        let bytes = new TextEncoder().encode(secret);
        if (isBase64) bytes = b64stdBytes(secret);
        const key = await crypto.subtle.importKey('raw', bytes, { name: 'HMAC', hash }, false, ['verify']);
        return crypto.subtle.verify('HMAC', key, sig, data);
    }
    if (alg === 'RS256' || alg === 'RS384' || alg === 'RS512') {
        const hash = { RS256: 'SHA-256', RS384: 'SHA-384', RS512: 'SHA-512' }[alg];
        const key = await crypto.subtle.importKey('spki', pemBytes(pem), { name: 'RSASSA-PKCS1-v1_5', hash }, false, ['verify']);
        return crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, sig, data);
    }
    if (alg === 'ES256') {
        const key = await crypto.subtle.importKey('spki', pemBytes(pem), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
        return crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, sig, data);
    }
    throw new Error('This debugger verifies HS256/384/512, RS256/384/512 and ES256.');
}

function launch() {
    const app = createApp({ id: 'jwtio', name: 'JWT.io' });
    const existing = app.window.open()[0]; if (existing) { app.window.focus(existing.id); return; }
    const win = app.window.create({ title: 'JWT.io', icon: app.icon(), width: 1180, height: 760, minWidth: 430, minHeight: 430, content: `<div class='jwt'><style>${CSS}</style><header class='jwt-head'><div class='jwt-brand'><b>JWT</b><i>.io</i><span>Debugger</span></div><nav class='jwt-nav'><span class='on'>Debugger</span><span>Libraries</span></nav><div class='jwt-grow'></div><div class='jwt-local'>Local only</div></header><main class='jwt-main'><div class='jwt-intro'><h1>JSON Web Token Debugger</h1><p>Decode a token, inspect its claims and verify the signature locally.</p></div><div class='jwt-grid'><section class='jwt-panel'><div class='jwt-ph'><span class='dot h'></span>Encoded token<div class='right'><button class='jwt-mini' data-sample>Sample</button><button class='jwt-mini' data-copy-token>Copy</button></div></div><div class='jwt-token-preview' data-preview><span class='empty'>Paste a JWT to see it decoded.</span></div><textarea class='jwt-token' data-token spellcheck='false' placeholder='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9…'></textarea><div class='jwt-actions'><button class='jwt-btn' data-clear>Clear</button><span style='flex:1'></span><span class='jwt-mini' data-parts>0 / 3 parts</span></div></section><section class='jwt-panel'><div class='jwt-ph'><span class='dot p'></span>Decoded<div class='right'><button class='jwt-mini' data-copy-payload>Copy payload</button></div></div><div class='jwt-msg' data-msg></div><pre class='jwt-json' data-header><span class='z'>Header appears here…</span></pre><pre class='jwt-json' data-payload><span class='z'>Payload appears here…</span></pre></section><section class='jwt-panel verify'><div class='jwt-ph'><span class='dot s'></span>Verify signature</div><div class='jwt-verify'><div class='jwt-field'><label class='jwt-label'>Algorithm</label><select class='jwt-select' data-alg><option>HS256</option><option>HS384</option><option>HS512</option><option>RS256</option><option>RS384</option><option>RS512</option><option>ES256</option></select></div><div class='jwt-field' data-secret-wrap><label class='jwt-label'>Secret</label><input class='jwt-input' data-secret type='password' placeholder='your-256-bit-secret' autocomplete='off'><label class='jwt-check'><input type='checkbox' data-secret-b64>Secret is Base64 encoded</label></div><div class='jwt-field jwt-hide' data-key-wrap><label class='jwt-label'>Public key (PEM)</label><textarea class='jwt-key' data-pem placeholder='-----BEGIN PUBLIC KEY-----…' spellcheck='false'></textarea></div><button class='jwt-btn primary' data-verify>Verify signature</button><div class='jwt-ok' data-ok>Signature Verified</div><div class='jwt-msg' data-verify-msg></div><div class='jwt-foot'>The token is decoded in this window. The secret or public key never leaves the app.</div></div></section></div></main></div>` });
    const el = win.element;
    const tokenEl = el.querySelector('[data-token]');
    const headerEl = el.querySelector('[data-header]');
    const payloadEl = el.querySelector('[data-payload]');
    const msgEl = el.querySelector('[data-msg]');
    const verifyMsg = el.querySelector('[data-verify-msg]');
    const okEl = el.querySelector('[data-ok]');
    const algEl = el.querySelector('[data-alg]');
    const secretWrap = el.querySelector('[data-secret-wrap]');
    const keyWrap = el.querySelector('[data-key-wrap]');
    let current = null, verifySeq = 0;
    function setMsg(node, text) { node.textContent = text || ''; node.classList.toggle('on', !!text); }
    function preview(parts) {
        const p = el.querySelector('[data-preview]');
        if (!parts || parts.length !== 3) { p.innerHTML = `<span class='empty'>Paste a JWT to see it decoded.</span>`; return; }
        p.innerHTML = `<span class='h'>${esc(parts[0])}</span><span style='color:#6f688f'>.</span><span class='p'>${esc(parts[1])}</span><span style='color:#6f688f'>.</span><span class='s'>${esc(parts[2])}</span>`;
    }
    function algChanged() { verifySeq++; const hs = /^HS/.test(algEl.value); secretWrap.classList.toggle('jwt-hide', !hs); keyWrap.classList.toggle('jwt-hide', hs); okEl.classList.remove('on'); setMsg(verifyMsg, ''); }
    function decode() {
        verifySeq++; const token = tokenEl.value.trim();
        const parts = token ? token.split('.') : [];
        el.querySelector('[data-parts]').textContent = token ? Math.min(parts.length, 3) + ' / 3 parts' : '0 / 3 parts';
        preview(parts);
        okEl.classList.remove('on'); setMsg(verifyMsg, '');
        if (!token) { current = null; setMsg(msgEl, ''); headerEl.innerHTML = `<span class='z'>Header appears here…</span>`; payloadEl.innerHTML = `<span class='z'>Payload appears here…</span>`; return; }
        const parsed = parseToken(token);
        if (parsed.error) { current = null; setMsg(msgEl, parsed.error); headerEl.innerHTML = `<span class='z'>Header unavailable</span>`; payloadEl.innerHTML = `<span class='z'>Payload unavailable</span>`; return; }
        current = parsed; setMsg(msgEl, '');
        headerEl.innerHTML = jsonHtml(parsed.header);
        payloadEl.innerHTML = jsonHtml(parsed.payload);
        if (parsed.header && parsed.header.alg && [...algEl.options].some(o => o.value === parsed.header.alg)) algEl.value = parsed.header.alg;
        algChanged();
    }
    async function verify() {
        const seq = ++verifySeq; setMsg(verifyMsg, ''); okEl.classList.remove('on');
        if (!current) { setMsg(verifyMsg, 'Paste a valid token first.'); return; }
        const alg = algEl.value;
        const hs = /^HS/.test(alg);
        const secret = el.querySelector('[data-secret]').value;
        const pem = el.querySelector('[data-pem]').value;
        if (hs && !secret) { setMsg(verifyMsg, 'Enter the HMAC secret first.'); return; }
        if (!hs && !pem.trim()) { setMsg(verifyMsg, 'Paste the public key first.'); return; }
        try {
            const ok = await verifyToken(alg, secret, el.querySelector('[data-secret-b64]').checked, pem, tokenEl.value);
            if (seq !== verifySeq) return;
            if (ok) { okEl.classList.add('on'); setMsg(verifyMsg, ''); } else setMsg(verifyMsg, 'Invalid signature — the token does not match this key.');
        } catch (e) { if (seq === verifySeq) setMsg(verifyMsg, e && e.message || 'Could not verify this token.'); }
    }
    async function copyText(text, label) { try { await app.clipboard.writeText(text); setMsg(verifyMsg, label + ' copied'); } catch { setMsg(verifyMsg, 'Clipboard access was blocked by the browser.'); } }
    decode();
    tokenEl.addEventListener('input', decode);
    algEl.addEventListener('change', algChanged);
    el.querySelector('[data-verify]').addEventListener('click', verify);
    el.querySelector('[data-sample]').addEventListener('click', () => { tokenEl.value = SAMPLE; el.querySelector('[data-secret]').value = 'your-256-bit-secret'; decode(); });
    el.querySelector('[data-clear]').addEventListener('click', () => { tokenEl.value = ''; el.querySelector('[data-secret]').value = ''; el.querySelector('[data-pem]').value = ''; decode(); tokenEl.focus(); });
    el.querySelector('[data-copy-token]').addEventListener('click', () => copyText(tokenEl.value, 'Token'));
    el.querySelector('[data-copy-payload]').addEventListener('click', () => { if (current) copyText(JSON.stringify(current.payload, null, 2), 'Payload'); });
}

export default { launch };