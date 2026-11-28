// Weather — Open-Meteo forecast with saved places, hourly/daily detail and unit switching.
import { createApp } from '../../sdk/index.js';
import AppIcons from '../../modules/appIcons.js';
import NetworkStatus from '../../modules/networkStatus.js';

let bgTimer = null;
const WMO = { 0: 'Clear sky', 1: 'Mainly clear', 2: 'Partly cloudy', 3: 'Overcast', 45: 'Fog', 48: 'Icy fog', 51: 'Light drizzle', 53: 'Drizzle', 55: 'Heavy drizzle', 61: 'Light rain', 63: 'Rain', 65: 'Heavy rain', 71: 'Light snow', 73: 'Snow', 75: 'Heavy snow', 77: 'Snow grains', 80: 'Light showers', 81: 'Showers', 82: 'Violent showers', 85: 'Snow showers', 86: 'Heavy snow showers', 95: 'Thunderstorm', 96: 'Storm + hail', 99: 'Storm + hail' };
const DEFAULT_CITIES = [
    { name: 'London', country: 'United Kingdom', lat: 51.5072, lon: -0.1276 },
    { name: 'New York', country: 'United States', lat: 40.7128, lon: -74.006 },
    { name: 'Tokyo', country: 'Japan', lat: 35.6762, lon: 139.6503 }
];

function readPrefs(app) {
    let saved = {};
    try { const raw = app.files.read('prefs.json'); if (raw) saved = JSON.parse(raw) || {}; } catch { /* defaults */ }
    const p = { city: 'London', lat: 51.5072, lon: -0.1276, unit: 'c', lastCode: null, cities: DEFAULT_CITIES.map(c => ({ ...c })), ...saved };
    if (!Array.isArray(p.cities) || !p.cities.length) p.cities = DEFAULT_CITIES.map(c => ({ ...c }));
    if (!Number.isFinite(Number(p.lat)) || !Number.isFinite(Number(p.lon))) { p.lat = 51.5072; p.lon = -0.1276; p.city = 'London'; }
    p.lat = Number(p.lat); p.lon = Number(p.lon); p.unit = p.unit === 'f' ? 'f' : 'c';
    return p;
}
function savePrefs(app, p) { try { app.files.write('prefs.json', JSON.stringify(p)); } catch { /* storage unavailable */ } }

async function fetchWeather(lat, lon) {
    const p = new URLSearchParams({
        latitude: lat, longitude: lon,
        current: 'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,visibility',
        hourly: 'temperature_2m,weather_code,precipitation_probability',
        daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,uv_index_max,sunrise,sunset',
        forecast_days: '7', timezone: 'auto', wind_speed_unit: 'kmh'
    });
    const r = await fetch('https://api.open-meteo.com/v1/forecast?' + p);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
}
async function geocode(q) {
    const r = await fetch('https://geocoding-api.open-meteo.com/v1/search?name=' + encodeURIComponent(q) + '&count=7&language=en&format=json');
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const d = await r.json();
    return d.results || [];
}
function escapeHtml(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function shortDay(iso) { return new Date(iso + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'short' }); }
function timeLabel(iso) { return iso.slice(11, 16); }
function sunLabel(iso) { if (!iso) return '—'; const d = new Date(iso); return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); }

