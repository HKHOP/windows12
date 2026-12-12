import FileSystem from '../../modules/fileSystem.js';
import WindowManager from '../../modules/windowManager.js';
import Popup from '../../modules/popup.js';
import ContextMenu from '../../modules/contextMenu.js';
import FilePicker from '../../modules/filePicker.js';
import Users from '../../modules/users.js';
import SavePrompt from '../../modules/saveprompt.js';
import {
  uid, esc, SIZES, THEMES, FONT_FAMILIES, TRANSITIONS,
  emptySlide, normalizeDoc, sizeKeyOf, layoutElements,
  elementHTML, thumbHTML, buildHtmlExport, buildSvgExport,
} from './scripts/doc.js';

const APP_ID = 'sledgePoint';
const DEFAULT_DOC_PATH = () => [...Users.home(['Documents']), 'Presentation.sledge'];

const ico = {
  plus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>`,
  copy: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 012-2h10"/></svg>`,
  trash: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4h8v2m1 0v14a2 2 0 01-2 2H9a2 2 0 01-2-2V6"/></svg>`,
  text: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7V5h16v2M9 20h6M12 5v15"/></svg>`,
  image: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>`,
  table: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="16" rx="1"/><path d="M3 10h18M3 15h18M9 4v16M15 4v16"/></svg>`,
  rect: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="14" rx="1"/></svg>`,
  ellipse: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/></svg>`,
  triangle: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 4L22 20H2z"/></svg>`,
  diamond: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3l9 9-9 9-9-9z"/></svg>`,
  arrowR: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 10h11V5l7 7-7 7v-5H3z"/></svg>`,
  star: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3l2.7 5.9 6.4.7-4.8 4.4 1.3 6.3L12 17.2 6.4 20.3 7.7 14 2.9 9.6l6.4-.7z"/></svg>`,
  pentagon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3l9 6.5-3.4 10.5H6.4L3 9.5z"/></svg>`,
  line: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20L20 4"/></svg>`,
  pen: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/></svg>`,
  eraser: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 3l5 5L10 19H5l-3-3z"/><path d="M9 21h12"/></svg>`,
  undo: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 016 6v1"/></svg>`,
  redo: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 00-6 6v1"/></svg>`,
  eyeOff: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3l18 18"/><path d="M10.6 6c.8-.2 1.6-.4 2.4-.4 5.5 0 10.6 5.9 10.6 6.4 0 .4-1 1.3-2.6 2.4M6.5 6.8C3.7 8.6 2 11.4 2 12c0 .5 5.1 6.4 11 6.4 1.2 0 2.3-.2 3.3-.6"/><path d="M9.9 9.9a3 3 0 004.2 4.2"/></svg>`,
  eye: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>`,
  loop: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 014-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 01-4 4H3"/></svg>`,
  play: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 4l14 8-14 8z"/></svg>`,
  present: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="12" rx="1"/><path d="M12 16v3M8 21h8M5 8h14"/></svg>`,
  save: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21H5a2 2 0 01-2-2V5a2 2 0 012-2h11l5 5v11a2 2 0 01-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/></svg>`,
  folder: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z"/></svg>`,
  fileNew: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><path d="M14 2v6h6M12 12v6M9 15h6"/></svg>`,
  download: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg>`,
  alignL: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 5h18M3 10h10M3 15h18M3 20h10"/></svg>`,
  alignC: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 5h18M7 10h10M3 15h18M7 20h10"/></svg>`,
  alignR: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 5h18M11 10h10M3 15h18M11 20h10"/></svg>`,
  grid: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="8" height="18"/><rect x="13" y="3" width="8" height="18"/></svg>`,
  titleIcon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="5"/><rect x="6" y="13" width="12" height="7"/></svg>`,
  blankIcon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="14"/></svg>`,
};

function getContent(state) {
  const styles = `
  .sp-root{height:100%;display:flex;flex-direction:column;background:var(--bg);color:var(--text);overflow:hidden}
  .sp-ribbon{padding:2px 8px 0;border-bottom:1px solid var(--line);background:var(--surface);border-radius:6px 6px 0 0}
  .sp-tabs{display:flex;gap:2px}
  .sp-tab{padding:5px 12px;border:none;background:none;color:var(--textdim);cursor:pointer;font-size:13px;border-radius:4px 4px 0 0}
  .sp-tab.active{color:var(--text);background:var(--surface2)}
  .sp-panel{padding:6px 4px 4px;display:flex;gap:6px;flex-wrap:wrap;align-items:stretch}
  .sp-group{display:flex;flex-direction:column;gap:2px;padding:0 8px;border-right:1px solid var(--line)}
  .sp-group:last-child{border-right:none}
  .sp-group-items{display:flex;gap:4px;align-items:center;min-height:44px}
  .sp-group-label{text-align:center;font-size:11px;color:var(--textdim)}
  .sp-btn{display:flex;flex-direction:column;align-items:center;gap:2px;min-width:52px;min-height:44px;padding:4px 6px;border:1px solid transparent;border-radius:5px;background:none;color:var(--text);cursor:pointer;font-size:11px;line-height:1.15}
  .sp-btn:hover{background:var(--surface2)}
  .sp-btn svg{width:20px;height:20px}
  .sp-btn.small{min-width:34px;min-height:30px;padding:3px 4px}
  .sp-btn.small svg{width:16px;height:16px}
  .sp-btn.toggled{background:color-mix(in srgb,var(--accent) 28%,transparent);border-color:var(--accent)}
  .sp-btn:disabled{opacity:.35;cursor:default}
  .sp-select,.sp-num{background:var(--surface2);color:var(--text);border:1px solid var(--line);border-radius:4px;padding:3px 4px;font-size:12px;height:28px}
  .sp-num{width:54px}
  .sp-fontbtn{min-width:30px;min-height:28px;font-size:14px}
  .sp-color{width:38px;height:28px;border:1px solid var(--line);border-radius:4px;background:var(--surface2);padding:1px;cursor:pointer}
  .sp-color:disabled,.sp-select:disabled,.sp-num:disabled{opacity:.35}
  .sp-labeled{display:flex;flex-direction:column;align-items:center;gap:2px;font-size:10px;color:var(--textdim)}
  .sp-theme-dot{width:14px;height:14px;border-radius:50%;border:1px solid var(--line);display:inline-block;vertical-align:-2px;margin-right:4px}
  .sp-body{flex:1;display:flex;min-height:0}
  .sp-slides{width:212px;border-right:1px solid var(--line);overflow-y:auto;padding:10px;background:var(--surface);display:flex;flex-direction:column;gap:8px}
  .sp-slide-thumb{position:relative;border:2px solid transparent;border-radius:5px;cursor:pointer;padding:2px;background:none;width:100%;text-align:left}
  .sp-slide-thumb.active{border-color:var(--accent)}
  .sp-thumb-canvas{width:100%;height:112px;overflow:hidden;position:relative;border:1px solid var(--line);container-type:inline-size;background:#fff}
  .sp-thumb-hidden{position:absolute;right:3px;top:3px;background:rgba(0,0,0,.65);color:#fff;font-size:9px;padding:1px 5px;border-radius:3px;z-index:3}
  .sp-slide-thumb.hidden-slide .sp-thumb-canvas{opacity:.45}
  .sp-num{font-size:11px;color:var(--textdim);padding:2px 2px 0}
  .sp-main{flex:1;display:flex;flex-direction:column;min-width:0}
  .sp-canvas-wrap{flex:1;display:flex;overflow:auto;padding:24px;background:var(--surface2)}
  .sp-canvas{margin:auto;flex:none;position:relative;background:#fff;border:1px solid var(--line);box-shadow:0 8px 30px rgba(0,0,0,.35);outline:none}
  .sp-stage{position:absolute;left:0;top:0;transform-origin:0 0}
  .sp-el{position:absolute;user-select:none}
  .sp-el.selected{outline:2px solid var(--accent);outline-offset:-1px}
  .sp-handle{position:absolute;width:10px;height:10px;background:#fff;border:1.5px solid var(--accent);border-radius:2px;z-index:5}
  .sp-rotate-handle{top:-26px;left:50%;margin-left:-5px;cursor:grab}
  .sp-text{width:100%;height:100%;overflow:hidden;white-space:pre-wrap;line-height:1.3;outline:none}
  .sp-shape{width:100%;height:100%;display:flex;align-items:center;justify-content:center;text-align:center}
  .sp-shape-text{display:block;width:100%;padding:8px;white-space:pre-wrap;overflow:hidden;line-height:1.3;outline:none}
  .sp-image{width:100%;height:100%;object-fit:cover;display:block}
  .sp-table{border-collapse:collapse;width:100%;height:100%}
  .sp-table td{border:1px solid #999;padding:4px 6px;vertical-align:top;outline:none;overflow:hidden}
  .sp-table td:focus{background:rgba(255,255,255,.15)}
  .sp-path{width:100%;height:100%;overflow:visible}
  .sp-notes{flex:none;height:84px;border-top:1px solid var(--line);padding:6px 10px;background:var(--surface)}
  .sp-notes textarea{width:100%;height:100%;resize:none;background:var(--surface2);color:var(--text);border:none;border-radius:4px;padding:6px 8px;font-size:13px;outline:none}
  .sp-notes textarea::placeholder{color:var(--textdim)}
  .sp-status{height:28px;display:flex;align-items:center;gap:10px;padding:0 10px;border-top:1px solid var(--line);background:var(--surface);font-size:12px;color:var(--textdim)}
  .sp-status .spacer{flex:1}
  .sp-zoom-btn{width:26px;height:22px;border:1px solid var(--line);background:var(--surface2);color:var(--text);border-radius:4px;cursor:pointer}
  .sp-present-root{position:fixed;inset:0;background:#000;z-index:9999;display:flex;align-items:center;justify-content:center;cursor:pointer}
  .sp-present-slide{position:absolute;inset:0;overflow:hidden;background:#fff}
  .sp-present-hint{position:absolute;left:16px;bottom:14px;color:rgba(255,255,255,.75);font-size:13px;background:rgba(0,0,0,.35);padding:4px 10px;border-radius:4px;pointer-events:none;z-index:2}
  .noselect{user-select:none}`;
  const root = document.createElement('div');
  root.className = 'sp-root';
  const tabDefs = ['File', 'Home', 'Insert', 'Design', 'Transitions', 'Draw', 'Slide Show', 'View'];
  root.innerHTML = `<style>${styles}</style>
  <div class="sp-ribbon">
    <div class="sp-tabs">${tabDefs.map((t) => `<button class="sp-tab" data-tab="${t}">${t}</button>`).join('')}</div>
    <div class="sp-panel" data-role="panel"></div>
  </div>
  <div class="sp-body">
    <div class="sp-slides" data-role="slides"></div>
    <div class="sp-main">
      <div class="sp-canvas-wrap"><div class="sp-canvas" data-role="canvas" tabindex="-1"><div class="sp-stage"></div></div></div>
      <div class="sp-notes"><textarea data-role="notes" placeholder="Click to add speaker notes for this slide…"></textarea></div>
    </div>
  </div>
  <div class="sp-status"><span data-role="status">Ready</span><span class="spacer"></span><span data-role="zoomlabel">100%</span></div>`;
  state.root = root;
  state.canvas = root.querySelector('[data-role="canvas"]');
  state.slidesEl = root.querySelector('[data-role="slides"]');
  state.panelEl = root.querySelector('[data-role="panel"]');
  state.statusEl = root.querySelector('[data-role="status"]');
  state.zoomEl = root.querySelector('[data-role="zoomlabel"]');
  state.notesEl = root.querySelector('[data-role="notes"]');
  return root;
}

function b(action, icon, label, small = false, toggled = false, disabled = false) {
  return `<button class="sp-btn${small ? ' small' : ''}${toggled ? ' toggled' : ''}" data-action="${action}"${disabled ? ' disabled' : ''}>${icon}<span>${esc(label)}</span></button>`;
}
function group(label, items) {
  return `<div class="sp-group"><div class="sp-group-items">${items}</div><div class="sp-group-label">${esc(label)}</div></div>`;
}

function ribbon(state) {
  const tab = state.tab || 'Home';
  const hasSel = !!selectedEl(state);
  const s = state.slide;
  const el = selectedEl(state);
  const st = el ? el.style : {};
  if (tab === 'File') {
    return group('File',
      b('new', ico.fileNew, 'New') + b('open', ico.folder, 'Open') + b('save', ico.save, 'Save') + b('saveAs', ico.save, 'Save As…'))
      + group('Present',
        b('presentStart', ico.play, 'From Start') + b('presentCurrent', ico.present, 'From Current'))
      + group('Export',
        b('export', ico.download, 'Export…'));
  }
  if (tab === 'Home') {
    const fontControls = `
      <button class="sp-btn small sp-fontbtn${st.bold ? ' toggled' : ''}" data-action="font:bold" ${hasSel ? '' : 'disabled'} title="Bold (applies to the whole text box)"><b>B</b></button>
      <button class="sp-btn small sp-fontbtn${st.italic ? ' toggled' : ''}" data-action="font:italic" ${hasSel ? '' : 'disabled'} title="Italic"><i>I</i></button>
      <button class="sp-btn small sp-fontbtn${st.underline ? ' toggled' : ''}" data-action="font:underline" ${hasSel ? '' : 'disabled'} title="Underline" style="text-decoration:underline">U</button>
      <select class="sp-select" data-role="fontFamily" ${hasSel ? '' : 'disabled'} title="Font family">
        ${FONT_FAMILIES.map((f) => `<option value="${escAttr(f)}"${st.fontFamily === f ? ' selected' : ''}>${esc(f)}</option>`).join('')}
      </select>
      <input class="sp-num" type="number" min="8" max="200" data-role="fontSize" value="${st.fontSize || 24}" ${hasSel ? '' : 'disabled'} title="Font size">
      <label class="sp-labeled">Text<input class="sp-color" type="color" data-role="fontColor" value="${sanitizeSafe(st.color)}" ${hasSel ? '' : 'disabled'}></label>
      ${b('align:left', ico.alignL, 'Left', true, st.align === 'left')}
      ${b('align:center', ico.alignC, 'Centre', true, st.align === 'center')}
      ${b('align:right', ico.alignR, 'Right', true, st.align === 'right')}`;
    const shapeControls = `
      <label class="sp-labeled">Fill<input class="sp-color" type="color" data-role="fillColor" value="${sanitizeSafe(st.fill)}" ${hasSel ? '' : 'disabled'}></label>
      <label class="sp-labeled">Line<input class="sp-color" type="color" data-role="lineColor" value="${sanitizeSafe(st.stroke)}" ${hasSel ? '' : 'disabled'}></label>
      <label class="sp-labeled">Width<input class="sp-num" type="number" min="0" max="24" data-role="lineWidth" value="${st.lineWidth ?? 2}" ${hasSel ? '' : 'disabled'}></label>`;
    return group('Clipboard',
      b('undo', ico.undo, 'Undo') + b('redo', ico.redo, 'Redo') + b('duplicate', ico.copy, 'Duplicate') + b('delete', ico.trash, 'Delete'))
      + group('Slides',
        b('newSlide', ico.plus, 'New Slide') + b('duplicateSlide', ico.copy, 'Duplicate') + b('hideSlide', s.hidden ? ico.eye : ico.eyeOff, s.hidden ? 'Show Slide' : 'Hide Slide', false, !!s.hidden))
      + group('Layout',
        b('layout:blank', ico.blankIcon, 'Blank', true) + b('layout:title', ico.titleIcon, 'Title', true)
        + b('layout:titleContent', ico.table, 'Title + Content', true) + b('layout:twoContent', ico.grid, 'Two Content', true))
      + group('Font', fontControls)
      + group('Shape', shapeControls)
      + group('Insert',
        b('shape:rect', ico.rect, 'Shape', true) + b('text', ico.text, 'Text Box', true) + b('image', ico.image, 'Picture', true));
  }
  if (tab === 'Insert') {
    return group('Slides', b('newSlide', ico.plus, 'New Slide') + b('duplicateSlide', ico.copy, 'Duplicate'))
      + group('Elements',
        b('text', ico.text, 'Text Box') + b('image', ico.image, 'Picture') + b('table', ico.table, 'Table'))
      + group('Shapes',
        b('shape:rect', ico.rect, 'Rectangle', true) + b('shape:roundRect', ico.rect, 'Rounded', true)
        + b('shape:ellipse', ico.ellipse, 'Oval', true) + b('shape:triangle', ico.triangle, 'Triangle', true)
        + b('shape:diamond', ico.diamond, 'Diamond', true) + b('shape:arrowRight', ico.arrowR, 'Arrow', true)
        + b('shape:star', ico.star, 'Star', true) + b('shape:pentagon', ico.pentagon, 'Pentagon', true)
        + b('shape:line', ico.line, 'Line', true));
  }
  if (tab === 'Design') {
    const sizeKey = sizeKeyOf(state.doc.size);
    const themes = group('Themes', Object.entries(THEMES).map(([key, t]) =>
      `<button class="sp-btn small${state.doc.theme === key ? ' toggled' : ''}" data-action="theme:${key}"><span class="sp-theme-dot" style="background:${t.bg}"></span><span>${esc(t.label)}</span></button>`).join(''));
    const sizes = group('Slide Size',
      Object.entries(SIZES).map(([key, sz]) =>
        b(`size:${key}`, ico.blankIcon, sz.label, true, sizeKey === key)).join(''));
    const bg = group('Background',
      `<label class="sp-labeled">Slide colour<input class="sp-color" type="color" data-role="bgColor" value="${sanitizeSafe(s.background)}"></label>`);
    return themes + sizes + bg;
  }
  if (tab === 'Transitions') {
    const types = group('Transition to This Slide',
      TRANSITIONS.map((t) => b(`trans:${t.id}`, ico.play, t.label, true, s.transition.type === t.id)).join(''));
    const durs = group('Duration',
      [250, 500, 1000, 2000].map((d) => b(`transDur:${d}`, ico.present, `${d / 1000}s`, true, s.transition.duration === d)).join(''));
    return types + durs;
  }
  if (tab === 'Draw') {
    return group('Tools',
      b('toolSelect', ico.text, 'Select', false, state.tool === 'select')
      + b('toolDraw', ico.pen, 'Pen', false, state.tool === 'draw')
      + b('toolErase', ico.eraser, 'Eraser', false, state.tool === 'erase'))
      + group('Ink', `<label class="sp-labeled">Pen colour<input class="sp-color" type="color" data-role="inkColor" value="${state.inkColor}"></label>`);
  }
  if (tab === 'Slide Show') {
    return group('Start Slide Show',
      b('presentStart', ico.play, 'From Start') + b('presentCurrent', ico.present, 'From Current Slide'))
      + group('Loop', b('loop', ico.loop, 'Loop', false, !!state.loop));
  }
  // View
  return group('Zoom',
    b('zoomOut', ico.text, 'Zoom Out', true) + b('fit', ico.present, 'Fit', true) + b('zoomIn', ico.text, 'Zoom In', true))
    + group('Slideshow', b('presentStart', ico.play, 'Present', true));
}

function sanitizeSafe(color) {
  return /^#[0-9a-f]{6}$/i.test(color || '') ? color : '#000000';
}

function escAttr(v) { return String(v ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'); }

// ---------- state helpers ----------

function selectedEl(state) {
  if (!state.slide) return null;
  return state.slide.elements.find((e) => e.id === state.selected) || null;
}

function snapshot(state) { return JSON.stringify(state.doc); }

function pushHistorySnapshot(state, snap) {
  if (!snap) return;
  const top = state.undoStack[state.undoStack.length - 1];
  if (top !== snap) {
    state.undoStack.push(snap);
    if (state.undoStack.length > 60) state.undoStack.shift();
  }
  state.redoStack.length = 0;
}

function pushHistory(state) { pushHistorySnapshot(state, snapshot(state)); }

function resetHistory(state) { state.undoStack.length = 0; state.redoStack.length = 0; }

function undo(state) {
  const prev = state.undoStack.pop();
  if (!prev) return;
  state.redoStack.push(snapshot(state));
  restore(state, prev);
}

function redo(state) {
  const next = state.redoStack.pop();
  if (!next) return;
  state.undoStack.push(snapshot(state));
  restore(state, next);
}

function restore(state, snap) {
  try { state.doc = normalizeDoc(JSON.parse(snap)); } catch { return; }
  state.selected = null;
  state.editingId = null;
  state.dirty = true;
  renderAll(state);
}

function updateTitle(state) {
  WindowManager.setTitle(state.win.id, `${state.doc.name || 'Untitled'}${state.dirty ? ' •' : ''} - Sledge Point`);
}

async function confirmDiscard(state, verb) {
  if (!state.dirty) return true;
  const choice = await Popup.pick('Unsaved changes', `You have unsaved changes. Save before ${verb}?`, [
    { label: 'Save', value: 'save' },
    { label: "Don't save", value: 'discard' },
    { label: 'Cancel', value: 'cancel' },
  ]);
  if (choice === 'cancel' || !choice) return false;
  if (choice === 'save') return saveProject(state);
  return true;
}

function ensureFolder(path) {
  for (let i = 2; i <= path.length; i++) {
    const part = path.slice(0, i);
    if (!FileSystem.itemExists(part)) FileSystem.createFolder(part.slice(0, -1), part[part.length - 1]);
  }
  return FileSystem.isFolder(path);
}

function maxZ(state) {
  return state.slide.elements.reduce((m, e) => Math.max(m, e.z || 0), 0);
}

// ---------- rendering ----------

function clampActive(state) {
  state.doc.activeSlide = Math.max(0, Math.min(state.doc.activeSlide, state.doc.slides.length - 1));
  state.slide = state.doc.slides[state.doc.activeSlide] || emptySlide(state.doc.theme);
}

function renderRibbon(state) {
  state.panelEl.innerHTML = ribbon(state);
  state.root.querySelectorAll('.sp-tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === state.tab));
  wireRibbon(state);
}

function renderSlides(state) {
  clampActive(state);
  state.slidesEl.innerHTML = state.doc.slides.map((s, i) => thumbHTML(s, state.doc, i, state.doc.activeSlide)).join('');
}

function applyScale(state) {
  const wrap = state.canvas.parentElement;
  if (!wrap || !state.canvas) return;
  const aw = Math.max(60, wrap.clientWidth - 48);
  const ah = Math.max(60, wrap.clientHeight - 48);
  const fit = Math.min(aw / state.doc.size.width, ah / state.doc.size.height);
  if (fit > 0) state.fitScale = fit;
  state.viewScale = Math.max(0.05, state.fitScale * state.scale);
  state.canvas.style.width = `${Math.round(state.doc.size.width * state.viewScale)}px`;
  state.canvas.style.height = `${Math.round(state.doc.size.height * state.viewScale)}px`;
  const stage = state.canvas.querySelector('.sp-stage');
  if (stage) {
    stage.style.width = `${state.doc.size.width}px`;
    stage.style.height = `${state.doc.size.height}px`;
    stage.style.transform = `scale(${state.viewScale})`;
  }
  if (state.zoomEl) state.zoomEl.textContent = `${Math.round(state.scale * 100)}%`;
}

function renderCanvas(state) {
  clampActive(state);
  const stage = state.canvas.querySelector('.sp-stage');
  if (!stage) return;
  state.canvas.style.background = state.slide.background;
  const els = [...state.slide.elements].sort((a, b) => (a.z || 0) - (b.z || 0));
  stage.innerHTML = els.map((e) => elementHTML(e, state.doc)).join('');
  const sel = selectedEl(state);
  if (sel) {
    const host = stage.querySelector(`[data-id="${sel.id}"]`);
    if (host) {
      host.classList.add('selected');
      if (sel.type !== 'path') {
        [['sp-handle', 'se'], ['sp-handle sp-rotate-handle', 'rotate']].forEach(([cls, kind]) => {
          const h = document.createElement('div');
          h.className = cls;
          h.dataset.handle = kind;
          if (kind === 'se') { h.style.right = '-5px'; h.style.bottom = '-5px'; h.style.cursor = 'nwse-resize'; }
          host.appendChild(h);
        });
      }
    }
  }
  if (state.editingId) {
    const target = sel && sel.id === state.editingId
      ? (sel.type === 'shape' ? stage.querySelector('.sp-shape-text') : stage.querySelector('.sp-text'))
      : null;
    if (target) target.contentEditable = 'true';
  }
  applyScale(state);
}

function renderAll(state) {
  renderRibbon(state);
  renderSlides(state);
  renderCanvas(state);
  state.statusEl.textContent = state.dirty ? 'Unsaved changes' : 'Saved';
  if (state.notesEl && document.activeElement !== state.notesEl) {
    state.notesEl.value = state.slide?.notes || '';
  }
  updateTitle(state);
}

// ---------- element / slide operations ----------

function defaultStyle(state, type) {
  const t = THEMES[state.doc.theme] || THEMES.office;
  return {
    fontFamily: 'Arial, sans-serif', fontSize: 24, color: t.text, bold: false, italic: false,
    underline: false, align: type === 'shape' ? 'center' : 'left',
    fill: t.accent, stroke: t.text, lineWidth: 2,
  };
}

function addElement(state, type, props = {}) {
  pushHistory(state);
  const style = { ...defaultStyle(state, type), ...(props.style || {}) };
  const base = {
    id: uid(), type, x: 120, y: 120, w: 300, h: 110, rotate: 0,
    z: maxZ(state) + 1, text: '', style,
  };
  const el = { ...base, ...props, style };
  if (type === 'shape') {
    el.shape = props.shape || 'rect';
    el.text = props.text || '';
    if (!props.w) el.w = 300;
    if (!props.h) el.h = el.shape === 'ellipse' ? 200 : 160;
  }
  if (type === 'text') { el.text = props.text || 'Click to edit text'; el.w = props.w || 560; el.h = props.h || 90; }
  if (type === 'table') {
    el.rows = props.rows || 3; el.cols = props.cols || 4;
    el.cells = props.cells || Array.from({ length: el.rows * el.cols }, (_, i) => `Cell ${i + 1}`);
    el.w = 640; el.h = 220;
  }
  state.slide.elements.push(el);
  state.selected = el.id;
  state.dirty = true;
  renderAll(state);
  return el;
}

async function insertImage(state) {
  let picked = null;
  try {
    picked = await FilePicker.open({
      title: 'Insert picture', confirmLabel: 'Insert',
      extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'],
      startPath: Users.home(['Pictures']), appId: APP_ID,
    });
  } catch { picked = null; }
  if (!picked || !picked.length) return;
  const blob = FileSystem.readFileBlob(picked[0]);
  if (!blob) { Popup.error('Insert picture', 'Could not read that image file.'); return; }
  const url = await new Promise((resolve) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => resolve(null);
    r.readAsDataURL(blob);
  });
  if (!url) { Popup.error('Insert picture', 'Could not load that image.'); return; }
  addElement(state, 'image', { src: url, x: 340, y: 160, w: 600, h: 360 });
}

function newSlide(state, after = true) {
  pushHistory(state);
  const ns = emptySlide(state.doc.theme);
  ns.background = state.slide.background;
  ns.transition = JSON.parse(JSON.stringify(state.slide.transition));
  const at = after ? state.doc.activeSlide + 1 : state.doc.slides.length;
  state.doc.slides.splice(at, 0, ns);
  state.doc.activeSlide = at;
  state.selected = null;
  state.dirty = true;
  renderAll(state);
}

function duplicateSlide(state, idx = state.doc.activeSlide) {
  pushHistory(state);
  const src = state.doc.slides[idx];
  if (!src) return;
  const cp = JSON.parse(JSON.stringify(src));
  cp.id = uid();
  cp.elements.forEach((e) => { e.id = uid(); });
  state.doc.slides.splice(idx + 1, 0, cp);
  state.doc.activeSlide = idx + 1;
  state.selected = null;
  state.dirty = true;
  renderAll(state);
}

function deleteSlide(state, idx = state.doc.activeSlide) {
  if (state.doc.slides.length <= 1) return;
  pushHistory(state);
  const active = state.doc.activeSlide;
  state.doc.slides.splice(idx, 1);
  if (idx < active) state.doc.activeSlide = active - 1;
  else if (idx === active) state.doc.activeSlide = Math.min(idx, state.doc.slides.length - 1);
  state.selected = null;
  state.dirty = true;
  renderAll(state);
}

function moveSlide(state, idx, dir) {
  const target = idx + dir;
  if (target < 0 || target >= state.doc.slides.length) return;
  pushHistory(state);
  const [s] = state.doc.slides.splice(idx, 1);
  state.doc.slides.splice(target, 0, s);
  if (state.doc.activeSlide === idx) state.doc.activeSlide = target;
  else if (state.doc.activeSlide === target) state.doc.activeSlide = idx;
  state.dirty = true;
  renderAll(state);
}

function applyLayout(state, kind) {
  const els = layoutElements(kind, state.doc);
  if (!els.length) return;
  pushHistory(state);
  if (state.slide.elements.length === 0) {
    state.slide.elements = els;
  } else {
    const ns = emptySlide(state.doc.theme);
    ns.background = state.slide.background;
    ns.transition = JSON.parse(JSON.stringify(state.slide.transition));
    ns.elements = els;
    state.doc.slides.splice(state.doc.activeSlide + 1, 0, ns);
    state.doc.activeSlide += 1;
  }
  state.selected = null;
  state.dirty = true;
  renderAll(state);
}

function applyThemePreset(state, key) {
  const t = THEMES[key];
  if (!t) return;
  pushHistory(state);
  state.doc.theme = key;
  state.doc.slides.forEach((s) => { s.background = t.bg; });
  state.dirty = true;
  renderAll(state);
}

function setSlideSize(state, key) {
  const sz = SIZES[key];
  if (!sz) return;
  pushHistory(state);
  state.doc.size = { width: sz.width, height: sz.height };
  state.dirty = true;
  renderAll(state);
}

function duplicateSelected(state) {
  const el = selectedEl(state);
  if (!el) { state.statusEl.textContent = 'Select an element first'; return; }
  pushHistory(state);
  const cp = JSON.parse(JSON.stringify(el));
  cp.id = uid();
  cp.x += 24; cp.y += 24;
  cp.z = maxZ(state) + 1;
  state.slide.elements.push(cp);
  state.selected = cp.id;
  state.dirty = true;
  renderAll(state);
}

function formatSelected(state, patch) {
  const el = selectedEl(state);
  if (!el) { state.statusEl.textContent = 'Select an element first'; return; }
  pushHistory(state);
  Object.assign(el.style, patch);
  state.dirty = true;
  renderAll(state);
}

// ---------- pointer gestures ----------

function beginDrag(state, ev, id) {
  const el = state.slide.elements.find((e) => e.id === id);
  if (!el) return;
  const ox = el.x, oy = el.y;
  let lastX = ox, lastY = oy;
  const vs = state.viewScale || 1;
  const move = (e) => {
    el.x = ox + (e.clientX - ev.clientX) / vs;
    el.y = oy + (e.clientY - ev.clientY) / vs;
    if (el.type === 'path' && Array.isArray(el.points)) {
      el.points.forEach((p) => { p[0] += el.x - lastX; p[1] += el.y - lastY; });
    }
    lastX = el.x; lastY = el.y;
    renderCanvas(state);
  };
  const up = () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    state.dirty = true;
    renderAll(state);
  };
  pushHistory(state);
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
}

function beginResize(state, ev, id) {
  const el = state.slide.elements.find((e) => e.id === id);
  if (!el) return;
  const ow = el.w, oh = el.h, vs = state.viewScale || 1;
  const move = (e) => {
    el.w = Math.max(20, ow + (e.clientX - ev.clientX) / vs);
    el.h = Math.max(16, oh + (e.clientY - ev.clientY) / vs);
    renderCanvas(state);
  };
  const up = () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    state.dirty = true;
    renderAll(state);
  };
  pushHistory(state);
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
}

function beginRotate(state, ev, id) {
  const el = state.slide.elements.find((e) => e.id === id);
  if (!el) return;
  const vs = state.viewScale || 1;
  const cx = (el.x + el.w / 2) * vs, cy = (el.y + el.h / 2) * vs;
  const move = (e) => {
    const r = state.canvas.getBoundingClientRect();
    const a1 = Math.atan2(e.clientY - r.top - cy, e.clientX - r.left - cx);
    const a0 = Math.atan2(ev.clientY - r.top - cy, ev.clientX - r.left - cx);
    el.rotate = ((el.rotate || 0) + (a1 - a0) * 180 / Math.PI + 360) % 360;
    renderCanvas(state);
  };
  const up = () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    state.dirty = true;
    renderAll(state);
  };
  pushHistory(state);
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
}

function distToPolyline(x, y, pts) {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy || 1;
    let t = ((x - ax) * dx + (y - ay) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const px = ax + t * dx, py = ay + t * dy;
    best = Math.min(best, Math.hypot(x - px, y - py));
  }
  return best;
}

function bindDrawing(state) {
  let active = null, erasing = false;
  const pos = (e) => {
    const r = state.canvas.getBoundingClientRect();
    const vs = state.viewScale || 1;
    return [(e.clientX - r.left) / vs, (e.clientY - r.top) / vs];
  };
  const eraseAt = (e) => {
    const [x, y] = pos(e);
    const before = state.slide.elements.length;
    state.slide.elements = state.slide.elements.filter((el) => {
      if (el.type !== 'path') return true;
      const pts = el.points && el.points.length > 1 ? el.points : null;
      if (!pts) return false;
      return distToPolyline(x, y, pts) > 18;
    });
    if (state.slide.elements.length !== before) {
      state.dirty = true;
      renderCanvas(state);
      renderSlides(state);
    }
  };
  state.canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    if (state.tool === 'erase') { erasing = true; pushHistory(state); eraseAt(e); return; }
    if (state.tool !== 'draw') return;
    const [x, y] = pos(e);
    active = {
      id: uid(), type: 'path', x, y, w: 1, h: 1, rotate: 0, z: maxZ(state) + 1,
      text: '', points: [[x, y]], d: '',
      style: { ...defaultStyle(state, 'path'), stroke: state.inkColor, lineWidth: 4, fill: state.inkColor },
    };
    state.slide.elements.push(active);
    state.selected = active.id;
  });
  state._drawMove = (e) => {
    if (erasing) { eraseAt(e); return; }
    if (!active) return;
    const [x, y] = pos(e);
    const pts = active.points;
    const last = pts[pts.length - 1];
    if (Math.hypot(x - last[0], y - last[1]) > 1.5) pts.push([x, y]);
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const minX = Math.min(...xs), minY = Math.min(...ys);
    active.x = minX; active.y = minY;
    active.w = Math.max(1, Math.max(...xs) - minX);
    active.h = Math.max(1, Math.max(...ys) - minY);
    active.d = pts.map((p, i) => `${i ? 'L' : 'M'}${(p[0] - minX).toFixed(1)} ${(p[1] - minY).toFixed(1)}`).join(' ');
    state.dirty = true;
    renderCanvas(state);
  };
  window.addEventListener('pointermove', state._drawMove);
  state._drawUp = () => {
    if (active) { active = null; renderSlides(state); }
    erasing = false;
  };
  window.addEventListener('pointerup', state._drawUp);
}

// ---------- actions ----------

async function action(state, a) {
  if (a === 'rect') a = 'shape:rect';
  if (a === 'ellipse') a = 'shape:ellipse';
  if (a === 'triangle') a = 'shape:triangle';
  if (a === 'line') a = 'shape:line';

  if (a.startsWith('layout:')) { applyLayout(state, a.slice(7)); return; }
  if (a.startsWith('theme:')) { applyThemePreset(state, a.slice(6)); return; }
  if (a.startsWith('size:')) { setSlideSize(state, a.slice(5)); return; }
  if (a.startsWith('shape:')) {
    const kind = a.slice(6);
    const dims = {
      rect: [300, 160], roundRect: [300, 160], ellipse: [200, 200], triangle: [220, 190],
      diamond: [220, 180], arrowRight: [280, 140], star: [220, 210], pentagon: [220, 200], line: [280, 24],
    }[kind] || [300, 160];
    addElement(state, 'shape', { shape: kind, w: dims[0], h: dims[1], x: 440, y: 240 });
    return;
  }
  if (a.startsWith('font:')) {
    const el = selectedEl(state);
    if (!el) { state.statusEl.textContent = 'Select an element first'; return; }
    const key = a.slice(5);
    formatSelected(state, { [key]: !el.style[key] });
    return;
  }
  if (a.startsWith('align:')) { formatSelected(state, { align: a.slice(6) }); return; }
  if (a.startsWith('trans:')) {
    pushHistory(state);
    state.slide.transition.type = a.slice(6);
    state.dirty = true;
    renderAll(state);
    return;
  }
  if (a.startsWith('transDur:')) {
    pushHistory(state);
    state.slide.transition.duration = Number(a.slice(9)) || 500;
    state.dirty = true;
    renderAll(state);
    return;
  }

  switch (a) {
    case 'new':
      if (await confirmDiscard(state, 'creating a new presentation')) {
        state.doc = normalizeDoc(null);
        state.filePath = null;
        state.selected = null;
        state.editingId = null;
        state.dirty = false;
        resetHistory(state);
        renderAll(state);
      }
      break;
    case 'open': await openProject(state); break;
    case 'save': await saveProject(state); break;
    case 'saveAs': await saveProject(state, true); break;
    case 'export': await exportProject(state); break;
    case 'undo': undo(state); break;
    case 'redo': redo(state); break;
    case 'duplicate': duplicateSelected(state); break;
    case 'delete': {
      const el = selectedEl(state);
      if (!el) { state.statusEl.textContent = 'Select an element first'; break; }
      pushHistory(state);
      state.slide.elements = state.slide.elements.filter((x) => x.id !== el.id);
      state.selected = null;
      state.dirty = true;
      renderAll(state);
      break;
    }
    case 'newSlide': newSlide(state); break;
    case 'duplicateSlide': duplicateSlide(state); break;
    case 'hideSlide':
      pushHistory(state);
      state.slide.hidden = !state.slide.hidden;
      state.dirty = true;
      renderAll(state);
      break;
    case 'text': addElement(state, 'text', { x: 360, y: 300 }); break;
    case 'image': await insertImage(state); break;
    case 'table': addElement(state, 'table', { x: 320, y: 260 }); break;
    case 'toolSelect': state.tool = 'select'; renderRibbon(state); break;
    case 'toolDraw': state.tool = 'draw'; renderRibbon(state); break;
    case 'toolErase': state.tool = 'erase'; renderRibbon(state); break;
    case 'presentStart': present(state, 0); break;
    case 'presentCurrent': present(state, state.doc.activeSlide); break;
    case 'loop': state.loop = !state.loop; renderRibbon(state); break;
    case 'zoomIn': state.scale = Math.min(2.5, +(state.scale + 0.1).toFixed(2)); applyScale(state); break;
    case 'zoomOut': state.scale = Math.max(0.4, +(state.scale - 0.1).toFixed(2)); applyScale(state); break;
    case 'fit': state.scale = 1; applyScale(state); break;
    default: break;
  }
}

function wireRibbon(state) {
  state.panelEl.querySelectorAll('[data-action]').forEach((btn) => {
    btn.addEventListener('click', () => action(state, btn.dataset.action));
  });
  const bindColor = (role, apply) => {
    const input = state.panelEl.querySelector(`[data-role="${role}"]`);
    if (!input) return;
    let before = null;
    input.addEventListener('focus', () => { before = snapshot(state); });
    input.addEventListener('input', () => {
      const el = selectedEl(state);
      const patch = apply(el, input.value, state);
      if (patch) { Object.assign(el.style, patch); state.dirty = true; renderCanvas(state); }
    });
    input.addEventListener('change', () => {
      pushHistorySnapshot(state, before);
      before = null;
      renderAll(state);
    });
  };
  bindColor('fontColor', (el, v) => (el ? { color: v } : null));
  bindColor('fillColor', (el, v) => (el && el.type === 'shape' ? { fill: v } : null));
  bindColor('lineColor', (el, v) => (el ? { stroke: v } : null));

  const bgInput = state.panelEl.querySelector('[data-role="bgColor"]');
  if (bgInput) {
    let before = null;
    bgInput.addEventListener('focus', () => { before = snapshot(state); });
    bgInput.addEventListener('input', () => {
      state.slide.background = bgInput.value;
      state.dirty = true;
      renderCanvas(state);
      renderSlides(state);
    });
    bgInput.addEventListener('change', () => {
      pushHistorySnapshot(state, before);
      before = null;
      state.dirty = true;
      renderAll(state);
    });
  }

  const ink = state.panelEl.querySelector('[data-role="inkColor"]');
  if (ink) ink.addEventListener('input', () => { state.inkColor = ink.value; });

  const family = state.panelEl.querySelector('[data-role="fontFamily"]');
  if (family) family.addEventListener('change', () => formatSelected(state, { fontFamily: family.value }));

  const size = state.panelEl.querySelector('[data-role="fontSize"]');
  if (size) size.addEventListener('change', () => {
    const v = Math.max(8, Math.min(200, Number(size.value) || 24));
    formatSelected(state, { fontSize: v });
  });

  const lw = state.panelEl.querySelector('[data-role="lineWidth"]');
  if (lw) lw.addEventListener('change', () => {
    const v = Math.max(0, Math.min(24, Number(lw.value) || 0));
    formatSelected(state, { lineWidth: v });
  });
}

// ---------- save / open / export ----------

async function saveProject(state, saveAs = false) {
  let path = state.filePath;
  if (saveAs || !path) {
    const picked = await SavePrompt.show({
      defaultName: `${state.doc.name || 'Presentation'}.sledge`,
      defaultPath: [...Users.home(['Documents'])],
      extensions: [{ value: 'sledge', label: 'Sledge Point presentation' }],
      parentApp: APP_ID,
    }).catch(() => null);
    if (!picked) return false;
    path = Array.isArray(picked) ? picked : [...picked.path, picked.fullName];
    const name = path[path.length - 1] || '';
    state.doc.name = name.replace(/\.sledge(point)?$/i, '') || 'Untitled';
  }
  const parent = path.slice(0, -1);
  const name = path[path.length - 1] || '';
  ensureFolder(parent);
  const data = JSON.stringify(state.doc, null, 2);
  const ok = FileSystem.itemExists(path)
    ? FileSystem.writeFile(path, data)
    : FileSystem.createFile(parent, name, data, name.split('.').pop().toLowerCase());
  if (!ok) {
    await Popup.error('Save failed', 'Could not save the presentation file.');
    return false;
  }
  state.filePath = path;
  state.dirty = false;
  state.statusEl.textContent = 'Saved';
  updateTitle(state);
  return true;
}

async function loadDocFromPath(state, path) {
  const text = FileSystem.readTextFile(path);
  if (!text) {
    await Popup.error('Open failed', 'Could not read that file.');
    return false;
  }
  let parsed;
  try { parsed = JSON.parse(text); } catch {
    await Popup.error('Open failed', 'That file is not a Sledge Point presentation.');
    return false;
  }
  if (!parsed || !Array.isArray(parsed.slides)) {
    await Popup.error('Open failed', 'That file is not a Sledge Point presentation.');
    return false;
  }
  state.doc = normalizeDoc(parsed);
  if (!state.doc.name || state.doc.name === 'Untitled') {
    state.doc.name = path[path.length - 1]?.replace(/\.sledge(point)?$/i, '') || 'Untitled';
  }
  state.filePath = path;
  state.selected = null;
  state.editingId = null;
  state.dirty = false;
  resetHistory(state);
  renderAll(state);
  return true;
}

async function openProject(state) {
  if (!await confirmDiscard(state, 'opening another presentation')) return;
  let picked = null;
  try {
    picked = await FilePicker.open({
      title: 'Open presentation', confirmLabel: 'Open',
      extensions: ['sledge', 'sledgepoint', 'json'],
      startPath: Users.home(['Documents']), appId: APP_ID,
    });
  } catch { picked = null; }
  if (!picked || !picked.length) return;
  await loadDocFromPath(state, picked[0]);
}

async function exportProject(state) {
  const fmt = await Popup.pick('Export presentation', 'Choose an export format:', ['HTML', 'SVG (current slide)', 'JSON']);
  if (!fmt) return;
  let content = '', ext = 'html', mime = 'text/html';
  if (fmt === 'HTML') { content = buildHtmlExport(state.doc); ext = 'html'; mime = 'text/html'; }
  else if (fmt.startsWith('SVG')) { content = buildSvgExport(state.doc, state.doc.activeSlide); ext = 'svg'; mime = 'image/svg+xml'; }
  else { content = JSON.stringify(state.doc, null, 2); ext = 'json'; mime = 'application/json'; }
  const picked = await SavePrompt.show({
    defaultName: `${state.doc.name || 'presentation'}.${ext}`,
    defaultPath: [...Users.home(['Documents'])],
    extensions: [{ value: ext, label: ext.toUpperCase() }],
    parentApp: APP_ID,
  }).catch(() => null);
  if (!picked) return;
  const path = Array.isArray(picked) ? picked : [...picked.path, picked.fullName];
  const parent = path.slice(0, -1);
  const name = path[path.length - 1] || '';
  ensureFolder(parent);
  const ok = FileSystem.itemExists(path)
    ? FileSystem.writeFile(path, content)
    : FileSystem.createFile(parent, name, content, ext);
  if (!ok) await Popup.error('Export failed', 'Could not write the exported file.');
}

// ---------- presenter ----------

function present(state, startIndex = 0) {
  const list = state.doc.slides.map((_, i) => i).filter((i) => !state.doc.slides[i].hidden);
  const seq = list.length ? list : state.doc.slides.map((_, i) => i);
  if (!seq.length) return;
  let pos = seq.indexOf(startIndex);
  if (pos < 0) {
    pos = seq.findIndex((i) => i >= startIndex);
    if (pos < 0) pos = 0;
  }
  const rootEl = document.createElement('div');
  rootEl.className = 'sp-present-root';

  function slideWrap(index) {
    const slide = state.doc.slides[index];
    const wrap = document.createElement('div');
    wrap.className = 'sp-present-slide';
    wrap.style.background = slide.background;
    const stage = document.createElement('div');
    stage.style.position = 'absolute';
    stage.style.left = '0';
    stage.style.top = '0';
    stage.style.width = `${state.doc.size.width}px`;
    stage.style.height = `${state.doc.size.height}px`;
    stage.style.transformOrigin = '0 0';
    stage.innerHTML = [...slide.elements].sort((a, b) => (a.z || 0) - (b.z || 0)).map((e) => elementHTML(e, state.doc)).join('');
    wrap.appendChild(stage);
    requestAnimationFrame(() => {
      const sc = Math.min(wrap.clientWidth / state.doc.size.width, wrap.clientHeight / state.doc.size.height) || 1;
      stage.style.transform = `scale(${sc})`;
      stage.style.left = `${(wrap.clientWidth - state.doc.size.width * sc) / 2}px`;
      stage.style.top = `${(wrap.clientHeight - state.doc.size.height * sc) / 2}px`;
    });
    return wrap;
  }

  let current = null;
  function show() {
    if (current) current.remove();
    current = slideWrap(seq[pos]);
    rootEl.insertBefore(current, rootEl.firstChild);
    const type = state.doc.slides[seq[pos]].transition.type;
    const dur = state.doc.slides[seq[pos]].transition.duration || 500;
    if (type === 'fade') current.animate([{ opacity: 0 }, { opacity: 1 }], { duration: dur });
    else if (type === 'zoom') current.animate([{ transform: 'scale(0.92)', opacity: 0.4 }, { transform: 'scale(1)', opacity: 1 }], { duration: dur, easing: 'ease-out' });
    else if (type === 'slide') current.animate([{ transform: 'translateX(60px)', opacity: 0.3 }, { transform: 'translateX(0)', opacity: 1 }], { duration: dur, easing: 'ease-out' });
    const hint = rootEl.querySelector('.sp-present-hint');
    if (hint) hint.textContent = `${pos + 1} / ${seq.length} — Click / → next • ← previous • Esc exit`;
  }

  function cleanup() {
    document.removeEventListener('keydown', onKey, true);
    rootEl.removeEventListener('click', onClick);
    rootEl.remove();
    try {
      const p = document.fullscreenElement?.exit?.();
      if (p && p.catch) p.catch(() => {});
    } catch { /* fullscreen exit failed; the overlay is already gone */ }
  }
  function next() {
    if (pos < seq.length - 1) { pos += 1; show(); }
    else if (state.loop) { pos = 0; show(); }
    else cleanup();
  }
  function prev() { if (pos > 0) { pos -= 1; show(); } }
  function onClick() { next(); }
  function onKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); cleanup(); }
    else if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); next(); }
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); e.stopPropagation(); prev(); }
  }

  const hint = document.createElement('div');
  hint.className = 'sp-present-hint';
  rootEl.appendChild(hint);
  document.body.appendChild(rootEl);
  rootEl.addEventListener('click', onClick);
  document.addEventListener('keydown', onKey, true);
  show();
  try {
    const p = rootEl.requestFullscreen?.();
    if (p && p.catch) p.catch(() => {});
  } catch { /* fullscreen unavailable; presenter still works windowed */ }
}

// ---------- launch ----------

function launch(preloadedDoc) {
  const doc = preloadedDoc ? normalizeDoc(preloadedDoc) : normalizeDoc(null);
  const win = WindowManager.createWindow(APP_ID, 'Sledge Point', ico.present, '', { width: 1180, height: 760, minWidth: 820, minHeight: 560 });
  const state = {
    win, root: null, canvas: null, slidesEl: null, panelEl: null, statusEl: null, zoomEl: null, notesEl: null,
    tab: 'Home', doc, slide: doc.slides[0], selected: null, editingId: null,
    tool: 'select', inkColor: '#e81123', scale: 1, fitScale: 1, viewScale: 1,
    dirty: false, filePath: null, loop: false,
    undoStack: [], redoStack: [], _nudgeAt: 0, _editBefore: null, _drawUp: null, _ro: null,
  };

  const content = getContent(state);
  win.element.querySelector('.window-body').appendChild(content);
  renderAll(state);

  // tabs
  state.root.querySelectorAll('.sp-tab').forEach((t) => {
    t.addEventListener('click', () => { state.tab = t.dataset.tab; renderRibbon(state); });
  });

  // slide thumbnails: click select, right-click menu
  state.slidesEl.addEventListener('click', (e) => {
    const th = e.target.closest('[data-slide-index]');
    if (!th) return;
    state.doc.activeSlide = Number(th.dataset.slideIndex);
    state.selected = null;
    state.editingId = null;
    renderAll(state);
  });
  state.slidesEl.addEventListener('contextmenu', (e) => {
    const th = e.target.closest('[data-slide-index]');
    if (!th) return;
    e.preventDefault();
    const idx = Number(th.dataset.slideIndex);
    const slide = state.doc.slides[idx];
    ContextMenu.show(e.clientX, e.clientY, [
      { label: 'New Slide', icon: ico.plus, action: () => newSlide(state) },
      { label: 'Duplicate Slide', icon: ico.copy, action: () => duplicateSlide(state, idx) },
      { label: slide.hidden ? 'Show Slide' : 'Hide Slide', icon: slide.hidden ? ico.eye : ico.eyeOff, action: () => {
        pushHistory(state);
        slide.hidden = !slide.hidden;
        state.dirty = true;
        renderAll(state);
      } },
      { label: 'Move Up', icon: ico.text, action: () => moveSlide(state, idx, -1) },
      { label: 'Move Down', icon: ico.text, action: () => moveSlide(state, idx, 1) },
      { label: 'Delete Slide', icon: ico.trash, action: () => deleteSlide(state, idx) },
    ]);
  });

  // canvas: element pointerdown (delegated so it survives re-renders)
  state.canvas.addEventListener('pointerdown', (e) => {
    const handle = e.target.closest('[data-handle]');
    const hostEl = e.target.closest('.sp-el');
    // don't steal focus from an in-progress text/table edit
    if (hostEl && state.editingId === hostEl.dataset.id) return;
    if (!handle && e.target.closest?.('td[contenteditable="true"]')) return;
    state.canvas.focus({ preventScroll: true });
    if (handle && hostEl) {
      const id = hostEl.dataset.id;
      if (handle.dataset.handle === 'se') beginResize(state, e, id);
      else beginRotate(state, e, id);
      return;
    }
    if (hostEl) {
      if (state.tool === 'draw' || state.tool === 'erase') return;
      if (e.target.closest('td[contenteditable="true"]')) return;
      const id = hostEl.dataset.id;
      if (state.editingId === id) return;
      if (e.button !== 0) return;
      state.selected = id;
      renderCanvas(state);
      renderRibbon(state);
      beginDrag(state, e, id);
      return;
    }
    if (state.tool === 'select') {
      state.selected = null;
      state.editingId = null;
      renderCanvas(state);
      renderRibbon(state);
    }
  });

  // double-click to edit text / shape text
  state.canvas.addEventListener('dblclick', (e) => {
    const host = e.target.closest('.sp-text, .sp-shape');
    if (!host) return;
    const id = host.dataset.id;
    const el = state.slide.elements.find((x) => x.id === id);
    if (!el) return;
    if (el.type === 'table') return;
    state._editBefore = snapshot(state);
    state.editingId = id;
    state.selected = id;
    const target = el.type === 'shape' ? host.querySelector('.sp-shape-text') : host;
    if (target) {
      target.contentEditable = 'true';
      target.focus();
      const range = document.createRange();
      range.selectNodeContents(target);
      range.collapse(false);
      const selw = window.getSelection();
      selw.removeAllRanges();
      selw.addRange(range);
    }
    renderRibbon(state);
  });

  // text edits: input sync + focusout history (delegated)
  state.canvas.addEventListener('input', (e) => {
    const t = e.target;
    const holder = t.closest?.('[data-id]');
    if (!holder) return;
    const el = state.slide.elements.find((x) => x.id === holder.dataset.id);
    if (!el) return;
    if (t.matches?.('td[contenteditable="true"]') && el.type === 'table') {
      el.cells[Number(t.dataset.cell)] = t.innerText;
    } else if (t.classList.contains('sp-text') || t.classList.contains('sp-shape-text')) {
      el.text = t.innerText;
    } else {
      return;
    }
    state.dirty = true;
    state.statusEl.textContent = 'Unsaved changes';
    updateTitle(state);
  });
  state.canvas.addEventListener('focusout', (e) => {
    const t = e.target;
    if (!t.classList || t.contentEditable !== 'true') return;
    if (!(t.classList.contains('sp-text') || t.classList.contains('sp-shape-text'))) return;
    t.contentEditable = 'false';
    state.editingId = null;
    pushHistorySnapshot(state, state._editBefore);
    state._editBefore = null;
    renderSlides(state);
  });

  // element context menu
  state.canvas.addEventListener('contextmenu', (e) => {
    const hostEl = e.target.closest('.sp-el');
    if (!hostEl) return;
    e.preventDefault();
    const id = hostEl.dataset.id;
    const el = state.slide.elements.find((x) => x.id === id);
    if (!el) return;
    state.selected = id;
    renderCanvas(state);
    renderRibbon(state);
    ContextMenu.show(e.clientX, e.clientY, [
      ...(el.type === 'text' || el.type === 'shape'
        ? [{ label: 'Edit Text', icon: ico.text, action: () => {
            state._editBefore = snapshot(state);
            state.editingId = id;
            renderCanvas(state);
            const target = el.type === 'shape'
              ? state.canvas.querySelector('.sp-shape-text')
              : state.canvas.querySelector('.sp-text');
            if (target) { target.contentEditable = 'true'; target.focus(); }
            renderRibbon(state);
          } }]
        : []),
      { label: 'Duplicate', icon: ico.copy, action: () => duplicateSelected(state) },
      { label: 'Bring to Front', icon: ico.plus, action: () => {
        pushHistory(state);
        el.z = maxZ(state) + 1;
        state.dirty = true;
        renderAll(state);
      } },
      { label: 'Send to Back', icon: ico.text, action: () => {
        pushHistory(state);
        el.z = state.slide.elements.reduce((m, x) => Math.min(m, x.z || 0), el.z || 0) - 1;
        state.dirty = true;
        renderAll(state);
      } },
      { label: 'Delete', icon: ico.trash, action: () => {
        pushHistory(state);
        state.slide.elements = state.slide.elements.filter((x) => x.id !== el.id);
        state.selected = null;
        state.dirty = true;
        renderAll(state);
      } },
    ]);
  });

  // speaker notes
  state.notesEl.addEventListener('input', () => {
    state.slide.notes = state.notesEl.value;
    state.dirty = true;
    state.statusEl.textContent = 'Unsaved changes';
    updateTitle(state);
  });

  // keyboard shortcuts (on the app root element)
  state.root.addEventListener('keydown', (e) => {
    const mod = e.ctrlKey || e.metaKey;
    const k = e.key.toLowerCase();
    if (mod && k === 's') { e.preventDefault(); saveProject(state); return; }
    if (e.key === 'Escape' && state.editingId) {
      state.editingId = null;
      renderCanvas(state);
      return;
    }
    const inField = e.target.closest?.('input, textarea, select, [contenteditable="true"]');
    if (inField) return;
    if (mod && k === 'z') { e.preventDefault(); if (e.shiftKey) redo(state); else undo(state); return; }
    if (mod && k === 'y') { e.preventDefault(); redo(state); return; }
    if (mod && k === 'd') { e.preventDefault(); duplicateSelected(state); return; }
    if (state.editingId) return;
    const el = selectedEl(state);
    if (e.key === 'Escape') {
      state.selected = null;
      renderCanvas(state);
      renderRibbon(state);
      return;
    }
    if (!el) return;
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      pushHistory(state);
      state.slide.elements = state.slide.elements.filter((x) => x.id !== el.id);
      state.selected = null;
      state.dirty = true;
      renderAll(state);
    } else if (e.key.startsWith('Arrow')) {
      e.preventDefault();
      const now = Date.now();
      if (!state._nudgeAt || now - state._nudgeAt > 600) pushHistory(state);
      state._nudgeAt = now;
      const step = e.shiftKey ? 10 : 1;
      if (e.key === 'ArrowLeft') el.x -= step;
      else if (e.key === 'ArrowRight') el.x += step;
      else if (e.key === 'ArrowUp') el.y -= step;
      else if (e.key === 'ArrowDown') el.y += step;
      state.dirty = true;
      renderCanvas(state);
    }
  });

  bindDrawing(state);

  // keep the stage fitted to the canvas area
  const wrap = state.canvas.parentElement;
  if (wrap && typeof ResizeObserver !== 'undefined') {
    state._ro = new ResizeObserver(() => applyScale(state));
    state._ro.observe(wrap);
  }
  requestAnimationFrame(() => applyScale(state));

  // unsaved-changes guard + cleanup on close
  WindowManager.addWindowCloseHook(win.id, () => confirmDiscard(state, 'closing'));
  const onClosed = (e) => {
    if (e.detail && e.detail.id !== win.id) return;
    if (state._ro) state._ro.disconnect();
    if (state._drawUp) window.removeEventListener('pointerup', state._drawUp);
    if (state._drawMove) window.removeEventListener('pointermove', state._drawMove);
    window.removeEventListener('window-closed', onClosed);
  };
  window.addEventListener('window-closed', onClosed);

  return state;
}

async function open(path, content) {
  const state = launch();
  if (Array.isArray(path) && path.length) {
    await loadDocFromPath(state, path);
    return state;
  }
  if (typeof content === 'string' && content.trim()) {
    try {
      const parsed = JSON.parse(content);
      if (parsed && Array.isArray(parsed.slides)) {
        state.doc = normalizeDoc(parsed);
        state.dirty = false;
        resetHistory(state);
        renderAll(state);
      }
    } catch { /* not a presentation; keep the blank deck */ }
  }
  return state;
}

export default { launch, open };
