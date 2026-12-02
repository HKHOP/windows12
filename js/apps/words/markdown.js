// Small, dependency-free Markdown conversion for Words.

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
}

function inlineMarkdown(raw) {
  let text = escapeHtml(raw);
  text = text.replace(/`([^`]+)`/g, '<code>$1</code>');
  text = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  text = text.replace(/__([^_]+)__/g, '<strong>$1</strong>');
  text = text.replace(/~~([^~]+)~~/g, '<s>$1</s>');
  text = text.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  text = text.replace(/_([^_]+)_/g, '<em>$1</em>');
  text = text.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1" style="max-width:100%">');
  text = text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  return text;
}

export function markdownToHtml(markdown) {
  const source = String(markdown ?? '').replace(/\r\n?/g, '\n').trim();
  if (!source) return '';
  const lines = source.split('\n');
  const out = [];
  let paragraph = [];
  let list = null;
  let quote = [];
  let code = null;
  const flushParagraph = () => {
    if (!paragraph.length) return;
    out.push(`<p>${inlineMarkdown(paragraph.join(' '))}</p>`);
    paragraph = [];
  };
  const flushList = () => {
    if (!list) return;
    out.push(`<${list.tag}>${list.items.map(item => `<li>${inlineMarkdown(item)}</li>`).join('')}</${list.tag}>`);
    list = null;
  };
  const flushQuote = () => {
    if (!quote.length) return;
    out.push(`<blockquote>${quote.map(line => inlineMarkdown(line)).join('<br>')}</blockquote>`);
    quote = [];
  };
  for (const line of lines) {
    if (/^```/.test(line)) {
      flushParagraph(); flushList(); flushQuote();
      if (code) { out.push(`<pre><code>${escapeHtml(code.join('\n'))}</code></pre>`); code = null; }
      else code = [];
      continue;
    }
    if (code) { code.push(line); continue; }
    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      flushParagraph(); flushList(); flushQuote();
      const level = heading[1].length;
      out.push(`<h${level}>${inlineMarkdown(heading[2].replace(/\s+#+$/, ''))}</h${level}>`);
      continue;
    }
    if (/^\s*([-*_])\s*\1\s*\1\s*$/.test(line)) {
      flushParagraph(); flushList(); flushQuote(); out.push('<hr>'); continue;
    }
    if (!line.trim()) {
      flushParagraph(); flushList(); flushQuote(); continue;
    }
    const bullet = line.match(/^\s*[-*+]\s+(.*)$/);
    const numbered = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (bullet || numbered) {
      flushParagraph(); flushQuote();
      const tag = bullet ? 'ul' : 'ol';
      if (list && list.tag !== tag) flushList();
      if (!list) list = { tag, items: [] };
      list.items.push((bullet || numbered)[1]);
      continue;
    }
    if (/^>\s?/.test(line)) {
      flushParagraph(); flushList(); quote.push(line.replace(/^>\s?/, '')); continue;
    }
    if (list) flushList();
    if (quote.length) flushQuote();
    paragraph.push(line.replace(/\s{2,}$/, ''));
    if (/\s{2,}$/.test(line)) { flushParagraph(); }
  }
  if (code) out.push(`<pre><code>${escapeHtml(code.join('\n'))}</code></pre>`);
  flushParagraph(); flushList(); flushQuote();
  return out.join('');
}

function inlineHtml(node) {
  let out = '';
  for (const child of [...node.childNodes]) {
    if (child.nodeType === 3) { out += child.nodeValue.replace(/\s+/g, ' '); continue; }
    if (child.nodeType !== 1) continue;
    const tag = child.tagName.toLowerCase();
    if (tag === 'br') { out += '  \n'; continue; }
    const inner = inlineHtml(child);
    if (tag === 'strong' || tag === 'b') out += `**${inner}**`;
    else if (tag === 'em' || tag === 'i') out += `*${inner}*`;
    else if (tag === 's' || tag === 'strike' || tag === 'del') out += `~~${inner}~~`;
    else if (tag === 'code') out += '`' + inner + '`';
    else if (tag === 'u') out += `<u>${inner}</u>`;
    else if (tag === 'sup') out += `<sup>${inner}</sup>`;
    else if (tag === 'sub') out += `<sub>${inner}</sub>`;
    else if (tag === 'a') out += `[${inner}](${child.getAttribute('href') || ''})`;
    else if (tag === 'img') out += `![${child.getAttribute('alt') || 'Image'}](${child.getAttribute('src') || ''})`;
    else out += inner;
  }
  return out;
}

function blocks(root, level = 0) {
  const out = [];
  for (const node of [...root.children]) {
    const tag = node.tagName.toLowerCase();
    if (tag === 'h1') out.push(`# ${inlineHtml(node)}`);
    else if (tag === 'h2') out.push(`## ${inlineHtml(node)}`);
    else if (tag === 'h3') out.push(`### ${inlineHtml(node)}`);
    else if (tag === 'h4') out.push(`#### ${inlineHtml(node)}`);
    else if (tag === 'h5') out.push(`##### ${inlineHtml(node)}`);
    else if (tag === 'h6') out.push(`###### ${inlineHtml(node)}`);
    else if (tag === 'p' || tag === 'div') out.push(inlineHtml(node));
    else if (tag === 'blockquote') out.push(blocks(node, level).map(line => `> ${line}`).join('\n'));
    else if (tag === 'ul' || tag === 'ol') {
      let index = 0;
      for (const li of [...node.children]) {
        if (li.tagName.toLowerCase() !== 'li') continue;
        const marker = tag === 'ol' ? `${++index}. ` : '- ';
        const nested = [...li.children].filter(c => ['ul', 'ol'].includes(c.tagName.toLowerCase()));
        const clone = li.cloneNode(true);
        nested.forEach(n => n.remove());
        out.push('  '.repeat(level) + marker + inlineHtml(clone).trim());
        for (const list of nested) out.push(blocks({ children: [list] }, level + 1));
      }
    } else if (tag === 'table') {
      const rows = [...node.querySelectorAll('tr')].map(tr => [...tr.children].filter(c => ['td', 'th'].includes(c.tagName.toLowerCase())).map(c => inlineHtml(c).trim().replace(/\|/g, '\\|')));
      if (rows.length) {
        out.push(`| ${rows[0].join(' | ')} |`);
        out.push(`| ${rows[0].map(() => '---').join(' | ')} |`);
        rows.slice(1).forEach(row => out.push(`| ${row.join(' | ')} |`));
      }
    } else if (tag === 'pre') out.push('```\n' + node.textContent + '\n```');
    else if (tag === 'hr') out.push('---');
    else if (tag === 'table') { /* handled above */ }
    else if (node.children.length) out.push(blocks(node, level));
    else { const text = inlineHtml(node).trim(); if (text) out.push(text); }
  }
  return out.filter(line => line !== '').join('\n\n');
}

export function htmlToMarkdown(html) {
  const doc = new DOMParser().parseFromString(`<div>${html || ''}</div>`, 'text/html');
  const root = doc.body.firstElementChild;
  return blocks(root).replace(/\n{3,}/g, '\n\n').trim();
}

export function plainText(html) {
  const doc = new DOMParser().parseFromString(`<div>${html || ''}</div>`, 'text/html');
  return (doc.body.innerText || doc.body.textContent || '').replace(/\u00a0/g, ' ').trim();
}