function icon(code, isDay) {
    const sun = `<circle cx='32' cy='30' r='12' fill='#ffd166'/><g stroke='#ffd166' stroke-width='3' stroke-linecap='round'><path d='M32 8v5M32 47v5M10 30h5M49 30h5M16 14l3.5 3.5M44.5 42.5L48 46M48 14l-3.5 3.5M19.5 42.5L16 46'/></g>`;
    const moon = `<path d='M41 12a20 20 0 1 0 11 33A17 17 0 0 1 41 12z' fill='#dfe9f5'/>`;
    const cloud = `<path d='M17 45h28a10 10 0 0 0 1-19.9A14 14 0 0 0 19 27a9 9 0 0 0-2 18z' fill='#dfe9f5'/>`;
    const rain = `<path d='M17 39h28a10 10 0 0 0 1-19.9A14 14 0 0 0 19 21a9 9 0 0 0-2 18z' fill='#cfd9e4'/><g stroke='#7fc8f8' stroke-width='3' stroke-linecap='round'><path d='M21 45l-2 6M31 45l-2 6M41 45l-2 6'/></g>`;
    const snow = `<path d='M17 36h28a10 10 0 0 0 1-19.9A14 14 0 0 0 19 18a9 9 0 0 0-2 18z' fill='#dfe9f5'/><g stroke='#9ad7f5' stroke-width='2.5' stroke-linecap='round'><path d='M22 43v7M19 46.5h6M40 43v7M37 46.5h6'/></g>`;
    const storm = `<path d='M15 35h31a10 10 0 0 0 1-19.9A15 15 0 0 0 18 18a9 9 0 0 0-3 17z' fill='#aebdcc'/><path d='M31 34l-6 11h7l-3 9 10-13h-7l4-7z' fill='#ffd166'/>`;
    const fog = `<path d='M14 31h32M11 38h36M17 45h26' stroke='#cfd9e4' stroke-width='4' stroke-linecap='round'/>`;
    let body = cloud;
    if (code === 0 || code === 1) body = isDay ? sun : moon;
    else if (code === 2) body = isDay ? `<g transform='translate(-8,-5)'>${sun}</g><path d='M22 43h25a9 9 0 0 0 0-18 13 13 0 0 0-24 3 8 8 0 0 0-1 15z' fill='#dfe9f5'/>` : `<g transform='translate(-8,-5)'>${moon}</g><path d='M22 43h25a9 9 0 0 0 0-18 13 13 0 0 0-24 3 8 8 0 0 0-1 15z' fill='#cfd9e4'/>`;
    else if (code === 3) body = cloud;
    else if (code === 45 || code === 48) body = fog;
    else if (code >= 71 && code <= 77 || code === 85 || code === 86) body = snow;
    else if (code >= 95) body = storm;
    else if (code >= 51) body = rain;
    return `<svg viewBox='0 0 64 64' width='64' height='64' aria-hidden='true'>${body}</svg>`;
}

