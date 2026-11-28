// Google Maps — interactive OpenStreetMap canvas with place search and reverse geocoding.
import { createApp } from '../../sdk/index.js';
import NetworkStatus from '../../modules/networkStatus.js';
import Users from '../../modules/users.js';

const GoogleMaps = (() => {
    const TILE = 256;
    const MAX_Z = 19;
    const MIN_Z = 2;
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const normLon = (lon) => ((lon + 180) % 360 + 360) % 360 - 180;
    const project = (lat, lon, z) => { const n = 2 ** z; const rad = clamp(lat, -85.05112878, 85.05112878) * Math.PI / 180; return { x: (lon + 180) / 360 * n, y: (1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2 * n }; };
    const unproject = (x, y, z) => { const n = 2 ** z; const lon = x / n * 360 - 180; const lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * y / n))) * 180 / Math.PI; return { lat, lon }; };
    const fmtCoord = (v) => Number(v).toFixed(4);
    const CSS = `
    .gm { height:100%; display:flex; flex-direction:column; overflow:hidden; background:#e8eaed; color:#202124; font:13px/1.4 Roboto,Arial,sans-serif; container-type:inline-size; } .gm * { box-sizing:border-box; } .gm button,.gm input { font:inherit; } .gm button { cursor:pointer; color:inherit; }
    .gm-top { height:57px; flex:none; display:flex; align-items:center; gap:14px; padding:0 16px; background:#fff; box-shadow:0 1px 4px rgba(60,64,67,.28); position:relative; z-index:10; } .gm-brand { display:flex; align-items:center; gap:7px; border:0; background:none; padding:0; } .gm-pin-icon { width:27px; height:27px; } .gm-brand b { font-size:19px; font-weight:500; color:#5f6368; letter-spacing:-.3px; } .gm-brand b span:nth-child(1){color:#4285f4}.gm-brand b span:nth-child(2){color:#ea4335}.gm-brand b span:nth-child(3){color:#fbbc04}.gm-brand b span:nth-child(4){color:#34a853}.gm-brand b span:nth-child(5){color:#ea4335}
    .gm-search { flex:1; max-width:680px; position:relative; } .gm-search input { width:100%; height:40px; border:1px solid #dadce0; border-radius:8px; padding:0 40px 0 13px; background:#fff; color:#202124; font-size:14px; outline:none; box-shadow:0 1px 3px rgba(60,64,67,.15); } .gm-search input:focus { border-color:#dadce0; box-shadow:0 2px 6px rgba(60,64,67,.25); } .gm-search svg { position:absolute; right:12px; top:10px; width:20px; height:20px; color:#5f6368; } .gm-top-actions { margin-left:auto; display:flex; gap:7px; align-items:center; } .gm-top-actions button { border:0; background:#f1f3f4; color:#3c4043; border-radius:18px; padding:7px 12px; font-size:12px; font-weight:500; } .gm-top-actions button:hover { background:#e8eaed; } .gm-avatar { width:32px; height:32px; border-radius:50%; border:0; background:#7b1fa2; color:#fff; font-size:12px; font-weight:700; padding:0 !important; }
    .gm-body { flex:1; min-height:0; display:flex; position:relative; } .gm-panel { width:350px; flex:none; background:#fff; box-shadow:1px 0 4px rgba(60,64,67,.2); overflow:auto; position:relative; z-index:6; } .gm-map { flex:1; min-width:0; position:relative; overflow:hidden; background:#e8eaed; cursor:grab; touch-action:none; } .gm-map.dragging { cursor:grabbing; } .gm-layer { position:absolute; inset:0; will-change:transform; } .gm-tiles { position:absolute; inset:0; overflow:hidden; } .gm-tiles img { position:absolute; width:256px; height:256px; user-select:none; pointer-events:none; }
    .gm-marker { position:absolute; width:30px; height:42px; transform:translate(-50%,-100%); z-index:3; filter:drop-shadow(0 2px 3px rgba(0,0,0,.35)); pointer-events:none; } .gm-marker svg { width:30px; height:42px; }
    .gm-explore { padding:20px 18px; } .gm-explore h2 { font-size:20px; font-weight:400; margin:0 0 6px; color:#202124; } .gm-explore p { color:#5f6368; font-size:13px; line-height:1.5; margin:0 0 17px; } .gm-chips { display:flex; flex-wrap:wrap; gap:8px; } .gm-chip { border:1px solid #dadce0; background:#fff; border-radius:18px; padding:7px 12px; font-size:12px; color:#3c4043; } .gm-chip:hover { background:#f1f3f4; } .gm-tip { margin-top:22px; padding:12px; background:#f8f9fa; border-radius:8px; color:#5f6368; font-size:12px; line-height:1.5; }
    .gm-results-head { padding:15px 17px 9px; border-bottom:1px solid #e8eaed; } .gm-results-head h2 { font-size:15px; font-weight:500; margin:0 0 3px; } .gm-results-head div { color:#5f6368; font-size:12px; } .gm-results { padding:2px 0; } .gm-result { display:flex; gap:11px; padding:12px 16px; border-bottom:1px solid #f1f3f4; cursor:pointer; } .gm-result:hover { background:#f8f9fa; } .gm-result-icon { width:28px; height:28px; flex:none; display:grid; place-items:center; border-radius:50%; background:#e8f0fe; color:#1a73e8; font-size:13px; } .gm-result b { display:block; font-size:13px; font-weight:500; color:#202124; margin-bottom:2px; } .gm-result span { color:#5f6368; font-size:11px; line-height:1.45; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; } .gm-result small { display:block; margin-top:3px; color:#80868b; font-size:10px; text-transform:capitalize; }
    .gm-place { padding:17px; } .gm-place-kicker { color:#1a73e8; font-size:11px; font-weight:500; text-transform:uppercase; letter-spacing:.4px; margin-bottom:6px; } .gm-place h2 { margin:0 0 7px; font-size:21px; line-height:1.25; font-weight:400; } .gm-place-address { color:#5f6368; font-size:13px; line-height:1.5; margin-bottom:14px; } .gm-place-actions { display:flex; gap:8px; flex-wrap:wrap; } .gm-place-actions button,.gm-place-actions a { border:1px solid #dadce0; background:#fff; border-radius:18px; padding:7px 12px; font-size:12px; color:#1a73e8; text-decoration:none; display:inline-flex; align-items:center; gap:5px; } .gm-place-actions button:hover,.gm-place-actions a:hover { background:#f8f9fa; } .gm-coords { color:#80868b; font-size:11px; margin-top:15px; }
    .gm-controls { position:absolute; right:14px; bottom:44px; z-index:4; display:flex; flex-direction:column; gap:8px; } .gm-controls button { width:40px; height:40px; border:0; border-radius:8px; background:#fff; color:#5f6368; font-size:20px; box-shadow:0 1px 4px rgba(60,64,67,.3); display:grid; place-items:center; } .gm-controls button:hover { background:#f8f9fa; color:#202124; } .gm-controls button svg { width:20px; height:20px; }
    .gm-attrib { position:absolute; right:6px; bottom:4px; z-index:4; color:#5f6368; font-size:10px; background:rgba(255,255,255,.82); padding:1px 5px; border-radius:2px; } .gm-attrib a { color:#5f6368; text-decoration:none; } .gm-attrib a:hover { text-decoration:underline; } .gm-scale { position:absolute; left:12px; bottom:12px; z-index:4; background:rgba(255,255,255,.85); border:1px solid #dadce0; border-radius:3px; padding:2px 6px; color:#5f6368; font-size:10px; } .gm-scale .bar { height:4px; border:1px solid #5f6368; border-top:0; width:70px; margin-top:2px; } .gm-status { position:absolute; left:50%; top:10px; transform:translateX(-50%); z-index:5; background:#202124; color:#fff; border-radius:18px; padding:7px 14px; font-size:12px; box-shadow:0 2px 8px rgba(0,0,0,.3); display:none; } .gm-status.on { display:block; } .gm-offline { position:absolute; inset:0; z-index:5; display:grid; place-items:center; background:rgba(232,234,237,.88); color:#5f6368; font-size:13px; text-align:center; padding:20px; }
    @container (max-width: 760px) { .gm-top { padding:0 10px; gap:9px; } .gm-top-actions .gm-dir-label { display:none; } .gm-panel { width:300px; } } @container (max-width: 560px) { .gm-body { flex-direction:column; } .gm-panel { position:absolute; left:0; right:0; bottom:0; top:auto; width:auto; max-height:46%; border-top:1px solid #dadce0; box-shadow:0 -2px 8px rgba(60,64,67,.22); border-radius:12px 12px 0 0; z-index:6; } .gm-map { flex:1; } .gm-explore { padding:14px; } .gm-explore h2 { font-size:17px; } .gm-tip { display:none; } .gm-brand b { display:none; } .gm-controls { bottom:42px; right:10px; } }
    `;
    function launch() {
        const app = createApp({ id: 'googleMaps', name: 'Google Maps' });
        const account = (Users.getCurrent && Users.getCurrent()) || {};
        const accountName = String(account.name || 'User');
        const userInitial = accountName.trim().charAt(0).toUpperCase() || 'U';
        const win = app.window.create({
            title: 'Google Maps', icon: app.icon(), width: 1180, height: 760, minWidth: 620, minHeight: 480,
            content: `<div class='gm'>
                <style>${CSS}</style>
                <header class='gm-top'><button class='gm-brand'><svg class='gm-pin-icon' viewBox='0 0 24 24'><path d='M12 2C8.1 2 5 5.1 5 9c0 5.2 7 13 7 13s7-7.8 7-13c0-3.9-3.1-7-7-7z' fill='#ea4335'/><path d='M12 5.8A3.2 3.2 0 1 0 12 12.2 3.2 3.2 0 0 0 12 5.8z' fill='#fff'/></svg><b><span>G</span><span>o</span><span>o</span><span>g</span><span>l</span><span>e</span> Maps</b></button>
                    <div class='gm-search'><input class='gm-q' placeholder='Search Google Maps' aria-label='Search Google Maps'><svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2'><circle cx='11' cy='11' r='7'/><path d='M21 21l-4.3-4.3'/></svg></div>
                    <div class='gm-top-actions'><button class='gm-dir'>◈ <span class='gm-dir-label'>Directions</span></button><button class='gm-avatar' title='${esc(accountName)}'>${esc(userInitial)}</button></div>
                </header>
                <div class='gm-body'><aside class='gm-panel'></aside><div class='gm-map' tabindex='0'>
                    <div class='gm-layer'><div class='gm-tiles'></div></div>
                    <div class='gm-controls'><button class='gm-in' title='Zoom in'>+</button><button class='gm-out' title='Zoom out'>−</button><button class='gm-locate' title='Your location'><svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.8'><circle cx='12' cy='12' r='3'/><circle cx='12' cy='12' r='8'/><path d='M12 2v2M12 20v2M2 12h2M20 12h2'/></svg></button></div>
                    <div class='gm-scale'><span class='gm-scale-label'>2 km</span><div class='bar'></div></div>
                    <div class='gm-attrib'>© <a href='https://www.openstreetmap.org/copyright' target='_blank' rel='noopener'>OpenStreetMap</a> contributors</div>
                    <div class='gm-status'></div>
                </div></div>
            </div>`
        });
        const el = win.element;
        const panel = el.querySelector('.gm-panel');
        const map = el.querySelector('.gm-map');
        const tiles = el.querySelector('.gm-tiles');
        const layer = el.querySelector('.gm-layer');
        const status = el.querySelector('.gm-status');
        const query = el.querySelector('.gm-q');
        const scaleLabel = el.querySelector('.gm-scale-label');
        let center = { lat: 25, lon: 5 };
        let zoom = 2;
        let marker = null;
        let results = [];
        let place = null;
        let statusTimer = 0;
        let dragging = false;
        let didDrag = false;
        let start = { x: 0, y: 0 };
        let pointerId = null;
        let resizeObserver = null;
        let reverseToken = 0;

        function toast(message) { status.textContent = message; status.classList.add('on'); clearTimeout(statusTimer); statusTimer = setTimeout(() => status.classList.remove('on'), 2800); }
        function setPanel(html) { panel.innerHTML = html; }
        function explorePanel() {
            setPanel(`<div class='gm-explore'><h2>Explore the world</h2><p>Search for a place, an address or a landmark. Drag the map to pan and scroll to zoom.</p><div class='gm-chips'><button class='gm-chip' data-chip='restaurants'>Restaurants</button><button class='gm-chip' data-chip='hotels'>Hotels</button><button class='gm-chip' data-chip='museums'>Museums</button><button class='gm-chip' data-chip='parks'>Parks</button><button class='gm-chip' data-chip='cafes'>Cafés</button><button class='gm-chip' data-chip='transit'>Transit</button></div><div class='gm-tip'>Tip: click anywhere on the map to drop a pin and find the address.</div></div>`);
        }
        function resultIcon(type) {
            const t = String(type || '').toLowerCase();
            if (/restaurant|cafe|food|bar/.test(t)) return '🍴';
            if (/hotel|motel|guest_house/.test(t)) return '🛏';
            if (/museum|gallery|attraction/.test(t)) return '🏛';
            if (/park|garden|nature/.test(t)) return '🌳';
            if (/station|bus|airport|transit/.test(t)) return '🚉';
            return '📍';
        }
        function resultList(items, label) {
            setPanel(`<div class='gm-results-head'><h2>Results</h2><div>${esc(label)}</div></div><div class='gm-results'>${items.map((r, i) => `<div class='gm-result' data-result='${i}'><div class='gm-result-icon'>${resultIcon(r.type)}</div><div><b>${esc(r.name || (r.display_name || '').split(',')[0])}</b><span>${esc(r.display_name || '')}</span><small>${esc(r.type || 'place')}</small></div></div>`).join('') || `<div class='gm-explore'><p style='margin:0'>No places found. Try a different search.</p></div>`}</div>`);
        }
        function showPlace(p) {
            place = p;
            const name = p.name || (p.display_name || '').split(',')[0] || 'Dropped pin';
            const address = p.display_name || [p.address && p.address.road, p.address && p.address.city, p.address && p.address.country].filter(Boolean).join(', ');
            const lat = Number(p.lat), lon = Number(p.lon);
            setPanel(`<div class='gm-place'><div class='gm-place-kicker'>${esc(p.type || p.class || 'Place')}</div><h2>${esc(name)}</h2><div class='gm-place-address'>${esc(address)}</div><div class='gm-place-actions'><button class='gm-directions'>◈ Directions</button><a href='https://www.openstreetmap.org/?mlat=${encodeURIComponent(lat)}&mlon=${encodeURIComponent(lon)}#map=${zoom}/${encodeURIComponent(lat)}/${encodeURIComponent(lon)}' target='_blank' rel='noopener'>Open in OpenStreetMap ↗</a></div><div class='gm-coords'>${fmtCoord(lat)}, ${fmtCoord(lon)} · zoom ${zoom}</div></div>`);
        }
        function markerHTML(x, y) {
            return `<div class='gm-marker' style='left:${x}px;top:${y}px'><svg viewBox='0 0 30 42'><path d='M15 0C6.7 0 0 6.6 0 14.8 0 25.9 15 42 15 42s15-16.1 15-27.2C30 6.6 23.3 0 15 0z' fill='#ea4335'/><circle cx='15' cy='14.5' r='5.5' fill='#fff'/></svg></div>`;
        }
        function renderMap() {
            const w = map.clientWidth, h = map.clientHeight;
            if (!w || !h) return;
            const n = 2 ** zoom;
            const cp = project(center.lat, center.lon, zoom);
            const centerPx = { x: cp.x * TILE, y: cp.y * TILE };
            const topLeft = { x: centerPx.x - w / 2, y: centerPx.y - h / 2 };
            const startX = Math.floor(topLeft.x / TILE), endX = Math.floor((topLeft.x + w) / TILE);
            const startY = Math.floor(topLeft.y / TILE), endY = Math.floor((topLeft.y + h) / TILE);
            let html = '';
            for (let y = startY; y <= endY; y++) {
                if (y < 0 || y >= n) continue;
                for (let x = startX; x <= endX; x++) {
                    const wrapped = ((x % n) + n) % n;
                    const left = x * TILE - topLeft.x, top = y * TILE - topLeft.y;
                    html += `<img src='https://tile.openstreetmap.org/${zoom}/${wrapped}/${y}.png' alt='' draggable='false' style='left:${left}px;top:${top}px'>`;
                }
            }
            tiles.innerHTML = html;
            layer.querySelectorAll('.gm-marker').forEach(n => n.remove());
            layer.style.transform = '';
            if (marker) {
                const mp = project(marker.lat, marker.lon, zoom);
                layer.insertAdjacentHTML('beforeend', markerHTML(mp.x * TILE - topLeft.x, mp.y * TILE - topLeft.y));
            }
            const meters = 156543.03392 * Math.cos(center.lat * Math.PI / 180) / (2 ** zoom) * 70;
            scaleLabel.textContent = meters >= 1000 ? (meters / 1000).toFixed(1) + ' km' : Math.round(meters) + ' m';
        }
        function setMarker(lat, lon) { marker = lat == null || lon == null ? null : { lat: Number(lat), lon: Number(lon) }; }
        function setView(lat, lon, nextZoom) { center = { lat: clamp(lat, -85, 85), lon: normLon(lon) }; zoom = clamp(nextZoom == null ? zoom : nextZoom, MIN_Z, MAX_Z); renderMap(); }
        async function search(q, near) {
            if (!q.trim()) return;
            if (!NetworkStatus.isOnline()) { toast('You are offline.'); return; }
            toast('Searching…');
            try {
                const params = new URLSearchParams({ format: 'jsonv2', limit: '8', addressdetails: '1', q });
                if (near) { const d = 0.35; params.set('viewbox', [center.lon - d, center.lat + d, center.lon + d, center.lat - d].join(',')); params.set('bounded', '1'); }
                const r = await fetch('https://nominatim.openstreetmap.org/search?' + params);
                if (!r.ok) throw new Error('Search returned HTTP ' + r.status);
                results = await r.json();
                resultList(results, q);
                if (results.length) {
                    const first = results[0];
                    setMarker(Number(first.lat), Number(first.lon));
                    setView(Number(first.lat), Number(first.lon), 14);
                }
                status.classList.remove('on');
            } catch (e) { toast('Could not search places. ' + (e.message || '')); }
        }
        async function reverse(lat, lon) {
            if (!NetworkStatus.isOnline()) return;
            const token = ++reverseToken;
            try {
                const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&addressdetails=1`);
                if (!r.ok) throw new Error('HTTP ' + r.status);
                const data = await r.json();
                if (token !== reverseToken) return;
                if (!data || data.error) { toast('No address at this point.'); return; }
                data.lat = lat; data.lon = lon;
                showPlace(data);
            } catch { toast('Could not look up this location.'); }
        }
        function selectResult(index) {
            const r = results[index]; if (!r) return;
            setMarker(Number(r.lat), Number(r.lon));
            setView(Number(r.lat), Number(r.lon), 15);
            showPlace(r);
        }
        function panBy(dx, dy) {
            const w = map.clientWidth, h = map.clientHeight;
            const cp = project(center.lat, center.lon, zoom);
            const next = unproject(cp.x - dx / TILE, cp.y - dy / TILE, zoom);
            setView(next.lat, next.lon, zoom);
        }

        map.addEventListener('pointerdown', (e) => {
            if (e.button !== 0 || e.target.closest('.gm-controls, .gm-attrib, .gm-scale')) return;
            dragging = true; didDrag = false; start = { x: e.clientX, y: e.clientY }; pointerId = e.pointerId; map.classList.add('dragging'); map.setPointerCapture(e.pointerId); layer.style.transition = 'none';
        });
        map.addEventListener('pointermove', (e) => {
            if (!dragging || e.pointerId !== pointerId) return;
            const dx = e.clientX - start.x, dy = e.clientY - start.y;
            if (Math.abs(dx) + Math.abs(dy) > 4) didDrag = true;
            layer.style.transform = `translate(${dx}px,${dy}px)`;
        });
        const endDrag = (e) => {
            if (!dragging || (e && e.pointerId !== pointerId)) return;
            const dx = e ? e.clientX - start.x : 0, dy = e ? e.clientY - start.y : 0;
            dragging = false; map.classList.remove('dragging'); layer.style.transition = '';
            if (didDrag) { panBy(dx, dy); }
            else if (e && e.target.closest('.gm-map') && !e.target.closest('.gm-marker')) {
                const rect = map.getBoundingClientRect();
                const w = rect.width, h = rect.height;
                const cp = project(center.lat, center.lon, zoom);
                const point = unproject(cp.x + (e.clientX - rect.left - w / 2) / TILE, cp.y + (e.clientY - rect.top - h / 2) / TILE, zoom);
                setMarker(point.lat, point.lon); renderMap(); reverse(point.lat, point.lon);
            }
            pointerId = null;
        };
        map.addEventListener('pointerup', endDrag); map.addEventListener('pointercancel', endDrag);
        map.addEventListener('wheel', (e) => { e.preventDefault(); zoom = clamp(zoom + (e.deltaY < 0 ? 1 : -1), MIN_Z, MAX_Z); renderMap(); }, { passive: false });
        map.addEventListener('keydown', (e) => { if (e.key === '+' || e.key === '=') { zoom = clamp(zoom + 1, MIN_Z, MAX_Z); renderMap(); } else if (e.key === '-') { zoom = clamp(zoom - 1, MIN_Z, MAX_Z); renderMap(); } else if (e.key === 'ArrowUp') { panBy(0, -120); } else if (e.key === 'ArrowDown') { panBy(0, 120); } else if (e.key === 'ArrowLeft') { panBy(-120, 0); } else if (e.key === 'ArrowRight') { panBy(120, 0); } });

        el.addEventListener('click', (e) => {
            if (e.target.closest('[data-result]')) { selectResult(Number(e.target.closest('[data-result]').dataset.result)); return; }
            const chip = e.target.closest('[data-chip]'); if (chip) { query.value = chip.dataset.chip; search(chip.dataset.chip, true); return; }
            if (e.target.closest('.gm-in')) { zoom = clamp(zoom + 1, MIN_Z, MAX_Z); renderMap(); return; }
            if (e.target.closest('.gm-out')) { zoom = clamp(zoom - 1, MIN_Z, MAX_Z); renderMap(); return; }
            if (e.target.closest('.gm-locate')) { locate(); return; }
            if (e.target.closest('.gm-directions')) { app.notify.info('Google Maps', 'Directions are unavailable in this build.'); return; }
            if (e.target.closest('.gm-dir')) { app.notify.info('Google Maps', 'Directions are unavailable in this build.'); return; }
            if (e.target.closest('.gm-avatar')) { app.notify.info('Google Maps', `You are signed in as ${accountName}.`); return; }
            if (e.target.closest('.gm-brand')) { marker = null; setView(25, 5, 2); explorePanel(); return; }
        });
        query.addEventListener('keydown', (e) => { if (e.key === 'Enter') search(query.value); });
        function locate() {
            if (!navigator.geolocation) { toast('Location is not available.'); return; }
            toast('Finding your location…');
            navigator.geolocation.getCurrentPosition(p => {
                setMarker(p.coords.latitude, p.coords.longitude);
                setView(p.coords.latitude, p.coords.longitude, 15);
                reverse(p.coords.latitude, p.coords.longitude);
            }, () => toast('Location permission was denied.'), { timeout: 8000 });
        }
        resizeObserver = new ResizeObserver(() => renderMap()); resizeObserver.observe(map);
        const onClosed = (e) => { if (e.detail && e.detail.id === win.id) { resizeObserver.disconnect(); clearTimeout(statusTimer); } };
        window.addEventListener('window-closed', onClosed);
        explorePanel();
        renderMap();
        app.shell.activity.trackAppOpen('googleMaps');
    }
    return { launch };
})();

export default GoogleMaps;