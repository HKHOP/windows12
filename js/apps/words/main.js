import WindowManager from '../../modules/windowManager.js';
import AppIcons from '../../modules/appIcons.js';
import Popup from '../../modules/popup.js';
import FileSystem from '../../modules/fileSystem.js';
import FilePicker from '../../modules/filePicker.js';
import ContextMenu from '../../modules/contextMenu.js';
import SystemConfig from '../../modules/systemConfig.js';
import UserActivity from '../../modules/userActivity.js';
import SavePrompt from '../../modules/saveprompt.js';
import Users from '../../modules/users.js';
import { makeDocx, readDocx } from './docx.js';
import { markdownToHtml, htmlToMarkdown, plainText } from './markdown.js';

const APP_ID = 'words';
const DOCS = () => Users.home(['Documents']);
const APPDATA = () => Users.appData(APP_ID);
const icon = AppIcons.get(APP_ID) || `<svg viewBox='0 0 24 24' fill='none'><rect x='3' y='2' width='18' height='20' rx='2' fill='#2b579a'/><path d='M7 7h10M7 11h10M7 15h7' stroke='white' stroke-width='1.6' stroke-linecap='round'/></svg>`;

const PAGE_SIZES = {
  letter: { w: 816, h: 1056, label: 'Letter (8.5 × 11 in)' },
  a4: { w: 794, h: 1123, label: 'A4 (8.27 × 11.69 in)' },
  legal: { w: 816, h: 1344, label: 'Legal (8.5 × 14 in)' },
};
const PAGE_COLORS = {
  White: '#ffffff',
  Cream: '#fffdf3',
  Mist: '#f4f7fa',
  Rose: '#fff6f7',
};
const FONTS = ['Aptos', 'Calibri', 'Arial', 'Georgia', 'Times New Roman', 'Cambria', 'Verdana', 'Courier New'];
const FONT_SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 72];

const state = {
  title: 'Untitled document',
  path: null,
  format: 'docx',
  dirty: false,
  zoom: 100,
  theme: 'light',
  readonly: false,
  page: { size: 'letter', orientation: 'portrait', width: 816, height: 1056, marginT: 96, marginR: 96, marginB: 96, marginL: 96, color: '#ffffff' },
  settings: { zoom: 100, ruler: true, view: 'print', spellcheck: true, autosave: true, recent: [] },
  lastSaved: null,
};

let autosaveTimer = 0;
let statusTimer = 0;
let findState = { matches: [], index: -1, query: '' };

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function clamp(value, min, max) { return Math.min(max, Math.max(min, value)); }