function launch() {
    const app = createApp({ id: 'weather', name: 'Weather' });
    const prefs = readPrefs(app);
    const win = app.window.create({
        title: 'Weather', icon: app.icon(), width: 900, height: 700, minWidth: 560, minHeight: 480,
        content: `<div class='wx'>
            <style>
            .wx { --text:#fff; --muted:rgba(255,255,255,.72); height:100%; overflow:hidden; color:var(--text); font:14px/1.5 'Segoe UI',system-ui,sans-serif; background:linear-gradient(160deg,#0a2747 0%,#1168a8 48%,#48a8d8 100%); container-type:inline-size; } .wx * { box-sizing:border-box; } .wx button,.wx input { font:inherit; } .wx button { cursor:pointer; color:inherit; }
            .wx-shell { height:100%; display:grid; grid-template-columns:218px minmax(0,1fr); } .wx-side { padding:18px 13px; background:rgba(5,20,38,.32); backdrop-filter:blur(14px); border-right:1px solid rgba(255,255,255,.12); display:flex; flex-direction:column; min-height:0; } .wx-brand { font-size:19px; font-weight:600; letter-spacing:-.3px; margin:0 4px 14px; display:flex; align-items:center; gap:7px; } .wx-brand svg { width:21px; height:21px; } .wx-search { position:relative; } .wx-search input { width:100%; height:34px; border:1px solid rgba(255,255,255,.25); background:rgba(255,255,255,.14); color:#fff; border-radius:7px; padding:0 30px 0 9px; outline:none; font-size:12px; } .wx-search input::placeholder { color:rgba(255,255,255,.68); } .wx-search input:focus { border-color:rgba(255,255,255,.6); background:rgba(255,255,255,.2); } .wx-go { position:absolute; right:0; top:0; width:32px; height:34px; border:0; background:none; display:grid; place-items:center; padding:0; opacity:.8; } .wx-go:hover { opacity:1; } .wx-go svg { width:16px; height:16px; } .wx-results { display:flex; flex-direction:column; gap:3px; margin-top:5px; } .wx-result { text-align:left; border:0; background:rgba(255,255,255,.12); color:#fff; border-radius:6px; padding:6px 8px; font-size:11px; } .wx-result:hover { background:rgba(255,255,255,.24); } .wx-result b { display:block; font-size:12px; } .wx-result span { opacity:.7; font-size:10px; }
            .wx-side-title { margin:19px 4px 7px; font-size:10px; text-transform:uppercase; letter-spacing:.8px; color:var(--muted); } .wx-cities { display:flex; flex-direction:column; gap:3px; overflow:auto; } .wx-city-row { display:flex; align-items:center; border-radius:7px; } .wx-city-row:hover { background:rgba(255,255,255,.12); } .wx-city-row.on { background:rgba(255,255,255,.2); } .wx-city-btn { flex:1; border:0; background:none; text-align:left; padding:7px 7px; border-radius:7px; color:#fff; font-size:12px; min-width:0; } .wx-city-btn span { display:block; color:var(--muted); font-size:10px; margin-top:1px; } .wx-remove { border:0; background:none; color:rgba(255,255,255,.5); padding:4px 7px; font-size:15px; } .wx-remove:hover { color:#fff; } .wx-locate { margin-top:10px; border:0; background:none; color:#fff; text-align:left; font-size:11px; padding:6px 7px; border-radius:6px; } .wx-locate:hover { background:rgba(255,255,255,.12); } .wx-unit { margin-top:auto; display:flex; border:1px solid rgba(255,255,255,.25); border-radius:7px; overflow:hidden; align-self:flex-start; } .wx-unit button { border:0; background:transparent; color:rgba(255,255,255,.7); padding:5px 11px; font-size:11px; } .wx-unit button.on { background:rgba(255,255,255,.25); color:#fff; }
            .wx-main { overflow:auto; padding:18px 23px 30px; } .wx-head { display:flex; align-items:flex-start; gap:12px; margin-bottom:14px; } .wx-place { font-size:21px; font-weight:600; letter-spacing:-.3px; } .wx-updated { color:var(--muted); font-size:11px; margin-top:2px; } .wx-refresh { margin-left:auto; border:1px solid rgba(255,255,255,.28); background:rgba(255,255,255,.12); color:#fff; border-radius:7px; padding:6px 10px; font-size:12px; } .wx-refresh:hover { background:rgba(255,255,255,.22); }
            .wx-hero { display:flex; align-items:center; gap:14px; border:1px solid rgba(255,255,255,.18); background:linear-gradient(135deg,rgba(255,255,255,.16),rgba(255,255,255,.06)); border-radius:14px; padding:17px 19px; margin-bottom:12px; } .wx-hero-text { flex:1; min-width:0; } .wx-temp { font-size:62px; font-weight:200; line-height:.95; letter-spacing:-3px; } .wx-cond { font-size:16px; font-weight:500; margin-top:2px; } .wx-range { color:var(--muted); font-size:12px; margin-top:5px; } .wx-hero-icon { width:96px; height:96px; flex:none; display:grid; place-items:center; } .wx-hero-icon svg { width:96px; height:96px; }
            .wx-metrics { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:8px; margin-bottom:14px; } .wx-metric { background:rgba(255,255,255,.1); border:1px solid rgba(255,255,255,.12); border-radius:9px; padding:9px 10px; } .wx-metric span { display:block; color:var(--muted); font-size:10px; text-transform:uppercase; letter-spacing:.5px; } .wx-metric b { font-size:14px; font-weight:600; margin-top:2px; display:block; }
            .wx-card { background:rgba(255,255,255,.09); border:1px solid rgba(255,255,255,.13); border-radius:12px; padding:13px 15px; margin-bottom:12px; } .wx-card h2 { margin:0 0 10px; font-size:13px; font-weight:600; letter-spacing:.1px; } .wx-hours { display:flex; gap:7px; overflow-x:auto; padding-bottom:4px; } .wx-hour { flex:none; width:65px; text-align:center; border-right:1px solid rgba(255,255,255,.1); padding:2px 4px; } .wx-hour:last-child { border-right:0; } .wx-hour .h { color:var(--muted); font-size:10px; } .wx-hour .i { height:36px; display:grid; place-items:center; margin:4px 0 3px; } .wx-hour .i svg { width:32px; height:32px; } .wx-hour .t { font-size:13px; font-weight:600; } .wx-hour .p { color:#8ed4ff; font-size:9px; }
            .wx-days { display:flex; flex-direction:column; } .wx-day { display:flex; align-items:center; gap:10px; padding:8px 0; border-bottom:1px solid rgba(255,255,255,.09); font-size:12px; } .wx-day:last-child { border-bottom:0; } .wx-day .d { width:78px; flex:none; } .wx-day .i { width:30px; height:30px; flex:none; display:grid; place-items:center; } .wx-day .i svg { width:28px; height:28px; } .wx-day .cond { flex:1; min-width:0; color:var(--muted); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; } .wx-day .range { display:flex; align-items:center; gap:7px; width:150px; flex:none; justify-content:flex-end; } .wx-day .lo { color:var(--muted); width:30px; text-align:right; } .wx-day .hi { width:30px; text-align:right; font-weight:600; } .wx-bar { flex:1; height:4px; border-radius:4px; background:rgba(255,255,255,.18); position:relative; overflow:hidden; } .wx-bar i { position:absolute; height:100%; border-radius:4px; background:linear-gradient(90deg,#7fd1ff,#ffd166); }
            .wx-details { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:8px; } .wx-detail { background:rgba(255,255,255,.08); border-radius:8px; padding:8px 9px; } .wx-detail span { color:var(--muted); font-size:10px; display:block; } .wx-detail b { font-size:14px; font-weight:600; display:block; margin-top:2px; } .wx-detail small { color:var(--muted); font-size:10px; }
            .wx-loading { padding:40px; color:var(--muted); text-align:center; } .wx-error { margin:20px 0; padding:16px; border:1px solid rgba(255,255,255,.2); background:rgba(0,0,0,.18); border-radius:10px; color:#ffd7d7; font-size:13px; }
            @container (max-width: 700px) { .wx-shell { grid-template-columns:180px minmax(0,1fr); } .wx-main { padding:15px 13px 24px; } .wx-hero-icon { width:72px; height:72px; } .wx-hero-icon svg { width:72px; height:72px; } .wx-temp { font-size:52px; } .wx-metrics { grid-template-columns:repeat(2,1fr); } .wx-details { grid-template-columns:repeat(2,1fr); } } @container (max-width: 520px) { .wx-shell { grid-template-columns:1fr; grid-template-rows:auto minmax(0,1fr); } .wx-side { border-right:0; border-bottom:1px solid rgba(255,255,255,.12); padding:12px; max-height:210px; } .wx-cities { flex-direction:row; flex-wrap:wrap; } .wx-city-row { background:rgba(255,255,255,.09); } .wx-unit { margin-top:8px; } .wx-main { padding:12px 11px 20px; } .wx-hero { padding:14px; } .wx-temp { font-size:48px; } .wx-day .cond { display:none; } .wx-day .range { width:135px; } }
            </style>
            <div class='wx-shell'><aside class='wx-side'><div class='wx-brand'><svg viewBox='0 0 24 24'><circle cx='12' cy='12' r='5' fill='#ffd166'/><g stroke='#ffd166' stroke-width='2' stroke-linecap='round'><path d='M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4'/></g></svg>Weather</div><div class='wx-search'><input class='wx-q' placeholder='Search city…' aria-label='Search city'><button class='wx-go' aria-label='Search'><svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2'><circle cx='11' cy='11' r='7'/><path d='M21 21l-4.3-4.3'/></svg></button></div><div class='wx-results'></div><div class='wx-side-title'>Saved places</div><div class='wx-cities'></div><button class='wx-locate'>◎ Use my location</button><div class='wx-unit'><button data-unit='c'>°C</button><button data-unit='f'>°F</button></div></aside><main class='wx-main'><div class='wx-head'><div><div class='wx-place'>${escapeHtml(prefs.city)}</div><div class='wx-updated'>Updating…</div></div><button class='wx-refresh'>↻ Refresh</button></div><div class='wx-body'><div class='wx-loading'>Loading forecast…</div></div></main></div>
        </div>`
    });
    const el = win.element;
    const body = el.querySelector('.wx-body');
    const placeEl = el.querySelector('.wx-place');
    const updatedEl = el.querySelector('.wx-updated');
    const q = el.querySelector('.wx-q');
    const results = el.querySelector('.wx-results');
    const citiesEl = el.querySelector('.wx-cities');
    let token = 0;
    let resultsCache = [];

    function unit() { return prefs.unit; }
    function temp(c) { const v = unit() === 'f' ? Number(c) * 9 / 5 + 32 : Number(c); return Math.round(v) + '°'; }
    function wind(v) { return unit() === 'f' ? Math.round(Number(v) * 0.621371) + ' mph' : Math.round(Number(v)) + ' km/h'; }
    function rain(v) { return unit() === 'f' ? (Number(v) / 25.4).toFixed(2) + ' in' : Number(v) + ' mm'; }
    function uvText(v) { const n = Number(v); return n < 3 ? 'Low' : n < 6 ? 'Moderate' : n < 8 ? 'High' : n < 11 ? 'Very high' : 'Extreme'; }
    function windDir(deg) { const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']; return dirs[Math.round(Number(deg || 0) / 45) % 8]; }
    function setBackground(code, isDay) {
        let bg = isDay ? 'linear-gradient(160deg,#0a2747 0%,#1168a8 48%,#48a8d8 100%)' : 'linear-gradient(160deg,#071322 0%,#0d2740 55%,#1b3a57 100%)';
        if (code >= 95) bg = 'linear-gradient(160deg,#131722 0%,#262b3a 52%,#3c4052 100%)';
        else if (code >= 51) bg = 'linear-gradient(160deg,#17212b 0%,#2b465b 52%,#45677c 100%)';
        else if (code === 71 || code === 73 || code === 75 || code === 77 || code === 85 || code === 86) bg = 'linear-gradient(160deg,#1b3045 0%,#47647d 52%,#8fa9bd 100%)';
        else if (code === 45 || code === 48) bg = 'linear-gradient(160deg,#26313b 0%,#52616c 52%,#85939c 100%)';
        else if (code === 3) bg = 'linear-gradient(160deg,#1a2d42 0%,#45647e 52%,#7d98ad 100%)';
        el.style.background = bg;
    }
    function renderCities() {
        citiesEl.innerHTML = prefs.cities.map((c, i) => `<div class='wx-city-row ${c.name === prefs.city && Math.abs(c.lat - prefs.lat) < 0.01 ? 'on' : ''}'><button class='wx-city-btn' data-saved='${i}'>${escapeHtml(c.name)}<span>${escapeHtml(c.country || '')}</span></button><button class='wx-remove' data-remove='${i}' title='Remove'>×</button></div>`).join('');
        el.querySelectorAll('[data-unit]').forEach(b => b.classList.toggle('on', b.dataset.unit === prefs.unit));
    }
    function renderForecast(d) {
        const c = d.current;
        const isDay = c.is_day === 1;
        setBackground(c.weather_code, isDay);
        const hourStart = Math.max(0, (d.hourly.time || []).findIndex(t => t.slice(0, 13) >= c.time.slice(0, 13)));
        const hours = (d.hourly.time || []).slice(hourStart, hourStart + 24).map((t, i) => {
            const idx = hourStart + i;
            return { t: timeLabel(t), temp: d.hourly.temperature_2m[idx], code: d.hourly.weather_code[idx], prob: d.hourly.precipitation_probability[idx] };
        });
        const days = (d.daily.time || []).map((t, i) => ({ iso: t, code: d.daily.weather_code[i], max: d.daily.temperature_2m_max[i], min: d.daily.temperature_2m_min[i], rain: d.daily.precipitation_sum[i], uv: d.daily.uv_index_max[i], sunrise: d.daily.sunrise && d.daily.sunrise[i], sunset: d.daily.sunset && d.daily.sunset[i] }));
        const allMin = Math.min(...days.map(x => x.min)), allMax = Math.max(...days.map(x => x.max));
        const maxRange = Math.max(1, allMax - allMin);
        body.innerHTML = `<section class='wx-hero'><div class='wx-hero-text'><div class='wx-temp'>${temp(c.temperature_2m)}</div><div class='wx-cond'>${escapeHtml(WMO[c.weather_code] || 'Unknown')}</div><div class='wx-range'>H ${temp(days[0].max)} &nbsp; L ${temp(days[0].min)} &nbsp; · &nbsp; Feels like ${temp(c.apparent_temperature)}</div></div><div class='wx-hero-icon'>${icon(c.weather_code, isDay)}</div></section>
            <div class='wx-metrics'><div class='wx-metric'><span>Humidity</span><b>${c.relative_humidity_2m}%</b></div><div class='wx-metric'><span>Wind</span><b>${wind(c.wind_speed_10m)}</b></div><div class='wx-metric'><span>Precipitation</span><b>${rain(c.precipitation)}</b></div><div class='wx-metric'><span>UV index</span><b>${Number(days[0].uv).toFixed(1)}</b></div></div>
            <section class='wx-card'><h2>Hourly forecast</h2><div class='wx-hours'>${hours.map(h => `<div class='wx-hour'><div class='h'>${h.t}</div><div class='i'>${icon(h.code, isDay)}</div><div class='t'>${temp(h.temp)}</div><div class='p'>${h.prob != null ? h.prob + '%' : ''}</div></div>`).join('')}</div></section>
            <section class='wx-card'><h2>7-day forecast</h2><div class='wx-days'>${days.map((x, i) => `<div class='wx-day'><span class='d'>${i === 0 ? 'Today' : shortDay(x.iso)}</span><span class='i'>${icon(x.code, true)}</span><span class='cond'>${escapeHtml(WMO[x.code] || '')}</span><span class='range'><span class='lo'>${temp(x.min)}</span><span class='wx-bar'><i style='left:${(x.min - allMin) / maxRange * 100}%;width:${Math.max(7, (x.max - x.min) / maxRange * 100)}%'></i></span><span class='hi'>${temp(x.max)}</span></span></div>`).join('')}</div></section>
            <section class='wx-card'><h2>Details</h2><div class='wx-details'><div class='wx-detail'><span>Feels like</span><b>${temp(c.apparent_temperature)}</b></div><div class='wx-detail'><span>Wind direction</span><b>${windDir(c.wind_direction_10m)}</b><small>${Math.round(c.wind_direction_10m)}°</small></div><div class='wx-detail'><span>Pressure</span><b>${Math.round(c.pressure_msl)} hPa</b></div><div class='wx-detail'><span>Visibility</span><b>${(Number(c.visibility) / 1000).toFixed(0)} km</b></div><div class='wx-detail'><span>UV level</span><b>${uvText(days[0].uv)}</b><small>${Number(days[0].uv).toFixed(1)}</small></div><div class='wx-detail'><span>Sun</span><b>${sunLabel(days[0].sunrise)} – ${sunLabel(days[0].sunset)}</b></div></div></section>`;
        placeEl.textContent = prefs.city;
        updatedEl.textContent = `Updated ${new Date().toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })} · ${d.timezone_abbreviation || ''}`;
        const prev = readPrefs(app); prev.lastCode = c.weather_code; savePrefs(app, prev);
    }
    async function show() {
        const my = ++token;
        body.innerHTML = `<div class='wx-loading'>Loading forecast…</div>`;
        if (!NetworkStatus.isOnline()) { body.innerHTML = `<div class='wx-error'>You are offline. Reconnect to load the forecast.</div>`; return; }
        try {
            const d = await fetchWeather(prefs.lat, prefs.lon);
            if (my !== token) return;
            renderForecast(d);
        } catch (e) { if (my === token) body.innerHTML = `<div class='wx-error'>Could not load the forecast. ${escapeHtml(e.message || 'Check your connection.')}</div>`; }
    }
    async function doSearch() {
        const term = q.value.trim();
        if (!term) return;
        results.innerHTML = `<div style='color:rgba(255,255,255,.7);font-size:11px;padding:4px'>Searching…</div>`;
        try {
            const list = await geocode(term);
            resultsCache = list;
            results.innerHTML = list.length ? list.map((g, i) => `<button class='wx-result' data-result='${i}'><b>${escapeHtml(g.name)}</b><span>${escapeHtml([g.admin1, g.country].filter(Boolean).join(', '))}</span></button>`).join('') : `<div style='color:rgba(255,255,255,.7);font-size:11px;padding:4px'>No cities found.</div>`;
        } catch { results.innerHTML = `<div style='color:#ffd7d7;font-size:11px;padding:4px'>Search failed.</div>`; }
    }
    function setCity(city) {
        prefs.city = city.name; prefs.lat = Number(city.lat); prefs.lon = Number(city.lon);
        prefs.cities = prefs.cities.filter(c => !(Math.abs(c.lat - prefs.lat) < 0.01 && Math.abs(c.lon - prefs.lon) < 0.01));
        prefs.cities.unshift({ name: city.name, country: city.country || '', lat: prefs.lat, lon: prefs.lon });
        prefs.cities = prefs.cities.slice(0, 10);
        savePrefs(app, prefs); renderCities(); results.innerHTML = ''; q.value = ''; show();
    }
    el.addEventListener('click', (e) => {
        const result = e.target.closest('[data-result]'); if (result) { const g = resultsCache[Number(result.dataset.result)]; if (g) setCity({ name: g.name, country: [g.admin1, g.country].filter(Boolean).join(', '), lat: g.latitude, lon: g.longitude }); return; }
        const saved = e.target.closest('[data-saved]'); if (saved) { const c = prefs.cities[Number(saved.dataset.saved)]; if (c) setCity(c); return; }
        const remove = e.target.closest('[data-remove]'); if (remove) { e.stopPropagation(); const i = Number(remove.dataset.remove); if (prefs.cities.length > 1) { prefs.cities.splice(i, 1); savePrefs(app, prefs); renderCities(); } return; }
        const unitBtn = e.target.closest('[data-unit]'); if (unitBtn) { prefs.unit = unitBtn.dataset.unit; savePrefs(app, prefs); renderCities(); show(); return; }
        if (e.target.closest('.wx-refresh')) { show(); return; }
        if (e.target.closest('.wx-locate')) {
            if (!navigator.geolocation) { app.notify.info('Weather', 'Location is not available.'); return; }
            navigator.geolocation.getCurrentPosition(p => setCity({ name: 'Current location', country: '', lat: p.coords.latitude, lon: p.coords.longitude }), () => app.notify.info('Weather', 'Location permission was denied.'), { timeout: 8000 });
            return;
        }
    });
    q.addEventListener('keydown', (e) => { if (e.key === 'Enter') doSearch(); });
    el.querySelector('.wx-go').addEventListener('click', doSearch);
    renderCities();
    show();
    app.shell.activity.trackAppOpen('weather');
}

async function poll(app) {
    const p = readPrefs(app);
    try {
        const d = await fetchWeather(p.lat, p.lon);
        const code = d.current.weather_code;
        if (p.lastCode !== null && code !== p.lastCode) {
            const severe = code >= 95 || code === 65 || code === 75 || code === 82;
            if (severe) app.notify.action('Weather alert', `${p.city}: ${WMO[code] || 'conditions changed'} (${Math.round(d.current.temperature_2m)}°)`, {
                critical: true, actions: [{ label: 'Open', value: 'open', primary: true }],
                onAction: () => launch()
            });
            else app.notify.info('Weather', `${p.city}: now ${WMO[code] || '-'}, ${Math.round(d.current.temperature_2m)}° (was ${WMO[p.lastCode] || '-'})`);
        }
        p.lastCode = code; savePrefs(app, p);
    } catch { /* offline — stay quiet */ }
}
async function onBackground() {
    const app = createApp({ id: 'weather', name: 'Weather' });
    poll(app);
    bgTimer = setInterval(() => poll(app), 30 * 60 * 1000);
}
async function onShutdown() { if (bgTimer) clearInterval(bgTimer); bgTimer = null; }

export default { launch, onBackground, onShutdown, icon: AppIcons.get('weather') };