// Sledge Point — presentation document model.
// Pure data + string builders only (no DOM, no OS modules) so the format
// rules can be unit-tested outside the shell. main.js owns the UI state.

export const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

export const esc = (s = '') => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const escAttr = (s = '') => esc(s);

export const SIZES = {
    '16:9': { width: 1280, height: 720 },
    '4:3': { width: 1280, height: 960 },
    '16:10': { width: 1280, height: 800 }
};

export const THEMES = {
    office: { label: 'Office', bg: '#ffffff', fill: '#e7f1fb', stroke: '#0f6cbd', color: '#111111' },
    midnight: { label: 'Midnight', bg: '#14181f', fill: '#232a35', stroke: '#4cc2ff', color: '#f2f6fb' },
    sunset: { label: 'Sunset', bg: '#fff3e8', fill: '#ffe0c2', stroke: '#d83b01', color: '#3d2314' },
    forest: { label: 'Forest', bg: '#eef4ec', fill: '#dcead8', stroke: '#2e7d32', color: '#17301a' }
};

export const FONT_FAMILIES = ['Segoe UI', 'Calibri', 'Arial', 'Verdana', 'Georgia', 'Consolas'];

export const SHAPES = ['rect', 'roundRect', 'ellipse', 'triangle', 'diamond', 'arrowRight', 'star', 'pentagon', 'line'];
export const TRANSITIONS = ['fade', 'slide', 'zoom', 'none'];
const ELEMENT_TYPES = ['text', 'shape', 'image', 'table', 'path'];
const ALIGNS = ['left', 'center', 'right'];

const STAR_CLIP = 'polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)';
const CLIP_PATHS = {
    diamond: 'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)',
    arrowRight: 'polygon(0% 20%, 60% 20%, 60% 0%, 100% 50%, 60% 100%, 60% 80%, 0% 80%)',
    star: STAR_CLIP,
    pentagon: 'polygon(50% 0%, 100% 38%, 81% 100%, 19% 100%, 0% 38%)'
};
// Shapes drawn with clip-path can't show a border (it would be clipped too).
const CLIP_SHAPES = new Set(Object.keys(CLIP_PATHS));

export function sanitizeColor(value, fallback) {
    if (typeof value === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value.trim())) return value.trim().toLowerCase();
    return fallback;
}

function num(value, fallback, min, max) {
    const n = Number(value);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
}

export function emptySlide(themeKey = 'office') {
    const theme = THEMES[themeKey] || THEMES.office;
    return {
        id: uid(),
        background: theme.bg,
        transition: { type: 'fade', duration: 450 },
        hidden: false,
        notes: '',
        elements: []
    };
}

function normalizeStyle(raw, type, theme) {
    const s = (raw && typeof raw === 'object') ? raw : {};
    return {
        fill: sanitizeColor(s.fill, theme.fill),
        stroke: sanitizeColor(s.stroke, theme.stroke),
        color: sanitizeColor(s.color, theme.color),
        fontSize: Math.round(num(s.fontSize, 32, 6, 240)),
        lineWidth: num(s.lineWidth, 3, 0, 60),
        fontFamily: FONT_FAMILIES.includes(s.fontFamily) ? s.fontFamily : 'Segoe UI',
        bold: !!s.bold,
        italic: !!s.italic,
        underline: !!s.underline,
        align: ALIGNS.includes(s.align) ? s.align : (type === 'shape' ? 'center' : 'left')
    };
}