function b64encode(text) {
  const bytes = new TextEncoder().encode(String(text));
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

function b64decode(value) {
  const binary = atob(String(value || ''));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

function ensureFolder(path) {
  for (let i = 2; i <= path.length; i++) {
    const part = path.slice(0, i);
    if (!FileSystem.itemExists(part)) FileSystem.createFolder(part.slice(0, -1), part[part.length - 1]);
  }
  return FileSystem.isFolder(path);
}

function appFile(name) { return [...APPDATA(), name]; }

function appDataReady() {
  return ensureFolder(APPDATA());
}

function readJSON(path, fallback = null) {
  const raw = FileSystem.readFile(path);
  if (raw === null) return fallback;
  try { return JSON.parse(raw); } catch (_) { return fallback; }
}

function writeJSON(path, value) {
  const dir = path.slice(0, -1);
  if (!ensureFolder(dir)) return false;
  const name = path[path.length - 1];
  if (FileSystem.itemExists(path)) return FileSystem.writeFile(path, JSON.stringify(value));
  return FileSystem.createFile(dir, name, JSON.stringify(value), 'json');
}

function getTheme() { return SystemConfig.get('darkMode') ? 'dark' : 'light'; }

function applyTheme(win) {
  const root = win.element.querySelector('.words-root');
  if (!root) return;
  state.theme = getTheme();
  root.dataset.theme = state.theme;
}

function updateTitle(win) {
  const input = win.element.querySelector('.words-title-input');
  if (input && document.activeElement !== input) input.value = state.title;
  WindowManager.setTitle(win.id, `${state.title}${state.dirty ? ' *' : ''} - Words`);
  const saved = win.element.querySelector('.words-save-state');
  if (saved) saved.textContent = state.dirty ? 'Unsaved changes' : state.path ? 'Saved to this PC' : 'Not saved';
  win.element.querySelector('.words-save-dot')?.classList.toggle('dirty', state.dirty);
}

function setDirty(win, value = true) {
  state.dirty = value;
  updateTitle(win);
  if (value) scheduleDraft(win);
}

function setStatus(win, message) {
  const el = win.element.querySelector('.words-save-state');
  if (el) el.textContent = message;
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => updateTitle(win), 2600);
}

function pageDims() {
  return { w: state.page.width || 816, h: state.page.height || 1056 };
}

function pageSizeLabel() {
  if (state.page.size === 'custom') return `${Math.round(state.page.width / 96 * 100) / 100} × ${Math.round(state.page.height / 96 * 100) / 100} in`;
  return PAGE_SIZES[state.page.size]?.label || 'Letter';
}

function applyPage(win) {
  const root = win.element.querySelector('.words-root');
  const paper = win.element.querySelector('.words-paper');
  const editor = win.element.querySelector('.words-editor');
  if (!root || !paper || !editor) return;
  const { w, h } = pageDims();
  const p = state.page;
  root.style.setProperty('--page-w', `${w}px`);
  root.style.setProperty('--page-h', `${h}px`);
  root.style.setProperty('--margin-t', `${p.marginT}px`);
  root.style.setProperty('--margin-r', `${p.marginR}px`);
  root.style.setProperty('--margin-b', `${p.marginB}px`);
  root.style.setProperty('--margin-l', `${p.marginL}px`);
  root.style.setProperty('--paper', p.color || '#ffffff');
  paper.style.width = `${w}px`;
  paper.style.minHeight = `${h}px`;
  editor.style.minHeight = `${h}px`;
  editor.style.padding = `${p.marginT}px ${p.marginR}px ${p.marginB}px ${p.marginL}px`;
  root.dataset.view = state.settings.view;
  editor.dataset.columns = String(clamp(Number(state.page.columns) || 1, 1, 3));
  root.querySelectorAll('[data-columns]').forEach(sel => { sel.value = editor.dataset.columns; });
  renderRuler(win);
  updateStats(win);
}

function setZoom(win, value) {
  state.zoom = clamp(Math.round(Number(value) || 100), 50, 200);
  state.settings.zoom = state.zoom;
  const sheet = win.element.querySelector('.words-sheet');
  const label = win.element.querySelector('.words-zoom-label');
  const slider = win.element.querySelector('.words-zoom-slider');
  if (sheet) sheet.style.zoom = String(state.zoom / 100);
  if (label) label.textContent = `${state.zoom}%`;
  if (slider) slider.value = String(state.zoom);
}

function renderRuler(win) {
  const ruler = win.element.querySelector('.words-ruler');
  if (!ruler) return;
  const { w } = pageDims();
  const left = state.page.marginL;
  const right = state.page.marginR;
  const labels = [];
  const inches = Math.floor(w / 96);
  for (let i = 0; i <= inches; i++) labels.push(`<span style='left:${(i * 96 / w) * 100}%'>${i || ''}</span>`);
  ruler.innerHTML = `<div class='words-ruler-marks'>${labels.join('')}</div><i class='words-margin-shade words-margin-shade-left' style='width:${left / w * 100}%'></i><i class='words-margin-shade words-margin-shade-right' style='width:${right / w * 100}%'></i><i class='words-margin-handle words-margin-handle-left' data-margin='left' style='left:${left / w * 100}%'></i><i class='words-margin-handle words-margin-handle-right' data-margin='right' style='right:${right / w * 100}%'></i>`;
  ruler.hidden = !state.settings.ruler || state.settings.view === 'web';
}

function updateFields(win) {
  const editor = editorOf(win);
  if (!editor) return;
  const pages = Math.max(1, state.stats?.pages || 1);
  const usable = Math.max(120, (state.page.height || 1056) - state.page.marginT - state.page.marginB);
  win.element.querySelectorAll('.words-field').forEach(field => {
    const kind = field.dataset.field;
    if (kind === 'numpages') { field.textContent = String(pages); return; }
    if (kind === 'date') {
      field.textContent = new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
      return;
    }
    const hf = field.closest('.words-hf');
    if (hf) { field.textContent = hf.dataset.hf === 'footer' ? String(pages) : '1'; return; }
    const editorRect = editor.getBoundingClientRect();
    const fieldRect = field.getBoundingClientRect();
    const scale = editorRect.height && editor.offsetHeight ? editorRect.height / editor.offsetHeight : 1;
    const top = scale ? (fieldRect.top - editorRect.top) / scale : 0;
    field.textContent = String(clamp(1 + Math.floor(Math.max(0, top - state.page.marginT) / usable), 1, pages));
  });
}

function updateToolbarState(win) {
  const root = win.element.querySelector('.words-root');
  if (!root) return;
  const active = (cmd, value) => {
    try { return document.queryCommandState(cmd); } catch (_) { return false; }
  };
  const map = { bold: 'bold', italic: 'italic', underline: 'underline', strike: 'strikeThrough', subscript: 'subscript', superscript: 'superscript', justifyLeft: 'justifyLeft', justifyCenter: 'justifyCenter', justifyRight: 'justifyRight', justifyFull: 'justifyJustify', bullets: 'insertUnorderedList', numbers: 'insertOrderedList' };
  for (const [action, cmd] of Object.entries(map)) root.querySelectorAll(`[data-action='${action}']`).forEach(btn => btn.classList.toggle('active', !!active(cmd)));
  const block = root.querySelector('[data-format="block"]');
  if (block) {
    let tag = 'P';
    try {
      const sel = window.getSelection();
      let node = sel?.anchorNode;
      while (node && node !== root.querySelector('.words-editor')) {
        if (node.nodeType === 1 && /^(H1|H2|H3|H4|BLOCKQUOTE|P)$/.test(node.tagName)) { tag = node.tagName; break; }
        node = node.parentNode;
      }
    } catch (_) { /* ignore */ }
    block.value = tag;
  }
  const editable = !state.readonly;
  root.querySelectorAll('[data-action="bold"],[data-action="italic"],[data-action="underline"],[data-action="strike"],[data-action="subscript"],[data-action="superscript"],[data-action="growfont"],[data-action="shrinkfont"],[data-action="changecase"],[data-action="bullets"],[data-action="numbers"]').forEach(btn => { btn.disabled = !editable; });
}

function updateStats(win) {
  const editor = win.element.querySelector('.words-editor');
  if (!editor) return;
  const text = (editor.innerText || '').replace(/\u00a0/g, ' ').trim();
  const words = text ? text.split(/\s+/).filter(Boolean).length : 0;
  const chars = text.replace(/\s/g, '').length;
  const paragraphs = Math.max(0, editor.querySelectorAll('p,h1,h2,h3,h4,blockquote,li').length);
  const breaks = editor.querySelectorAll('.words-page-break').length;
  const { h } = pageDims();
  const usable = Math.max(120, h - state.page.marginT - state.page.marginB);
  const contentHeight = Math.max(0, editor.scrollHeight - state.page.marginT - state.page.marginB);
  const pages = Math.max(1, Math.ceil((contentHeight + 1) / usable) + breaks);
  const pageEl = win.element.querySelector('.words-page-count');
  const wordsEl = win.element.querySelector('.words-word-count');
  const charsEl = win.element.querySelector('.words-char-count');
  if (pageEl) pageEl.textContent = `Page 1 of ${pages}`;
  if (wordsEl) wordsEl.textContent = `${words} ${words === 1 ? 'word' : 'words'}`;
  if (charsEl) charsEl.textContent = `${chars} characters`;
  state.stats = { words, chars, paragraphs, pages };
  updateFields(win);
}

function scheduleDraft(win) {
  if (!state.settings.autosave) return;
  clearTimeout(autosaveTimer);
  autosaveTimer = setTimeout(() => saveDraft(win), 1200);
}

function collectObjects(win) {
  return [...win.element.querySelectorAll('.words-object')].map(el => ({
    id: el.dataset.objectId,
    type: el.dataset.objectType,
    shape: el.dataset.shape || null,
    src: el.dataset.src || null,
    alt: el.dataset.alt || '',
    left: parseFloat(el.style.left) || 0,
    top: parseFloat(el.style.top) || 0,
    width: parseFloat(el.style.width) || 180,
    height: parseFloat(el.style.height) || 120,
    rotation: parseFloat(el.dataset.rotation) || 0,
    zIndex: parseInt(el.style.zIndex || '2', 10) || 2,
  }));
}

function pageMeta() {
  return { ...state.page, size: state.page.size, orientation: state.page.orientation };
}

function collectHf(win) {
  const out = { headerOn: false, footerOn: false, headerHtml: '', footerHtml: '' };
  win.element.querySelectorAll('.words-hf').forEach(el => {
    const kind = el.dataset.hf;
    if (kind !== 'header' && kind !== 'footer') return;
    out[`${kind}On`] = !el.hidden;
    out[`${kind}Html`] = el.innerHTML;
  });
  return out;
}

function applyHf(win, hf) {
  if (!hf) return;
  win.element.querySelectorAll('.words-hf').forEach(el => {
    const kind = el.dataset.hf;
    if (kind !== 'header' && kind !== 'footer') return;
    el.hidden = !hf[`${kind}On`];
    el.innerHTML = sanitizeHtml(hf[`${kind}Html`] || '');
    el.setAttribute('contenteditable', state.readonly ? 'false' : 'true');
  });
  updateFields(win);
}

function hfHtml(win, kind) {
  const el = win.element.querySelector(`.words-hf[data-hf='${kind}']`);
  return el && !el.hidden ? el.innerHTML : '';
}

function docMeta(win) {
  return {
    version: 3,
    page: pageMeta(),
    objects: collectObjects(win),
    hf: collectHf(win),
    format: state.format,
    savedAt: new Date().toISOString(),
  };
}

function encodeMeta(data) {
  try { return b64encode(JSON.stringify(data)); } catch (_) { return ''; }
}

function extractMeta(raw) {
  const metaMatch = String(raw || '').match(/<!--WORDS-META:([A-Za-z0-9+/=]+)-->/);
  if (metaMatch) {
    try { return JSON.parse(b64decode(metaMatch[1])); } catch (_) { return {}; }
  }
  const old = String(raw || '').match(/<!--WORDS-OBJECTS:([A-Za-z0-9+/=]+)-->/);
  if (old) {
    try { return { objects: JSON.parse(b64decode(old[1])) }; } catch (_) { return {}; }
  }
  return {};
}

function stripMeta(raw) {
  return String(raw || '').replace(/<!--WORDS-META:[A-Za-z0-9+/=]+-->/, '').replace(/<!--WORDS-OBJECTS:[A-Za-z0-9+/=]+-->/, '');
}

function documentShell(title, body, meta = '') {
  return `<!doctype html><html><head><meta charset='utf-8'><meta name='viewport' content='width=device-width, initial-scale=1'><title>${esc(title)}</title><style>body{margin:0;background:#fff;color:#1f1f1f;font-family:Aptos,Calibri,'Segoe UI',sans-serif}.page{max-width:816px;min-height:1056px;margin:0 auto;padding:96px;box-sizing:border-box;font-size:15px;line-height:1.5}h1{color:#2b579a;font-size:30px}h2{color:#2b579a;font-size:24px}h3{color:#2b579a;font-size:19px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #bfbfbf;padding:6px 8px}th{background:#dce6f1}blockquote{border-left:4px solid #2b579a;background:#f4f7fb;margin:12px 0;padding:8px 12px}.words-page-break{border-top:2px dashed #a6a6a6;height:0;margin:22px 0}.words-textbox{border:1.5px solid #2b579a;background:#f4f7fb;border-radius:4px;padding:10px 12px;margin:0 0 8pt}.words-field{background:#e7e6e6;border-radius:2px;padding:0 3px}</style></head><body><div class='page'>${body}</div>${meta ? `<!--WORDS-META:${meta}-->` : ''}</body></html>`;
}

function parsePayload(raw) {
  const text = stripMeta(raw);
  const meta = extractMeta(raw);
  let html = text;
  if (/<!doctype html/i.test(text) || /<html[\s>]/i.test(text)) {
    try {
      const doc = new DOMParser().parseFromString(text, 'text/html');
      html = doc.querySelector('.page')?.innerHTML || doc.body?.innerHTML || '';
    } catch (_) { html = ''; }
  }
  return { html: sanitizeHtml(html), meta };
}

const ALLOWED_TAGS = new Set(['P','DIV','SPAN','BR','B','STRONG','I','EM','U','S','STRIKE','DEL','SUP','SUB','H1','H2','H3','H4','H5','H6','BLOCKQUOTE','UL','OL','LI','A','IMG','TABLE','THEAD','TBODY','TFOOT','TR','TH','TD','HR','PRE','CODE','FONT','MARK','NAV']);
const BLOCKED_TAGS = new Set(['SCRIPT','STYLE','IFRAME','OBJECT','EMBED','LINK','META','FORM','INPUT','BUTTON','TEXTAREA','SELECT','SVG','VIDEO','AUDIO','CANVAS','TEMPLATE']);
const STYLE_KEYS = new Set(['color','background-color','font-family','font-size','font-weight','font-style','text-decoration','text-decoration-line','text-align','line-height','margin-left','margin-top','margin-bottom','padding-left','padding','border','border-left','border-radius','width','height','vertical-align','column-count','column-gap']);

function safeUrl(value, image = false) {
  const url = String(value || '').trim();
  if (!url) return '';
  if (/^(https?:|mailto:|tel:|#)/i.test(url)) return url;
  if (image && /^data:image\/(png|jpe?g|gif|webp|bmp);base64,/i.test(url)) return url;
  if (image && /^blob:/i.test(url)) return url;
  return '';
}

function cleanStyle(value) {
  const out = [];
  for (const part of String(value || '').split(';')) {
    const colon = part.indexOf(':');
    if (colon < 1) continue;
    const key = part.slice(0, colon).trim().toLowerCase();
    const val = part.slice(colon + 1).trim();
    if (!STYLE_KEYS.has(key) || !val || /url\s*\(|expression\s*\(|javascript:/i.test(val)) continue;
    out.push(`${key}:${val}`);
  }
  return out.join(';');
}

function sanitizeHtml(raw) {
  const doc = new DOMParser().parseFromString(`<body>${raw || ''}</body>`, 'text/html');
  const body = doc.body;
  const walk = parent => {
    for (const node of [...parent.childNodes]) {
      if (node.nodeType === 8) { node.remove(); continue; }
      if (node.nodeType !== 1) continue;
      const tag = node.tagName.toUpperCase();
      if (BLOCKED_TAGS.has(tag)) { node.remove(); continue; }
      if (!ALLOWED_TAGS.has(tag)) {
        walk(node);
        while (node.firstChild) parent.insertBefore(node.firstChild, node);
        node.remove();
        continue;
      }
      for (const attr of [...node.attributes]) {
        const name = attr.name.toLowerCase();
        if (name === 'style') node.setAttribute('style', cleanStyle(attr.value));
        else if (name === 'color' && tag === 'FONT') continue;
        else if (name === 'face' && tag === 'FONT') continue;
        else if (name === 'size' && tag === 'FONT') continue;
        else if (name === 'class') {
          const classes = attr.value.split(/\s+/).filter(c => /^words-/.test(c));
          if (classes.length) node.setAttribute('class', classes.join(' ')); else node.removeAttribute('class');
        } else if (name === 'id') { if (!/^toc-/.test(attr.value)) node.removeAttribute('id'); }
        else if (name === 'href') { const safe = safeUrl(attr.value); if (safe) node.setAttribute('href', safe); else node.removeAttribute('href'); }
        else if (name === 'contenteditable' && node.classList.contains('words-page-break')) continue;
        else if (name === 'data-field' && tag === 'SPAN' && node.classList.contains('words-field')) continue;
        else if (name === 'src' && tag === 'IMG') { const safe = safeUrl(attr.value, true); if (safe) node.setAttribute('src', safe); else node.remove(); }
        else if (['alt','title','colspan','rowspan','width','height','target','rel'].includes(name)) continue;
        else node.removeAttribute(name);
      }
      if (tag === 'A') { node.setAttribute('rel', 'noopener'); node.setAttribute('target', '_blank'); }
      if (tag === 'SPAN' && node.classList.contains('words-field')) node.setAttribute('contenteditable', 'false');
      if (tag === 'FONT') {
        const style = [];
        if (node.getAttribute('color')) style.push(`color:${node.getAttribute('color')}`);
        if (node.getAttribute('face')) style.push(`font-family:${node.getAttribute('face')}`);
        if (node.getAttribute('size')) style.push(`font-size:${Number(node.getAttribute('size')) + 8}px`);
        if (node.getAttribute('style')) style.push(node.getAttribute('style'));
        node.setAttribute('style', cleanStyle(style.join(';')));
      }
      walk(node);
    }
  };
  walk(body);
  return body.innerHTML;
}

async function loadSettings() {
  const raw = await FileSystem.readTextFile(appFile('settings.json'));
  if (!raw) return;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      const pages = parsed.page || {};
      state.settings = { ...state.settings, ...parsed.settings, recent: Array.isArray(parsed.recent) ? parsed.recent.slice(0, 13) : [] };
      state.page = { ...state.page, ...pages };
      const base = PAGE_SIZES[state.page.size] || PAGE_SIZES.letter;
      if (!Number(state.page.width) || !Number(state.page.height)) {
        state.page.width = state.page.orientation === 'landscape' ? base.h : base.w;
        state.page.height = state.page.orientation === 'landscape' ? base.w : base.h;
      }
      for (const key of ['marginT', 'marginR', 'marginB', 'marginL']) state.page[key] = clamp(Number(state.page[key]) || 96, 24, 360);
      if (!/^#[0-9a-f]{6}$/i.test(String(state.page.color))) state.page.color = '#ffffff';
      state.settings.zoom = clamp(Number(state.settings.zoom) || 100, 50, 200);
      state.settings.view = state.settings.view === 'web' ? 'web' : 'print';
      state.settings.recent = (Array.isArray(state.settings.recent) ? state.settings.recent : []).filter(item => item && Array.isArray(item.path) && item.path.length);
      state.zoom = state.settings.zoom;
    }
  } catch (_) { /* defaults */ }
}

function persistSettings() {
  if (!appDataReady()) return;
  writeJSON(appFile('settings.json'), {
    version: 2,
    settings: { ...state.settings, zoom: state.zoom },
    page: pageMeta(),
    recent: state.settings.recent,
  });
}

function recordRecent(win) {
  if (!state.path) return;
  const entry = { path: state.path.slice(), title: state.title, format: state.format, at: Date.now() };
  const recent = (state.settings.recent || []).filter(item => Array.isArray(item.path) && item.path.join('/') !== state.path.join('/'));
  recent.unshift(entry);
  state.settings.recent = recent.slice(0, 10);
  persistSettings();
}

function writeDraft(win) {
  if (!state.settings.autosave || !appDataReady()) return;
  const editor = win.element.querySelector('.words-editor');
  if (!editor) return;
  const data = {
    version: 2,
    savedAt: Date.now(),
    title: state.title,
    path: state.path,
    format: state.format,
    html: editor.innerHTML,
    page: pageMeta(),
    objects: collectObjects(win),
    hf: collectHf(win),
  };
  writeJSON(appFile('recovery.json'), data);
}

function saveDraft(win) {
  if (!state.dirty) return;
  writeDraft(win);
  setStatus(win, 'Draft saved');
}

function clearDraft() {
  const path = appFile('recovery.json');
  if (FileSystem.itemExists(path)) FileSystem.deleteItem(path);
}

const CSS = `
@keyframes words-in { from { opacity: 0; transform: translateY(3px); } to { opacity: 1; transform: none; } }
.words-root { --blue:#2b579a; --blue-dark:#1f4276; --ribbon:#ffffff; --chrome:#f3f2f1; --line:#dedddc; --text:#201f1e; --muted:#605e5c; --hover:#eae8e6; --paper:#fff; --ruler:#faf9f8; height:100%; display:flex; flex-direction:column; overflow:hidden; background:var(--chrome); color:var(--text); font:12px 'Segoe UI',sans-serif; }
.words-root[data-theme='dark'] { --ribbon:#292827; --chrome:#1f1f1f; --line:#3d3b3a; --text:#f3f2f1; --muted:#b3b0ad; --hover:#3b3a39; --ruler:#292827; }
.words-root * { box-sizing:border-box; }
.words-root button, .words-root input, .words-root select { font-family:inherit; }
.words-titlebar { height:38px; flex:none; display:grid; grid-template-columns:minmax(230px,1fr) minmax(160px,2fr) minmax(230px,1fr); align-items:center; gap:8px; padding:0 8px; background:var(--ribbon); border-bottom:1px solid var(--line); }
.words-title-left { display:flex; align-items:center; gap:8px; min-width:0; }
.words-brand { display:flex; align-items:center; gap:7px; font-weight:600; color:var(--blue); flex:none; }
.words-brand > span:first-child { width:19px; height:19px; display:flex; }
.words-brand svg { width:19px; height:19px; }
.words-qat { display:flex; gap:1px; padding-left:5px; border-left:1px solid var(--line); }
.words-qat button { width:28px; height:28px; display:grid; place-items:center; border:0; background:transparent; color:var(--muted); border-radius:3px; cursor:pointer; }
.words-qat svg { width:16px; height:16px; }
.words-qat button:hover { background:var(--hover); color:var(--text); }
.words-qat button:disabled { opacity:.35; cursor:default; }
.words-title-input { width:100%; text-align:center; border:1px solid transparent; background:transparent; color:var(--text); font-size:12px; font-weight:600; padding:4px 8px; border-radius:3px; outline:none; min-width:0; }
.words-title-input:hover { border-color:var(--line); }
.words-title-input:focus { border-color:var(--blue); background:var(--ribbon); }
.words-title-right { display:flex; align-items:center; justify-content:flex-end; gap:9px; color:var(--muted); min-width:0; white-space:nowrap; }
.words-save-state { font-size:11px; overflow:hidden; text-overflow:ellipsis; }
.words-save-dot { width:6px; height:6px; border-radius:50%; background:#8a8886; flex:none; }
.words-save-dot.dirty { background:#d39e00; }
.words-autosave { display:flex; align-items:center; gap:4px; font-size:11px; }
.words-autosave i { width:7px; height:7px; border-radius:50%; background:#107c10; display:block; }
.words-ribbon { flex:none; background:var(--ribbon); border-bottom:1px solid var(--line); }
.words-tabrow { display:flex; align-items:flex-end; gap:3px; padding:0 8px; height:34px; border-bottom:1px solid var(--line); overflow:hidden; }
.words-file-tab { align-self:center; border:0; background:var(--blue); color:#fff; font-weight:600; font-size:12px; padding:5px 17px; border-radius:3px 3px 0 0; cursor:pointer; margin-right:5px; }
.words-file-tab:hover { background:var(--blue-dark); }
.words-tabs { display:flex; gap:1px; height:100%; align-items:flex-end; min-width:0; }
.words-tab { border:0; background:transparent; color:var(--text); font-size:12px; padding:7px 11px 6px; border-bottom:2px solid transparent; cursor:pointer; white-space:nowrap; }
.words-tab:hover { background:var(--hover); }
.words-tab.active { color:var(--blue); border-bottom-color:var(--blue); font-weight:600; }
.words-tabrow-spacer { flex:1; }
.words-tab-hint { color:var(--muted); font-size:10px; padding-bottom:8px; white-space:nowrap; }
.words-panel { display:flex; gap:0; align-items:stretch; padding:6px 8px 4px; overflow-x:auto; overflow-y:hidden; scrollbar-width:thin; }
.words-panel.hidden { display:none; }
.words-group { display:flex; flex-direction:column; padding:0 8px; border-right:1px solid var(--line); flex:none; }
.words-group:last-child { border-right:0; }
.words-group > label { order:2; color:var(--muted); font-size:10px; line-height:1.3; text-align:center; padding-top:3px; white-space:nowrap; }
.words-group-row { display:flex; align-items:center; gap:1px; flex:1; }
.words-group-rows { display:flex; flex-direction:column; justify-content:center; gap:2px; flex:1; }
.words-group-rows .words-group-row { flex:none; }
.words-tool-stack { display:flex; flex-direction:column; gap:1px; justify-content:center; }
.words-tool { width:30px; height:30px; border:1px solid transparent; background:transparent; color:var(--text); border-radius:3px; display:grid; place-items:center; cursor:pointer; flex:none; }
.words-tool-lg { width:56px; height:auto; align-self:stretch; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:2px; font-size:10px; line-height:1.2; padding:3px 2px; }
.words-tool:hover { background:var(--hover); border-color:var(--line); }
.words-tool.active { background:#deecf9; border-color:#a9c9e8; color:var(--blue); }
.words-root[data-theme='dark'] .words-tool.active { background:#0f3b66; border-color:#2b579a; color:#c7e0f4; }
.words-tool:disabled { opacity:.4; cursor:default; }
.words-tool svg { width:19px; height:19px; pointer-events:none; }
.words-tool-lg svg { width:22px; height:22px; }
.words-select { height:30px; border:1px solid var(--line); background:var(--ribbon); color:var(--text); border-radius:3px; padding:0 5px; font-size:12px; outline:none; max-width:132px; }
.words-select.size { width:54px; }
.words-select:hover { border-color:#a9a8a7; }
.words-color { width:30px; height:30px; border:1px solid transparent; border-radius:3px; display:grid; place-items:center; position:relative; cursor:pointer; color:var(--text); font-weight:700; flex:none; }
.words-color:hover { background:var(--hover); border-color:var(--line); }
.words-color span { font-family:Georgia,serif; font-size:14px; line-height:1; }
.words-color span.hl { background:#fff59d; padding:0 2px; border-radius:2px; color:#222; font-family:'Segoe UI',sans-serif; font-size:12px; }
.words-color input { position:absolute; inset:0; opacity:0; cursor:pointer; width:100%; height:100%; }
.words-color::after { content:''; position:absolute; left:5px; right:5px; bottom:4px; height:3px; border-radius:1px; background:var(--swatch,#111); }
.words-color.highlight::after { background:#fff59d; }
.words-divider { width:1px; height:54px; background:var(--line); margin:12px 6px; flex:none; }
.words-findbar { flex:none; display:flex; align-items:center; gap:6px; padding:5px 10px; background:var(--ribbon); border-bottom:1px solid var(--line); font-size:11px; }
.words-findbar[hidden] { display:none; }
.words-findbar input[type=text] { height:25px; border:1px solid var(--line); border-radius:3px; padding:0 7px; background:var(--ribbon); color:var(--text); outline:none; font-size:11px; width:170px; }
.words-findbar input[type=text]:focus { border-color:var(--blue); }
.words-findbar button { height:25px; min-width:25px; padding:0 7px; border:1px solid var(--line); border-radius:3px; background:var(--ribbon); color:var(--text); cursor:pointer; font-size:11px; }
.words-findbar button:hover { background:var(--hover); }
.words-find-status { color:var(--muted); min-width:46px; text-align:center; }
.words-find-check { display:flex; align-items:center; gap:3px; color:var(--muted); white-space:nowrap; }
.words-find-check input { accent-color:var(--blue); }
.words-find-close { margin-left:auto; border:0 !important; font-size:16px !important; }
.words-workspace { flex:1; min-height:0; overflow:auto; background:#e6e6e6; padding:22px 20px 40px; }
.words-root[data-theme='dark'] .words-workspace { background:#191919; }
.words-desk { min-width:min-content; display:flex; justify-content:center; align-items:flex-start; }
.words-sheet { width:var(--page-w,816px); flex:none; transform-origin:top center; }
.words-ruler { height:22px; width:100%; position:relative; margin-bottom:7px; background:var(--ruler); border:1px solid var(--line); box-shadow:0 1px 2px rgba(0,0,0,.07); overflow:hidden; }
.words-ruler-marks { position:absolute; inset:0; background-image:repeating-linear-gradient(to right,transparent 0,transparent 23px,#b9b7b5 23px,#b9b7b5 24px); background-size:24px 5px; background-repeat:repeat-x; background-position:0 bottom; }
.words-ruler-marks span { position:absolute; top:1px; transform:translateX(-50%); font-size:8px; color:var(--muted); }
.words-margin-shade { position:absolute; top:0; bottom:0; background:rgba(128,128,128,.12); pointer-events:none; }
.words-margin-shade-left { left:0; border-right:1px solid #8a8886; }
.words-margin-shade-right { right:0; border-left:1px solid #8a8886; }
.words-margin-handle { position:absolute; top:0; bottom:0; width:9px; transform:translateX(-50%); cursor:ew-resize; z-index:3; }
.words-margin-handle::after { content:''; position:absolute; top:8px; left:3px; width:0; height:0; border-top:5px solid transparent; border-bottom:5px solid transparent; border-left:6px solid var(--blue); }
.words-margin-handle-right { transform:translateX(50%); }
.words-margin-handle-right::after { border-left:0; border-right:6px solid var(--blue); left:0; }
.words-paper { position:relative; width:var(--page-w,816px); min-height:var(--page-h,1056px); background:var(--paper,#fff); box-shadow:0 2px 12px rgba(0,0,0,.18); border:1px solid #d6d4d2; }
.words-root[data-theme='dark'] .words-paper { border-color:#3d3b3a; }
.words-editor { min-height:var(--page-h,1056px); background:var(--paper,#fff); color:#1f1f1f; font-family:Aptos,Calibri,'Segoe UI',sans-serif; font-size:15px; line-height:1.5; outline:none; overflow-wrap:break-word; word-break:break-word; padding:96px; }
.words-editor:empty::before { content:'Start writing your document…'; color:#a6a6a6; pointer-events:none; }
.words-editor p, .words-editor div, .words-editor h1, .words-editor h2, .words-editor h3, .words-editor h4, .words-editor blockquote, .words-editor ul, .words-editor ol { margin:0 0 8pt; }
.words-editor h1 { color:#2b579a; font-size:30px; line-height:1.15; font-weight:600; margin-top:4px; }
.words-editor h2 { color:#2b579a; font-size:24px; line-height:1.2; font-weight:600; margin-top:12px; }
.words-editor h3 { color:#2b579a; font-size:19px; line-height:1.25; font-weight:600; margin-top:10px; }
.words-editor h4 { color:#2b579a; font-size:16px; }
.words-editor ul, .words-editor ol { padding-left:28px; }
.words-editor li { margin-bottom:3px; }
.words-editor sub, .words-editor sup { font-size:0.65em; }
.words-editor blockquote { border-left:4px solid #2b579a; background:#f4f7fb; padding:8px 12px; color:#444; margin-left:0; margin-right:0; }
.words-editor table { border-collapse:collapse; width:100%; margin:4px 0 10pt; table-layout:fixed; }
.words-editor td, .words-editor th { border:1px solid #bfbfbf; padding:6px 8px; vertical-align:top; min-width:24px; }
.words-editor th { background:#dce6f1; text-align:left; font-weight:600; }
.words-editor a { color:#0563c1; text-decoration:underline; }
.words-editor img { max-width:100%; height:auto; }
.words-editor hr { border:0; border-top:1px solid #bfbfbf; margin:14px 0; }
.words-editor pre { background:#f5f5f5; border:1px solid #e0e0e0; padding:10px; font:12px/1.45 Consolas,monospace; white-space:pre-wrap; }
.words-page-break { border-top:2px dashed #a6a6a6; height:0; margin:24px 0; position:relative; user-select:none; }
.words-page-break span { position:absolute; top:-8px; left:50%; transform:translateX(-50%); background:#fff; color:#8a8886; font:9px 'Segoe UI',sans-serif; padding:0 6px; text-transform:uppercase; letter-spacing:.06em; }
.words-toc { border:1px solid #e1dfdd; background:#faf9f8; padding:12px 16px; margin:8px 0 14px; }
.words-toc-title { font-weight:600; color:#2b579a; margin-bottom:6px !important; }
.words-toc-item { margin:2px 0 !important; }
.words-toc-item.toc-2 { margin-left:18px !important; }
.words-toc-item.toc-3 { margin-left:36px !important; }
.words-list-mark { color:#2b579a; }
.words-editor[data-columns='2'] { column-count:2; column-gap:36px; column-rule:1px solid #e1dfdd; }
.words-editor[data-columns='3'] { column-count:3; column-gap:30px; column-rule:1px solid #e1dfdd; }
.words-textbox { border:1.5px solid #2b579a; background:#f4f7fb; border-radius:4px; padding:10px 12px; margin:0 0 8pt; }
.words-field { background:#e7e6e6; border-radius:2px; padding:0 3px; }
.words-hf { position:absolute; left:var(--margin-l,96px); right:var(--margin-r,96px); z-index:4; min-height:18px; font-family:Aptos,Calibri,'Segoe UI',sans-serif; font-size:12px; line-height:1.4; color:#444; outline:none; }
.words-hf-header { top:calc(var(--margin-t,96px) / 3); }
.words-hf-footer { bottom:calc(var(--margin-b,96px) / 3); }
.words-hf:empty::before { content:attr(data-ph); color:#a6a6a6; pointer-events:none; }
.words-hf[hidden] { display:none; }
.words-root[data-view='web'] .words-hf { display:none; }
.words-object-layer { position:absolute; inset:0; pointer-events:none; z-index:5; }
.words-object { position:absolute; box-sizing:border-box; border:1px dashed transparent; pointer-events:auto; cursor:move; touch-action:none; }
.words-object:hover { border-color:#8ab4e8; }
.words-object.selected { border:1px dashed var(--blue); }
.words-object img { display:block; width:100%; height:100%; object-fit:contain; pointer-events:none; }
.words-object-controls { position:absolute; display:none; left:0; top:-29px; background:var(--ribbon); border:1px solid var(--line); border-radius:3px; padding:1px; box-shadow:0 2px 7px rgba(0,0,0,.2); }
.words-object:hover .words-object-controls, .words-object.selected .words-object-controls { display:flex; }
.words-object-controls button { width:22px; height:22px; border:0; background:transparent; color:var(--text); cursor:pointer; font-size:13px; }
.words-object-controls button:hover { background:var(--hover); }
.words-resize-handle { position:absolute; right:-5px; bottom:-5px; width:10px; height:10px; background:var(--blue); border:1px solid #fff; border-radius:1px; cursor:nwse-resize; }
.words-shape { width:100%; height:100%; background:#3b82f6; border:2px solid #2563eb; }
.words-shape-rounded, .words-shape-rounded-rectangle { border-radius:16px; }
.words-shape-circle, .words-shape-ellipse { border-radius:50%; }
.words-shape-triangle { border:0; clip-path:polygon(50% 0,100% 100%,0 100%); }
.words-shape-arrow { background:transparent; border:0; overflow:hidden; }
.words-shape-arrow::before { content:''; position:absolute; left:0; right:20%; top:38%; height:24%; background:#3b82f6; }
.words-shape-arrow::after { content:''; position:absolute; right:0; top:10%; border-left:34px solid #3b82f6; border-top:40px solid transparent; border-bottom:40px solid transparent; }
.words-statusbar { flex:none; height:24px; display:flex; align-items:center; gap:0; padding:0 8px; background:var(--chrome); border-top:1px solid var(--line); color:var(--muted); font-size:10.5px; white-space:nowrap; overflow:hidden; }
.words-status-left, .words-status-right { display:flex; align-items:center; gap:14px; min-width:0; }
.words-status-right { margin-left:auto; gap:9px; }
.words-status-btn { border:0; background:transparent; color:var(--muted); font-size:10.5px; padding:2px 4px; border-radius:2px; cursor:pointer; }
.words-status-btn:hover { background:var(--hover); color:var(--text); }
.words-status-btn.active { color:var(--blue); background:#deecf9; }
.words-status-sep { width:1px; height:12px; background:var(--line); }
.words-view-switch { display:flex; gap:1px; }
.words-view-btn { width:22px; height:20px; display:grid; place-items:center; border:0; background:transparent; color:var(--muted); cursor:pointer; border-radius:2px; }
.words-view-btn:hover { background:var(--hover); }
.words-view-btn.active { color:var(--blue); background:#deecf9; }
.words-view-btn svg { width:13px; height:13px; }
.words-zoom-control { display:flex; align-items:center; gap:2px; }
.words-zoom-control button { width:20px; height:20px; border:0; background:transparent; color:var(--muted); cursor:pointer; font-size:13px; border-radius:2px; }
.words-zoom-control button:hover { background:var(--hover); }
.words-zoom-slider { width:74px; accent-color:var(--blue); height:14px; }
.words-zoom-label { min-width:31px; text-align:right; font-variant-numeric:tabular-nums; }
.words-focus-exit { display:none; position:absolute; top:8px; right:12px; z-index:50; border:1px solid var(--line); background:var(--ribbon); color:var(--text); border-radius:3px; padding:5px 10px; font-size:11px; box-shadow:0 2px 8px rgba(0,0,0,.16); cursor:pointer; }
.words-root.focus .words-ribbon, .words-root.focus .words-statusbar { display:none; }
.words-root.focus .words-focus-exit { display:block; }
.words-root.focus .words-workspace { padding-top:20px; }
.words-root[data-view='web'] .words-workspace { background:#fff; padding:0; }
.words-root[data-theme='dark'][data-view='web'] .words-workspace { background:#191919; }
.words-root[data-view='web'] .words-desk { display:block; }
.words-root[data-view='web'] .words-sheet { width:100%; max-width:1000px; margin:0 auto; }
.words-root[data-view='web'] .words-ruler { display:none; }
.words-root[data-view='web'] .words-paper { width:100%; min-height:100%; border:0; box-shadow:none; }
.words-root[data-view='web'] .words-editor { width:100%; min-height:100%; padding:48px 64px 120px; }
.words-root[data-view='web'] .words-object-layer { max-width:1000px; margin:0 auto; }
@media (max-width:900px) { .words-titlebar { grid-template-columns:minmax(170px,1fr) minmax(120px,1.4fr) minmax(170px,1fr); } .words-brand span:last-child, .words-tab-hint, .words-autosave { display:none; } .words-status-left, .words-status-right { gap:8px; } .words-zoom-slider { width:54px; } }
@media (max-width:700px) { .words-titlebar { grid-template-columns:auto 1fr auto; } .words-qat { display:none; } .words-word-count, .words-char-count, .words-lang { display:none; } }
`;

function toolbar() {
  const svg = (d, s = 16) => `<svg viewBox='0 0 24 24' width='${s}' height='${s}' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'>${d}</svg>`;
  const b = (action, graphics, title, extra = '') => `<button class='words-tool' data-action='${action}' title='${esc(title)}' ${extra}>${graphics}</button>`;
  const I = {
    newdoc: svg(`<path d='M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z'/><polyline points='14 2 14 8 20 8'/><line x1='12' y1='18' x2='12' y2='12'/><line x1='9' y1='15' x2='15' y2='15'/>`),
    openfile: svg(`<path d='M3 7a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'/>`),
    savefile: svg(`<path d='M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z'/><polyline points='17 21 17 13 7 13 7 21'/><polyline points='7 3 7 8 15 8'/>`),
    undo: svg(`<path d='M9 14 4 9l5-5'/><path d='M4 9h11a5 5 0 0 1 0 10h-3'/>`),
    redo: svg(`<path d='m15 14 5-5-5-5'/><path d='M20 9H9a5 5 0 0 0 0 10h3'/>`),
    cut: svg(`<circle cx='6' cy='6' r='2.5'/><circle cx='6' cy='18' r='2.5'/><line x1='20' y1='4' x2='8.1' y2='15.9'/><line x1='14.5' y1='14.5' x2='20' y2='20'/><line x1='8.1' y1='8.1' x2='12' y2='12'/>`),
    copy: svg(`<rect x='9' y='9' width='12' height='12' rx='2'/><path d='M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1'/>`),
    paste: svg(`<path d='M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2'/><rect x='8' y='2' width='8' height='4' rx='1'/>`),
    bold: svg(`<path d='M6 4h8a4 4 0 0 1 0 8H6z'/><path d='M6 12h9a4 4 0 0 1 0 8H6z'/>`),
    italic: svg(`<line x1='19' y1='4' x2='10' y2='4'/><line x1='14' y1='20' x2='5' y2='20'/><line x1='15' y1='4' x2='9' y2='20'/>`),
    underline: svg(`<path d='M6 3v7a6 6 0 0 0 12 0V3'/><line x1='4' y1='21' x2='20' y2='21'/>`),
    strike: svg(`<path d='M16 4c-1-1-2.4-1.5-4-1.5-3 0-5 1.6-5 4 0 1.7 1 2.8 3 3.5'/><line x1='4' y1='12' x2='20' y2='12'/><path d='M8 20c1 1 2.5 1.5 4 1.5 3 0 5-1.6 5-4 0-1.7-1-2.8-3-3.5'/>`),
    subscript: svg(`<text x='3' y='14' font-size='11' fill='currentColor' stroke='none'>x</text><text x='13' y='19' font-size='8' fill='currentColor' stroke='none'>2</text><line x1='3' y1='20' x2='21' y2='20'/>`),
    superscript: svg(`<text x='3' y='17' font-size='11' fill='currentColor' stroke='none'>x</text><text x='13' y='11' font-size='8' fill='currentColor' stroke='none'>2</text><line x1='3' y1='20' x2='21' y2='20'/>`),
    growFont: svg(`<text x='2' y='18' font-size='13' fill='currentColor' stroke='none'>A</text><polyline points='15 12 19 6 23 12'/><line x1='19' y1='18' x2='19' y2='7'/>`),
    shrinkFont: svg(`<text x='4' y='18' font-size='10' fill='currentColor' stroke='none'>A</text><polyline points='14 7 19 13 24 7'/><line x1='19' y1='5' x2='19' y2='12'/>`),
    changecase: svg(`<text x='2' y='16' font-size='11' fill='currentColor' stroke='none'>Aa</text><polyline points='15 11 19 7 23 11'/><path d='M19 17v-9'/>`),
    header: svg(`<rect x='3' y='3' width='18' height='18' rx='1'/><line x1='3' y1='8' x2='21' y2='8'/><line x1='7' y1='13' x2='17' y2='13'/>`),
    footer: svg(`<rect x='3' y='3' width='18' height='18' rx='1'/><line x1='3' y1='16' x2='21' y2='16'/><line x1='7' y1='11' x2='17' y2='11'/>`),
    pagenum: svg(`<rect x='5' y='3' width='14' height='18' rx='1'/><text x='10' y='16' font-size='9' fill='currentColor' stroke='none'>1</text>`),
    textbox: svg(`<rect x='3' y='5' width='18' height='13' rx='1'/><line x1='7' y1='10' x2='17' y2='10'/><line x1='7' y1='14' x2='14' y2='14'/>`),
    alignLeft: svg(`<line x1='3' y1='6' x2='21' y2='6'/><line x1='3' y1='12' x2='15' y2='12'/><line x1='3' y1='18' x2='18' y2='18'/>`),
    alignCenter: svg(`<line x1='3' y1='6' x2='21' y2='6'/><line x1='6' y1='12' x2='18' y2='12'/><line x1='4' y1='18' x2='20' y2='18'/>`),
    alignRight: svg(`<line x1='3' y1='6' x2='21' y2='6'/><line x1='9' y1='12' x2='21' y2='12'/><line x1='6' y1='18' x2='21' y2='18'/>`),
    alignJustify: svg(`<line x1='3' y1='6' x2='21' y2='6'/><line x1='3' y1='12' x2='21' y2='12'/><line x1='3' y1='18' x2='21' y2='18'/>`),
    bullets: svg(`<line x1='9' y1='6' x2='21' y2='6'/><line x1='9' y1='12' x2='21' y2='12'/><line x1='9' y1='18' x2='21' y2='18'/><circle cx='4.5' cy='6' r='1' fill='currentColor'/><circle cx='4.5' cy='12' r='1' fill='currentColor'/><circle cx='4.5' cy='18' r='1' fill='currentColor'/>`),
    numbers: svg(`<line x1='10' y1='6' x2='21' y2='6'/><line x1='10' y1='12' x2='21' y2='12'/><line x1='10' y1='18' x2='21' y2='18'/><text x='3' y='8' font-size='7' fill='currentColor' stroke='none'>1</text><text x='3' y='14' font-size='7' fill='currentColor' stroke='none'>2</text><text x='3' y='20' font-size='7' fill='currentColor' stroke='none'>3</text>`),
    outdent: svg(`<polyline points='11 17 3 12 11 7'/><line x1='21' y1='7' x2='21' y2='17'/><line x1='11' y1='4' x2='21' y2='4'/><line x1='11' y1='20' x2='21' y2='20'/>`),
    indent: svg(`<polyline points='13 17 21 12 13 7'/><line x1='3' y1='7' x2='3' y2='17'/><line x1='3' y1='4' x2='13' y2='4'/><line x1='3' y1='20' x2='13' y2='20'/>`),
    clear: svg(`<path d='m3 17 8-8 6 6-8 8z'/><path d='m14 4 6 6'/><path d='M3 21h18'/>`),
    find: svg(`<circle cx='11' cy='11' r='7'/><line x1='21' y1='21' x2='16.5' y2='16.5'/>`),
    replace: svg(`<polyline points='17 1 21 5 17 9'/><path d='M3 11V9a4 4 0 0 1 4-4h14'/><polyline points='7 23 3 19 7 15'/><path d='M21 13v2a4 4 0 0 1-4 4H3'/>`),
    table: svg(`<rect x='3' y='3' width='18' height='18' rx='1'/><line x1='3' y1='9' x2='21' y2='9'/><line x1='3' y1='15' x2='21' y2='15'/><line x1='9' y1='3' x2='9' y2='21'/><line x1='15' y1='3' x2='15' y2='21'/>`),
    image: svg(`<rect x='3' y='3' width='18' height='18' rx='2'/><circle cx='8.5' cy='8.5' r='1.5'/><polyline points='21 15 16 10 5 21'/>`),
    shape: svg(`<rect x='3' y='3' width='8' height='8'/><circle cx='17' cy='17' r='4'/><path d='m13 3 8 8'/>`),
    link: svg(`<path d='M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7'/><path d='M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7'/>`),
    pagebreak: svg(`<path d='M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z'/><polyline points='14 2 14 8 20 8'/><line x1='8' y1='14' x2='16' y2='14'/><line x1='8' y1='18' x2='13' y2='18'/>`),
    date: svg(`<rect x='3' y='4' width='18' height='17' rx='2'/><line x1='16' y1='2' x2='16' y2='6'/><line x1='8' y1='2' x2='8' y2='6'/><line x1='3' y1='10' x2='21' y2='10'/>`),
    symbol: svg(`<circle cx='12' cy='12' r='9'/><path d='M8 12h8M12 8v8'/>`),
    hr: svg(`<line x1='3' y1='12' x2='21' y2='12'/>`),
    size: svg(`<path d='M3 7V5h12v2M9 5v14M6 19h6'/><path d='M15 12v-1h6v1M18 11v8M16 19h4'/>`),
    orientation: svg(`<rect x='6' y='3' width='12' height='18' rx='1'/><path d='M9 7h6M9 11h6'/>`),
    margins: svg(`<rect x='3' y='3' width='18' height='18' rx='1'/><line x1='7' y1='3' x2='7' y2='21'/><line x1='17' y1='3' x2='17' y2='21'/>`),
    toc: svg(`<line x1='4' y1='6' x2='20' y2='6'/><line x1='4' y1='12' x2='16' y2='12'/><line x1='8' y1='18' x2='20' y2='18'/>`),
    count: svg(`<path d='M4 7h10M4 12h16M4 17h8'/><text x='14' y='8' font-size='7' fill='currentColor' stroke='none'>1,2</text>`),
    spell: svg(`<path d='m3 17 4-10 4 10M4.5 13h5'/><path d='m13 17 3-9 3 9M14.5 14h4'/><path d='m19 19 1 1 2-2'/>`),
    book: svg(`<path d='M4 4h7a3 3 0 0 1 3 3v14a3 3 0 0 0-3-3H4z'/><path d='M20 4h-3a3 3 0 0 0-3 3v14a3 3 0 0 1 3-3h3z'/>`),
    focus: svg(`<path d='M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M8 21H5a2 2 0 0 1-2-2v-3M16 21h3a2 2 0 0 0 2-2v-3'/>`),
    ruler: svg(`<path d='M3 9h18v6H3z'/><path d='M7 9v3M11 9v2M15 9v3M19 9v2'/>`),
    web: svg(`<circle cx='12' cy='12' r='9'/><line x1='3' y1='12' x2='21' y2='12'/><path d='M12 3a15 15 0 0 1 0 18a15 15 0 0 1 0-18'/>`),
    columns: svg(`<rect x='3' y='4' width='18' height='16' rx='1'/><line x1='12' y1='4' x2='12' y2='20'/><line x1='6' y1='8' x2='9' y2='8'/><line x1='6' y1='12' x2='9' y2='12'/><line x1='15' y1='8' x2='18' y2='8'/><line x1='15' y1='12' x2='18' y2='12'/>`),
    zoomIn: svg(`<circle cx='11' cy='11' r='7'/><line x1='20.5' y1='20.5' x2='16.5' y2='16.5'/><line x1='11' y1='8' x2='11' y2='14'/><line x1='8' y1='11' x2='14' y2='11'/>`),
    zoomOut: svg(`<circle cx='11' cy='11' r='7'/><line x1='20.5' y1='20.5' x2='16.5' y2='16.5'/><line x1='8' y1='11' x2='14' y2='11'/>`),
    zoomReset: svg(`<rect x='3' y='5' width='18' height='14' rx='2'/><line x1='7.5' y1='10' x2='16.5' y2='10'/><line x1='7.5' y1='14' x2='13' y2='14'/>`),
    print: svg(`<polyline points='6 9 6 2 18 2 18 9'/><path d='M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2'/><rect x='6' y='14' width='12' height='8'/>`),
  };
  const fontOptions = FONTS.map(f => `<option value='${f}'>${f}</option>`).join('');
  const sizeOptions = FONT_SIZES.map(n => `<option value='${n}'${n === 11 ? ' selected' : ''}>${n}</option>`).join('');
  return `
  <div class='words-panel' data-panel='Home'>
    <div class='words-group'><div class='words-group-row'><button class='words-tool words-tool-lg' data-action='paste' title='Paste (Ctrl+V)'>${I.paste}<span>Paste</span></button><div class='words-tool-stack'>${b('cut', I.cut, 'Cut (Ctrl+X)')}${b('copy', I.copy, 'Copy (Ctrl+C)')}</div></div><label>Clipboard</label></div>
    <div class='words-group'><div class='words-group-rows'><div class='words-group-row'><select class='words-select' data-format='fontName' title='Font'>${fontOptions}</select><select class='words-select size' data-format='fontSize' title='Font size'>${sizeOptions}</select>${b('growfont', I.growFont, 'Grow font')}${b('shrinkfont', I.shrinkFont, 'Shrink font')}</div><div class='words-group-row'>${b('bold', I.bold, 'Bold (Ctrl+B)')}${b('italic', I.italic, 'Italic (Ctrl+I)')}${b('underline', I.underline, 'Underline (Ctrl+U)')}${b('strike', I.strike, 'Strikethrough')}${b('subscript', I.subscript, 'Subscript')}${b('superscript', I.superscript, 'Superscript')}${b('clear', I.clear, 'Clear formatting')}${b('changecase', I.changecase, 'Change case')}<label class='words-color' title='Font color'><span>A</span><input type='color' data-color='text' value='#1f1f1f'></label><label class='words-color highlight' title='Highlight'><span class='hl'>H</span><input type='color' data-color='highlight' value='#fff59d'></label></div></div><label>Font</label></div>
    <div class='words-group'><div class='words-group-rows'><div class='words-group-row'>${b('justifyLeft', I.alignLeft, 'Align left')}${b('justifyCenter', I.alignCenter, 'Center')}${b('justifyRight', I.alignRight, 'Align right')}${b('justifyFull', I.alignJustify, 'Justify')}</div><div class='words-group-row'>${b('bullets', I.bullets, 'Bullets')}${b('numbers', I.numbers, 'Numbering')}${b('outdent', I.outdent, 'Decrease indent')}${b('indent', I.indent, 'Increase indent')}<select class='words-select' data-line title='Line spacing'><option value='1'>1.0</option><option value='1.15' selected>1.15</option><option value='1.5'>1.5</option><option value='2'>2.0</option></select><select class='words-select' data-paraspacing title='Paragraph spacing after'><option value=''>After: —</option><option value='0'>After: 0 pt</option><option value='8px'>After: 6 pt</option><option value='16px'>After: 12 pt</option><option value='24px'>After: 18 pt</option></select></div></div><label>Paragraph</label></div>
    <div class='words-group'><div class='words-group-row'><select class='words-select' data-format='block' title='Style'><option value='P'>Normal</option><option value='H1'>Title</option><option value='H2'>Heading 1</option><option value='H3'>Heading 2</option><option value='H4'>Heading 3</option><option value='BLOCKQUOTE'>Quote</option></select>${b('find', I.find, 'Find (Ctrl+F)')}${b('replace', I.replace, 'Replace (Ctrl+H)')}</div><label>Styles</label></div>
    <div class='words-group'><div class='words-group-row'>${b('undo', I.undo, 'Undo (Ctrl+Z)')}${b('redo', I.redo, 'Redo (Ctrl+Y)')}</div><label>History</label></div>
  </div>
  <div class='words-panel hidden' data-panel='Insert'>
    <div class='words-group'><div class='words-group-row'>${b('pagebreak', I.pagebreak, 'Page break')}${b('hr', I.hr, 'Horizontal line')}</div><label>Pages</label></div>
    <div class='words-group'><div class='words-group-row'>${b('table', I.table, 'Insert table')}${b('image', I.image, 'Insert picture')}${b('shape', I.shape, 'Insert shape')}${b('textbox', I.textbox, 'Insert text box')}</div><label>Illustrations</label></div>
    <div class='words-group'><div class='words-group-row'>${b('link', I.link, 'Insert link (Ctrl+K)')}${b('symbol', I.symbol, 'Symbol')}${b('date', I.date, 'Date and time')}</div><label>Text</label></div>
    <div class='words-group'><div class='words-group-row'>${b('header', I.header, 'Insert or edit header')}${b('footer', I.footer, 'Insert or edit footer')}${b('pagenum', I.pagenum, 'Insert page number field')}${b('numpages', I.pagenum, 'Insert total page count field')}</div><label>Header &amp; Footer</label></div>
  </div>
  <div class='words-panel hidden' data-panel='Layout'>
    <div class='words-group'><div class='words-group-row'>${b('size', I.size, 'Page size')}${b('orientation', I.orientation, 'Orientation')}${b('margins', I.margins, 'Margins')}${b('pagecolor', I.clear, 'Page color')}</div><label>Page setup</label></div>
    <div class='words-group'><div class='words-group-row'><select class='words-select' data-line title='Line spacing'><option value='1'>1.0</option><option value='1.15' selected>1.15</option><option value='1.5'>1.5</option><option value='2'>2.0</option></select>${b('outdent', I.outdent, 'Decrease indent')}${b('indent', I.indent, 'Increase indent')}</div><label>Paragraph</label></div>
    <div class='words-group'><div class='words-group-row'><span title='Columns' style='display:grid;place-items:center;width:30px;height:30px'>${I.columns}</span><select class='words-select' data-columns title='Columns'><option value='1'>One</option><option value='2'>Two</option><option value='3'>Three</option></select></div><label>Columns</label></div>
    <div class='words-group'><div class='words-group-row'>${b('ruler', I.ruler, 'Toggle ruler')}${b('web', I.web, 'Web layout')}</div><label>View</label></div>
  </div>
  <div class='words-panel hidden' data-panel='References'>
    <div class='words-group'><div class='words-group-row'>${b('toc', I.toc, 'Table of contents')}${b('updatetoc', I.undo, 'Update table of contents')}</div><label>Table of contents</label></div>
    <div class='words-group'><div class='words-group-row'>${b('count', I.count, 'Word count')}${b('find', I.find, 'Find and replace (Ctrl+H)')}</div><label>Proofing</label></div>
  </div>
  <div class='words-panel hidden' data-panel='Review'>
    <div class='words-group'><div class='words-group-row'>${b('spellcheck', I.spell, 'Check spelling')}${b('readonly', I.book, 'Read-only mode')}</div><label>Proofing</label></div>
    <div class='words-group'><div class='words-group-row'>${b('count', I.count, 'Word count')}${b('find', I.find, 'Find')}${b('replace', I.replace, 'Replace')}</div><label>Review</label></div>
    <div class='words-group'><div class='words-group-row'>${b('focus', I.focus, 'Focus mode')}</div><label>View</label></div>
  </div>
  <div class='words-panel hidden' data-panel='View'>
    <div class='words-group'><div class='words-group-row'>${b('viewprint', I.book, 'Print layout')}${b('web', I.web, 'Web layout')}${b('ruler', I.ruler, 'Toggle ruler')}</div><label>Views</label></div>
    <div class='words-group'><div class='words-group-row'>${b('focus', I.focus, 'Focus mode')}${b('zoomout', I.zoomOut, 'Zoom out')}${b('zoomin', I.zoomIn, 'Zoom in')}${b('zoomreset', I.zoomReset, 'Reset zoom to 100%')}</div><label>Zoom</label></div>
    <div class='words-group'><div class='words-group-row'>${b('print', I.print, 'Print / PDF')}</div><label>Print</label></div>
  </div>`;
}

function content() {
  return `<style>${CSS}</style><div class='words-root' data-theme='light'>
    <div class='words-titlebar'>
      <div class='words-title-left'><span class='words-brand'><span>${icon}</span><span>Word</span></span><div class='words-qat'><button data-action='new' title='New (Ctrl+N)'><svg viewBox='0 0 24 24' width='14' height='14' fill='none' stroke='currentColor' stroke-width='2'><path d='M12 5v14M5 12h14'/></svg></button><button data-action='open' title='Open (Ctrl+O)'><svg viewBox='0 0 24 24' width='14' height='14' fill='none' stroke='currentColor' stroke-width='2'><path d='M3 7a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'/></svg></button><button data-action='save' title='Save (Ctrl+S)'><svg viewBox='0 0 24 24' width='14' height='14' fill='none' stroke='currentColor' stroke-width='2'><path d='M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z'/><polyline points='17 21 17 13 7 13 7 21'/><polyline points='7 3 7 8 15 8'/></svg></button><button data-action='undo' title='Undo (Ctrl+Z)'><svg viewBox='0 0 24 24' width='14' height='14' fill='none' stroke='currentColor' stroke-width='2'><path d='M9 14 4 9l5-5'/><path d='M4 9h11a5 5 0 0 1 0 10h-3'/></svg></button><button data-action='redo' title='Redo (Ctrl+Y)'><svg viewBox='0 0 24 24' width='14' height='14' fill='none' stroke='currentColor' stroke-width='2'><path d='m15 14 5-5-5-5'/><path d='M20 9H9a5 5 0 0 0 0 10h3'/></svg></button><button data-action='print' title='Print / PDF'><svg viewBox='0 0 24 24' width='14' height='14' fill='none' stroke='currentColor' stroke-width='2'><polyline points='6 9 6 2 18 2 18 9'/><path d='M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2'/><rect x='6' y='14' width='12' height='8'/></svg></button></div></div>
      <input class='words-title-input' value='Untitled document' aria-label='Document title'>
      <div class='words-title-right'><span class='words-autosave'><i></i>AutoSave</span><span class='words-save-dot'></span><span class='words-save-state'>Not saved</span></div>
    </div>
    <div class='words-ribbon'>
      <div class='words-tabrow'><button class='words-file-tab' data-file>File</button><div class='words-tabs'>${['Home', 'Insert', 'Layout', 'References', 'Review', 'View'].map((tab, i) => `<button class='words-tab${i === 0 ? ' active' : ''}' data-tab='${tab}'>${tab}</button>`).join('')}</div><span class='words-tabrow-spacer'></span><span class='words-tab-hint'>Saved on this PC</span></div>
      ${toolbar()}
    </div>
    <div class='words-findbar' hidden><input type='text' data-find placeholder='Find in document' aria-label='Find'><span class='words-find-status' data-find-status>0 of 0</span><button data-find-prev title='Previous'>↑</button><button data-find-next title='Next'>↓</button><label class='words-find-check'><input type='checkbox' data-find-case> Match case</label><input type='text' data-replace placeholder='Replace with' aria-label='Replace with'><button data-replace-one>Replace</button><button data-replace-all>Replace all</button><button class='words-find-close' data-find-close title='Close'>×</button></div>
    <div class='words-workspace' data-view='print'><div class='words-desk'><div class='words-sheet'><div class='words-ruler'></div><div class='words-paper'><div class='words-hf words-hf-header' data-hf='header' data-ph='Header' contenteditable='true' hidden></div><div class='words-editor' contenteditable='true' spellcheck='true'></div><div class='words-object-layer'></div><div class='words-hf words-hf-footer' data-hf='footer' data-ph='Footer' contenteditable='true' hidden></div></div></div></div></div>
    <div class='words-statusbar'>
      <div class='words-status-left'><button class='words-status-btn words-page-count'>Page 1 of 1</button><span class='words-status-sep'></span><button class='words-status-btn words-word-count' data-action='count'>0 words</button><span class='words-char-count'>0 characters</span></div>
      <div class='words-status-right'><span class='words-lang'>English (United States)</span><button class='words-status-btn' data-action='spellcheck' title='Spellcheck'>ABC</button><div class='words-view-switch'><button class='words-view-btn' data-view='web' title='Web layout'><svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2'><circle cx='12' cy='12' r='9'/><line x1='3' y1='12' x2='21' y2='12'/></svg></button><button class='words-view-btn active' data-view='print' title='Print layout'><svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2'><path d='M6 2h12v20H6z'/><path d='M9 6h6M9 10h6M9 14h4'/></svg></button></div><div class='words-zoom-control'><button data-zoom='-' title='Zoom out'>−</button><input class='words-zoom-slider' type='range' min='50' max='200' step='10' value='100' aria-label='Zoom'><button data-zoom='+' title='Zoom in'>+</button><span class='words-zoom-label'>100%</span></div></div>
    </div>
    <button class='words-focus-exit' data-action='focus'>Exit focus mode</button>
  </div>`;
}

function launchWindow() {
  const existing = WindowManager.getWindowsByApp(APP_ID).find(w => w.element?.querySelector('.words-root'));
  if (existing) { WindowManager.focusWindow(existing.id); return existing; }
  const win = WindowManager.createWindow(APP_ID, 'Untitled document - Words', icon, content(), { width: 1180, height: 820, minWidth: 520, minHeight: 460, saveState: true });
  UserActivity.trackAppOpen(APP_ID);
  resetDocument(win);
  wireWindow(win);
  WindowManager.setCloseHandler(APP_ID, async () => {
    const answer = await promptSave(win, 'before closing');
    if (answer === 'cancel') return false;
    if (answer === 'save') return await saveDocument(win, false);
    clearDraft();
    return true;
  });
  return win;
}

// File-association entry point (appLoader passes (path, content)). The
// content is ignored on purpose: for blob-backed files like .docx it is a
// throwaway object URL, and loadPath reads the file itself either way.
async function openDocumentPath(win, path) {
  const answer = await promptSave(win, 'before opening another document');
  if (answer === 'cancel') return false;
  if (answer === 'save' && !(await saveDocument(win, false))) return false;
  await loadPath(win, path);
  return true;
}

async function open(path) {
  const win = launchWindow();
  if (win && Array.isArray(path) && path.length) await openDocumentPath(win, path);
  return win;
}

async function launch(options) {
  const win = launchWindow();
  const openPath = Array.isArray(options) ? options : (options && Array.isArray(options.path) ? options.path : null);
  if (win && openPath && openPath.length) await openDocumentPath(win, openPath);
  return win;
}

function resetDocument(win) {
  state.title = 'Untitled document';
  state.path = null;
  state.format = 'docx';
  state.dirty = false;
  state.readonly = false;
  state.lastSaved = null;
  state.page = { size: 'letter', orientation: 'portrait', width: 816, height: 1056, marginT: 96, marginR: 96, marginB: 96, marginL: 96, color: '#ffffff' };
  const editor = win.element.querySelector('.words-editor');
  const layer = win.element.querySelector('.words-object-layer');
  if (editor) editor.innerHTML = '';
  if (layer) layer.innerHTML = '';
  win.element.querySelectorAll('.words-hf').forEach(el => { el.innerHTML = ''; el.hidden = true; });
  applyTheme(win);
  applyPage(win);
  setZoom(win, state.settings.zoom || 100);
  updateTitle(win);
  applyReadonly(win);
}

function applyReadonly(win) {
  const editor = win.element.querySelector('.words-editor');
  if (editor) editor.setAttribute('contenteditable', state.readonly ? 'false' : 'true');
  win.element.querySelectorAll('.words-hf').forEach(el => el.setAttribute('contenteditable', state.readonly ? 'false' : 'true'));
  win.element.querySelectorAll('[data-action="readonly"]').forEach(btn => btn.classList.toggle('active', state.readonly));
  updateToolbarState(win);
}

function editorOf(win) { return win.element.querySelector('.words-editor'); }

function focusEditor(win) {
  const editor = editorOf(win);
  if (!editor) return;
  editor.focus({ preventScroll: true });
}

function exec(win, command, value = null) {
  if (state.readonly) return;
  restoreSelection(win);
  focusEditor(win);
  try { document.execCommand('styleWithCSS', false, true); } catch (_) { /* not all commands support it */ }
  document.execCommand(command, false, value);
  onEdited(win);
}

function onEdited(win) {
  setDirty(win, true);
  updateStats(win);
  updateToolbarState(win);
}

function blockOf(node, editor) {
  let el = node?.nodeType === 1 ? node : node?.parentElement;
  while (el && el !== editor) {
    if (/^(P|H1|H2|H3|H4|H5|H6|BLOCKQUOTE|LI|DIV)$/.test(el.tagName)) return el;
    el = el.parentElement;
  }
  return null;
}

function insertNode(win, node) {
  const editor = editorOf(win);
  focusEditor(win);
  const selection = window.getSelection();
  if (selection && selection.rangeCount && editor.contains(selection.anchorNode)) {
    const range = selection.getRangeAt(0);
    range.deleteContents();
    range.insertNode(node);
    range.setStartAfter(node);
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);
  } else {
    editor.appendChild(node);
  }
  onEdited(win);
}

// Renders a line break followed by a fresh paragraph at the caret.
function insertPageBreak(win) {
  const br = document.createElement('div');
  br.className = 'words-page-break';
  br.contentEditable = 'false';
  br.innerHTML = '<span>Page break</span>';
  const p = document.createElement('p');
  p.innerHTML = '<br>';
  insertNode(win, br);
  const selection = window.getSelection();
  if (selection && selection.rangeCount) {
    const range = selection.getRangeAt(0);
    range.insertNode(p);
    range.setStart(p, 0);
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);
  }
  updateStats(win);
}

async function insertTable(win) {
  const values = await Popup.forum('Insert table', [
    { key: 'cols', label: 'Columns', type: 'number', value: '3' },
    { key: 'rows', label: 'Rows', type: 'number', value: '3' },
    { key: 'header', label: 'Header row', type: 'select', value: 'yes', options: [{ value: 'yes', label: 'With header row' }, { value: 'no', label: 'No header row' }] },
  ]);
  if (!values) return;
  restoreSelection(win);
  const cols = clamp(parseInt(values.cols, 10) || 3, 1, 12);
  const rows = clamp(parseInt(values.rows, 10) || 3, 1, 80);
  const table = document.createElement('table');
  const head = document.createElement('thead');
  const body = document.createElement('tbody');
  const makeRow = (tag, cellTag) => {
    const tr = document.createElement(tag);
    for (let c = 0; c < cols; c++) {
      const cell = document.createElement(cellTag);
      cell.innerHTML = '<br>';
      tr.appendChild(cell);
    }
    return tr;
  };
  if (values.header === 'yes') head.appendChild(makeRow('tr', 'th'));
  for (let r = 0; r < rows; r++) body.appendChild(makeRow('tr', 'td'));
  if (head.children.length) table.appendChild(head);
  table.appendChild(body);
  insertNode(win, table);
  const after = document.createElement('p');
  after.innerHTML = '<br>';
  table.after(after);
}

async function insertImage(win) {
  if (!ensureFolder(DOCS())) return;
  const path = await FilePicker.open({
    title: 'Insert picture',
    confirmLabel: 'Insert',
    extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp'],
    startPath: DOCS(),
    appId: APP_ID,
    allowUpload: true,
    uploadPath: DOCS(),
  });
  if (!path) return;
  const blob = await FileSystem.readFileBlob(path);
  if (!blob) { Popup.error('Insert picture', 'That picture could not be read.'); return; }
  const url = await new Promise(resolve => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => resolve('');
    reader.readAsDataURL(blob);
  });
  if (!url) { Popup.error('Insert picture', 'That picture could not be read.'); return; }
  addObject(win, { type: 'image', src: url, alt: path[path.length - 1], width: 280, height: 190 });
}

let objectSeq = 0;
function nextObjectId() { return `obj-${Date.now().toString(36)}-${(++objectSeq).toString(36)}`; }

function addObject(win, spec) {
  const layer = win.element.querySelector('.words-object-layer');
  const paper = win.element.querySelector('.words-paper');
  if (!layer || !paper) return null;
  const data = {
    id: spec.id || nextObjectId(),
    type: spec.type || 'shape',
    shape: spec.shape || (spec.type === 'shape' ? 'rectangle' : null),
    src: spec.src || null,
    alt: spec.alt || '',
    left: Number.isFinite(spec.left) ? spec.left : 60 + (objectSeq % 5) * 24,
    top: Number.isFinite(spec.top) ? spec.top : 80 + (objectSeq % 5) * 24,
    width: spec.width || 180,
    height: spec.height || 120,
    rotation: Number(spec.rotation) || 0,
    zIndex: spec.zIndex || (2 + layer.children.length),
  };
  const el = buildObjectElement(win, data);
  if (!el) return null;
  layer.appendChild(el);
  selectObject(win, el);
  onEdited(win);
  return el;
}

function buildObjectElement(win, data) {
  const el = document.createElement('div');
  el.className = 'words-object';
  el.dataset.objectId = data.id;
  el.dataset.objectType = data.type;
  if (data.shape) el.dataset.shape = data.shape;
  if (data.src) el.dataset.src = data.src;
  el.dataset.alt = data.alt || '';
  el.dataset.rotation = String(data.rotation || 0);
  el.style.left = `${data.left}px`;
  el.style.top = `${data.top}px`;
  el.style.width = `${data.width}px`;
  el.style.height = `${data.height}px`;
  el.style.zIndex = String(data.zIndex || 2);
  if (data.rotation) el.style.transform = `rotate(${data.rotation}deg)`;
  el.setAttribute('aria-label', data.type === 'image' ? (data.alt || 'Image') : 'Shape');
  if (data.type === 'image') {
    if (!/^data:image\/(png|jpe?g|gif|webp|bmp);base64,/i.test(String(data.src || ''))) return null;
    const img = document.createElement('img');
    img.src = data.src || '';
    img.alt = data.alt || 'Document image';
    img.draggable = false;
    el.appendChild(img);
  } else {
    const shape = document.createElement('div');
    shape.className = `words-shape words-shape-${data.shape || 'rectangle'}`;
    el.appendChild(shape);
  }
  const bar = document.createElement('div');
  bar.className = 'words-object-controls';
  bar.contentEditable = 'false';
  bar.innerHTML = `<button data-object-action='front' title='Bring to front'>⤒</button><button data-object-action='back' title='Send to back'>⤓</button><button data-object-action='delete' title='Delete'>×</button>`;
  el.appendChild(bar);
  const handle = document.createElement('div');
  handle.className = 'words-resize-handle';
  el.appendChild(handle);
  bindObject(win, el);
  return el;
}

function selectObject(win, el) {
  win.element.querySelectorAll('.words-object.selected').forEach(o => o.classList.remove('selected'));
  if (el) el.classList.add('selected');
}

// Object dragging runs in visual pixels; the paper is scaled by the page zoom
// and the whole body by Scaling, so every delta is divided by that product.
function paperScale(paper) {
  const rect = paper.getBoundingClientRect();
  const width = parseFloat(window.getComputedStyle(paper).width) || paper.offsetWidth || 1;
  return rect.width / width || 1;
}

function bindObject(win, el) {
  const start = (mode) => (event) => {
    if (state.readonly) return;
    if (event.button !== undefined && event.button !== 0) return;
    const paper = win.element.querySelector('.words-paper');
    if (!paper) return;
    event.preventDefault();
    event.stopPropagation();
    selectObject(win, el);
    const scale = paperScale(paper);
    const originX = parseFloat(el.style.left) || 0;
    const originY = parseFloat(el.style.top) || 0;
    const originW = parseFloat(el.style.width) || 180;
    const originH = parseFloat(el.style.height) || 120;
    const pointerX = event.clientX;
    const pointerY = event.clientY;
    el.setPointerCapture?.(event.pointerId);
    const move = (e) => {
      const dx = (e.clientX - pointerX) / scale;
      const dy = (e.clientY - pointerY) / scale;
      if (mode === 'resize') {
        const w = clamp(Math.round(originW + dx), 32, paper.clientWidth - 8);
        const h = clamp(Math.round(originH + dy), 32, 4000);
        el.style.width = `${w}px`;
        el.style.height = `${h}px`;
      } else {
        const maxX = Math.max(0, paper.clientWidth - originW);
        const maxY = Math.max(0, paper.clientHeight - originH);
        el.style.left = `${clamp(Math.round(originX + dx), 0, maxX)}px`;
        el.style.top = `${clamp(Math.round(originY + dy), 0, maxY)}px`;
      }
    };
    const end = () => {
      el.releasePointerCapture?.(event.pointerId);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', end);
      el.removeEventListener('pointercancel', end);
      onEdited(win);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  };
  el.addEventListener('pointerdown', (event) => {
    if (state.readonly) return;
    const action = event.target.closest('[data-object-action]')?.dataset.objectAction;
    if (action) {
      event.preventDefault();
      event.stopPropagation();
      if (action === 'delete') { el.remove(); }
      else if (action === 'front') { el.style.zIndex = String(Math.max(0, ...[...el.parentElement.children].map(c => parseInt(c.style.zIndex || '2', 10) || 2)) + 1); }
      else if (action === 'back') { el.style.zIndex = '1'; }
      onEdited(win);
      return;
    }
    if (event.target.classList.contains('words-resize-handle')) start('resize')(event);
    else start('move')(event);
  });
}

function restoreObjects(win, objects) {
  const layer = win.element.querySelector('.words-object-layer');
  if (!layer) return;
  layer.innerHTML = '';
  for (const spec of Array.isArray(objects) ? objects : []) {
    if (!spec || !spec.id) continue;
    addObject(win, spec);
  }
  selectObject(win, null);
}

async function insertShape(win) {
  const choice = await Popup.pick('Insert shape', 'Choose a shape to drop on the page.', [
    { label: 'Rectangle' }, { label: 'Rounded rectangle' }, { label: 'Circle' }, { label: 'Ellipse' }, { label: 'Triangle' }, { label: 'Arrow' },
  ].map((item, index) => ({ label: item.label, index })));
  if (choice === null || choice === undefined) return;
  const shapes = ['rectangle', 'rounded', 'circle', 'ellipse', 'triangle', 'arrow'];
  const shape = shapes[choice.index] || 'rectangle';
  const round = shape === 'circle' || shape === 'ellipse' ? 110 : 96;
  addObject(win, { type: 'shape', shape, width: shape === 'arrow' ? 200 : round, height: round });
}

async function insertLink(win) {
  const values = await Popup.forum('Insert link', [
    { key: 'text', label: 'Text to display', value: (window.getSelection()?.toString() || '').trim() },
    { key: 'url', label: 'Address (https://…)', value: 'https://' },
  ]);
  if (!values) return;
  restoreSelection(win);
  let text = String(values.text || '').trim();
  let url = String(values.url || '').trim();
  if (!/^https?:\/\//i.test(url)) { Popup.warn('Insert link', 'Enter an address that starts with http:// or https://.'); return; }
  if (!text) { text = url; }
  insertLinkText(win, text, url);
}

function insertLinkText(win, text, url) {
  const editor = editorOf(win);
  focusEditor(win);
  const selection = window.getSelection();
  const a = document.createElement('a');
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener';
  a.textContent = text;
  if (selection && selection.rangeCount && editor.contains(selection.anchorNode) && !selection.isCollapsed) {
    const range = selection.getRangeAt(0);
    range.deleteContents();
    range.insertNode(a);
    range.setStartAfter(a);
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);
  } else if (selection && selection.rangeCount && editor.contains(selection.anchorNode)) {
    const range = selection.getRangeAt(0);
    range.insertNode(a);
    range.setStartAfter(a);
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);
  } else {
    const p = document.createElement('p');
    p.appendChild(a);
    editor.appendChild(p);
  }
  onEdited(win);
}

function insertSymbol(win) {
  const symbols = ['©', '®', '™', '€', '£', '¥', '§', '¶', '•', '—', '–', '…', '°', '±', '×', '÷', '≈', '≤', '≥', 'µ', 'Ω', '√', '∞', '←', '→', '↑', '↓', '★', '☆', '✓', '♥', '☺'];
  const menu = symbols.map(sym => ({ label: `<span style='font-size:16px'>${sym}</span>`, action: () => { restoreSelection(win); insertNode(win, document.createTextNode(sym)); } }));
  const rect = win.element.querySelector('.words-root').getBoundingClientRect();
  ContextMenu.show(rect.left + 40, rect.top + 120, menu);
}

async function insertDate(win) {
  const values = await Popup.forum('Date and time', [
    { key: 'name', label: 'Date/time', type: 'select', value: 'full', options: [
      { value: 'full', label: 'Month D, YYYY' },
      { value: 'short', label: 'MM/DD/YYYY' },
      { value: 'time', label: 'Time (HH:MM)' },
      { value: 'both', label: 'Date and time' },
    ] },
  ]);
  if (!values) return;
  restoreSelection(win);
  const now = new Date();
  const date = now.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
  const time = now.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  const text = values.name === 'short' ? now.toLocaleDateString() : values.name === 'time' ? time : values.name === 'both' ? `${date} ${time}` : date;
  insertNode(win, document.createTextNode(text));
}

function toggleBullets(win) { exec(win, 'insertUnorderedList'); }
function toggleNumbers(win) { exec(win, 'insertOrderedList'); }

function setBlockStyle(win, tag) {
  if (!tag || state.readonly) return;
  restoreSelection(win);
  const editor = editorOf(win);
  const selection = window.getSelection();
  const block = blockOf(selection?.anchorNode, editor);
  if (!block) return;
  focusEditor(win);
  document.execCommand('formatBlock', false, tag === 'P' ? 'p' : tag.toLowerCase());
  onEdited(win);
}

function applyBlockStyle(win, prop, value) {
  if (state.readonly || !value) return;
  restoreSelection(win);
  const editor = editorOf(win);
  const selection = window.getSelection();
  const blocks = new Set();
  const add = node => { const b = blockOf(node, editor); if (b) blocks.add(b); };
  add(selection?.anchorNode);
  add(selection?.focusNode);
  if (selection && selection.rangeCount && !selection.isCollapsed) {
    const range = selection.getRangeAt(0);
    editor.querySelectorAll('p,div,h1,h2,h3,h4,li,blockquote').forEach(el => { if (range.intersectsNode(el)) blocks.add(el); });
  }
  if (!blocks.size) return;
  for (const block of blocks) block.style[prop] = String(value);
  onEdited(win);
}

function applyLineHeight(win, value) { applyBlockStyle(win, 'lineHeight', value); }

function changeFontSizeBy(win, delta) {
  if (state.readonly) return;
  restoreSelection(win);
  focusEditor(win);
  const selection = window.getSelection();
  let node = selection?.anchorNode;
  while (node && node.nodeType !== 1) node = node.parentElement;
  const current = node ? parseFloat(window.getComputedStyle(node).fontSize) || 15 : 15;
  applyFontSize(win, clamp(Math.round(current + delta), 8, 72));
}

function caseTransform(mode, text) {
  if (mode === 'upper') return text.toUpperCase();
  if (mode === 'lower') return text.toLowerCase();
  if (mode === 'title') return text.toLowerCase().replace(/\b[\w']+/g, w => w.charAt(0).toUpperCase() + w.slice(1));
  // sentence: lower everything, then capitalise sentence starts
  return text.toLowerCase().replace(/(^\s*)[a-z]/, (m, ws) => ws + m.trim().toUpperCase())
    .replace(/([.!?]\s+)[a-z]/g, (m, pre) => pre + m.slice(pre.length).toUpperCase());
}

function changeCase(win, mode) {
  if (state.readonly) return;
  restoreSelection(win);
  focusEditor(win);
  const selection = window.getSelection();
  const editor = editorOf(win);
  if (!selection?.rangeCount || !editor.contains(selection.anchorNode)) return;
  let range = selection.getRangeAt(0).cloneRange();
  if (range.collapsed) {
    const node = range.startContainer;
    if (node.nodeType !== 3) { setStatus(win, 'Select text to change its case'); return; }
    const text = node.nodeValue || '';
    let start = range.startOffset;
    let end = range.startOffset;
    while (start > 0 && /[\w']/.test(text[start - 1])) start--;
    while (end < text.length && /[\w']/.test(text[end])) end++;
    if (start === end) { setStatus(win, 'Select text to change its case'); return; }
    range.setStart(node, start);
    range.setEnd(node, end);
  }
  const segments = [];
  for (const node of textNodes(editor)) {
    if (!range.intersectsNode(node)) continue;
    let start = 0;
    let end = node.nodeValue.length;
    if (range.startContainer === node) start = range.startOffset;
    if (range.endContainer === node) end = range.endOffset;
    if (end > start) segments.push({ node, start, end, orig: node.nodeValue.slice(start, end) });
  }
  if (!segments.length) return;
  const changed = caseTransform(mode, segments.map(s => s.orig).join(''));
  let at = 0;
  for (const seg of segments) {
    const piece = changed.slice(at, at + seg.orig.length);
    seg.node.nodeValue = seg.node.nodeValue.slice(0, seg.start) + piece + seg.node.nodeValue.slice(seg.end);
    at += seg.orig.length;
  }
  onEdited(win);
}

function changeCaseMenu(win, sourceEl) {
  const rect = sourceEl?.getBoundingClientRect?.();
  const items = [
    { label: 'Sentence case', action: () => changeCase(win, 'sentence') },
    { label: 'lowercase', action: () => changeCase(win, 'lower') },
    { label: 'UPPERCASE', action: () => changeCase(win, 'upper') },
    { label: 'Capitalize Each Word', action: () => changeCase(win, 'title') },
  ];
  if (rect) ContextMenu.show(rect.left, rect.bottom + 4, items);
}

function setColumns(win, count) {
  state.page.columns = clamp(Number(count) || 1, 1, 3);
  applyPage(win);
  persistSettings();
  onEdited(win);
  setStatus(win, state.page.columns === 1 ? 'One column' : `${state.page.columns} columns`);
}

function toggleHf(win, kind) {
  const el = win.element.querySelector(`.words-hf[data-hf='${kind}']`);
  if (!el) return;
  el.hidden = !el.hidden;
  updateFields(win);
  if (!el.hidden) {
    el.focus({ preventScroll: true });
    const range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(false);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    setStatus(win, kind === 'header' ? 'Type in the header area at the top of the page' : 'Type in the footer area at the bottom of the page');
  } else {
    setStatus(win, `${kind === 'header' ? 'Header' : 'Footer'} hidden - click its button again to show it`);
    focusEditor(win);
  }
  onEdited(win);
}

function insertField(win, kind) {
  if (state.readonly) return;
  restoreSelection(win);
  const existing = window.getSelection();
  const anchorInEditable = existing?.rangeCount && (editorOf(win).contains(existing.anchorNode) || existing.anchorNode?.parentElement?.closest?.('.words-hf'));
  if (!anchorInEditable) focusEditor(win);
  const span = document.createElement('span');
  span.className = 'words-field';
  span.contentEditable = 'false';
  span.dataset.field = kind;
  span.textContent = kind === 'numpages' ? '1' : kind === 'date' ? new Date().toLocaleDateString() : '1';
  const selection = window.getSelection();
  const hf = selection?.anchorNode && win.element.contains(selection.anchorNode) ? selection.anchorNode.parentElement?.closest?.('.words-hf') : null;
  if (selection?.rangeCount && (hf || editorOf(win).contains(selection.anchorNode))) {
    const range = selection.getRangeAt(0);
    range.deleteContents();
    range.insertNode(span);
    range.setStartAfter(span);
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);
  } else {
    editorOf(win).appendChild(span);
  }
  lastSelection = captureSelection(win);
  updateFields(win);
  onEdited(win);
}

function insertTextBox(win) {
  if (state.readonly) return;
  restoreSelection(win);
  const box = document.createElement('div');
  box.className = 'words-textbox';
  box.innerHTML = '<p>Type your text box content here.</p>';
  insertNode(win, box);
  const p = box.querySelector('p');
  if (p) {
    const range = document.createRange();
    range.selectNodeContents(p);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  }
  onEdited(win);
}

function applyColor(win, kind, color) {
  restoreSelection(win);
  if (!/^#[0-9a-f]{6}$/i.test(String(color))) return;
  if (kind === 'highlight') exec(win, 'hiliteColor', color);
  else exec(win, 'foreColor', color);
}

function applyZoomStep(win, step) { setZoom(win, state.zoom + step); persistSettings(); }

function toggleRuler(win) {
  state.settings.ruler = !state.settings.ruler;
  renderRuler(win);
  persistSettings();
}

function setView(win, view) {
  state.settings.view = view === 'web' ? 'web' : 'print';
  const root = win.element.querySelector('.words-root');
  if (root) root.dataset.view = state.settings.view;
  win.element.querySelectorAll('.words-view-btn').forEach(btn => btn.classList.toggle('active', btn.dataset.view === state.settings.view));
  applyPage(win);
  persistSettings();
}

function toggleFocus(win) {
  const root = win.element.querySelector('.words-root');
  if (!root) return;
  root.classList.toggle('focus');
  if (root.classList.contains('focus')) focusEditor(win);
}

function toggleReadonly(win) {
  state.readonly = !state.readonly;
  state.settings.readonly = state.readonly;
  applyReadonly(win);
  persistSettings();
  setStatus(win, state.readonly ? 'Reading view on - editing is locked' : 'Editing enabled');
}

function toggleSpellcheck(win, force) {
  const editor = editorOf(win);
  if (!editor) return;
  state.settings.spellcheck = force === undefined ? !(state.settings.spellcheck !== false) : !!force;
  editor.spellcheck = state.settings.spellcheck;
  win.element.querySelectorAll('[data-action="spellcheck"]').forEach(btn => btn.classList.toggle('active', editor.spellcheck));
  setStatus(win, editor.spellcheck ? 'Spellcheck on' : 'Spellcheck off');
  persistSettings();
}

async function showCount(win) {
  updateStats(win);
  const s = state.stats || { words: 0, chars: 0, paragraphs: 0, pages: 1 };
  const html = `<div style='display:grid;grid-template-columns:auto auto;gap:6px 22px;font-size:12.5px'><span>Pages</span><b style='text-align:right'>${s.pages}</b><span>Words</span><b style='text-align:right'>${s.words}</b><span>Characters (no spaces)</span><b style='text-align:right'>${s.chars}</b><span>Paragraphs</span><b style='text-align:right'>${s.paragraphs}</b></div>`;
  await Popup.custom('Word count', html, [{ label: 'Close', value: true, primary: true }]);
}

async function pageSetup(win, mode) {
  if (mode === 'size') {
    const keys = Object.keys(PAGE_SIZES);
    const choice = await Popup.pick('Page size', 'Choose the paper size for this document.', keys.map(k => ({ label: PAGE_SIZES[k].label, value: k })));
    if (!choice || !choice.value) return;
    let { w, h } = PAGE_SIZES[choice.value];
    if (state.page.orientation === 'landscape') [w, h] = [h, w];
    state.page = { ...state.page, size: choice.value, width: w, height: h };
  } else if (mode === 'orientation') {
    const choice = await Popup.pick('Orientation', 'How should the page be laid out?', [{ label: 'Portrait', value: 'portrait' }, { label: 'Landscape', value: 'landscape' }]);
    if (!choice || !choice.value) return;
    const base = PAGE_SIZES[state.page.size] || PAGE_SIZES.letter;
    state.page = { ...state.page, orientation: choice.value, width: choice.value === 'landscape' ? base.h : base.w, height: choice.value === 'landscape' ? base.w : base.h };
  } else if (mode === 'margins') {
    const choice = await Popup.pick('Margins', 'Choose the margin preset.', [
      { label: 'Normal (1 in)', value: [96, 96, 96, 96] },
      { label: 'Narrow (0.5 in)', value: [48, 48, 48, 48] },
      { label: 'Moderate (1 in top/bottom, 0.75 in sides)', value: [96, 72, 96, 72] },
      { label: 'Wide (1 in top/bottom, 2 in sides)', value: [96, 192, 96, 192] },
    ]);
    if (!choice || !choice.value) return;
    const [t, r, b, l] = choice.value;
    state.page = { ...state.page, marginT: t, marginR: r, marginB: b, marginL: l };
  } else if (mode === 'color') {
    const names = Object.keys(PAGE_COLORS);
    const choice = await Popup.pick('Page color', 'Choose a background colour for the page.', names.map(name => ({ label: `<span style='display:inline-flex;align-items:center;gap:8px'><i style='width:14px;height:14px;border:1px solid #bbb;border-radius:2px;background:${PAGE_COLORS[name]};display:inline-block'></i>${name}</span>`, value: name })));
    if (!choice || !choice.value) return;
    state.page = { ...state.page, color: PAGE_COLORS[choice.value] };
  }
  applyPage(win);
  persistSettings();
  onEdited(win);
}
function buildToc(win) {
  const editor = editorOf(win);
  const headings = [...editor.querySelectorAll('h1,h2,h3')].filter(h => h.closest('.words-toc') === null && (h.textContent || '').trim());
  const toc = document.createElement('div');
  toc.className = 'words-toc';
  toc.contentEditable = 'false';
  const title = document.createElement('p');
  title.className = 'words-toc-title';
  title.textContent = 'Contents';
  toc.appendChild(title);
  if (!headings.length) {
    const empty = document.createElement('p');
    empty.textContent = 'Add headings to build a table of contents.';
    toc.appendChild(empty);
  }
  headings.forEach((heading, index) => {
    const level = Number(heading.tagName[1]);
    heading.id = heading.id || `toc-${index + 1}`;
    const item = document.createElement('p');
    item.className = `words-toc-item toc-${Math.min(3, level)}`;
    const link = document.createElement('a');
    link.href = `#${heading.id}`;
    link.textContent = (heading.textContent || '').trim();
    link.dataset.tocTarget = heading.id;
    item.appendChild(link);
    toc.appendChild(item);
  });
  return toc;
}

function insertToc(win) {
  const editor = editorOf(win);
  const existing = editor.querySelector('.words-toc');
  const toc = buildToc(win);
  if (existing) { existing.replaceWith(toc); setStatus(win, 'Table of contents updated'); }
  else { editor.insertBefore(toc, editor.firstChild); setStatus(win, 'Table of contents inserted'); }
  onEdited(win);
}
function currentPathLabel() {
  if (!state.path) return 'Not saved';
  return state.path.slice(0, -1).join(' > ') || state.path.join(' > ');
}

function htmlPayload(win) {
  const editor = editorOf(win);
  const body = editor.innerHTML;
  const meta = encodeMeta(docMeta(win));
  return documentShell(state.title, body, meta);
}

function detectFormat(name) {
  const ext = String(name || '').split('.').pop().toLowerCase();
  if (ext === 'docx') return 'docx';
  if (ext === 'md' || ext === 'markdown') return 'md';
  if (ext === 'txt') return 'txt';
  if (ext === 'doc') return 'html';
  return 'html';
}

async function saveDocument(win, saveAs) {
  const editor = editorOf(win);
  let path = state.path;
  let format = state.format;
  let fileName = state.path ? state.path[state.path.length - 1] : `${state.title}.docx`;
  if (!path || saveAs) {
    const result = await SavePrompt.show({
      defaultName: fileName.replace(/\.(docx|html|md|txt)$/i, '') + `.${state.path ? path[path.length - 1].split('.').pop() : (state.format === 'docx' ? 'docx' : state.format === 'md' ? 'md' : 'html')}`,
      defaultPath: DOCS(),
      extensions: [
        { value: 'docx', label: 'Word Document' },
        { value: 'html', label: 'Web Page (Words)' },
        { value: 'md', label: 'Markdown' },
        { value: 'txt', label: 'Plain Text' },
      ],
      parentApp: APP_ID,
    });
    if (!result) return false;
    path = [...result.path, result.fullName];
    fileName = result.fullName;
    format = detectFormat(result.fullName);
  }
  const parent = path.slice(0, -1);
  const name = path[path.length - 1];
  if (!ensureFolder(parent)) { Popup.error('Save', 'That folder is not available.'); return false; }
  try {
    if (format === 'docx') {
      const blob = makeDocx({ title: state.title, html: editor.innerHTML, page: state.page, headerHtml: hfHtml(win, 'header'), footerHtml: hfHtml(win, 'footer'), images: collectObjects(win).filter(o => o.type === 'image') });
      const ok = await FileSystem.writeFileBlob(parent, name, blob, 'docx');
      if (!ok) throw new Error('write failed');
    } else {
      const text = format === 'txt' ? plainText(editor.innerHTML) : format === 'md' ? htmlToMarkdown(editor.innerHTML) : htmlPayload(win);
      const ok = FileSystem.itemExists(path) ? FileSystem.writeFile(path, text) : FileSystem.createFile(parent, name, text, name.split('.').pop().toLowerCase());
      if (!ok) throw new Error('write failed');
    }
  } catch (error) {
    Popup.error('Save', 'The document could not be saved. ' + (error?.message || ''));
    return false;
  }
  state.path = path;
  state.format = format;
  state.title = name.replace(/\.[^.]+$/, '');
  state.lastSaved = Date.now();
  state.dirty = false;
  updateTitle(win);
  setStatus(win, `Saved to ${currentPathLabel()}`);
  recordRecent(win);
  clearDraft();
  return true;
}

async function openFile(win) {
  if (state.dirty) {
    const answer = await promptSave(win, 'before opening another document');
    if (!answer) return;
    if (answer === 'save' && !(await saveDocument(win, false))) return;
  }
  if (!ensureFolder(DOCS())) return;
  const path = await FilePicker.open({
    title: 'Open document',
    confirmLabel: 'Open',
    extensions: ['docx', 'html', 'htm', 'md', 'markdown', 'txt', 'doc'],
    startPath: DOCS(),
    appId: APP_ID,
    allowUpload: true,
    uploadPath: DOCS(),
  });
  if (path) await loadPath(win, path);
}

async function loadPath(win, path) {
  const name = path[path.length - 1];
  const ext = name.split('.').pop().toLowerCase();
  try {
    if (ext === 'docx') {
      const blob = await FileSystem.readFileBlob(path);
      if (!blob) throw new Error('The file could not be read.');
      const parsed = await readDocx(blob);
      const editor = editorOf(win);
      editor.innerHTML = sanitizeHtml(parsed.html);
      if (parsed.page) state.page = { ...state.page, ...parsed.page, size: 'custom', orientation: parsed.page.width > parsed.page.height ? 'landscape' : 'portrait' };
      applyHf(win, { headerOn: !!(parsed.headerHtml || '').trim(), footerOn: !!(parsed.footerHtml || '').trim(), headerHtml: parsed.headerHtml || '', footerHtml: parsed.footerHtml || '' });
      restoreObjects(win, []);
    } else {
      const raw = await FileSystem.readTextFile(path);
      if (raw === null) throw new Error('The file could not be read.');
      if (ext === 'md' || ext === 'markdown') {
        editorOf(win).innerHTML = sanitizeHtml(markdownToHtml(raw));
        applyHf(win, { headerOn: false, footerOn: false, headerHtml: '', footerHtml: '' });
        restoreObjects(win, []);
      } else if (ext === 'txt') {
        const html = raw.split(/\n{2,}/).map(block => `<p>${esc(block.trim()).replace(/\n/g, '<br>')}</p>`).join('');
        editorOf(win).innerHTML = html;
        applyHf(win, { headerOn: false, footerOn: false, headerHtml: '', footerHtml: '' });
        restoreObjects(win, []);
      } else {
        const parsed = parsePayload(raw);
        editorOf(win).innerHTML = parsed.html;
        if (parsed.meta?.page) state.page = { ...state.page, ...parsed.meta.page };
        applyHf(win, parsed.meta?.hf);
        restoreObjects(win, parsed.meta?.objects || []);
      }
    }
  } catch (error) {
    Popup.error('Open document', error?.message || 'That document could not be opened.');
    return;
  }
  state.path = path;
  state.format = detectFormat(name);
  state.title = name.replace(/\.[^.]+$/, '');
  state.dirty = false;
  applyPage(win);
  applyTheme(win);
  updateTitle(win);
  updateStats(win);
  recordRecent(win);
  clearDraft();
  setStatus(win, `Opened from ${currentPathLabel()}`);
}

async function newDocument(win) {
  const answer = await promptSave(win, 'before starting a new document');
  if (!answer) return;
  if (answer === 'save' && !(await saveDocument(win, false))) return;
  resetDocument(win);
  clearDraft();
  focusEditor(win);
  setStatus(win, 'New document');
}
async function exportAs(win, format) {
  const editor = editorOf(win);
  const result = await SavePrompt.show({
    defaultName: `${state.title}.${format}`,
    defaultPath: DOCS(),
    extensions: [{ value: format, label: format.toUpperCase() }],
    parentApp: APP_ID,
  });
  if (!result) return;
  const parent = result.path;
  if (!ensureFolder(parent)) return;
  try {
    if (format === 'docx') {
      const blob = makeDocx({ title: state.title, html: editor.innerHTML, page: state.page, headerHtml: hfHtml(win, 'header'), footerHtml: hfHtml(win, 'footer'), images: collectObjects(win).filter(o => o.type === 'image') });
      await FileSystem.writeFileBlob(parent, result.fullName, blob, 'docx');
    } else {
      const text = format === 'txt' ? plainText(editor.innerHTML) : format === 'md' ? htmlToMarkdown(editor.innerHTML) : htmlPayload(win);
      const path = [...parent, result.fullName];
      if (FileSystem.itemExists(path)) FileSystem.writeFile(path, text);
      else FileSystem.createFile(parent, result.fullName, text, format);
    }
    setStatus(win, `Exported ${result.fullName}`);
  } catch (error) {
    Popup.error('Export', error?.message || 'The document could not be exported.');
  }
}

function printDocument(win) {
  const editor = editorOf(win);
  const layer = win.element.querySelector('.words-object-layer');
  const p = state.page;
  const width = Number(p.width) || 816;
  const height = Number(p.height) || 1056;
  const objects = layer ? layer.innerHTML : '';
  const html = `<!doctype html><html><head><meta charset='utf-8'><title>${esc(state.title)}</title><style>
    @page { size: ${width / 96}in ${height / 96}in; margin: 0; }
    html, body { margin: 0; padding: 0; background: #fff; }
    body { font-family: Aptos, Calibri, 'Segoe UI', sans-serif; color: #1f1f1f; font-size: 11pt; line-height: 1.5; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .page { width: ${width}px; min-height: ${height}px; box-sizing: border-box; padding: ${p.marginT}px ${p.marginR}px ${p.marginB}px ${p.marginL}px; background: ${p.color || '#fff'}; position: relative; }
    .content { position: relative; z-index: 1; }
    .objects { position: absolute; inset: 0; z-index: 2; pointer-events: none; }
    .objects .words-object { position: absolute; border: 0 !important; }
    .objects .words-object-controls, .objects .words-resize-handle { display: none !important; }
    h1 { color: #2b579a; font-size: 22pt; } h2 { color: #2b579a; font-size: 16pt; } h3 { color: #2b579a; font-size: 13pt; }
    table { border-collapse: collapse; width: 100%; } td, th { border: 1px solid #999; padding: 4pt 6pt; vertical-align: top; } th { background: #dce6f1; }
    blockquote { border-left: 3pt solid #2b579a; background: #f4f7fb; margin: 8pt 0; padding: 4pt 8pt; }
    img { max-width: 100%; height: auto; }
    .words-page-break { break-after: page; page-break-after: always; border: 0; height: 0; margin: 0; }
    .words-page-break span { display: none; }
    .words-textbox { border: 1.5pt solid #2b579a; background: #f4f7fb; border-radius: 4pt; padding: 8pt 10pt; margin: 0 0 8pt; }
    .words-field { background: transparent; }
    .hf-print { position: absolute; left: ${p.marginL}px; right: ${p.marginR}px; font-size: 9pt; color: #444; }
    .hf-print-header { top: ${Math.round(p.marginT / 3)}px; }
    .hf-print-footer { bottom: ${Math.round(p.marginB / 3)}px; }
    .words-object-controls, .words-resize-handle { display: none !important; }
  </style></head><body><div class='page'>${hfHtml(win, 'header') ? `<div class='hf-print hf-print-header'>${hfHtml(win, 'header')}</div>` : ''}<div class='content'${state.page.columns > 1 ? ` style='column-count:${state.page.columns};column-gap:36px'` : ''}>${editor.innerHTML}</div><div class='objects'>${objects}</div>${hfHtml(win, 'footer') ? `<div class='hf-print hf-print-footer'>${hfHtml(win, 'footer')}</div>` : ''}</div></body></html>`;
  const frame = document.createElement('iframe');
  frame.setAttribute('title', 'Print preview');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:2px;height:2px;opacity:0;border:0;pointer-events:none;';
  document.body.appendChild(frame);
  const remove = () => frame.remove();
  frame.onload = () => {
    setTimeout(() => {
      try {
        frame.contentWindow.focus();
        frame.contentWindow.print();
      } finally {
        setTimeout(remove, 1200);
      }
    }, 280);
  };
  frame.srcdoc = html;
}

function showFind(win, replace) {
  const bar = win.element.querySelector('.words-findbar');
  if (!bar) return;
  bar.hidden = false;
  rebuildFind(win);
  if (replace) bar.querySelector('[data-replace]')?.focus();
  else { const input = bar.querySelector('[data-find]'); if (input) { input.focus(); input.select(); } }
}

function closeFind(win) {
  const bar = win.element.querySelector('.words-findbar');
  if (bar) bar.hidden = true;
  findState = { matches: [], index: -1, query: '' };
  focusEditor(win);
}

function textNodes(editor) {
  const out = [];
  const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      if (!node.nodeValue || !node.nodeValue.length) return NodeFilter.FILTER_REJECT;
      if (node.parentElement?.closest('.words-object-layer, script, style')) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  while (walker.nextNode()) out.push(walker.currentNode);
  return out;
}

function rebuildFind(win) {
  const bar = win.element.querySelector('.words-findbar');
  if (!bar || bar.hidden) return;
  const editor = editorOf(win);
  const query = bar.querySelector('[data-find]')?.value || '';
  const caseSensitive = !!bar.querySelector('[data-find-case]')?.checked;
  findState.query = `${caseSensitive ? '1' : '0'}${query}`;
  findState.matches = [];
  findState.index = -1;
  if (query) {
    const needle = caseSensitive ? query : query.toLowerCase();
    for (const node of textNodes(editor)) {
      const haystack = caseSensitive ? node.nodeValue : node.nodeValue.toLowerCase();
      let at = 0;
      while (at <= haystack.length) {
        const found = haystack.indexOf(needle, at);
        if (found < 0) break;
        findState.matches.push({ node, start: found, end: found + needle.length });
        at = found + Math.max(1, needle.length);
      }
    }
  }
  const status = bar.querySelector('[data-find-status]');
  if (status) status.textContent = findState.matches.length ? `${findState.matches.length} ${findState.matches.length === 1 ? 'match' : 'matches'}` : '0 of 0';
}

function selectMatch(win) {
  const match = findState.matches[findState.index];
  const bar = win.element.querySelector('.words-findbar');
  const status = bar?.querySelector('[data-find-status]');
  if (!match) { if (status) status.textContent = '0 of 0'; return; }
  const editor = editorOf(win);
  editor.focus({ preventScroll: true });
  const range = document.createRange();
  range.setStart(match.node, match.start);
  range.setEnd(match.node, match.end);
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
  if (status) status.textContent = `${findState.index + 1} of ${findState.matches.length}`;
  const rect = range.getBoundingClientRect();
  if (rect.top < 80 || rect.bottom > window.innerHeight - 40) match.node.parentElement?.scrollIntoView({ block: 'center' });
}

function stepFind(win, direction) {
  const bar = win.element.querySelector('.words-findbar');
  if (!bar || bar.hidden) return;
  const signature = `${bar.querySelector('[data-find-case]')?.checked ? '1' : '0'}${bar.querySelector('[data-find]')?.value || ''}`;
  if (signature !== findState.query || !findState.matches.length) {
    rebuildFind(win);
    if (!findState.matches.length) return;
    findState.index = direction > 0 ? 0 : findState.matches.length - 1;
    selectMatch(win);
    return;
  }
  if (!findState.matches.length) return;
  findState.index = findState.index < 0 ? (direction > 0 ? 0 : findState.matches.length - 1) : (findState.index + direction + findState.matches.length) % findState.matches.length;
  selectMatch(win);
}

function replaceOne(win) {
  const bar = win.element.querySelector('.words-findbar');
  if (!bar) return;
  if (!findState.matches.length) rebuildFind(win);
  if (findState.index < 0) findState.index = 0;
  const match = findState.matches[findState.index];
  if (!match) return;
  const replacement = bar.querySelector('[data-replace]')?.value || '';
  const node = match.node;
  node.nodeValue = node.nodeValue.slice(0, match.start) + replacement + node.nodeValue.slice(match.end);
  onEdited(win);
  rebuildFind(win);
  if (findState.matches.length) { findState.index = Math.min(findState.index, findState.matches.length - 1); selectMatch(win); }
}

function replaceAll(win) {
  const bar = win.element.querySelector('.words-findbar');
  if (!bar) return;
  if (!findState.matches.length) rebuildFind(win);
  const replacement = bar.querySelector('[data-replace]')?.value || '';
  if (!findState.matches.length) { setStatus(win, 'No matches to replace'); return; }
  const byNode = new Map();
  for (const match of findState.matches) {
    if (!byNode.has(match.node)) byNode.set(match.node, []);
    byNode.get(match.node).push(match);
  }
  let count = 0;
  for (const [node, matches] of byNode) {
    let value = node.nodeValue;
    for (let i = matches.length - 1; i >= 0; i--) {
      const m = matches[i];
      value = value.slice(0, m.start) + replacement + value.slice(m.end);
      count++;
    }
    node.nodeValue = value;
  }
  onEdited(win);
  rebuildFind(win);
  setStatus(win, `Replaced ${count} ${count === 1 ? 'match' : 'matches'}`);
}

function fileMenu(win, x, y) {
  const recent = (state.settings.recent || []).filter(item => Array.isArray(item.path) && FileSystem.itemExists(item.path));
  ContextMenu.show(x, y, [
    { label: 'New', shortcut: 'Ctrl+N', action: () => newDocument(win) },
    { label: 'Open…', shortcut: 'Ctrl+O', action: () => openFile(win) },
    { label: 'Open recent…', disabled: !recent.length, action: () => showRecent(win) },
    'separator',
    { label: 'Save', shortcut: 'Ctrl+S', action: () => saveDocument(win, false) },
    { label: 'Save as…', shortcut: 'Ctrl+Shift+S', action: () => saveDocument(win, true) },
    { label: 'Export as Word (.docx)', action: () => exportAs(win, 'docx') },
    { label: 'Export as Web page (.html)', action: () => exportAs(win, 'html') },
    { label: 'Export as Markdown (.md)', action: () => exportAs(win, 'md') },
    { label: 'Export as plain text (.txt)', action: () => exportAs(win, 'txt') },
    'separator',
    { label: 'Print / Save as PDF', shortcut: 'Ctrl+P', action: () => printDocument(win) },
    { label: 'Document properties', action: () => showProperties(win) },
  ]);
}

async function showRecent(win) {
  const recent = (state.settings.recent || []).filter(item => Array.isArray(item.path) && FileSystem.itemExists(item.path));
  if (!recent.length) { Popup.info('Recent documents', 'You have not opened a document yet.'); return; }
  const choice = await Popup.pick('Open recent', 'Choose a document to reopen.', recent.map(item => ({
    label: `${esc(item.title)}<span style='display:block;color:#777;font-size:10.5px;margin-top:2px'>${esc(item.path.slice(-3).join(' > '))}</span>`,
    value: item,
  })));
  if (!choice || !choice.value) return;
  if (state.dirty) {
    const answer = await promptSave(win, 'before opening a recent document');
    if (!answer) return;
    if (answer === 'save' && !(await saveDocument(win, false))) return;
  }
  await loadPath(win, choice.value.path);
}

function showProperties(win) {
  updateStats(win);
  const s = state.stats || { words: 0, chars: 0, paragraphs: 0, pages: 1 };
  const size = pageSizeLabel();
  const html = `<div style='display:grid;grid-template-columns:118px 1fr;gap:7px 12px;font-size:12.5px'><b>Title</b><span>${esc(state.title)}</span><b>Location</b><span style='overflow-wrap:anywhere'>${esc(currentPathLabel())}</span><b>Format</b><span>${state.format.toUpperCase()}</span><b>Page size</b><span>${esc(size)}</span><b>Pages</b><span>${s.pages}</span><b>Words</b><span>${s.words}</span><b>Characters</b><span>${s.chars}</span><b>Last saved</b><span>${state.lastSaved ? new Date(state.lastSaved).toLocaleString() : 'Not saved yet'}</span></div>`;
  Popup.custom('Document properties', html, [{ label: 'Close', value: true, primary: true }]);
}

async function shadeCell(cell) {
  const colors = { None: '', Gray: '#d9d9d9', Blue: '#dce6f1', Green: '#e2efda', Yellow: '#fff2cc', Rose: '#fbe4e4' };
  const choice = await Popup.pick('Shade cell', 'Choose a fill colour for this cell.', Object.keys(colors).map(name => ({
    label: colors[name] ? `<span style='display:inline-flex;align-items:center;gap:8px'><i style='width:14px;height:14px;border:1px solid #bbb;border-radius:2px;background:${colors[name]};display:inline-block'></i>${name}</span>` : name,
    value: name,
  })));
  if (!choice || !choice.value) return;
  if (colors[choice.value]) cell.style.backgroundColor = colors[choice.value];
  else cell.style.removeProperty('background-color');
}

function tableAction(cell, action) {
  const table = cell.closest('table');
  if (!table) return;
  const row = cell.parentElement;
  const index = [...row.children].indexOf(cell);
  if (action === 'rowAfter' || action === 'rowBefore') {
    const clone = row.cloneNode(true);
    clone.querySelectorAll('td,th').forEach(c => { c.innerHTML = '<br>'; c.removeAttribute('style'); });
    row.parentElement.insertBefore(clone, action === 'rowBefore' ? row : row.nextSibling);
  } else if (action === 'rowDelete') {
    if (table.querySelectorAll('tr').length > 1) row.remove();
  } else if (action === 'colAfter' || action === 'colBefore') {
    for (const tr of table.querySelectorAll('tr')) {
      const source = tr.children[index];
      if (!source) continue;
      const fresh = document.createElement(source.tagName.toLowerCase());
      fresh.innerHTML = '<br>';
      tr.insertBefore(fresh, action === 'colBefore' ? source : source.nextSibling);
    }
  } else if (action === 'colDelete') {
    if (table.querySelectorAll('tr')[0]?.children.length > 1) {
      for (const tr of table.querySelectorAll('tr')) tr.children[index]?.remove();
    }
  } else if (action === 'mergeRight') {
    const next = cell.nextElementSibling;
    if (next && next.rowSpan === cell.rowSpan) {
      cell.colSpan = (cell.colSpan || 1) + (next.colSpan || 1);
      const extra = [...next.childNodes].filter(n => !(n.nodeType === 1 && n.tagName === 'BR'));
      if (extra.length) {
        if (!cell.querySelector('p')) { const p = document.createElement('p'); p.append(...cell.childNodes); cell.appendChild(p); }
        for (const node of extra) { const p = document.createElement('p'); p.appendChild(node.cloneNode(true)); cell.appendChild(p); }
      }
      next.remove();
    }
  } else if (action === 'splitCell') {
    if ((cell.colSpan || 1) > 1) {
      cell.colSpan -= 1;
      const fresh = document.createElement(cell.tagName.toLowerCase());
      fresh.innerHTML = '<br>';
      cell.after(fresh);
    }
  } else if (action === 'shade') {
    shadeCell(cell);
  }
}

function editorMenu(win, event) {
  const cell = event.target.closest('td,th');
  if (cell) {
    ContextMenu.show(event.clientX, event.clientY, [
      { label: 'Insert row above', action: () => { tableAction(cell, 'rowBefore'); onEdited(win); } },
      { label: 'Insert row below', action: () => { tableAction(cell, 'rowAfter'); onEdited(win); } },
      { label: 'Delete row', action: () => { tableAction(cell, 'rowDelete'); onEdited(win); } },
      'separator',
      { label: 'Insert column left', action: () => { tableAction(cell, 'colBefore'); onEdited(win); } },
      { label: 'Insert column right', action: () => { tableAction(cell, 'colAfter'); onEdited(win); } },
      { label: 'Delete column', action: () => { tableAction(cell, 'colDelete'); onEdited(win); } },
      'separator',
      { label: 'Merge with cell to the right', disabled: !cell.nextElementSibling, action: () => { tableAction(cell, 'mergeRight'); onEdited(win); } },
      { label: 'Split cell', disabled: (cell.colSpan || 1) <= 1, action: () => { tableAction(cell, 'splitCell'); onEdited(win); } },
      { label: 'Shade cell…', action: async () => { await shadeCell(cell); onEdited(win); } },
    ]);
    return;
  }
  ContextMenu.show(event.clientX, event.clientY, [
    { label: 'Cut', shortcut: 'Ctrl+X', action: () => exec(win, 'cut') },
    { label: 'Copy', shortcut: 'Ctrl+C', action: () => exec(win, 'copy') },
    { label: 'Paste', shortcut: 'Ctrl+V', action: () => pasteAction(win) },
    'separator',
    { label: 'Bold', shortcut: 'Ctrl+B', action: () => exec(win, 'bold') },
    { label: 'Italic', shortcut: 'Ctrl+I', action: () => exec(win, 'italic') },
    { label: 'Underline', shortcut: 'Ctrl+U', action: () => exec(win, 'underline') },
    { label: 'Superscript', action: () => exec(win, 'superscript') },
    { label: 'Subscript', action: () => exec(win, 'subscript') },
    'separator',
    { label: 'Sentence case', action: () => changeCase(win, 'sentence') },
    { label: 'lowercase', action: () => changeCase(win, 'lower') },
    { label: 'UPPERCASE', action: () => changeCase(win, 'upper') },
    { label: 'Capitalize Each Word', action: () => changeCase(win, 'title') },
    { label: 'Insert link…', shortcut: 'Ctrl+K', action: () => insertLink(win) },
    'separator',
    { label: 'Select all', shortcut: 'Ctrl+A', action: () => { focusEditor(win); document.execCommand('selectAll'); } },
    { label: 'Clear formatting', action: () => exec(win, 'removeFormat') },
  ]);
}

async function pasteAction(win) {
  try {
    const text = await navigator.clipboard.readText();
    if (text) { focusEditor(win); document.execCommand('insertText', false, text); onEdited(win); }
  } catch (_) {
    setStatus(win, 'Press Ctrl+V to paste');
  }
}

function applyFontSize(win, size) {
  if (state.readonly) return;
  restoreSelection(win);
  const editor = editorOf(win);
  focusEditor(win);
  try { document.execCommand('styleWithCSS', false, false); } catch (_) { /* ignore */ }
  document.execCommand('fontSize', false, '7');
  editor.querySelectorAll('font[size="7"]').forEach(font => { font.removeAttribute('size'); font.style.fontSize = `${size}px`; });
  onEdited(win);
}

function applyFontName(win, name) {
  if (state.readonly) return;
  restoreSelection(win);
  focusEditor(win);
  document.execCommand('fontName', false, name);
  onEdited(win);
}

function applyWebView(win) { setView(win, 'web'); }
function applyPrintView(win) { setView(win, 'print'); }

function insertHorizontalRule(win) {
  const hr = document.createElement('hr');
  insertNode(win, hr);
  const p = document.createElement('p');
  p.innerHTML = '<br>';
  hr.after(p);
}

function runAction(win, action, sourceEl = null) {
  restoreSelection(win);
  switch (action) {
    case 'new': return newDocument(win);
    case 'open': return openFile(win);
    case 'save': return saveDocument(win, false);
    case 'saveAs': return saveDocument(win, true);
    case 'undo': return exec(win, 'undo');
    case 'redo': return exec(win, 'redo');
    case 'cut': return exec(win, 'cut');
    case 'copy': return exec(win, 'copy');
    case 'paste': return pasteAction(win);
    case 'bold': return exec(win, 'bold');
    case 'italic': return exec(win, 'italic');
    case 'underline': return exec(win, 'underline');
    case 'strike': return exec(win, 'strikeThrough');
    case 'subscript': return exec(win, 'subscript');
    case 'superscript': return exec(win, 'superscript');
    case 'growfont': return changeFontSizeBy(win, 2);
    case 'shrinkfont': return changeFontSizeBy(win, -2);
    case 'changecase': return changeCaseMenu(win, sourceEl);
    case 'clear': return exec(win, 'removeFormat');
    case 'justifyLeft': return exec(win, 'justifyLeft');
    case 'justifyCenter': return exec(win, 'justifyCenter');
    case 'justifyRight': return exec(win, 'justifyRight');
    case 'justifyFull': return exec(win, 'justifyJustify');
    case 'bullets': return toggleBullets(win);
    case 'numbers': return toggleNumbers(win);
    case 'outdent': return exec(win, 'outdent');
    case 'indent': return exec(win, 'indent');
    case 'find': return showFind(win, false);
    case 'replace': return showFind(win, true);
    case 'pagebreak': return insertPageBreak(win);
    case 'hr': return insertHorizontalRule(win);
    case 'table': return insertTable(win);
    case 'image': return insertImage(win);
    case 'shape': return insertShape(win);
    case 'link': return insertLink(win);
    case 'symbol': return insertSymbol(win);
    case 'date': return insertDate(win);
    case 'textbox': return insertTextBox(win);
    case 'header': return toggleHf(win, 'header');
    case 'footer': return toggleHf(win, 'footer');
    case 'pagenum': return insertField(win, 'page');
    case 'numpages': return insertField(win, 'numpages');
    case 'size': return pageSetup(win, 'size');
    case 'orientation': return pageSetup(win, 'orientation');
    case 'margins': return pageSetup(win, 'margins');
    case 'pagecolor': return pageSetup(win, 'color');
    case 'toc': return insertToc(win);
    case 'updatetoc': return insertToc(win);
    case 'count': return showCount(win);
    case 'spellcheck': return toggleSpellcheck(win);
    case 'readonly': return toggleReadonly(win);
    case 'focus': return toggleFocus(win);
    case 'ruler': return toggleRuler(win);
    case 'web': return applyWebView(win);
    case 'viewprint': return applyPrintView(win);
    case 'zoomout': return applyZoomStep(win, -10);
    case 'zoomin': return applyZoomStep(win, 10);
    case 'zoomreset': setZoom(win, 100); persistSettings(); return undefined;
    case 'print': return printDocument(win);
    default: return undefined;
  }
}

// One save/discard/cancel question shared by close, open and new.
async function promptSave(win, context) {
  if (!state.dirty) return 'discard';
  const choice = await Popup.pick('Save changes?', `Do you want to save your changes to “${esc(state.title)}” ${context}?`, [
    { label: 'Save', value: 'save' },
    { label: "Don't save", value: 'discard' },
    { label: 'Cancel', value: 'cancel' },
  ]);
  return choice && choice.value ? choice.value : 'cancel';
}

// Ribbon buttons take the focus away from the editor, which collapses the
// selection; it is remembered and put back so “select text, then click Bold”
// still formats the selected text.
let lastSelection = null;
function captureSelection(win) {
  const editor = editorOf(win);
  const selection = window.getSelection();
  if (!editor || !selection || !selection.rangeCount) return lastSelection;
  const inEditable = editor.contains(selection.anchorNode) || selection.anchorNode?.parentElement?.closest?.('.words-hf');
  if (!inEditable) return lastSelection;
  return selection.getRangeAt(0).cloneRange();
}

function restoreSelection(win) {
  const selection = window.getSelection();
  const editor = editorOf(win);
  if (!selection || !editor) return;
  if (selection.rangeCount && (editor.contains(selection.anchorNode) || selection.anchorNode?.parentElement?.closest?.('.words-hf'))) return;
  if (!lastSelection) return;
  try { selection.removeAllRanges(); selection.addRange(lastSelection); } catch (_) { /* range no longer valid */ }
}

function wireWindow(win) {
  const root = win.element.querySelector('.words-root');
  const editor = editorOf(win);
  const titleInput = win.element.querySelector('.words-title-input');
  if (!root || !editor) return;

  root.querySelectorAll('.words-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      root.querySelectorAll('.words-tab').forEach(t => t.classList.toggle('active', t === tab));
      root.querySelectorAll('.words-panel').forEach(panel => panel.classList.toggle('hidden', panel.dataset.panel !== tab.dataset.tab));
    });
  });

  root.querySelector('[data-file]')?.addEventListener('click', event => {
    const rect = event.currentTarget.getBoundingClientRect();
    fileMenu(win, rect.left, rect.bottom + 2);
  });

  root.addEventListener('click', event => {
    const button = event.target.closest('[data-action]');
    if (!button || button.disabled) return;
    if (event.target.closest('.words-object')) return;
    event.preventDefault();
    lastSelection = captureSelection(win);
    Promise.resolve(runAction(win, button.dataset.action, button)).catch(error => Popup.error('Words', error?.message || 'That action could not be completed.'));
  });

  root.querySelectorAll('[data-format]').forEach(select => {
    select.addEventListener('change', () => {
      if (select.dataset.format === 'fontName') applyFontName(win, select.value);
      else if (select.dataset.format === 'fontSize') applyFontSize(win, Number(select.value) || 11);
      else if (select.dataset.format === 'block') setBlockStyle(win, select.value);
    });
  });

  root.querySelectorAll('[data-line]').forEach(select => select.addEventListener('change', () => applyLineHeight(win, select.value)));
  root.querySelectorAll('[data-paraspacing]').forEach(select => select.addEventListener('change', () => applyBlockStyle(win, 'marginBottom', select.value)));
  root.querySelectorAll('[data-columns]').forEach(select => select.addEventListener('change', () => setColumns(win, select.value)));
  root.querySelectorAll('.words-hf').forEach(el => {
    el.addEventListener('input', () => setDirty(win, true));
    el.addEventListener('mouseup', () => { lastSelection = captureSelection(win); });
    el.addEventListener('keyup', () => { lastSelection = captureSelection(win); });
  });
  root.addEventListener('pointerdown', event => {
    if (event.target.closest('[data-format], [data-color], [data-line], [data-paraspacing], [data-columns]')) lastSelection = captureSelection(win);
  }, true);
  root.querySelectorAll('[data-color]').forEach(input => input.addEventListener('change', () => applyColor(win, input.dataset.color, input.value)));

  root.querySelectorAll('[data-zoom]').forEach(button => button.addEventListener('click', () => applyZoomStep(win, button.dataset.zoom === '+' ? 10 : -10)));
  const zoomSlider = root.querySelector('.words-zoom-slider');
  zoomSlider?.addEventListener('input', event => setZoom(win, event.target.value));
  zoomSlider?.addEventListener('change', () => persistSettings());
  root.querySelectorAll('[data-view]').forEach(button => {
    if (button.classList.contains('words-view-btn')) button.addEventListener('click', () => setView(win, button.dataset.view));
  });

  titleInput?.addEventListener('input', () => {
    state.title = titleInput.value.trim() || 'Untitled document';
    state.dirty = true;
    updateTitle(win);
    scheduleDraft(win);
  });
  titleInput?.addEventListener('blur', () => {
    if (!titleInput.value.trim()) { titleInput.value = 'Untitled document'; state.title = 'Untitled document'; }
    updateTitle(win);
    persistSettings();
  });
  titleInput?.addEventListener('keydown', event => {
    if (event.key === 'Enter') { event.preventDefault(); titleInput.blur(); focusEditor(win); }
  });

  let editTimer = 0;
  editor.addEventListener('input', () => {
    setDirty(win, true);
    clearTimeout(editTimer);
    editTimer = setTimeout(() => updateStats(win), 160);
    if (!win.element.querySelector('.words-findbar')?.hidden) rebuildFind(win);
  });
  editor.addEventListener('mouseup', () => updateToolbarState(win));
  editor.addEventListener('keyup', () => updateToolbarState(win));

  editor.addEventListener('paste', event => {
    const html = event.clipboardData?.getData('text/html');
    if (!html) return;
    event.preventDefault();
    document.execCommand('insertHTML', false, sanitizeHtml(html));
    onEdited(win);
  });
  editor.addEventListener('drop', event => {
    event.preventDefault();
  });

  editor.addEventListener('contextmenu', event => {
    event.preventDefault();
    editorMenu(win, event);
  });

  const bar = win.element.querySelector('.words-findbar');
  bar?.querySelector('[data-find]')?.addEventListener('input', () => rebuildFind(win));
  bar?.querySelector('[data-find-case]')?.addEventListener('change', () => rebuildFind(win));
  bar?.querySelector('[data-find-prev]')?.addEventListener('click', () => stepFind(win, -1));
  bar?.querySelector('[data-find-next]')?.addEventListener('click', () => stepFind(win, 1));
  bar?.querySelector('[data-find]')?.addEventListener('keydown', event => {
    if (event.key === 'Enter') { event.preventDefault(); stepFind(win, event.shiftKey ? -1 : 1); }
    if (event.key === 'Escape') { event.preventDefault(); closeFind(win); }
  });
  bar?.querySelector('[data-replace]')?.addEventListener('keydown', event => {
    if (event.key === 'Enter') { event.preventDefault(); replaceOne(win); }
    if (event.key === 'Escape') { event.preventDefault(); closeFind(win); }
  });
  bar?.querySelector('[data-replace-one]')?.addEventListener('click', () => replaceOne(win));
  bar?.querySelector('[data-replace-all]')?.addEventListener('click', () => replaceAll(win));
  bar?.querySelector('[data-find-close]')?.addEventListener('click', () => closeFind(win));

  root.addEventListener('keydown', event => {
    const mod = event.ctrlKey || event.metaKey;
    const key = event.key.toLowerCase();
    if (!mod && event.key === 'F3') { event.preventDefault(); stepFind(win, event.shiftKey ? -1 : 1); return; }
    if (!mod) {
      if (event.key === 'Escape') {
        if (!bar?.hidden) { closeFind(win); event.preventDefault(); }
        else if (root.classList.contains('focus')) { toggleFocus(win); event.preventDefault(); }
      }
      return;
    }
    if (key === 's') { event.preventDefault(); saveDocument(win, event.shiftKey); }
    else if (key === 'o') { event.preventDefault(); openFile(win); }
    else if (key === 'n') { event.preventDefault(); newDocument(win); }
    else if (key === 'p') { event.preventDefault(); printDocument(win); }
    else if (key === 'f') { event.preventDefault(); showFind(win, false); }
    else if (key === 'h') { event.preventDefault(); showFind(win, true); }
    else if (key === 'k') { event.preventDefault(); insertLink(win); }
    else if (key === '=' && !event.shiftKey) { event.preventDefault(); exec(win, 'superscript'); }
    else if ((key === '=' || key === '_') && event.shiftKey) { event.preventDefault(); exec(win, 'subscript'); }
    else if (key === 'b') { event.preventDefault(); exec(win, 'bold'); }
    else if (key === 'i') { event.preventDefault(); exec(win, 'italic'); }
    else if (key === 'u') { event.preventDefault(); exec(win, 'underline'); }
    else if (key === 'y') { event.preventDefault(); exec(win, 'redo'); }
  });

  editor.addEventListener('keydown', event => {
    if (event.key === 'Tab') {
      const cell = event.target.closest?.('td,th');
      if (cell) {
        event.preventDefault();
        const cells = [...cell.closest('table').querySelectorAll('td,th')];
        const next = cells[cells.indexOf(cell) + (event.shiftKey ? -1 : 1)] || cells[0];
        if (next) {
          const range = document.createRange();
          range.selectNodeContents(next);
          range.collapse(true);
          const selection = window.getSelection();
          selection.removeAllRanges();
          selection.addRange(range);
        }
      }
    }
  });

  let selectionFrame = 0;
  const onSelection = () => {
    if (selectionFrame) return;
    selectionFrame = requestAnimationFrame(() => {
      selectionFrame = 0;
      if (!win.element.isConnected) return;
      updateToolbarState(win);
    });
  };
  document.addEventListener('selectionchange', onSelection);
  editor.addEventListener('keyup', () => { lastSelection = captureSelection(win); });
  editor.addEventListener('mouseup', () => { lastSelection = captureSelection(win); });

  const ruler = root.querySelector('.words-ruler');
  ruler?.addEventListener('pointerdown', event => {
    const handle = event.target.closest('.words-margin-handle');
    if (!handle) return;
    event.preventDefault();
    const side = handle.dataset.margin;
    const paper = root.querySelector('.words-paper');
    const rect = ruler.getBoundingClientRect();
    const scale = rect.width / Math.max(1, paper.clientWidth);
    const startX = event.clientX;
    const start = side === 'left' ? state.page.marginL : state.page.marginR;
    handle.setPointerCapture?.(event.pointerId);
    const move = e => {
      const delta = (e.clientX - startX) / scale;
      const next = Math.round(clamp(side === 'left' ? start + delta : start - delta, 24, Math.round(paper.clientWidth / 2 - 30)));
      if (side === 'left') state.page.marginL = next; else state.page.marginR = next;
      editor.style.paddingLeft = `${state.page.marginL}px`;
      editor.style.paddingRight = `${state.page.marginR}px`;
      const shade = root.querySelector(`.words-margin-shade-${side}`);
      if (shade) shade.style.width = `${(side === 'left' ? state.page.marginL : state.page.marginR) / paper.clientWidth * 100}%`;
      handle.style[side === 'left' ? 'left' : 'right'] = `${(side === 'left' ? state.page.marginL : state.page.marginR) / paper.clientWidth * 100}%`;
    };
    const end = () => {
      handle.releasePointerCapture?.(event.pointerId);
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', end);
      handle.removeEventListener('pointercancel', end);
      applyPage(win);
      persistSettings();
      onEdited(win);
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
  });

  const themeTimer = setInterval(() => {
    if (!win.element.isConnected) return;
    const theme = getTheme();
    if (theme !== state.theme) applyTheme(win);
  }, 1400);

  const onClosed = event => {
    if (!event.detail || event.detail.id !== win.id) return;
    document.removeEventListener('selectionchange', onSelection);
    clearInterval(themeTimer);
    clearTimeout(editTimer);
    clearTimeout(autosaveTimer);
    clearTimeout(statusTimer);
    window.removeEventListener('window-closed', onClosed);
  };
  window.addEventListener('window-closed', onClosed);

  const initialize = async () => {
    await loadSettings();
    if (!win.element.isConnected) return;
    state.readonly = !!state.settings.readonly;
    setZoom(win, state.zoom);
    applyPage(win);
    setView(win, state.settings.view === 'web' ? 'web' : 'print');
    toggleSpellcheck(win, state.settings.spellcheck !== false);
    applyReadonly(win);
    updateStats(win);
    updateTitle(win);
    updateToolbarState(win);
    const recovery = readJSON(appFile('recovery.json'));
    if (recovery && recovery.html && recovery.html.trim()) {
      const when = new Date(recovery.savedAt || Date.now()).toLocaleString();
      const choice = await Popup.pick('Recover unsaved document?', `Words found changes from ${when} that were not saved.`, [{ label: 'Recover document', value: 'recover' }, { label: 'Discard', value: 'discard' }]);
      if (!win.element.isConnected) return;
      if (choice && choice.value === 'recover') {
        editor.innerHTML = sanitizeHtml(recovery.html);
        state.title = recovery.title || 'Recovered document';
        state.path = Array.isArray(recovery.path) ? recovery.path : null;
        state.format = recovery.format || 'docx';
        if (recovery.page) state.page = { ...state.page, ...recovery.page };
        applyHf(win, recovery.hf);
        restoreObjects(win, recovery.objects || []);
        state.dirty = true;
        applyPage(win);
        updateTitle(win);
        updateStats(win);
        setStatus(win, 'Recovered unsaved changes');
      } else {
        clearDraft();
      }
    }
    focusEditor(win);
  };
  initialize().catch(error => Popup.error('Words', error?.message || 'The document could not be prepared.'));
}

export default { launch, open };
