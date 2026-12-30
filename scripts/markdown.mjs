/**
 * 极简 Markdown → HTML（零依赖，只覆盖本库实际用到的语法）
 * 支持：# 标题、列表（含缩进 2 层）、表格、围栏代码块、引用、分隔线、
 *       行内 code / **粗体** / *斜体* / [链接](url)
 */

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ESC[c]);
}

function inline(text) {
  const codes = [];
  let out = String(text).replace(/`([^`]+)`/g, (_, code) => {
    codes.push(`<code>${escapeHtml(code)}</code>`);
    return `\u0000${codes.length - 1}\u0000`;
  });

  out = escapeHtml(out)
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, href) => {
      const safe = /^(https?:|mailto:|\.{0,2}\/|#)/.test(href) ? href : '#';
      return `<a href="${safe}">${label}</a>`;
    })
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
    .replace(/~~([^~]+)~~/g, '<del>$1</del>');

  return out.replace(/\u0000(\d+)\u0000/g, (_, i) => codes[Number(i)]);
}

function isTableRow(line) {
  return /^\s*\|.*\|\s*$/.test(line);
}

function isTableSep(line) {
  return /^\s*\|[\s:|-]+\|\s*$/.test(line);
}

function splitRow(line) {
  return line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
}

export function renderMarkdown(source) {
  const lines = String(source).replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let i = 0;
  let listStack = []; // { type: 'ul'|'ol', indent }

  const closeLists = (toIndent = -1) => {
    while (listStack.length && listStack[listStack.length - 1].indent > toIndent) {
      out.push(listStack.pop().type === 'ol' ? '</ol>' : '</ul>');
    }
  };

  while (i < lines.length) {
    const line = lines[i];

    // 围栏代码块
    const fence = line.match(/^\s*```(\w*)\s*$/);
    if (fence) {
      closeLists();
      const lang = fence[1];
      const buf = [];
      i++;
      while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) buf.push(lines[i++]);
      i++;
      const cls = lang ? ` class="language-${lang}"` : '';
      out.push(`<pre><code${cls}>${escapeHtml(buf.join('\n'))}</code></pre>`);
      continue;
    }

    // 空行
    if (!line.trim()) {
      closeLists();
      i++;
      continue;
    }

    // 标题
    const h = line.match(/^(#{1,6})\s+(.*)$/);
    if (h) {
      closeLists();
      const level = h[1].length;
      const id = h[2].trim().toLowerCase().replace(/[^\w\u4e00-\u9fa5]+/g, '-').replace(/^-|-$/g, '');
      out.push(`<h${level} id="${id}">${inline(h[2].trim())}</h${level}>`);
      i++;
      continue;
    }

    // 分隔线
    if (/^\s*([-*_])\s*(\1\s*){2,}$/.test(line)) {
      closeLists();
      out.push('<hr />');
      i++;
      continue;
    }

    // 引用
    if (/^\s*>\s?/.test(line)) {
      closeLists();
      const buf = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^\s*>\s?/, ''));
      out.push(`<blockquote>${renderMarkdown(buf.join('\n'))}</blockquote>`);
      continue;
    }

    // 表格
    if (isTableRow(line) && i + 1 < lines.length && isTableSep(lines[i + 1])) {
      closeLists();
      const head = splitRow(line);
      i += 2;
      const rows = [];
      while (i < lines.length && isTableRow(lines[i])) rows.push(splitRow(lines[i++]));
      out.push('<div class="table-wrap"><table><thead><tr>' +
        head.map((c) => `<th>${inline(c)}</th>`).join('') +
        '</tr></thead><tbody>' +
        rows.map((r) => '<tr>' + r.map((c) => `<td>${inline(c)}</td>`).join('') + '</tr>').join('') +
        '</tbody></table></div>');
      continue;
    }

    // 列表
    const li = line.match(/^(\s*)([-*+]|\d+[.)、])\s+(.*)$/);
    if (li) {
      const indent = li[1].length;
      const type = /^\d/.test(li[2]) ? 'ol' : 'ul';
      closeLists(indent);
      const top = listStack[listStack.length - 1];
      if (!top || top.indent < indent) {
        listStack.push({ type, indent });
        out.push(type === 'ol' ? '<ol>' : '<ul>');
      }
      let text = li[3];
      i++;
      // 续行（同一项的后续普通行）
      while (i < lines.length && lines[i].trim() && !/^\s*([-*+]|\d+[.)、])\s+/.test(lines[i]) &&
             !/^#{1,6}\s/.test(lines[i]) && !/^\s*```/.test(lines[i]) && !isTableRow(lines[i]) && !/^\s*>/.test(lines[i])) {
        text += ' ' + lines[i++].trim();
      }
      out.push(`<li>${inline(text)}</li>`);
      continue;
    }

    // 段落
    closeLists();
    const buf = [line];
    i++;
    while (i < lines.length && lines[i].trim() && !/^#{1,6}\s/.test(lines[i]) && !/^\s*```/.test(lines[i]) &&
           !/^\s*([-*+]|\d+[.)、])\s+/.test(lines[i]) && !isTableRow(lines[i]) && !/^\s*>/.test(lines[i])) {
      buf.push(lines[i++]);
    }
    const cls = /^<(.+?)>$/.test(buf.join(' ')) ? '' : '';
    out.push(`<p${cls}>${inline(buf.join(' '))}</p>`);
  }

  closeLists(-1);
  return out.join('\n');
}