export function normalizeElement(raw, index, theme) {
    if (!raw || typeof raw !== 'object') return null;
    const type = ELEMENT_TYPES.includes(raw.type) ? raw.type : 'text';
    const el = {
        id: typeof raw.id === 'string' && raw.id ? raw.id : uid(),
        type,
        x: Math.round(num(raw.x, 120, -4000, 4000)),
        y: Math.round(num(raw.y, 100, -4000, 4000)),
        w: Math.round(num(raw.w, 300, 1, 8000)),
        h: Math.round(num(raw.h, 110, 1, 8000)),
        rotate: Math.round(num(raw.rotate, 0, -3600, 3600)),
        z: Math.round(num(raw.z, index + 1, -1000, 1000)),
        style: normalizeStyle(raw.style, type, theme)
    };
    if (type === 'text' || type === 'shape') el.text = typeof raw.text === 'string' ? raw.text : '';
    if (type === 'shape') el.shape = SHAPES.includes(raw.shape) ? raw.shape : 'rect';
    if (type === 'image') el.src = typeof raw.src === 'string' ? raw.src : '';
    if (type === 'table') {
        el.rows = Math.round(num(raw.rows, 3, 1, 24));
        el.cols = Math.round(num(raw.cols, 3, 1, 24));
        const cells = Array.isArray(raw.cells) ? raw.cells : [];
        el.cells = Array.from({ length: el.rows * el.cols }, (_, i) => typeof cells[i] === 'string' ? cells[i] : '');
    }
    if (type === 'path') {
        el.points = Array.isArray(raw.points)
            ? raw.points.filter(p => Array.isArray(p) && p.length >= 2 && Number.isFinite(Number(p[0])) && Number.isFinite(Number(p[1]))).map(p => [Number(p[0]), Number(p[1])])
            : [];
        el.d = typeof raw.d === 'string' && raw.d ? raw.d : '';
        if (!el.d && el.points.length) {
            el.d = el.points.map((p, i) => `${i ? 'L' : 'M'} ${p[0]} ${p[1]}`).join(' ');
        }
        if (!el.d && !el.points.length) return null;
    }
    return el;
}

export function normalizeSlide(raw, theme) {
    const s = (raw && typeof raw === 'object') ? raw : {};
    const transition = (s.transition && typeof s.transition === 'object') ? s.transition : {};
    const elements = (Array.isArray(s.elements) ? s.elements : [])
        .map((el, i) => normalizeElement(el, i, theme))
        .filter(Boolean);
    elements.forEach((el, i) => { if (!Number.isFinite(el.z)) el.z = i + 1; });
    return {
        id: typeof s.id === 'string' && s.id ? s.id : uid(),
        background: sanitizeColor(s.background, null),
        transition: {
            type: TRANSITIONS.includes(transition.type) ? transition.type : 'fade',
            duration: Math.round(num(transition.duration, 450, 0, 5000))
        },
        hidden: !!s.hidden,
        notes: typeof s.notes === 'string' ? s.notes : '',
        elements
    };
}

export function normalizeDoc(raw) {
    const d = (raw && typeof raw === 'object') ? raw : {};
    const themeKey = THEMES[d.theme] ? d.theme : 'office';
    const theme = THEMES[themeKey];
    const w = Math.round(num(d.size && d.size.width, SIZES['16:9'].width, 160, 8000));
    const h = Math.round(num(d.size && d.size.height, SIZES['16:9'].height, 120, 8000));
    const slides = (Array.isArray(d.slides) && d.slides.length ? d.slides : [emptySlide(themeKey)])
        .map(s => normalizeSlide(s, theme));
    let active = Math.round(num(d.activeSlide, 0, 0, slides.length - 1));
    if (!Number.isFinite(active) || active < 0 || active >= slides.length) active = 0;
    return {
        version: 2,
        name: typeof d.name === 'string' && d.name.trim() ? d.name : 'Untitled Presentation',
        theme: themeKey,
        size: { width: w, height: h },
        slides,
        activeSlide: active
    };
}

export function sizeKeyOf(doc) {
    for (const [key, size] of Object.entries(SIZES)) {
        if (doc.size.width === size.width && doc.size.height === size.height) return key;
    }
    return 'custom';
}

