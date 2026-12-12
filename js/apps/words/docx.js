// Word-compatible DOCX export and import for the Words app.
//
// Export writes a stored ZIP with the OOXML parts Word expects
// (document, styles, numbering, relationships). Import reads the same
// parts back, including deflated archives produced by Microsoft Word.

const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const A = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const REL = 'http://schemas.openxmlformats.org/package/2006/relationships';
const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) c = (c & 1) ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = crcTable[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function concat(parts) {
  const size = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

const u16 = n => new Uint8Array([n & 255, (n >>> 8) & 255]);
const u32 = n => new Uint8Array([n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255]);

function zipStore(entries) {
  const te = new TextEncoder();
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const entry of entries) {
    const data = typeof entry.data === 'string' ? te.encode(entry.data) : entry.data;
    const name = te.encode(entry.name);
    const crc = crc32(data);
    const local = concat([new Uint8Array([80, 75, 3, 4]), u16(20), u16(0), u16(0), u16(0), u16(0), u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0), name, data]);
    const central = concat([new Uint8Array([80, 75, 1, 2]), u16(20), u16(20), u16(0), u16(0), u16(0), u16(0), u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(offset), name]);
    locals.push(local);
    centrals.push(central);
    offset += local.length;
  }
  const centralBytes = concat(centrals);
  const localBytes = concat(locals);
  return concat([localBytes, centralBytes, new Uint8Array([80, 75, 5, 6]), u16(0), u16(0), u16(entries.length), u16(entries.length), u32(centralBytes.length), u32(localBytes.length), u16(0)]);
}

