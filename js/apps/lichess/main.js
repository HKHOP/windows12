// Lichess — native dark chess client: local board, daily puzzles, TV and player lookup.
import { createApp } from '../../sdk/index.js';

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const FILES = 'abcdefgh';
const GLYPH = { K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙', k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
const PIECE_NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const SQUARE = (i) => FILES[i % 8] + (8 - Math.floor(i / 8));
const COLOR = (p) => p ? (p === p.toUpperCase() ? 'w' : 'b') : null;

const CSS = `
.li{height:100%;display:flex;flex-direction:column;background:#161512;color:#bababa;font:13px/1.45 'Segoe UI',Arial,sans-serif;overflow:hidden;container-type:inline-size}.li *{box-sizing:border-box}.li button,.li input,.li select{font:inherit}.li button{cursor:pointer}
.li-head{flex:none;height:46px;display:flex;align-items:center;gap:14px;padding:0 18px;background:#11100e;border-bottom:1px solid #2b2926;z-index:4}.li-brand{display:flex;align-items:center;gap:7px;color:#fff;font-size:17px;font-weight:750;letter-spacing:-.4px}.li-brand .mark{width:26px;height:26px;border-radius:4px;background:#3692e7;color:#fff;display:grid;place-items:center;font-size:19px;line-height:1}.li-brand span{color:#8f8b84;font-weight:500;font-size:10px;letter-spacing:.5px;margin-left:2px;text-transform:uppercase}.li-head .grow{flex:1}.li-head-note{font-size:10.5px;color:#78736c;white-space:nowrap}.li-head-link{color:#3692e7;font-size:11px;background:none;border:0;padding:4px}
.li-body{flex:1;display:flex;min-height:0}.li-nav{width:190px;flex:none;background:#1b1a17;border-right:1px solid #292724;padding:13px 8px;display:flex;flex-direction:column;gap:2px}.li-nav button{display:flex;align-items:center;gap:9px;border:0;background:transparent;color:#a19d95;border-radius:5px;padding:9px 10px;font-size:12px;font-weight:600;text-align:left}.li-nav button:hover{background:#262421;color:#e8e6e3}.li-nav button.on{background:#2a2825;color:#fff;box-shadow:inset 3px 0 #3692e7}.li-nav .ico{width:18px;text-align:center;font-size:15px;color:#8a857c}.li-nav button.on .ico{color:#3692e7}.li-nav .grow{flex:1}.li-nav .foot{font-size:10px;color:#5f5b55;line-height:1.5;padding:8px 10px;border-top:1px solid #292724}.li-nav .foot b{color:#8d8880;font-weight:600}
.li-content{flex:1;min-width:0;overflow:auto;padding:18px 20px 30px}.li-page{max-width:1040px;margin:0 auto}.li-page-head{display:flex;align-items:flex-end;gap:10px;flex-wrap:wrap;margin-bottom:12px}.li-page-head h1{margin:0;color:#e8e6e3;font-size:19px;font-weight:650;letter-spacing:-.3px}.li-page-head p{margin:0;color:#77736c;font-size:11px}.li-page-head .grow{flex:1}.li-tag{display:inline-flex;align-items:center;gap:4px;border:1px solid #34312d;background:#211f1c;color:#8f8a82;border-radius:3px;padding:2px 6px;font-size:9.5px;font-weight:650;text-transform:uppercase;letter-spacing:.4px}.li-tag.live{color:#ef6b6b;border-color:#4a2c2c;background:#2a1b1b}.li-tag.live:before{content:'';width:5px;height:5px;border-radius:50%;background:#ef6b6b}
.li-play{display:grid;grid-template-columns:minmax(300px,520px) minmax(240px,1fr);gap:18px;align-items:start}.li-board-col{min-width:0}.li-player{display:flex;align-items:center;gap:8px;background:#262421;border:1px solid #34312d;border-radius:4px;padding:6px 9px;height:38px}.li-player.bottom{border-radius:4px;margin-top:7px}.li-avatar{width:24px;height:24px;border-radius:3px;background:#3b3833;color:#c8c4bd;display:grid;place-items:center;font-size:11px;font-weight:700}.li-player .name{color:#dedbd6;font-size:12px;font-weight:650}.li-player .rating{color:#8f8a82;font-size:10px}.li-player .grow{flex:1}.li-clock{min-width:62px;text-align:center;background:#141311;border:1px solid #3a3732;border-radius:3px;padding:4px 7px;color:#f0ede8;font:700 16px/1.1 'Cascadia Code','Consolas',monospace;letter-spacing:.4px}.li-clock.run{background:#2b2925;border-color:#4a463f}.li-clock.low{color:#ff7b72}
.li-board-wrap{position:relative;margin-top:7px}.li-board{display:grid;grid-template-columns:repeat(8,1fr);aspect-ratio:1/1;width:100%;border:1px solid #3b3731;border-radius:3px;overflow:hidden;user-select:none;background:#b58863}.li-sq{position:relative;border:0;padding:0;display:grid;place-items:center;font-size:clamp(23px,4.4cqw,38px);line-height:1;min-width:0;min-height:0;outline:0}.li-sq.light{background:#f0d9b5}.li-sq.dark{background:#b58863}.li-sq.last{box-shadow:inset 0 0 0 200px rgba(155,199,0,.28)}.li-sq.sel{box-shadow:inset 0 0 0 200px rgba(20,85,30,.42)}.li-sq.check{box-shadow:inset 0 0 0 200px rgba(255,0,0,.35)}.li-sq .piece{position:relative;z-index:1;filter:drop-shadow(0 1px 1px rgba(0,0,0,.32));pointer-events:none}.li-sq .piece.w{color:#fff;text-shadow:0 0 1px #222,0 1px 0 #222}.li-sq .piece.b{color:#1b1b1b;text-shadow:0 0 1px #f5e6c8}.li-sq .dot{position:absolute;width:22%;height:22%;border-radius:50%;background:rgba(20,45,20,.35);z-index:0}.li-sq .ring{position:absolute;inset:7%;border:4px solid rgba(20,45,20,.35);border-radius:50%;z-index:0}.li-sq .coord{position:absolute;font-size:8px;font-weight:700;opacity:.62;line-height:1;pointer-events:none}.li-sq .coord.f{right:2px;bottom:1px}.li-sq .coord.r{left:2px;top:1px}.li-sq.light .coord{color:#8a6a48}.li-sq.dark .coord{color:#f0d9b5}.li-promo{position:absolute;inset:0;background:rgba(12,11,10,.78);display:grid;place-items:center;z-index:3;border-radius:3px}.li-promo-card{background:#262421;border:1px solid #4a463f;border-radius:5px;padding:10px;text-align:center;box-shadow:0 5px 20px rgba(0,0,0,.4)}.li-promo-card h3{margin:0 0 7px;font-size:11px;color:#cfcbc4;font-weight:600}.li-promo-opts{display:flex;gap:4px}.li-promo-opts button{width:40px;height:40px;border:1px solid #403c36;background:#1b1a17;color:#fff;border-radius:3px;font-size:23px}.li-promo-opts button:hover{border-color:#3692e7;background:#2a2824}
.li-side{display:flex;flex-direction:column;gap:10px;min-width:0}.li-card{background:#262421;border:1px solid #34312d;border-radius:5px;padding:11px}.li-card h3{margin:0 0 8px;font-size:10px;text-transform:uppercase;letter-spacing:.7px;color:#858078;font-weight:700}.li-moves{height:245px;overflow:auto;font:11.5px/1.75 'Cascadia Code','Consolas',monospace;color:#b9b5ae}.li-moves .row{display:flex;gap:6px}.li-moves .num{width:27px;color:#615d57;text-align:right;flex:none}.li-moves .mv{padding:0 4px;border-radius:2px;cursor:default}.li-moves .mv.last{background:#3a3630;color:#fff}.li-status{color:#a7a29a;font-size:11.5px;min-height:17px}.li-status b{color:#e8e6e3;font-weight:650}.li-actions{display:flex;gap:5px;flex-wrap:wrap}.li-btn{border:1px solid #403c36;background:#2b2925;color:#cfcbc4;border-radius:4px;padding:6px 9px;font-size:11px;font-weight:600}.li-btn:hover{background:#37332e;border-color:#514b43}.li-btn.primary{border-color:#3692e7;background:#3692e7;color:#fff}.li-btn.primary:hover{background:#2c7fca}.li-btn.wide{width:100%;justify-content:center}.li-btn.small{padding:4px 7px;font-size:10px}.li-select{border:1px solid #403c36;background:#1b1a17;color:#cfcbc4;border-radius:4px;padding:5px 6px;font-size:11px;outline:0}.li-tc{display:flex;gap:5px;align-items:center;color:#7d7870;font-size:10px}
.li-puzzle-info .rating{font-size:25px;font-weight:750;color:#e8e6e3;line-height:1.1}.li-puzzle-info .themes{display:flex;gap:4px;flex-wrap:wrap;margin-top:6px}.li-theme{border:1px solid #3c3832;background:#1e1c19;color:#a19b92;border-radius:3px;padding:2px 5px;font-size:9.5px}.li-puzzle-msg{padding:8px;border-radius:4px;font-size:11px;margin-top:8px;background:#1e1c19;border:1px solid #34312d;color:#9b958d}.li-puzzle-msg.ok{border-color:#2e5a3d;background:#1a2a1f;color:#8bd49b}.li-puzzle-msg.bad{border-color:#5a2e2e;background:#2a1919;color:#e69a9a}.li-lichess-link{color:#3692e7;font-size:10.5px;text-decoration:none;cursor:pointer;background:none;border:0;padding:0}
.li-tv-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:6px;max-height:390px;overflow:auto}.li-tv-item{border:1px solid #34312d;background:#211f1c;border-radius:4px;padding:7px 8px;text-align:left;color:#b9b5ae}.li-tv-item:hover{border-color:#4d4841;background:#292622}.li-tv-item.on{border-color:#3692e7;background:#202b36}.li-tv-item .ch{color:#e3dfd8;font-size:11.5px;font-weight:650;display:flex;align-items:center;gap:5px}.li-tv-item .meta{color:#7d7870;font-size:10px;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.li-tv-item .live-dot{width:5px;height:5px;border-radius:50%;background:#ef6b6b;display:inline-block}.li-tv-grid{display:grid;grid-template-columns:minmax(280px,480px) minmax(200px,1fr);gap:14px;align-items:start}
.li-search{display:flex;gap:6px;max-width:390px;margin-bottom:14px}.li-search input{flex:1;min-width:0;border:1px solid #403c36;background:#1b1a17;color:#e8e6e3;border-radius:4px;padding:8px 9px;outline:0}.li-search input:focus{border-color:#3692e7}.li-profile{display:grid;grid-template-columns:56px 1fr;gap:13px;background:#262421;border:1px solid #34312d;border-radius:6px;padding:15px;max-width:680px}.li-profile .big-avatar{width:56px;height:56px;border-radius:5px;background:#3a3630;display:grid;place-items:center;font-size:25px;font-weight:750;color:#d8d3cb}.li-profile h2{margin:0;color:#eeeae4;font-size:18px;font-weight:650}.li-profile .sub{color:#8a857c;font-size:11px;margin-top:1px}.li-ratings{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:12px}.li-rating{background:#1d1b18;border:1px solid #34312d;border-radius:4px;padding:7px}.li-rating b{display:block;color:#e8e6e3;font-size:16px;line-height:1.1}.li-rating span{display:block;color:#7d7870;font-size:9.5px;text-transform:uppercase;letter-spacing:.4px;margin-top:2px}.li-bio{color:#a7a29a;font-size:11.5px;margin-top:10px;line-height:1.55}.li-err{border:1px solid #5a2e2e;background:#2a1919;color:#e69a9a;border-radius:4px;padding:9px;font-size:11.5px;max-width:500px}.li-loading{color:#858078;font-size:11.5px;padding:18px;text-align:center}
@container(max-width:760px){.li-head{padding:0 10px;height:42px}.li-brand{font-size:15px}.li-brand span,.li-head-note{display:none}.li-nav{width:52px;padding:8px 5px}.li-nav button{justify-content:center;padding:8px 0;font-size:0}.li-nav .ico{font-size:17px}.li-nav .foot{display:none}.li-content{padding:11px}.li-play{grid-template-columns:1fr}.li-tv-grid{grid-template-columns:1fr}.li-page-head h1{font-size:17px}.li-moves{height:110px}.li-ratings{grid-template-columns:repeat(2,1fr)}}@container(max-width:480px){.li-nav{width:44px}.li-content{padding:8px}.li-player{height:34px;padding:4px 7px}.li-clock{font-size:14px;min-width:55px}.li-sq{font-size:clamp(22px,8.5cqw,34px)}.li-ratings{grid-template-columns:1fr 1fr}}
`;

function clone(st) { return { board: st.board.slice(), turn: st.turn, castling: { ...st.castling }, ep: st.ep, half: st.half, full: st.full }; }
function loadFen(fen) {
    const parts = String(fen).trim().split(/\s+/); const board = new Array(64).fill(''); const rows = parts[0].split('/');
    for (let r = 0; r < 8; r++) { let c = 0; for (const ch of rows[r] || '') { if (/\d/.test(ch)) c += +ch; else { board[r * 8 + c] = ch; c++; } } }
    const cast = parts[2] || '-';
    return { board, turn: parts[1] === 'b' ? 'b' : 'w', castling: { K: cast.includes('K'), Q: cast.includes('Q'), k: cast.includes('k'), q: cast.includes('q') }, ep: parts[3] && parts[3] !== '-' ? FILES.indexOf(parts[3][0]) + (8 - +parts[3][1]) * 8 : -1, half: Number(parts[4]) || 0, full: Number(parts[5]) || 1 };
}
function fen(st) {
    const rows = []; for (let r = 0; r < 8; r++) { let row = '', empty = 0; for (let c = 0; c < 8; c++) { const p = st.board[r * 8 + c]; if (!p) empty++; else { if (empty) { row += empty; empty = 0; } row += p; } } if (empty) row += empty; rows.push(row); }
    const cast = (st.castling.K ? 'K' : '') + (st.castling.Q ? 'Q' : '') + (st.castling.k ? 'k' : '') + (st.castling.q ? 'q' : '');
    return rows.join('/') + ' ' + st.turn + ' ' + (cast || '-') + ' ' + (st.ep >= 0 ? SQUARE(st.ep) : '-') + ' ' + st.half + ' ' + st.full;
}
const onBoard = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
function isAttacked(st, sq, by) {
    const r = Math.floor(sq / 8), c = sq % 8, own = by;
    const pawn = own === 'w' ? 'P' : 'p'; const pr = own === 'w' ? r + 1 : r - 1;
    for (const dc of [-1, 1]) if (onBoard(pr, c + dc) && st.board[pr * 8 + c + dc] === pawn) return true;
    const knight = own === 'w' ? 'N' : 'n';
    for (const [dr, dc] of [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]) { const rr = r + dr, cc = c + dc; if (onBoard(rr, cc) && st.board[rr * 8 + cc] === knight) return true; }
    const king = own === 'w' ? 'K' : 'k'; for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { if (!dr && !dc) continue; const rr = r + dr, cc = c + dc; if (onBoard(rr, cc) && st.board[rr * 8 + cc] === king) return true; }
    const rook = own === 'w' ? 'R' : 'r', bishop = own === 'w' ? 'B' : 'b', queen = own === 'w' ? 'Q' : 'q';
    for (const [dr, dc, pieces] of [[1, 0, rook + queen], [-1, 0, rook + queen], [0, 1, rook + queen], [0, -1, rook + queen], [1, 1, bishop + queen], [1, -1, bishop + queen], [-1, 1, bishop + queen], [-1, -1, bishop + queen]]) { let rr = r + dr, cc = c + dc; while (onBoard(rr, cc)) { const p = st.board[rr * 8 + cc]; if (p) { if (pieces.includes(p)) return true; break; } rr += dr; cc += dc; } }
    return false;
}
function pseudoMoves(st) {
    const moves = [], turn = st.turn;
    for (let i = 0; i < 64; i++) {
        const p = st.board[i]; if (!p || COLOR(p) !== turn) continue;
        const r = Math.floor(i / 8), c = i % 8, t = p.toLowerCase();
        if (t === 'p') {
            const dir = turn === 'w' ? -1 : 1, start = turn === 'w' ? 6 : 1, promoRank = turn === 'w' ? 0 : 7;
            const one = (r + dir) * 8 + c;
            if (onBoard(r + dir, c) && !st.board[one]) {
                if (r + dir === promoRank) for (const q of ['q', 'r', 'b', 'n']) moves.push({ from: i, to: one, promo: q }); else moves.push({ from: i, to: one });
                const two = (r + dir * 2) * 8 + c; if (r === start && !st.board[two]) moves.push({ from: i, to: two });
            }
            for (const dc of [-1, 1]) { const rr = r + dir, cc = c + dc; if (!onBoard(rr, cc)) continue; const to = rr * 8 + cc, target = st.board[to]; if (target && COLOR(target) !== turn) { if (rr === promoRank) for (const q of ['q', 'r', 'b', 'n']) moves.push({ from: i, to, promo: q, captured: target }); else moves.push({ from: i, to, captured: target }); } else if (to === st.ep) moves.push({ from: i, to, ep: true }); }
            continue;
        }
        if (t === 'n') { for (const [dr, dc] of [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]) { const rr = r + dr, cc = c + dc; if (!onBoard(rr, cc)) continue; const to = rr * 8 + cc, target = st.board[to]; if (!target || COLOR(target) !== turn) moves.push({ from: i, to, captured: target || undefined }); } continue; }
        if (t === 'k') { for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { if (!dr && !dc) continue; const rr = r + dr, cc = c + dc; if (!onBoard(rr, cc)) continue; const to = rr * 8 + cc, target = st.board[to]; if (!target || COLOR(target) !== turn) moves.push({ from: i, to, captured: target || undefined }); } if (turn === 'w' && i === 60) { if (st.castling.K && !st.board[61] && !st.board[62] && st.board[63] === 'R' && !isAttacked(st, 60, 'b') && !isAttacked(st, 61, 'b') && !isAttacked(st, 62, 'b')) moves.push({ from: 60, to: 62, castle: 'K' }); if (st.castling.Q && !st.board[59] && !st.board[58] && !st.board[57] && st.board[56] === 'R' && !isAttacked(st, 60, 'b') && !isAttacked(st, 59, 'b') && !isAttacked(st, 58, 'b')) moves.push({ from: 60, to: 58, castle: 'Q' }); } if (turn === 'b' && i === 4) { if (st.castling.k && !st.board[5] && !st.board[6] && st.board[7] === 'r' && !isAttacked(st, 4, 'w') && !isAttacked(st, 5, 'w') && !isAttacked(st, 6, 'w')) moves.push({ from: 4, to: 6, castle: 'k' }); if (st.castling.q && !st.board[3] && !st.board[2] && !st.board[1] && st.board[0] === 'r' && !isAttacked(st, 4, 'w') && !isAttacked(st, 3, 'w') && !isAttacked(st, 2, 'w')) moves.push({ from: 4, to: 2, castle: 'q' }); } continue; }
        const dirs = t === 'r' ? [[1, 0], [-1, 0], [0, 1], [0, -1]] : t === 'b' ? [[1, 1], [1, -1], [-1, 1], [-1, -1]] : [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
        for (const [dr, dc] of dirs) { let rr = r + dr, cc = c + dc; while (onBoard(rr, cc)) { const to = rr * 8 + cc, target = st.board[to]; if (!target) moves.push({ from: i, to }); else { if (COLOR(target) !== turn) moves.push({ from: i, to, captured: target }); break; } rr += dr; cc += dc; } }
    }
    return moves;
}
function applyMove(st, m) {
    const n = clone(st), p = n.board[m.from]; if (!p) return n;
    const turn = n.turn, target = n.board[m.to];
    n.board[m.from] = '';
    if (m.ep) n.board[m.to + (turn === 'w' ? 8 : -8)] = '';
    n.board[m.to] = m.promo ? (turn === 'w' ? m.promo.toUpperCase() : m.promo) : p;
    if (m.castle) { if (m.castle === 'K') { n.board[63] = ''; n.board[61] = 'R'; } else if (m.castle === 'Q') { n.board[56] = ''; n.board[59] = 'R'; } else if (m.castle === 'k') { n.board[7] = ''; n.board[5] = 'r'; } else if (m.castle === 'q') { n.board[0] = ''; n.board[3] = 'r'; } }
    if (p === 'K') { n.castling.K = n.castling.Q = false; } if (p === 'k') { n.castling.k = n.castling.q = false; }
    if (p === 'R' && m.from === 63) n.castling.K = false; if (p === 'R' && m.from === 56) n.castling.Q = false;
    if (p === 'r' && m.from === 7) n.castling.k = false; if (p === 'r' && m.from === 0) n.castling.q = false;
    if (target === 'R' && m.to === 63) n.castling.K = false; if (target === 'R' && m.to === 56) n.castling.Q = false; if (target === 'r' && m.to === 7) n.castling.k = false; if (target === 'r' && m.to === 0) n.castling.q = false;
    n.ep = -1; if (p.toLowerCase() === 'p' && Math.abs(m.to - m.from) === 16) n.ep = (m.from + m.to) / 2;
    n.half = (p.toLowerCase() === 'p' || target) ? 0 : n.half + 1; if (turn === 'b') n.full++;
    n.turn = turn === 'w' ? 'b' : 'w';
    return n;
}
function legalMoves(st) {
    const out = [];
    for (const m of pseudoMoves(st)) { const n = applyMove(st, m); const k = n.board.findIndex(p => p === (st.turn === 'w' ? 'K' : 'k')); if (k >= 0 && !isAttacked(n, k, n.turn)) out.push(m); }
    return out;
}
function san(st, m) {
    const p = st.board[m.from], t = p.toLowerCase(); let s = '';
    if (m.castle === 'K' || m.castle === 'k') s = 'O-O'; else if (m.castle === 'Q' || m.castle === 'q') s = 'O-O-O';
    else if (t === 'p') { if (m.captured || m.ep) s = FILES[m.from % 8] + 'x' + SQUARE(m.to); else s = SQUARE(m.to); if (m.promo) s += '=' + m.promo.toUpperCase(); }
    else {
        s = t.toUpperCase();
        const others = legalMoves(st).filter(x => x.to === m.to && x.from !== m.from && st.board[x.from] && st.board[x.from].toLowerCase() === t);
        if (others.length) { const sameFile = others.some(x => x.from % 8 === m.from % 8); s += sameFile ? String(8 - Math.floor(m.from / 8)) : FILES[m.from % 8]; }
        if (m.captured) s += 'x'; s += SQUARE(m.to);
    }
    const n = applyMove(st, m); const k = n.board.findIndex(p => p === (n.turn === 'w' ? 'K' : 'k')); if (k >= 0 && isAttacked(n, k, n.turn)) s += legalMoves(n).length ? '+' : '#';
    return s;
}
function moveUci(m) { return SQUARE(m.from) + SQUARE(m.to) + (m.promo || ''); }
function uciSquares(uci) { const s = String(uci || ''); if (s.length < 4) return null; return { from: FILES.indexOf(s[0]) + (8 - +s[1]) * 8, to: FILES.indexOf(s[2]) + (8 - +s[3]) * 8 }; }
function findUci(st, uci) { return legalMoves(st).find(m => moveUci(m) === String(uci).toLowerCase()); }
function findSan(st, token) {
    const clean = String(token).replace(/[+#?!]+$/g, '').replace(/0/g, 'O');
    const ms = legalMoves(st);
    return ms.find(m => san(st, m) === clean) || ms.find(m => san(st, m).replace(/[+#]/g, '') === clean);
}
function pgnState(pgn, plies) {
    const fenM = String(pgn).match(/\[FEN "([^"]+)"\]/); let st = loadFen(fenM ? fenM[1] : START);
    let body = String(pgn).replace(/\[[^\]]*\]/g, ' ').replace(/\{[^}]*\}/g, ' ').replace(/\([^)]*\)/g, ' ').replace(/\$\d+/g, ' ').replace(/\d+\.(?:\.\.)?/g, ' ');
    const tokens = body.split(/\s+/).filter(t => t && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t) && t !== 'e.p.');
    for (let i = 0; i < Math.min(plies, tokens.length); i++) { const m = findSan(st, tokens[i]); if (!m) break; st = applyMove(st, m); }
    return st;
}
function gameStatus(st) { const ms = legalMoves(st); const k = st.board.findIndex(p => p === (st.turn === 'w' ? 'K' : 'k')); const check = k >= 0 && isAttacked(st, k, st.turn); if (!ms.length) return check ? 'checkmate' : 'stalemate'; return check ? 'check' : ''; }

function launch() {
    const app = createApp({ id: 'lichess', name: 'Lichess' });
    const existing = app.window.open()[0]; if (existing) { app.window.focus(existing.id); return; }
    const win = app.window.create({ title: 'Lichess', icon: app.icon(), width: 1100, height: 780, minWidth: 430, minHeight: 460, content: `<div class='li'><style>${CSS}</style><header class='li-head'><div class='li-brand'><span class='mark'>♞</span>lichess<span>.org</span></div><span class='li-head-note'>Native client · local games &amp; public Lichess data</span><div class='grow'></div><button class='li-head-link' data-refresh>Refresh</button></header><div class='li-body'><nav class='li-nav'><button data-nav='play' class='on'><span class='ico'>◉</span>Play</button><button data-nav='puzzles'><span class='ico'>♟</span>Puzzles</button><button data-nav='tv'><span class='ico'>▣</span>Lichess TV</button><button data-nav='players'><span class='ico'>◔</span>Players</button><div class='grow'></div><div class='foot'><b>No account needed</b><br>Play locally or browse public data.</div></nav><main class='li-content' data-content></main></div></div>` });
    const el = win.element;
    const content = el.querySelector('[data-content]');
    const state = { view: 'play', flip: false, game: loadFen(START), history: [], last: null, selected: null, legal: [], pendingPromo: null, status: '', over: false, clock: { w: 300, b: 300, running: false, last: 0 }, tc: 300, puzzle: null, tv: null, tvSelected: '', tvLoading: false, tvBoard: {}, tvBoardLoading: false, player: null, playerLoading: false, lastPlayer: '', message: '', abort: null, tvAbort: null, savedPlay: null, savedPuzzle: null };
    let clockTimer = 0, tvTimer = 0, puzzleTimer = 0, reqSeq = 0, tvBoardSeq = 0;
    function settingsSave() { try { app.files.write('settings.json', JSON.stringify({ flip: state.flip, tc: state.tc, lastPlayer: state.lastPlayer })); } catch { /* ignore */ } }
    function settingsLoad() { try { const s = JSON.parse(app.files.read('settings.json') || 'null'); if (!s) return; if (typeof s.flip === 'boolean') state.flip = s.flip; if ([180, 300, 600].includes(s.tc)) state.tc = s.tc; if (s.lastPlayer) state.lastPlayer = s.lastPlayer; state.clock = { w: state.tc, b: state.tc, running: false, last: 0 }; } catch { /* defaults */ } }
    function fmtClock(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
    function updateClocks() { el.querySelectorAll('[data-clock]').forEach(n => { const c = state.clock[n.dataset.clock]; n.textContent = fmtClock(c); n.classList.toggle('low', c < 30); n.classList.toggle('run', state.clock.running && state.view === 'play' && state.game.turn === n.dataset.clock); }); }
    function tickClock() { if (!state.clock.running || state.view !== 'play' || state.over) return; const now = performance.now(); if (!state.clock.last) { state.clock.last = now; return; } const dt = (now - state.clock.last) / 1000; state.clock.last = now; const side = state.game.turn; state.clock[side] = Math.max(0, state.clock[side] - dt); updateClocks(); if (state.clock[side] <= 0) { state.clock.running = false; state.over = true; state.status = (side === 'w' ? 'White' : 'Black') + ' ran out of time'; renderAll(); } }
    function startClock() { state.clock.running = true; state.clock.last = performance.now(); }
    function stopClock() { state.clock.running = false; state.clock.last = 0; }
    function dot(i) { return `<span class='dot'></span>`; }
    function boardHtml(flip = state.flip) {
        const order = flip ? [...Array(64).keys()].reverse() : [...Array(64).keys()];
        const targets = new Map(); if (state.selected != null) for (const m of state.legal) { if (!targets.has(m.to)) targets.set(m.to, !!m.captured || m.ep); }
        const checkSq = (() => { const k = state.game.board.findIndex(p => p === (state.game.turn === 'w' ? 'K' : 'k')); return k >= 0 && isAttacked(state.game, k, state.game.turn) ? k : -1; })();
        return order.map(i => {
            const p = state.game.board[i], light = (Math.floor(i / 8) + i % 8) % 2 === 0;
            const cls = ['li-sq', light ? 'light' : 'dark']; if (i === state.selected) cls.push('sel'); if (state.last && (i === state.last.from || i === state.last.to)) cls.push('last'); if (i === checkSq) cls.push('check');
            const file = FILES[i % 8], rank = 8 - Math.floor(i / 8);
            return `<button class='${cls.join(' ')}' data-sq='${i}' aria-label='${file}${rank}${p ? ' ' + (COLOR(p) === 'w' ? 'white ' : 'black ') + PIECE_NAME[p.toLowerCase()] : ''}'>${p ? `<span class='piece ${COLOR(p)}'>${GLYPH[p]}</span>` : ''}${targets.has(i) ? (targets.get(i) ? `<span class='ring'></span>` : dot(i)) : ''}${i % 8 === 7 ? `<span class='coord f'>${rank}</span>` : ''}${Math.floor(i / 8) === 7 ? `<span class='coord r'>${file}</span>` : ''}</button>`;
        }).join('');
    }
    function playerBar(side) {
        const name = side === 'w' ? 'White' : 'Black';
        const clock = state.view === 'play' ? `<span class='li-clock' data-clock='${side}'>${fmtClock(state.clock[side])}</span>` : '';
        return `<div class='li-player ${side === (state.flip ? 'b' : 'w') ? 'bottom' : ''}'><span class='li-avatar'>${side === 'w' ? 'W' : 'B'}</span><span class='name'>${name}</span><span class='grow'></span>${clock}</div>`;
    }
    function promoHtml() { if (!state.pendingPromo) return ''; return `<div class='li-promo'><div class='li-promo-card'><h3>Promote to</h3><div class='li-promo-opts'>${['q', 'r', 'b', 'n'].map(p => `<button data-promo='${p}' title='${PIECE_NAME[p]}'>${GLYPH[p]}</button>`).join('')}</div></div></div>`; }
    function movesHtml() {
        if (!state.history.length) return `<div class='li-loading' style='padding:8px'>No moves yet.</div>`;
        let rows = ''; for (let i = 0; i < state.history.length; i += 2) { const a = state.history[i], b = state.history[i + 1]; rows += `<div class='row'><span class='num'>${i / 2 + 1}.</span><span class='mv${i === state.history.length - 1 ? ' last' : ''}'>${esc(a.san)}</span><span class='mv${i + 1 === state.history.length - 1 ? ' last' : ''}'>${b ? esc(b.san) : ''}</span></div>`; } return rows;
    }
    function playPage() {
        const st = gameStatus(state.game); const over = state.over || st === 'checkmate' || st === 'stalemate' || state.clock.w <= 0 || state.clock.b <= 0;
        const turn = state.game.turn === 'w' ? 'White' : 'Black';
        const status = over ? (st === 'checkmate' ? (state.game.turn === 'w' ? 'Black' : 'White') + ' wins by checkmate' : st === 'stalemate' ? 'Draw by stalemate' : state.status || 'Game over') : state.status || (turn + ' to move' + (st === 'check' ? ' · check' : ''));
        return `<div class='li-page'><div class='li-page-head'><h1>Play</h1><p>Local board · pass and play</p><div class='grow'></div><span class='li-tag'>${state.tc / 60}+0</span></div><div class='li-play'><div class='li-board-col'>${playerBar(state.flip ? 'w' : 'b')}<div class='li-board-wrap'><div class='li-board'>${boardHtml()}</div>${promoHtml()}</div>${playerBar(state.flip ? 'b' : 'w')}<div class='li-actions' style='margin-top:8px'><button class='li-btn' data-flip>⇅ Flip</button><button class='li-btn' data-undo ${state.history.length ? '' : 'disabled'}>↶ Undo</button><button class='li-btn' data-copy-fen>Copy FEN</button><button class='li-btn primary' data-new-game>New game</button></div></div><aside class='li-side'><div class='li-card'><h3>Game</h3><div class='li-status'><b>${esc(status)}</b></div><div class='li-tc' style='margin-top:8px'>Time control <select class='li-select' data-tc><option value='180'${state.tc === 180 ? ' selected' : ''}>3 + 0</option><option value='300'${state.tc === 300 ? ' selected' : ''}>5 + 0</option><option value='600'${state.tc === 600 ? ' selected' : ''}>10 + 0</option></select></div><div class='li-actions' style='margin-top:8px'><button class='li-btn small' data-resign>Resign</button><button class='li-btn small' data-draw>Offer draw</button></div></div><div class='li-card'><h3>Moves</h3><div class='li-moves'>${movesHtml()}</div></div><div class='li-card'><h3>Local chess</h3><div style='font-size:10.5px;color:#827d75;line-height:1.55'>Click a piece, then a highlighted square. Castling, en passant and promotion are supported. No account or network is needed for this board.</div></div></aside></div></div>`;
    }
    function puzzlePage() {
        if (!state.puzzle || state.puzzle.loading) return `<div class='li-page'><div class='li-page-head'><h1>Puzzles</h1><p>Daily puzzle from Lichess</p></div><div class='li-loading'>Loading today's puzzle…</div></div>`;
        if (state.puzzle.error) return `<div class='li-page'><div class='li-page-head'><h1>Puzzles</h1><p>Daily puzzle from Lichess</p></div><div class='li-err'>${esc(state.puzzle.error)}</div><div style='margin-top:10px'><button class='li-btn' data-load-puzzle>Try again</button></div></div>`;
        const p = state.puzzle; const themes = (p.themes || []).slice(0, 8);
        return `<div class='li-page'><div class='li-page-head'><h1>Daily Puzzle</h1><p>Find the best move</p><div class='grow'></div><span class='li-tag'>${esc(p.id || 'Lichess')}</span></div><div class='li-play'><div class='li-board-col'>${playerBar(state.flip ? 'w' : 'b')}<div class='li-board-wrap'><div class='li-board'>${boardHtml()}</div>${promoHtml()}</div>${playerBar(state.flip ? 'b' : 'w')}<div class='li-actions' style='margin-top:8px'><button class='li-btn' data-flip>⇅ Flip</button><button class='li-btn' data-puzzle-retry>↺ Retry</button><button class='li-btn' data-load-puzzle>↻ New puzzle</button></div></div><aside class='li-side'><div class='li-card li-puzzle-info'><div class='rating'>${esc(p.rating || '—')}</div><h3 style='margin:2px 0 0'>Puzzle rating</h3><div class='themes'>${themes.map(t => `<span class='li-theme'>${esc(t.replace(/([A-Z])/g, ' $1').trim())}</span>`).join('')}</div><div class='li-puzzle-msg ${p.solved ? 'ok' : p.wrong ? 'bad' : ''}'>${esc(p.message || (p.solved ? 'Solved! Well played.' : 'Your turn. Find the winning move.'))}</div><div class='li-actions' style='margin-top:8px'><button class='li-btn small' data-puzzle-hint ${p.solved || p.waiting ? 'disabled' : ''}>Show hint</button></div></div><div class='li-card'><h3>About</h3><div style='font-size:10.5px;color:#827d75;line-height:1.55'>Puzzles are fetched from lichess.org. The board is interactive and checks each move against Lichess's solution. No account is needed.</div></div></aside></div></div>`;
    }
    function tvPage() {
        if (state.tvLoading && !state.tv) return `<div class='li-page'><div class='li-page-head'><h1>Lichess TV</h1><p>Live games from lichess.org</p></div><div class='li-loading'>Tuning in…</div></div>`;
        if (!state.tv) return `<div class='li-page'><div class='li-page-head'><h1>Lichess TV</h1><p>Live games from lichess.org</p></div><div class='li-err'>${esc(state.message || 'TV is unavailable right now.')}</div><div style='margin-top:10px'><button class='li-btn' data-load-tv>Try again</button></div></div>`;
        const keys = Object.keys(state.tv); if (!keys.length) return `<div class='li-page'><div class='li-page-head'><h1>Lichess TV</h1><p>Live games from lichess.org</p></div><div class='li-err'>${esc(state.message || 'No live TV channels are available right now.')}</div><div style='margin-top:10px'><button class='li-btn' data-load-tv>Try again</button></div></div>`;
        if (!state.tvSelected || !state.tv[state.tvSelected]) state.tvSelected = keys[0] || '';
        const cur = state.tv[state.tvSelected] || {}; const fb = state.tvBoard[state.tvSelected] || {};
        const orientation = fb.orientation === 'black' ? 'black' : fb.orientation === 'white' ? 'white' : cur.color === 'black' ? 'black' : 'white';
        const flip = orientation === 'black' ? !state.flip : state.flip;
        const boardState = fb.fen ? loadFen(fb.fen) : loadFen(START);
        const topColor = orientation === 'black' ? 'white' : 'black', bottomColor = orientation;
        const player = (color) => { const p = (fb.players || []).find(x => x.color === color); const cu = cur.color === color ? cur.user : null; const fallbackName = typeof cu === 'string' ? cu : cu && cu.name; const name = (p && p.user && p.user.name) || fallbackName || (color === 'white' ? 'White' : 'Black'); const rating = p && p.rating ? p.rating : cur.color === color ? cur.rating : 0; const sec = p && typeof p.seconds === 'number' ? p.seconds : color === 'white' ? fb.wc : fb.bc; return `<div class='li-player${color === bottomColor ? ' bottom' : ''}'><span class='li-avatar'>${esc(String(name).slice(0, 1).toUpperCase())}</span><span class='name'>${esc(name)}</span>${rating ? `<span class='rating'>(${esc(rating)})</span>` : ''}<span class='grow'></span>${typeof sec === 'number' ? `<span class='li-clock'>${fmtClock(sec)}</span>` : `<span class='li-clock'>TV</span>`}</div>`; };
        const oldGame = state.game, oldLast = state.last; state.game = boardState; state.last = fb.lm ? uciSquares(fb.lm) : null;
        const html = `<div class='li-page'><div class='li-page-head'><h1>Lichess TV</h1><p>Live games · auto-refreshes</p><div class='grow'></div><span class='li-tag live'>Live</span></div><div class='li-tv-grid'><div class='li-board-col'>${player(topColor)}<div class='li-board-wrap'><div class='li-board'>${boardHtml(flip)}</div></div>${player(bottomColor)}<div class='li-actions' style='margin-top:8px'><button class='li-btn' data-flip>⇅ Flip</button><button class='li-btn' data-load-tv>↻ Refresh</button></div></div><aside class='li-side'><div class='li-card'><h3>Channels</h3><div class='li-tv-list'>${keys.map(k => `<button class='li-tv-item${k === state.tvSelected ? ' on' : ''}' data-tv='${esc(k)}'><span class='ch'><span class='live-dot'></span>${esc(k)}</span><span class='meta'>${esc((state.tv[k] && (state.tv[k].user && (state.tv[k].user.name || state.tv[k].user) || '')) || '')}${state.tv[k] && state.tv[k].rating ? ' · ' + esc(state.tv[k].rating) : ''}</span></button>`).join('')}</div></div>${state.tvBoardLoading ? `<div class='li-loading' style='padding:8px'>Loading live board…</div>` : ''}<div class='li-card'><h3>Live TV</h3><div style='font-size:10.5px;color:#827d75;line-height:1.55'>The board follows the featured game for this channel. Use Flip to change the view.</div></div></aside></div></div>`;
        state.game = oldGame; state.last = oldLast; return html;
    }
    function playerPage() {
        const p = state.player;
        return `<div class='li-page'><div class='li-page-head'><h1>Players</h1><p>Look up a public Lichess profile</p></div><div class='li-search'><input data-player-input placeholder='Lichess username' value='${esc(state.lastPlayer)}' spellcheck='false'><button class='li-btn primary' data-lookup>Look up</button></div>${state.playerLoading ? `<div class='li-loading'>Loading profile…</div>` : !p ? `<div class='li-card' style='max-width:500px;color:#827d75;font-size:11.5px'>Enter a username to see ratings and profile details. This uses the public Lichess API and needs a connection.</div>` : p.error ? `<div class='li-err'>${esc(p.error)}</div>` : `<div class='li-profile'><div class='big-avatar'>${esc(String(p.username || '?').slice(0, 1).toUpperCase())}</div><div><h2>${esc(p.title ? p.title + ' ' : '')}${esc(p.username)}</h2><div class='sub'>${p.online ? 'Online now' : 'Offline'}${p.profile && p.profile.country ? ' · ' + esc(p.profile.country) : ''}</div><div class='li-ratings'>${['bullet', 'blitz', 'rapid', 'classical'].map(k => `<div class='li-rating'><b>${p.perfs && p.perfs[k] && p.perfs[k].rating ? esc(p.perfs[k].rating) : '—'}</b><span>${k}</span></div>`).join('')}</div>${p.profile && p.profile.bio ? `<div class='li-bio'>${esc(String(p.profile.bio).slice(0, 500))}</div>` : ''}<div class='li-bio' style='color:#6f6a63'>Joined ${p.createdAt ? new Date(p.createdAt).toLocaleDateString() : '—'}${p.count && p.count.all ? ' · ' + esc(p.count.all) + ' games' : ''}</div></div></div>`}</div></div>`;
    }
    function renderAll() {
        el.querySelectorAll('[data-nav]').forEach(b => b.classList.toggle('on', b.dataset.nav === state.view));
        const pages = { play: playPage, puzzles: puzzlePage, tv: tvPage, players: playerPage };
        content.innerHTML = pages[state.view]();
        content.scrollTop = 0;
    }
    function selectSquare(i) {
        if (state.view === 'tv') return;
        if (state.view === 'puzzles' && state.puzzle && (state.puzzle.solved || state.puzzle.waiting)) return;
        const p = state.game.board[i];
        if (state.selected != null) {
            const move = state.legal.find(m => m.to === i);
            if (move) { if (move.promo) { state.pendingPromo = { from: state.selected, to: i }; } else doMove(state.selected, i); state.selected = null; state.legal = []; if (!state.pendingPromo) renderAll(); else renderAll(); return; }
        }
        if (p && COLOR(p) === state.game.turn) { state.selected = i; state.legal = legalMoves(state.game).filter(m => m.from === i); } else { state.selected = null; state.legal = []; }
        renderAll();
    }
    function doMove(from, to, promo) {
        if (state.over) return false;
        const options = legalMoves(state.game).filter(m => m.from === from && m.to === to && (!promo || m.promo === promo));
        if (!options.length) return false;
        const m = options[0];
        if (state.view === 'puzzles') return puzzleMove(m);
        const before = { st: state.game, clock: { ...state.clock } };
        const notation = san(state.game, m); state.game = applyMove(state.game, m); state.history.push({ san: notation, st: state.game, before }); state.last = { from, to }; state.status = ''; startClock();
        const st = gameStatus(state.game); if (st === 'checkmate' || st === 'stalemate') { stopClock(); state.over = true; state.status = st === 'checkmate' ? (state.game.turn === 'w' ? 'Black' : 'White') + ' wins by checkmate' : 'Draw by stalemate'; }
        renderAll(); return true;
    }
    function undo() { const h = state.history.pop(); if (!h) return; state.game = h.before.st; state.clock = { ...h.before.clock, last: 0 }; state.last = state.history.length ? { from: null, to: null } : null; state.selected = null; state.legal = []; state.status = ''; state.over = false; renderAll(); }
    function newGame() { state.game = loadFen(START); state.history = []; state.last = null; state.selected = null; state.legal = []; state.status = ''; state.over = false; state.pendingPromo = null; state.clock = { w: state.tc, b: state.tc, running: false, last: 0 }; renderAll(); }
    function applyPuzzleReply(p) {
        if (!p || !p.pending) return; const reply = p.pending; p.pending = null; p.waiting = false;
        state.game = applyMove(state.game, reply); state.last = { from: reply.from, to: reply.to }; p.idx++;
        if (p.idx >= p.solution.length) { p.solved = true; p.message = 'Solved! Well played.'; } else p.message = 'Your turn. Find the next move.';
    }
    function puzzleMove(m) {
        const p = state.puzzle; if (!p || p.solved || p.waiting) return false;
        const uci = moveUci(m); const expected = p.solution[p.idx];
        if (uci !== expected) { p.wrong = true; p.message = 'That is not the solution. Try another move.'; renderAll(); return false; }
        state.game = applyMove(state.game, m); state.last = { from: m.from, to: m.to }; p.idx++; p.wrong = false; p.message = 'Correct. Keep going…';
        if (p.idx >= p.solution.length) { p.solved = true; p.message = 'Solved! Well played.'; renderAll(); return true; }
        const reply = findUci(state.game, p.solution[p.idx]);
        if (reply) { p.pending = reply; p.waiting = true; p.message = 'Correct. Opponent is replying…'; clearTimeout(puzzleTimer); puzzleTimer = setTimeout(() => { if (state.puzzle !== p || !p.pending) return; applyPuzzleReply(p); if (state.view === 'puzzles') renderAll(); }, 420); }
        renderAll(); return true;
    }
    function loadPuzzle() {
        const seq = ++reqSeq; clearTimeout(puzzleTimer); state.puzzle = { loading: true }; renderAll();
        if (state.abort) state.abort.abort(); const ac = new AbortController(); state.abort = ac; const timer = setTimeout(() => ac.abort(), 15000);
        fetch('https://lichess.org/api/puzzle/daily', { signal: ac.signal }).then(r => { if (!r.ok) throw new Error('Lichess returned ' + r.status); return r.json(); }).then(d => {
            clearTimeout(timer); if (seq !== reqSeq) return; const st = loadFen(d.puzzle && d.puzzle.fen ? d.puzzle.fen : pgnState(d.game.pgn, d.puzzle.initialPly || 0)); const sol = (d.puzzle && d.puzzle.solution) || [];
            state.puzzle = { id: d.puzzle.id, rating: d.puzzle.rating, themes: d.puzzle.themes || [], solution: sol, idx: 0, solved: false, wrong: false, message: 'Your turn. Find the winning move.', loaded: true };
            state.savedPuzzle = { game: st, last: null, flip: st.turn === 'b' };
            if (state.view === 'puzzles') { state.game = st; state.last = null; state.selected = null; state.legal = []; state.pendingPromo = null; state.flip = st.turn === 'b'; renderAll(); }
        }).catch(err => { clearTimeout(timer); if (seq !== reqSeq) return; if (err.name === 'AbortError' && state.view !== 'puzzles') { state.puzzle = null; return; } state.puzzle = { error: 'Could not load the daily puzzle. Check your connection and try again.' }; renderAll(); });
    }
    function loadTv() {
        const seq = ++reqSeq; state.tvLoading = true; if (!state.tv) renderAll(); if (state.abort) state.abort.abort(); const ac = new AbortController(); state.abort = ac; const timer = setTimeout(() => ac.abort(), 15000);
        fetch('https://lichess.org/api/tv/channels', { signal: ac.signal }).then(r => { if (!r.ok) throw new Error('Lichess returned ' + r.status); return r.json(); }).then(d => { clearTimeout(timer); if (seq !== reqSeq) return; state.tv = d && typeof d === 'object' ? d : {}; if (!state.tvSelected || !state.tv[state.tvSelected]) state.tvSelected = Object.keys(state.tv)[0] || ''; state.tvLoading = false; if (state.view === 'tv') renderAll(); if (state.tvSelected) loadTvBoard(state.tvSelected); }).catch(err => { clearTimeout(timer); if (seq !== reqSeq) return; state.tvLoading = false; if (err.name === 'AbortError' && state.view !== 'tv') return; state.message = 'Could not load Lichess TV. Check your connection.'; if (state.view === 'tv') renderAll(); });
    }
    function loadTvBoard(channel) {
        if (!channel) return; const seq = ++tvBoardSeq; if (state.tvAbort) state.tvAbort.abort(); const ac = new AbortController(); state.tvAbort = ac; const timer = setTimeout(() => ac.abort(), 12000); state.tvBoardLoading = true; if (state.view === 'tv') renderAll();
        fetch('https://lichess.org/api/tv/' + encodeURIComponent(channel) + '/feed', { signal: ac.signal }).then(res => { if (!res.ok) throw new Error('TV feed returned ' + res.status); if (!res.body) throw new Error('TV feed is unavailable'); const reader = res.body.getReader(), dec = new TextDecoder(); let buf = ''; return (async () => { while (true) { const { done, value } = await reader.read(); if (done) break; buf += dec.decode(value, { stream: true }); const nl = buf.indexOf('\n'); if (nl >= 0) { const line = buf.slice(0, nl).trim(); if (line) { const evt = JSON.parse(line); try { await reader.cancel(); } catch { /* already closed */ } return evt; } } } throw new Error('No live TV data'); })(); }).then(evt => { clearTimeout(timer); if (seq !== tvBoardSeq) return; if (evt && evt.d) state.tvBoard[channel] = { ...(state.tvBoard[channel] || {}), ...evt.d }; state.tvBoardLoading = false; if (state.view === 'tv') renderAll(); }).catch(err => { clearTimeout(timer); if (seq !== tvBoardSeq) return; state.tvBoardLoading = false; if (err.name === 'AbortError' && state.view !== 'tv') return; state.message = 'Could not load the live TV board.'; if (state.view === 'tv') renderAll(); });
    }
    function lookupPlayer() {
        const input = content.querySelector('[data-player-input]'); const name = input ? input.value.trim() : state.lastPlayer; if (!name) return; state.lastPlayer = name; settingsSave(); state.playerLoading = true; state.player = null; renderAll();
        const seq = ++reqSeq; if (state.abort) state.abort.abort(); const ac = new AbortController(); state.abort = ac; const timer = setTimeout(() => ac.abort(), 15000);
        fetch('https://lichess.org/api/user/' + encodeURIComponent(name), { signal: ac.signal }).then(r => { if (r.status === 404) throw new Error('No Lichess player named “' + name + '”.'); if (!r.ok) throw new Error('Lichess returned ' + r.status); return r.json(); }).then(d => { clearTimeout(timer); if (seq !== reqSeq) return; state.player = d; state.playerLoading = false; renderAll(); }).catch(err => { clearTimeout(timer); if (seq !== reqSeq) return; state.playerLoading = false; if (err.name === 'AbortError' && state.view !== 'players') { state.player = null; return; } state.player = { error: err.message || 'Could not load that player.' }; renderAll(); });
    }
    function nav(v) {
        if (v === state.view) return;
        if (state.view === 'puzzles' && state.puzzle) { clearTimeout(puzzleTimer); if (state.puzzle.pending) applyPuzzleReply(state.puzzle); }
        if (state.view === 'play') state.savedPlay = { game: state.game, history: state.history.slice(), last: state.last, flip: state.flip, clock: { ...state.clock, last: 0 }, over: state.over, status: state.status };
        if (state.view === 'puzzles') state.savedPuzzle = { game: state.game, last: state.last, flip: state.flip };
        if (v === 'play' && state.savedPlay) { const s = state.savedPlay; state.game = s.game; state.history = s.history; state.last = s.last; state.flip = s.flip; state.clock = { ...s.clock, last: 0 }; state.over = !!s.over; state.status = s.status || ''; state.savedPlay = null; }
        if (v === 'puzzles' && state.savedPuzzle) { const s = state.savedPuzzle; state.game = s.game; state.last = s.last; state.flip = s.flip; state.history = []; }
        if (v === 'puzzles') state.over = false;
        state.view = v; state.selected = null; state.legal = []; state.pendingPromo = null; clearTimeout(puzzleTimer); if (v === 'puzzles' && (!state.puzzle || state.puzzle.error || state.puzzle.loading)) loadPuzzle(); else if (v === 'tv' && !state.tv) loadTv(); else renderAll(); if (v === 'players') setTimeout(() => { const i = content.querySelector('[data-player-input]'); if (i) i.focus(); }, 0);
    }
    el.querySelector('.li-nav').addEventListener('click', (e) => { const b = e.target.closest('[data-nav]'); if (b) nav(b.dataset.nav); });
    content.addEventListener('click', (e) => {
        const navBtn = e.target.closest('[data-nav]'); if (navBtn) { nav(navBtn.dataset.nav); return; }
        const sq = e.target.closest('[data-sq]'); if (sq) { selectSquare(+sq.dataset.sq); return; }
        const promo = e.target.closest('[data-promo]'); if (promo) { const p = state.pendingPromo; state.pendingPromo = null; if (p) doMove(p.from, p.to, promo.dataset.promo); return; }
        if (e.target.closest('[data-flip]')) { state.flip = !state.flip; settingsSave(); renderAll(); return; }
        if (e.target.closest('[data-undo]')) { undo(); return; }
        if (e.target.closest('[data-new-game]')) { newGame(); return; }
        if (e.target.closest('[data-copy-fen]')) { app.clipboard.writeText(fen(state.game)).then(() => { state.status = 'FEN copied to clipboard'; renderAll(); }).catch(() => { state.status = 'Clipboard access was blocked'; renderAll(); }); return; }
        if (e.target.closest('[data-resign]')) { stopClock(); state.over = true; state.status = (state.game.turn === 'w' ? 'White' : 'Black') + ' resigned'; renderAll(); return; }
        if (e.target.closest('[data-draw]')) { stopClock(); state.over = true; state.status = 'Draw agreed'; renderAll(); return; }
        if (e.target.closest('[data-load-puzzle]')) { loadPuzzle(); return; }
        if (e.target.closest('[data-puzzle-retry]')) { if (state.puzzle && state.puzzle.solution && !state.puzzle.loading) loadPuzzle(); return; }
        if (e.target.closest('[data-puzzle-hint]')) { const p = state.puzzle; const u = p && p.solution && p.solution[p.idx]; if (u && !p.solved && !p.waiting) { p.message = 'Hint: the solution starts with ' + u.slice(0, 2) + '…'; renderAll(); } return; }
        if (e.target.closest('[data-load-tv]')) { loadTv(); return; }
        const tvBtn = e.target.closest('[data-tv]'); if (tvBtn) { state.tvSelected = tvBtn.dataset.tv; renderAll(); loadTvBoard(state.tvSelected); return; }
        if (e.target.closest('[data-lookup]')) { lookupPlayer(); return; }
    });
    content.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('[data-player-input]')) { e.preventDefault(); lookupPlayer(); } });
    content.addEventListener('change', (e) => { if (e.target.matches('[data-tc]')) { state.tc = +e.target.value; newGame(); settingsSave(); } });
    el.querySelector('[data-refresh]').addEventListener('click', () => { if (state.view === 'tv') loadTv(); else if (state.view === 'puzzles') loadPuzzle(); else if (state.view === 'players' && state.lastPlayer) lookupPlayer(); else renderAll(); });
    settingsLoad(); state.game = loadFen(START); state.clock = { w: state.tc, b: state.tc, running: false, last: 0 }; renderAll();
    clockTimer = setInterval(tickClock, 250); tvTimer = setInterval(() => { if (state.view === 'tv' && document.visibilityState !== 'hidden') loadTv(); }, 20000);
    app.lifecycle.onWindowClose(win.id, () => { clearInterval(clockTimer); clearInterval(tvTimer); clearTimeout(puzzleTimer); if (state.abort) state.abort.abort(); if (state.tvAbort) state.tvAbort.abort(); settingsSave(); });
}

export default { launch };