export function layoutElements(kind, doc) {
    const theme = THEMES[doc.theme] || THEMES.office;
    const sx = doc.size.width / 1280;
    const sy = doc.size.height / 720;
    const box = (x, y, w, h) => ({ x: Math.round(x * sx), y: Math.round(y * sy), w: Math.round(w * sx), h: Math.round(h * sy) });
    let seq = 0;
    const textEl = (b, text, extra = {}) => ({
        id: uid(), type: 'text', ...b, rotate: 0, z: ++seq,
        style: {
            fill: theme.fill, stroke: theme.stroke, color: extra.color || theme.color,
            fontSize: Math.round((extra.fontSize || 28) * sx), lineWidth: 3,
            fontFamily: 'Segoe UI', bold: !!extra.bold, italic: false, underline: false,
            align: extra.align || 'left'
        },
        text
    });
    const title = (text = 'Click to add title') => textEl(box(80, 36, 1120, 96), text, { fontSize: 42, bold: true });
    if (kind === 'title') {
        return [
            textEl(box(140, 170, 1000, 170), 'Click to add title', { fontSize: 54, bold: true, align: 'center' }),
            textEl(box(240, 360, 800, 100), 'Click to add subtitle', { fontSize: 28, align: 'center' })
        ];
    }
    if (kind === 'titleContent') {
        return [title(), textEl(box(80, 150, 1120, 520), '• Click to add text\n• Second point\n• Third point', { fontSize: 26 })];
    }
    if (kind === 'twoContent') {
        return [
            title(),
            textEl(box(80, 150, 545, 520), '• Click to add text\n• Second point', { fontSize: 26 }),
            textEl(box(655, 150, 545, 520), '• Click to add text\n• Second point', { fontSize: 26 })
        ];
    }
    return [];
}

function fontBits(style) {
    let bits = '';
    if (style.bold) bits += 'font-weight:700;';
    if (style.italic) bits += 'font-style:italic;';
    if (style.underline) bits += 'text-decoration:underline;';
    bits += `font-family:'${esc(style.fontFamily || 'Segoe UI')}';`;
    bits += `text-align:${ALIGNS.includes(style.align) ? style.align : 'left'};`;
    return bits;
}

function shapeStyle(el) {
    const { fill, stroke, lineWidth } = el.style;
    if (el.shape === 'line') return `height:${lineWidth}px!important;background:${stroke};border:0!important;`;
    if (el.shape === 'triangle') {
        return `width:0!important;height:0!important;background:transparent;border-left:${el.w / 2}px solid transparent;border-right:${el.w / 2}px solid transparent;border-bottom:${el.h}px solid ${fill};`;
    }
    let s = `background:${fill};`;
    if (!CLIP_SHAPES.has(el.shape)) s += `border:${lineWidth}px solid ${stroke};`;
    if (el.shape === 'roundRect') s += 'border-radius:12%;';
    if (el.shape === 'ellipse') s += 'border-radius:50%;';
    if (CLIP_PATHS[el.shape]) s += `clip-path:${CLIP_PATHS[el.shape]};`;
    return s;
}

function commonStyle(el) {
    return `left:${el.x}px;top:${el.y}px;width:${el.w}px;height:${el.h}px;z-index:${el.z};transform:rotate(${el.rotate || 0}deg);`;
}

const TABLE_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="#888" stroke-width="2" style="width:12px;height:12px"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="3" x2="9" y2="21"/></svg>';
const IMAGE_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="#888" stroke-width="2" style="width:12px;height:12px"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8" cy="8" r="2"/><polyline points="21 15 16 10 5 21"/></svg>';
const PATH_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="#888" stroke-width="2" style="width:12px;height:12px"><path d="M12 19l7-7 3 3-7 7z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18z"/></svg>';