function escXml(value) {
  // Drop characters XML 1.0 forbids (stray control chars from pasted text
  // would otherwise make the whole part unparseable on open).
  return String(value ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
    .replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
}

function escAttr(value) {
  return escXml(value).replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function styleOf(node) {
  const s = node.style || {};
  const tag = (node.tagName || '').toLowerCase();
  const fontAttr = tag === 'font' ? node.getAttribute('color') || '' : '';
  const faceAttr = tag === 'font' ? node.getAttribute('face') || '' : '';
  const sizeAttr = tag === 'font' ? Number(node.getAttribute('size')) || 0 : 0;
  return {
    bold: ['bold', '700', '800', '900'].includes(String(s.fontWeight || '')),
    italic: s.fontStyle === 'italic',
    underline: String(s.textDecoration || '').includes('underline'),
    strike: String(s.textDecoration || '').includes('line-through'),
    color: /^#[0-9a-f]{6}$/i.test(s.color || '') ? s.color.slice(1).toUpperCase() : (/^[0-9a-f]{6}$/i.test(fontAttr) ? fontAttr.toUpperCase() : ''),
    size: s.fontSize ? Math.round((parseFloat(s.fontSize) || 0) / 1.3333 * 2) : (sizeAttr ? Math.max(8, Math.min(72, sizeAttr + 8)) * 2 : 0),
    font: String(s.fontFamily || faceAttr || '').split(',')[0].replace(/['"]/g, '').trim(),
    shade: /^#[0-9a-f]{6}$/i.test(s.backgroundColor || '') ? s.backgroundColor.slice(1).toUpperCase() : '',
    sup: s.verticalAlign === 'super',
    sub: s.verticalAlign === 'sub',
  };
}

function runProps(st) {
  const bits = [];
  if (st.bold) bits.push('<w:b/>');
  if (st.italic) bits.push('<w:i/>');
  if (st.underline) bits.push('<w:u w:val="single"/>');
  if (st.strike) bits.push('<w:strike/>');
  if (st.color) bits.push(`<w:color w:val="${st.color}"/>`);
  if (st.size > 0) bits.push(`<w:sz w:val="${Math.min(400, Math.max(2, st.size))}"/><w:szCs w:val="${Math.min(400, Math.max(2, st.size))}"/>`);
  if (st.font) bits.push(`<w:rFonts w:ascii="${escAttr(st.font)}" w:hAnsi="${escAttr(st.font)}"/>`);
  if (st.shade) bits.push(`<w:shd w:val="clear" w:color="auto" w:fill="${st.shade}"/>`);
  if (st.sup) bits.push('<w:vertAlign w:val="superscript"/>');
  if (st.sub) bits.push('<w:vertAlign w:val="subscript"/>');
  return bits.length ? `<w:rPr>${bits.join('')}</w:rPr>` : '';
}

function textRuns(text, st) {
  const parts = String(text ?? '').split('\n');
  const out = [];
  parts.forEach((part, i) => {
    if (part) out.push(`<w:r>${runProps(st)}<w:t xml:space="preserve">${escXml(part)}</w:t></w:r>`);
    if (i < parts.length - 1) out.push(`<w:r>${runProps(st)}<w:br/></w:r>`);
  });
  return out.join('');
}

function inlineNodes(node, st, out, links) {
  for (const child of [...node.childNodes]) {
    if (child.nodeType === Node.TEXT_NODE) { out.push(textRuns(child.nodeValue, st)); continue; }
    if (child.nodeType !== Node.ELEMENT_NODE) continue;
    const tag = child.tagName.toLowerCase();
    if (tag === 'br') { out.push(`<w:r>${runProps(st)}<w:br/></w:r>`); continue; }
    if (tag === 'ul' || tag === 'ol' || tag === 'table' || tag === 'tbody' || tag === 'tr' || tag === 'td' || tag === 'th') continue;
 if (tag === 'img') continue;
    const next = { ...st };
    if (tag === 'span' || tag === 'font' || tag === 'mark') Object.assign(next, styleOf(child));
    if (tag === 'b' || tag === 'strong') next.bold = true;
    if (tag === 'i' || tag === 'em') next.italic = true;
    if (tag === 'u') next.underline = true;
    if (tag === 's' || tag === 'strike' || tag === 'del') next.strike = true;
    if (tag === 'sup') { next.sup = true; next.sub = false; }
    if (tag === 'sub') { next.sub = true; next.sup = false; }
    if (tag === 'a') next.underline = true;
    if (tag === 'mark') next.shade = 'FFF59D';
    if (tag === 'span' && child.classList.contains('words-field')) {
      const instr = { page: 'PAGE', numpages: 'NUMPAGES', date: 'DATE' }[String(child.dataset.field || '').toLowerCase()] || 'PAGE';
      const rPr = runProps(next);
      out.push(`<w:r>${rPr}<w:fldChar w:fldCharType="begin"/></w:r><w:r>${rPr}<w:instrText xml:space="preserve"> ${instr} </w:instrText></w:r><w:r>${rPr}<w:fldChar w:fldCharType="separate"/></w:r><w:r>${rPr}<w:t xml:space="preserve">${escXml(child.textContent || '1')}</w:t></w:r><w:r>${rPr}<w:fldChar w:fldCharType="end"/></w:r>`);
      continue;
    }
    if (tag === 'a' && links) {
      const relId = links.get(child.getAttribute('href') || '');
      if (relId) {
        const inner = [];
        inlineNodes(child, next, inner, links);
        out.push(`<w:hyperlink r:id="${relId}">${inner.join('')}</w:hyperlink>`);
        continue;
      }
    }
    inlineNodes(child, next, out, links);
  }
}

function paragraphXml(node, options = {}) {
  const tag = (node.tagName || '').toLowerCase();
  const props = [];
  if (options.numId) props.push(`<w:numPr><w:ilvl w:val="${options.level || 0}"/><w:numId w:val="${options.numId}"/></w:numPr>`);
  if (tag === 'h1') props.push('<w:pStyle w:val="Title"/>');
  else if (tag === 'h2') props.push('<w:pStyle w:val="Heading1"/>');
  else if (tag === 'h3') props.push('<w:pStyle w:val="Heading2"/>');
  else if (tag === 'h4') props.push('<w:pStyle w:val="Heading3"/>');
  else if (tag === 'blockquote') props.push('<w:pStyle w:val="Quote"/>');
  const align = String(node.style?.textAlign || '');
  if (['left', 'center', 'right', 'justify'].includes(align)) props.push(`<w:jc w:val="${align === 'justify' ? 'both' : align}"/>`);
  const indent = parseFloat(node.style?.paddingLeft || node.style?.marginLeft);
  if (indent > 0) props.push(`<w:ind w:left="${Math.round(indent * 15)}"/>`);
  const marginTop = parseFloat(node.style?.marginTop) || 0;
  const marginBottom = parseFloat(node.style?.marginBottom) || 0;
  const lineHeight = parseFloat(node.style?.lineHeight) || 0;
  if (marginTop > 0 || marginBottom > 0 || lineHeight > 0) {
    const bits = [];
    if (marginTop > 0) bits.push(`w:before="${Math.round(marginTop * 15)}"`);
    if (marginBottom > 0) bits.push(`w:after="${Math.round(marginBottom * 15)}"`);
    if (lineHeight > 0) bits.push(`w:line="${Math.round(lineHeight * 240)}" w:lineRule="auto"`);
    props.push(`<w:spacing ${bits.join(' ')}/>`);
  }
  const runs = [];
  inlineNodes(node, {}, runs, options.links);
  return `<w:p>${props.length ? `<w:pPr>${props.join('')}</w:pPr>` : ''}${runs.join('') || '<w:r><w:t></w:t></w:r>'}</w:p>`;
}

function listXml(list, level, out, links) {
  const ordered = list.tagName.toLowerCase() === 'ol';
  const numId = ordered ? 2 : 1;
  for (const li of [...list.children]) {
    if (li.tagName.toLowerCase() !== 'li') continue;
    out.push(paragraphXml(li, { numId, level, links }));
    for (const child of [...li.children]) {
      const t = child.tagName.toLowerCase();
      if (t === 'ul' || t === 'ol') listXml(child, level + 1, out, links);
    }
  }
}

function tableXml(table, links) {
  const rows = [...table.querySelectorAll('tr')];
  const body = rows.map(row => {
    const cells = [...row.children].filter(c => ['td', 'th'].includes(c.tagName.toLowerCase()));
    const cellsXml = cells.map(cell => {
      const blocks = [];
      blockNodes(cell, blocks, links);
      if (!blocks.length) blocks.push(`<w:p><w:r><w:t>${escXml(cell.textContent || '')}</w:t></w:r></w:p>`);
      const shade = cell.tagName.toLowerCase() === 'th' ? '<w:shd w:val="clear" w:color="auto" w:fill="D9E2F3"/>' : '';
      return `<w:tc><w:tcPr><w:tcW w:w="0" w:type="auto"/>${shade}</w:tcPr>${blocks.join('')}</w:tc>`;
    }).join('');
    return `<w:tr>${cellsXml}</w:tr>`;
  }).join('');
  return `<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="A6A6A6"/><w:left w:val="single" w:sz="4" w:space="0" w:color="A6A6A6"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="A6A6A6"/><w:right w:val="single" w:sz="4" w:space="0" w:color="A6A6A6"/><w:insideH w:val="single" w:sz="4" w:space="0" w:color="A6A6A6"/><w:insideV w:val="single" w:sz="4" w:space="0" w:color="A6A6A6"/></w:tblBorders></w:tblPr>${body}</w:tbl>`;
}

function pageBreakXml() {
  return '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
}

const INLINE_TAGS = new Set(['span', 'b', 'strong', 'i', 'em', 'u', 's', 'strike', 'del', 'sup', 'sub', 'a', 'font', 'mark', 'br', 'img', 'code', 'small', 'big', 'tt', 'abbr', 'cite', 'q', 'time', 'kbd', 'samp', 'var', 'bdi', 'bdo', 'data', 'dfn', 'ins', 'ruby', 'wbr']);

function blockNodes(container, out, links) {
  const doc = container.ownerDocument;
  // Consecutive bare text / inline nodes form a paragraph of their own,
  // styled by their parent element. This is the shape a contenteditable
  // produces per typed line (<div>line</div> in Chrome, bare runs after
  // pastes) — walking only element children would silently drop it all.
  const flush = (parent, pending) => {
    if (!pending.length) return;
    const meaningful = pending.some(n => n.nodeType === 3 ? String(n.nodeValue || '').trim() !== '' : n.nodeType === 1);
    if (!meaningful) { pending.length = 0; return; }
    const p = doc.createElement('p');
    const style = parent.getAttribute ? parent.getAttribute('style') : null;
    if (style) p.setAttribute('style', style);
    for (const n of pending) p.appendChild(n);
    pending.length = 0;
    out.push(paragraphXml(p, { links }));
  };
  const walk = parent => {
    const pending = [];
    for (const node of [...parent.childNodes]) {
      if (node.nodeType === 3) { pending.push(node); continue; }
      if (node.nodeType !== 1) continue;
      const tag = node.tagName.toLowerCase();
      if (INLINE_TAGS.has(tag)) { pending.push(node); continue; }
      flush(parent, pending);
      if (tag === 'p' || tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4' || tag === 'blockquote') out.push(paragraphXml(node, { links }));
      else if (tag === 'ul' || tag === 'ol') listXml(node, 0, out, links);
      else if (tag === 'table') out.push(tableXml(node, links));
      else if (tag === 'hr' || tag === 'div' && node.classList.contains('words-page-break')) out.push(pageBreakXml());
      else if (tag === 'pre') {
        const code = node.textContent || '';
        out.push(`<w:p><w:pPr><w:pStyle w:val="Code"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Consolas" w:hAnsi="Consolas"/><w:sz w:val="18"/></w:rPr><w:t xml:space="preserve">${escXml(code)}</w:t></w:r></w:p>`);
      }
      else if (tag === 'script' || tag === 'style' || tag === 'head' || tag === 'title' || tag === 'meta' || tag === 'link') continue;
      else walk(node);
    }
    flush(parent, pending);
  };
  walk(container);
}

function sectionXml(page = {}, refs = '') {
  const width = Number(page.width) || 816;
  const height = Number(page.height) || 1056;
  const landscape = width > height;
  const left = Number(page.marginL) || 96;
  const right = Number(page.marginR) || 96;
  const top = Number(page.marginT) || 96;
  const bottom = Number(page.marginB) || 96;
  return `<w:sectPr>${refs}<w:pgSz w:w="${Math.round(width * 15)}" w:h="${Math.round(height * 15)}"${landscape ? ' w:orient="landscape"' : ''}/><w:pgMar w:top="${Math.round(top * 15)}" w:right="${Math.round(right * 15)}" w:bottom="${Math.round(bottom * 15)}" w:left="${Math.round(left * 15)}" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr>`;
}

const IMAGE_TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp', webp: 'image/webp', svg: 'image/svg+xml' };

function imageBytes(src) {
  const match = /^data:image\/(png|jpe?g|gif|bmp|webp|svg\+xml);base64,([A-Za-z0-9+/=]+)$/i.exec(String(src || ''));
  if (!match) return null;
  try {
    const binary = atob(match[2]);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    let ext = match[1].toLowerCase();
    if (ext === 'jpeg') ext = 'jpg';
    if (ext === 'svg+xml') ext = 'svg';
    return bytes.length && bytes.length < 9000000 ? { bytes, ext, type: IMAGE_TYPES[ext] || 'image/png' } : null;
  } catch (_) { return null; }
}

function floatingImageXml(image, target, id) {
  const cx = Math.max(1, Math.round((Number(image.width) || 280) * 9525));
  const cy = Math.max(1, Math.round((Number(image.height) || 190) * 9525));
  const x = Math.max(0, Math.round((Number(image.left) || 0) * 9525));
  const y = Math.max(0, Math.round((Number(image.top) || 0) * 9525));
  const alt = escAttr(image.alt || 'Document image');
  return `<w:p><w:r><w:drawing><wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="251658240" behindDoc="0" locked="0" layoutInCell="1" allowOverlap="1"><wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="page"><wp:posOffset>${x}</wp:posOffset></wp:positionH><wp:positionV relativeFrom="page"><wp:posOffset>${y}</wp:posOffset></wp:positionV><wp:extent cx="${cx}" cy="${cy}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:wrapNone/><wp:docPr id="${id}" name="Picture ${id}" descr="${alt}"/><a:graphic xmlns:a="${A}"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="0" name="Picture ${id}" descr="${alt}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${target}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:anchor></w:drawing></w:r></w:p>`;
}

function hfXml(html, rootTag, links) {
  const blocks = [];
  try {
    const doc = new DOMParser().parseFromString(`<div>${html || ''}</div>`, 'text/html');
    const holder = doc.body.firstElementChild;
    registerLinks(holder, links);
    blockNodes(holder, blocks, links);
    if (!blocks.length && (holder.textContent || '').trim()) {
      blocks.push(`<w:p><w:r><w:t xml:space="preserve">${escXml(holder.textContent)}</w:t></w:r></w:p>`);
    }
  } catch (_) { /* empty part */ }
  const body = blocks.join('') || '<w:p><w:r><w:t></w:t></w:r></w:p>';
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:${rootTag} xmlns:w="${W}" xmlns:r="${R}">${body}</w:${rootTag}>`;
}

// External links become w:hyperlink + a TargetMode=External relationship.
function registerLinks(rootNode, links) {
  if (!rootNode || !links) return;
  for (const a of rootNode.querySelectorAll('a')) {
    const href = a.getAttribute('href') || '';
    if (/^(https?:|mailto:)/i.test(href) && !links.has(href)) links.set(href, `rId${200 + links.size}`);
  }
}

export function makeDocx({ title = 'Document', html = '', page = {}, headerHtml = '', footerHtml = '', images = [] } = {}) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div>${html}</div>`, 'text/html');
 const root = doc.body.firstElementChild;
 const inlineImages = [...root.querySelectorAll('img')].map((img, index) => ({
  src: img.getAttribute('src') || '',
  alt: img.getAttribute('alt') || 'Document image',
  left: 60,
  top: 80 + index * 160,
  width: Number(img.getAttribute('width')) || 320,
  height: Number(img.getAttribute('height')) || 220,
 }));
 const allImages = [...images, ...inlineImages];
 const links = new Map();
 registerLinks(root, links);
 const blocks = [];
  blockNodes(root, blocks, links);
  if (!blocks.length) blocks.push('<w:p><w:r><w:t></w:t></w:r></w:p>');
  const now = new Date().toISOString();
 const media = [];
 const imageXml = [];
 const imageRels = [];
 const imageTypes = new Map();
 allImages.forEach((image, index) => {
  const parsed = imageBytes(image.src);
  if (!parsed) return;
  const file = `image${index + 1}.${parsed.ext}`;
  const relId = `rId${100 + index}`;
  media.push({ name: `word/media/${file}`, data: parsed.bytes });
  imageRels.push(`<Relationship Id="${relId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${file}"/>`);
  imageTypes.set(parsed.ext, parsed.type);
  imageXml.push(floatingImageXml(image, relId, 1000 + index));
 });
 const hasHeader = !!String(headerHtml || '').trim();
 const hasFooter = !!String(footerHtml || '').trim();
 const hfRefs = `${hasHeader ? '<w:headerReference w:type="default" r:id="rId900"/>' : ''}${hasFooter ? '<w:footerReference w:type="default" r:id="rId901"/>' : ''}`;
 const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="${W}" xmlns:r="${R}" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:body>${blocks.join('')}${imageXml.join('')}${sectionXml(page, hfRefs)}</w:body></w:document>`;
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="${W}"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Aptos" w:hAnsi="Aptos"/><w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="160" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style><w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:rPr><w:b/><w:sz w:val="40"/><w:color w:val="2B579A"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:rPr><w:b/><w:sz w:val="32"/><w:color w:val="2B579A"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:rPr><w:b/><w:sz w:val="26"/><w:color w:val="2B579A"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="heading 3"/><w:basedOn w:val="Normal"/><w:rPr><w:b/><w:sz w:val="24"/><w:color w:val="2B579A"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Quote"><w:name w:val="Quote"/><w:basedOn w:val="Normal"/><w:rPr><w:i/><w:color w:val="595959"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Code"><w:name w:val="Code"/><w:basedOn w:val="Normal"/><w:rPr><w:rFonts w:ascii="Consolas" w:hAnsi="Consolas"/><w:sz w:val="18"/></w:rPr></w:style></w:styles>`;
  const numbering = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:numbering xmlns:w="${W}"><w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="720" w:hanging="360"/></w:pPr><w:rPr><w:rFonts w:ascii="Symbol"/></w:rPr></w:lvl></w:abstractNum><w:abstractNum w:abstractNumId="1"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="decimal"/><w:lvlText w:val="%1."/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="720" w:hanging="360"/></w:pPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num><w:num w:numId="2"><w:abstractNumId w:val="1"/></w:num></w:numbering>`;
  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${REL}"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`;
 const headerXmlStr = hasHeader ? hfXml(headerHtml, 'hdr', links) : '';
 const footerXmlStr = hasFooter ? hfXml(footerHtml, 'ftr', links) : '';
 const linkRels = [...links].map(([href, id]) => `<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${escAttr(href)}" TargetMode="External"/>`).join('');
 const docRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${REL}"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/>${hasHeader ? '<Relationship Id="rId900" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>' : ''}${hasFooter ? '<Relationship Id="rId901" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>' : ''}${imageRels.join('')}${linkRels}</Relationships>`;
  const core = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/"><dc:title>${escXml(title)}</dc:title><dc:creator>Words</dc:creator><dcterms:created>${now}</dcterms:created><dcterms:modified>${now}</dcterms:modified></cp:coreProperties>`;
 const imageDefaultsXml = [...imageTypes].map(([ext, type]) => `<Default Extension="${ext}" ContentType="${type}"/>`).join('');
 const types = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${imageDefaultsXml}<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/>${hasHeader ? '<Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>' : ''}${hasFooter ? '<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>' : ''}<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`;
  return new Blob([zipStore([
    { name: '[Content_Types].xml', data: types },
    { name: '_rels/.rels', data: rootRels },
    { name: 'word/document.xml', data: documentXml },
    { name: 'word/styles.xml', data: styles },
    { name: 'word/numbering.xml', data: numbering },
    { name: 'word/_rels/document.xml.rels', data: docRels },
    ...(hasHeader ? [{ name: 'word/header1.xml', data: headerXmlStr }] : []),
    ...(hasFooter ? [{ name: 'word/footer1.xml', data: footerXmlStr }] : []),
 ...media,
    { name: 'docProps/core.xml', data: core },
  ])], { type: DOCX_MIME });
}

async function inflateRaw(bytes) {
  if (typeof DecompressionStream !== 'function') throw new Error('This browser cannot unpack compressed documents.');
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function unzip(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 22) throw new Error('That file is not a Word document.');
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 66000); i--) {
    if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('That file is not a Word document.');
  const count = view.getUint16(eocd + 10, true);
  let pointer = view.getUint32(eocd + 16, true);
  const decoder = new TextDecoder();
  const entries = new Map();
  for (let i = 0; i < count; i++) {
    if (pointer + 46 > bytes.length || view.getUint32(pointer, true) !== 0x02014b50) throw new Error('That document is damaged.');
    const method = view.getUint16(pointer + 10, true);
    const compSize = view.getUint32(pointer + 20, true);
    const nameLen = view.getUint16(pointer + 28, true);
    const extraLen = view.getUint16(pointer + 30, true);
    const commentLen = view.getUint16(pointer + 32, true);
    const localOffset = view.getUint32(pointer + 42, true);
    const name = decoder.decode(bytes.subarray(pointer + 46, pointer + 46 + nameLen));
    let data = new Uint8Array(0);
    if (localOffset + 30 <= bytes.length && view.getUint32(localOffset, true) === 0x04034b50) {
      const localNameLen = view.getUint16(localOffset + 26, true);
      const localExtraLen = view.getUint16(localOffset + 28, true);
      const start = localOffset + 30 + localNameLen + localExtraLen;
      const raw = bytes.subarray(start, start + compSize);
      data = method === 0 ? raw : method === 8 ? await inflateRaw(raw) : new Uint8Array(0);
    }
    entries.set(name, data);
    pointer += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

function xmlDoc(raw) {
  const doc = new DOMParser().parseFromString(raw, 'application/xml');
  if (doc.querySelector('parsererror')) throw new Error('That document contains unreadable data.');
  return doc;
}

function decodeEntry(entries, name) {
  const data = entries.get(name);
  return data ? new TextDecoder().decode(data) : '';
}

function relsMap(entries) {
  const raw = decodeEntry(entries, 'word/_rels/document.xml.rels');
  const map = new Map();
  if (!raw) return map;
  try {
    for (const rel of xmlDoc(raw).getElementsByTagNameNS(REL, 'Relationship')) {
      map.set(rel.getAttribute('Id'), rel.getAttribute('Target') || '');
    }
  } catch (_) { /* relationships are optional */ }
  return map;
}

function headingStyle(node, styles) {
  const pPr = [...node.children].find(c => c.localName === 'pPr');
  if (!pPr) return '';
  const pStyle = [...pPr.children].find(c => c.localName === 'pStyle');
  if (!pStyle) return '';
  const id = pStyle.getAttributeNS(W, 'val') || pStyle.getAttribute('w:val') || '';
  const name = styles.get(id) || id;
  if (/title/i.test(id) || /^title$/i.test(name)) return 'h1';
  const match = String(name).match(/heading\s*([1-6])/i) || String(id).match(/heading\s*([1-6])/i);
  if (match) return `h${Math.min(6, Number(match[1]) + 1)}`;
  if (/quote/i.test(name)) return 'blockquote';
  return '';
}

function styleNames(entries) {
  const map = new Map();
  const raw = decodeEntry(entries, 'word/styles.xml');
  if (!raw) return map;
  try {
    for (const style of xmlDoc(raw).getElementsByTagNameNS(W, 'style')) {
      const id = style.getAttributeNS(W, 'styleId') || style.getAttribute('w:styleId') || '';
      const nameNode = [...style.children].find(c => c.localName === 'name');
      if (id) map.set(id, nameNode ? (nameNode.getAttributeNS(W, 'val') || nameNode.getAttribute('w:val') || '') : '');
    }
  } catch (_) { /* fall back to style ids */ }
  return map;
}

function runStyle(run) {
  const rPr = [...run.children].find(c => c.localName === 'rPr');
  const st = { bold: false, italic: false, underline: false, strike: false, color: '', size: 0, font: '', shade: '', sup: false, sub: false };
  if (!rPr) return st;
  for (const node of rPr.children) {
    const name = node.localName;
    if (name === 'b' || name === 'bCs') st.bold = true;
    else if (name === 'i' || name === 'iCs') st.italic = true;
    else if (name === 'u') st.underline = true;
    else if (name === 'strike' || name === 'dstrike') st.strike = true;
    else if (name === 'color') st.color = node.getAttributeNS(W, 'val') || '';
    else if (name === 'sz') st.size = Number(node.getAttributeNS(W, 'val')) || 0;
    else if (name === 'rFonts') st.font = node.getAttributeNS(W, 'ascii') || node.getAttributeNS(W, 'hAnsi') || '';
    else if (name === 'shd') st.shade = node.getAttributeNS(W, 'fill') || '';
    else if (name === 'vertAlign') {
      const val = node.getAttributeNS(W, 'val') || '';
      st.sup = val === 'superscript';
      st.sub = val === 'subscript';
    }
  }
  return st;
}

function fontSizeCss(halfPoints) {
  return halfPoints > 0 ? Math.round(halfPoints * 0.6667 * 10) / 10 : 0;
}

function spanFor(text, st) {
  const css = [];
  if (st.bold) css.push('font-weight:700');
  if (st.italic) css.push('font-style:italic');
  const deco = [];
  if (st.underline) deco.push('underline');
  if (st.strike) deco.push('line-through');
  if (deco.length) css.push(`text-decoration:${deco.join(' ')}`);
  if (/^[0-9a-f]{6}$/i.test(st.color || '')) css.push(`color:#${st.color}`);
  const size = fontSizeCss(st.size);
  if (size) css.push(`font-size:${size}px`);
  if (st.font) css.push(`font-family:'${escAttr(st.font)}'`);
  if (/^[0-9a-f]{6}$/i.test(st.shade || '')) css.push(`background-color:#${st.shade}`);
  let out = escXml(text);
  if (st.sup) out = `<sup>${out}</sup>`;
  if (st.sub) out = `<sub>${out}</sub>`;
  return css.length ? `<span style='${css.join(';')}'>${out}</span>` : out;
}

function base64(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

function inlineHtml(node, rels, entries) {
  let out = '';
  // Complex field state (PAGE/NUMPAGES/DATE): begin → instrText → separate →
  // cached result text → end. The cached text is shown shaded as a field.
  let fieldInstr = null;
  let fieldText = '';
  let fieldResult = false;
  for (const child of [...node.childNodes]) {
    if (child.nodeType === 3) { if (!fieldInstr || fieldResult) out += escXml(child.nodeValue); continue; }
    if (child.nodeType !== 1) continue;
    const name = child.localName;
    if (name === 'r') {
      const st = runStyle(child);
      for (const item of [...child.childNodes]) {
        if (item.nodeType === 3) { if (!fieldInstr || fieldResult) out += spanFor(item.nodeValue, st); continue; }
        if (item.nodeType !== 1) continue;
        if (item.localName === 'fldChar') {
          const kind = item.getAttributeNS(W, 'fldCharType') || item.getAttribute('w:fldCharType') || '';
          if (kind === 'begin') { fieldInstr = ''; fieldText = ''; fieldResult = false; }
          else if (kind === 'separate') fieldResult = true;
          else if (kind === 'end' && fieldInstr !== null) {
            const key = { page: 'page', numpages: 'numpages', date: 'date' }[String(fieldInstr).trim().toLowerCase().split(/\s+/)[0]] || 'page';
            out += `<span class='words-field' data-field='${key}'>${escXml(fieldText || '1')}</span>`;
            fieldInstr = null; fieldText = ''; fieldResult = false;
          }
          continue;
        }
        if (item.localName === 'instrText') { if (fieldInstr !== null) fieldInstr = item.textContent || ''; continue; }
        if (item.localName === 't') {
          if (fieldInstr !== null && !fieldResult) continue;
          if (fieldInstr !== null) { fieldText += item.textContent || ''; continue; }
          out += spanFor(item.textContent || '', st);
        }
        else if (item.localName === 'tab') out += '\t';
        else if (item.localName === 'br') out += '<br>';
        else if (item.localName === 'drawing') out += imageHtml(item, rels, entries);
        else if (item.localName === 'noBreakHyphen') out += '&#8209;';
      }
    } else if (name === 'hyperlink') {
      const id = child.getAttributeNS(R, 'id') || child.getAttribute('r:id');
      const target = rels.get(id) || '';
      const inner = inlineHtml(child, rels, entries);
      if (/^(https?:|mailto:|#)/i.test(target)) out += `<a href='${escAttr(target)}' target='_blank' rel='noopener'>${inner}</a>`;
      else out += inner;
    } else if (name === 'ins' || name === 'smartTag' || name === 'sdtContent' || name === 'sdt' || name === 'fldSimple') {
      out += inlineHtml(child, rels, entries);
    } else if (name === 'del') {
      continue;
    } else if (name === 'drawing' || name === 'pict') {
      out += imageHtml(child, rels, entries);
    }
  }
  return out;
}

function imageHtml(node, rels, entries) {
  const blips = node.getElementsByTagNameNS(A, 'blip');
  if (!blips.length) return '';
  const embed = blips[0].getAttributeNS(R, 'embed') || blips[0].getAttribute('r:embed');
  const target = rels.get(embed) || '';
  if (!target) return '';
  const path = target.startsWith('word/') ? target : `word/${target.replace(/^\.\.\//, '')}`;
  const data = entries.get(path);
  if (!data || !data.length) return '';
  const type = /\.jpe?g$/i.test(path) ? 'image/jpeg' : /\.gif$/i.test(path) ? 'image/gif' : /\.svg$/i.test(path) ? 'image/svg+xml' : /\.webp$/i.test(path) ? 'image/webp' : 'image/png';
  return `<img src='data:${type};base64,${base64(data)}' alt='Document image' style='max-width:100%'>`;
}

function hasNumPr(p) {
  const pPr = [...p.children].find(c => c.localName === 'pPr');
  return !!pPr && [...pPr.children].some(c => c.localName === 'numPr');
}

function numberingFormats(entries) {
  const formats = new Map();
  const raw = decodeEntry(entries, 'word/numbering.xml');
  if (!raw) return formats;
  try {
    const doc = xmlDoc(raw);
    const abstract = new Map();
    for (const node of doc.getElementsByTagNameNS(W, 'abstractNum')) {
      const id = node.getAttributeNS(W, 'abstractNumId') || node.getAttribute('w:abstractNumId') || '';
      const level = [...node.children].find(c => c.localName === 'lvl');
      const fmt = level ? [...level.children].find(c => c.localName === 'numFmt') : null;
      abstract.set(id, fmt ? (fmt.getAttributeNS(W, 'val') || fmt.getAttribute('w:val') || '') : '');
    }
    for (const node of doc.getElementsByTagNameNS(W, 'num')) {
      const id = node.getAttributeNS(W, 'numId') || node.getAttribute('w:numId') || '';
      const ref = [...node.children].find(c => c.localName === 'abstractNumId');
      const abstractId = ref ? (ref.getAttributeNS(W, 'val') || ref.getAttribute('w:val') || '') : '';
      formats.set(id, abstract.get(abstractId) || '');
    }
  } catch (_) { /* numbering is optional */ }
  return formats;
}

function paragraphHtml(p, styles, rels, entries, counters, formats) {
  const tag = headingStyle(p, styles) || 'p';
  const pPr = [...p.children].find(c => c.localName === 'pPr');
  const css = [];
  let ordered = false;
  let marker = '';
  if (pPr) {
    const jc = [...pPr.children].find(c => c.localName === 'jc');
    const align = jc ? (jc.getAttributeNS(W, 'val') || '') : '';
    if (align === 'both') css.push('text-align:justify');
    else if (['left', 'center', 'right'].includes(align)) css.push(`text-align:${align}`);
    const ind = [...pPr.children].find(c => c.localName === 'ind');
    const left = ind ? Number(ind.getAttributeNS(W, 'left')) || 0 : 0;
    if (left) css.push(`margin-left:${Math.round(left / 15)}px`);
    const spacing = [...pPr.children].find(c => c.localName === 'spacing');
    if (spacing) {
      const before = Number(spacing.getAttributeNS(W, 'before')) || 0;
      const after = Number(spacing.getAttributeNS(W, 'after')) || 0;
      const line = Number(spacing.getAttributeNS(W, 'line')) || 0;
      if (before) css.push(`margin-top:${Math.round(before / 15)}px`);
      if (after) css.push(`margin-bottom:${Math.round(after / 15)}px`);
      if (line) css.push(`line-height:${Math.round(line / 240 * 100) / 100}`);
    }
    if (hasNumPr(p)) {
      const numPr = [...pPr.children].find(c => c.localName === 'numPr');
      const ilvlNode = [...numPr.children].find(c => c.localName === 'ilvl');
      const numIdNode = [...numPr.children].find(c => c.localName === 'numId');
      const level = ilvlNode ? Number(ilvlNode.getAttributeNS(W, 'val')) || 0 : 0;
      const numId = numIdNode ? numIdNode.getAttributeNS(W, 'val') || '0' : '0';
      const key = `n${numId}-${level}`;
      counters.set(key, (counters.get(key) || 0) + 1);
      ordered = formats.get(numId) === 'decimal' || numId === '2';
      marker = ordered ? `${counters.get(key)}. ` : '• ';
      css.push('margin-left:' + (18 + level * 22) + 'px;text-indent:-18px');
    }
  }
  const body = inlineHtml(p, rels, entries) || '<br>';
  const content = marker ? `<span class='words-list-mark'>${marker}</span>${body}` : body;
  return `<${tag}${css.length ? ` style='${css.join(';')}'` : ''}>${content}</${tag}>`;
}

function tableHtml(table, styles, rels, entries, formats) {
  const rows = [];
  for (const tr of table.getElementsByTagNameNS(W, 'tr')) {
    const cells = [];
    for (const tc of [...tr.children].filter(c => c.localName === 'tc')) {
      const blocks = [];
      for (const child of [...tc.children]) {
        if (child.localName === 'p') blocks.push(paragraphHtml(child, styles, rels, entries, new Map(), formats));
        else if (child.localName === 'tbl') blocks.push(tableHtml(child, styles, rels, entries, formats));
      }
      cells.push(`<td>${blocks.join('') || '<p><br></p>'}</td>`);
    }
    rows.push(`<tr>${cells.join('')}</tr>`);
  }
  return `<table><tbody>${rows.join('')}</tbody></table>`;
}

function pageFromSect(sect) {
  if (!sect) return null;
  const pgSz = [...sect.children].find(c => c.localName === 'pgSz');
  const mar = [...sect.children].find(c => c.localName === 'pgMar');
  const num = (node, name, fallback) => {
    if (!node) return fallback;
    const raw = node.getAttributeNS(W, name) || node.getAttribute(`w:${name}`);
    return raw === null ? fallback : Number(raw);
  };
  const w = num(pgSz, 'w', 12240);
  const h = num(pgSz, 'h', 15840);
  return {
    width: Math.round(w / 15),
    height: Math.round(h / 15),
    marginT: Math.round(num(mar, 'top', 1440) / 15),
    marginR: Math.round(num(mar, 'right', 1440) / 15),
    marginB: Math.round(num(mar, 'bottom', 1440) / 15),
    marginL: Math.round(num(mar, 'left', 1440) / 15),
  };
}

function hfHtmlFromSect(entries, rels, sect, refName) {
  if (!sect) return '';
  const ref = [...sect.children].find(c => c.localName === refName);
  if (!ref) return '';
  const id = ref.getAttributeNS(R, 'id') || ref.getAttribute('r:id');
  const target = rels.get(id) || '';
  if (!target) return '';
  const path = target.startsWith('word/') ? target : `word/${target.replace(/^\.\.\//, '')}`;
  const raw = decodeEntry(entries, path);
  if (!raw) return '';
  try {
    const doc = xmlDoc(raw);
    const styles = styleNames(entries);
    const formats = numberingFormats(entries);
    const out = [];
    for (const node of [...doc.documentElement.children]) {
      if (node.localName === 'p') out.push(paragraphHtml(node, styles, rels, entries, new Map(), formats));
      else if (node.localName === 'tbl') out.push(tableHtml(node, styles, rels, entries, formats));
    }
    return out.join('');
  } catch (_) { return ''; }
}

export async function readDocx(blob) {
  const entries = await unzip(blob);
  const raw = decodeEntry(entries, 'word/document.xml');
  if (!raw) throw new Error('That Word document has no document body.');
  const doc = xmlDoc(raw);
  const body = doc.getElementsByTagNameNS(W, 'body')[0];
  if (!body) throw new Error('That Word document has no document body.');
  const styles = styleNames(entries);
  const rels = relsMap(entries);
  const formats = numberingFormats(entries);
  const html = [];
  const counters = new Map();
  for (const node of [...body.children]) {
    if (node.localName === 'p') html.push(paragraphHtml(node, styles, rels, entries, counters, formats));
    else if (node.localName === 'tbl') html.push(tableHtml(node, styles, rels, entries, formats));
  }
  const sect = [...body.children].find(c => c.localName === 'sectPr');
  return {
    html: html.join(''),
    page: pageFromSect(sect),
    headerHtml: hfHtmlFromSect(entries, rels, sect, 'headerReference'),
    footerHtml: hfHtmlFromSect(entries, rels, sect, 'footerReference'),
  };
}

export { DOCX_MIME };