export function elementHTML(el) {
    const common = commonStyle(el);
    if (el.type === 'text') {
        return `<div class="sp-el sp-text" data-id="${el.id}" style="${common}color:${el.style.color};font-size:${el.style.fontSize}px;${fontBits(el.style)}">${esc(el.text)}</div>`;
    }
    if (el.type === 'image') {
        return `<div class="sp-el" data-id="${el.id}" style="${common}"><img class="sp-image" src="${escAttr(el.src)}" alt=""></div>`;
    }
    if (el.type === 'shape') {
        const inner = `<span class="sp-shape-text" style="color:${el.style.color};font-size:${el.style.fontSize}px;${fontBits(el.style)}">${esc(el.text || '')}</span>`;
        return `<div class="sp-el sp-shape" data-id="${el.id}" style="${common}${shapeStyle(el)}">${inner}</div>`;
    }
    if (el.type === 'table') {
        const rows = Array.from({ length: el.rows }, (_, r) => `<tr>${Array.from({ length: el.cols }, (_, c) => `<td contenteditable="true" data-cell="${r * el.cols + c}">${esc(el.cells[r * el.cols + c] || '')}</td>`).join('')}</tr>`).join('');
        return `<div class="sp-el" data-id="${el.id}" style="${common}font-size:${el.style.fontSize}px;${fontBits(el.style)}color:${el.style.color}"><table class="sp-table">${rows}</table></div>`;
    }
    if (el.type === 'path') {
        return `<svg class="sp-el" data-id="${el.id}" style="${common}" viewBox="0 0 ${el.w} ${el.h}" preserveAspectRatio="none"><path d="${escAttr(el.d || '')}" fill="none" stroke="${el.style.stroke}" stroke-width="${el.style.lineWidth}" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    }
    return '';
}

export function thumbHTML(slide, doc, index, activeIndex) {
    const W = doc.size.width, H = doc.size.height;
    const els = [...slide.elements].sort((a, b) => a.z - b.z).map(el => {
        const icon = el.type === 'table' ? TABLE_ICON : el.type === 'image' ? IMAGE_ICON : el.type === 'path' ? PATH_ICON : '';
        const clip = el.type === 'shape' && CLIP_PATHS[el.shape] ? `clip-path:${CLIP_PATHS[el.shape]};` : '';
        const radius = el.type === 'shape' && el.shape === 'roundRect' ? 'border-radius:12%;' : el.type === 'shape' && el.shape === 'ellipse' ? 'border-radius:50%;' : '';
        const border = el.type === 'shape' && !CLIP_SHAPES.has(el.shape) && el.shape !== 'line' && el.shape !== 'triangle'
            ? `border:${Math.max(1, el.style.lineWidth * 145 / W)}px solid ${el.style.stroke};` : '';
        const bg = el.type === 'shape' ? el.style.fill : 'transparent';
        const content = el.type === 'text' ? esc(el.text) : el.type === 'shape' ? esc(el.text || '') : icon;
        const fs = Math.max(4, (el.style.fontSize || 20) / W * 100);
        return `<div style="position:absolute;left:${el.x / W * 100}%;top:${el.y / H * 100}%;width:${el.w / W * 100}%;height:${el.h / H * 100}%;transform:rotate(${el.rotate || 0}deg);overflow:hidden;background:${bg};${border}${radius}${clip}display:flex;align-items:center;justify-content:center;color:${el.style.color};font-size:${fs}cqw;line-height:1.2;text-align:${el.style.align || 'left'}">${content}</div>`;
    }).join('');
    return `<div class="sp-slide-thumb ${index === activeIndex ? 'active' : ''} ${slide.hidden ? 'hidden-slide' : ''}" data-slide-index="${index}">
        <div class="sp-num">${index + 1}</div>
        <div class="sp-thumb-canvas">${els}${slide.hidden ? '<span class="sp-thumb-hidden">Hidden</span>' : ''}</div>
    </div>`;
}

export function exportElement(el) {
    const style = commonStyle(el);
    if (el.type === 'text') {
        return `<div class="e text" style="${style}color:${el.style.color};font-size:${el.style.fontSize}px;${fontBits(el.style)}padding:8px">${esc(el.text)}</div>`;
    }
    if (el.type === 'image') return `<div class="e" style="${style}"><img src="${escAttr(el.src)}" alt=""></div>`;
    if (el.type === 'shape') {
        const inner = `<span class="shape-text" style="color:${el.style.color};font-size:${el.style.fontSize}px;${fontBits(el.style)}">${esc(el.text || '')}</span>`;
        return `<div class="e shape ${el.shape}" style="${style}${shapeStyle(el)}">${inner}</div>`;
    }
    if (el.type === 'table') {
        return `<div class="e" style="${style}font-size:${el.style.fontSize}px;color:${el.style.color}"><table>${Array.from({ length: el.rows }, (_, r) => `<tr>${Array.from({ length: el.cols }, (_, c) => `<td>${esc(el.cells[r * el.cols + c] || '')}</td>`).join('')}</tr>`).join('')}</table></div>`;
    }
    if (el.type === 'path') {
        return `<svg class="e" style="${style}" viewBox="0 0 ${el.w} ${el.h}" preserveAspectRatio="none"><path d="${escAttr(el.d || '')}" fill="none" stroke="${el.style.stroke}" stroke-width="${el.style.lineWidth}" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    }
    return '';
}

export function visibleSlides(doc) {
    const visible = doc.slides.filter(s => !s.hidden);
    return visible.length ? visible : doc.slides;
}

export function buildHtmlExport(doc) {
    const { width: cw, height: ch } = doc.size;
    const slides = visibleSlides(doc);
    const slideMarkup = slides.map((s, i) => `<section class="slide" style="display:${i ? 'none' : 'block'};background:${s.background || '#fff'}"><div class="slide-scale" data-cw="${cw}" data-ch="${ch}">${[...s.elements].sort((a, b) => a.z - b.z).map(exportElement).join('')}</div></section>`).join('');
    return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(doc.name)}</title><style>html,body{margin:0;height:100%;background:#000;font-family:Segoe UI,Arial}.slide{width:100vw;height:100vh;max-width:${cw}vh;max-height:${ch}vw;position:absolute;inset:0;margin:auto;overflow:hidden}.slide-scale{position:absolute;inset:0;transform-origin:top left;width:100%;height:100%}.e{position:absolute;box-sizing:border-box}.text{white-space:pre-wrap}.shape-text{display:block;width:100%;padding:8px;white-space:pre-wrap;overflow:hidden;line-height:1.3}table{border-collapse:collapse;width:100%;height:100%}td{border:1px solid #777;padding:4px}img{width:100%;height:100%;object-fit:fill}</style></head><body>${slideMarkup}<script>function scaleSlides(){document.querySelectorAll('.slide-scale').forEach(el=>{const cw=+el.dataset.cw,ch=+el.dataset.ch,sx=el.parentElement.clientWidth/cw,sy=el.parentElement.clientHeight/ch;el.style.transform='scale('+Math.min(sx,sy)+')'})}scaleSlides();addEventListener('resize',scaleSlides);let i=0,s=[...document.querySelectorAll('.slide')];function go(n){s[i].style.display='none';i=(n+s.length)%s.length;s[i].style.display='block'}addEventListener('keydown',e=>{if(['ArrowRight','PageDown',' '].includes(e.key)){e.preventDefault();go(i+1)}if(['ArrowLeft','PageUp'].includes(e.key)){e.preventDefault();go(i-1)}if(e.key==='Escape')document.exitFullscreen?.()});document.body.addEventListener('click',()=>go(i+1))</script></body></html>`;
}

export function buildSvgExport(doc, slideIndex) {
    const { width: cw, height: ch } = doc.size;
    const slide = doc.slides[Math.max(0, Math.min(slideIndex || 0, doc.slides.length - 1))] || doc.slides[0];
    const inner = [...slide.elements].sort((a, b) => a.z - b.z).map(exportElement).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${cw}" height="${ch}" viewBox="0 0 ${cw} ${ch}"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" style="position:relative;width:${cw}px;height:${ch}px;background:${slide.background || '#fff'};font-family:Segoe UI,Arial">${inner}<style>.e{position:absolute;box-sizing:border-box}.text{white-space:pre-wrap}.shape-text{display:block;width:100%;padding:8px;white-space:pre-wrap;overflow:hidden}table{border-collapse:collapse;width:100%;height:100%}td{border:1px solid #777;padding:4px}img{width:100%;height:100%;object-fit:fill}</style></div></foreignObject></svg>`;
}
