// 计划表导出：把表格 / 流程图绘制成图片并封装为单页 PDF（无页眉页脚等额外信息）
(function () {
  const RS = (window.RS = window.RS || {});
  const el = RS.util.el;
  const geom = RS.flowgeom;

  const FONT_STACK = '"Microsoft YaHei", "PingFang SC", "Segoe UI", sans-serif';
  const PAD = 26;
  const TITLE_SIZE = 20;
  const TITLE_GAP = 16;
  const CELL_PAD = 8;
  const CELL_FONT = 13;
  const CELL_LH = 19;
  const MAX_COL = 240;
  const MIN_COL = 84;
  const DEFAULT_COLOR = '#26332f';
  const HEX6 = /^#[0-9a-fA-F]{6}$/;

  function hex6(v) {
    return typeof v === 'string' && HEX6.test(v.trim()) ? v.trim().toLowerCase() : '';
  }

  function fontString(style) {
    return (style.italic ? 'italic ' : '') + (style.bold ? '700 ' : '400 ') +
      style.size + 'px ' + (style.family || FONT_STACK);
  }

  function measureCtx() {
    const c = document.createElement('canvas');
    c.width = 8;
    c.height = 8;
    return c.getContext('2d');
  }

  function makeCanvas(width, height) {
    const maxSide = 16000;
    const scale = Math.max(0.5, Math.min(2, maxSide / Math.max(width, height, 1)));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.ceil(width * scale));
    canvas.height = Math.max(1, Math.ceil(height * scale));
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    return { canvas: canvas, ctx: ctx };
  }

  // ---------- 富文本 → 带样式的文字片段 ----------
  function styleOf(node, inherited) {
    const st = Object.assign({}, inherited);
    const tag = node.tagName;
    if (tag === 'B' || tag === 'STRONG') st.bold = true;
    if (tag === 'I' || tag === 'EM') st.italic = true;
    if (tag === 'U') st.underline = true;
    if (tag === 'S' || tag === 'STRIKE') st.strike = true;
    const s = node.style;
    if (!s) return st;
    const weight = s.getPropertyValue('font-weight').trim().toLowerCase();
    if (weight) st.bold = weight === 'bold' || weight === 'bolder' || parseInt(weight, 10) >= 600;
    if (s.getPropertyValue('font-style').trim().toLowerCase() === 'italic') st.italic = true;
    const deco = (s.getPropertyValue('text-decoration-line') + ' ' + s.getPropertyValue('text-decoration')).toLowerCase();
    if (deco.indexOf('underline') >= 0) st.underline = true;
    if (deco.indexOf('line-through') >= 0) st.strike = true;
    const color = s.getPropertyValue('color').trim();
    if (color) st.color = color;
    const size = parseFloat(s.getPropertyValue('font-size'));
    if (size >= 9 && size <= 40) st.size = size;
    const fam = s.getPropertyValue('font-family').replace(/^["']+|["']+$/g, '').trim();
    if (fam) st.family = fam;
    return st;
  }

  function mergeRuns(runs) {
    const out = [];
    for (const r of runs) {
      if (!r.text) continue;
      const last = out[out.length - 1];
      if (last && last.key === r.key) last.text += r.text;
      else out.push(r);
    }
    return out;
  }

  function richRuns(html) {
    const tpl = document.createElement('template');
    tpl.innerHTML = RS.richtext.sanitize(String(html == null ? '' : html));
    const collected = [];
    const base = { bold: false, italic: false, underline: false, strike: false, color: DEFAULT_COLOR, size: CELL_FONT, family: '' };

    function push(text, st) {
      if (!text) return;
      const key = [st.bold, st.italic, st.underline, st.strike, st.color, st.size, st.family].join('|');
      collected.push({ key: key, text: text, bold: st.bold, italic: st.italic, underline: st.underline, strike: st.strike, color: st.color, size: st.size, family: st.family });
    }

    function walk(node, st) {
      for (const child of Array.from(node.childNodes)) {
        if (child.nodeType === Node.TEXT_NODE) {
          push(child.nodeValue.replace(/\u200b/g, '').replace(/\u00a0/g, ' '), st);
        } else if (child.nodeType === Node.ELEMENT_NODE) {
          const tag = child.tagName;
          if (tag === 'BR') { push('\n', st); continue; }
          if (tag === 'DIV' || tag === 'P') {
            if (collected.length) push('\n', st);
            walk(child, styleOf(child, st));
            push('\n', st);
          } else {
            walk(child, styleOf(child, st));
          }
        }
      }
    }

    walk(tpl.content, base);
    const runs = mergeRuns(collected);
    while (runs.length && runs[0].text.charAt(0) === '\n') {
      runs[0].text = runs[0].text.slice(1);
      if (!runs[0].text) runs.shift();
    }
    while (runs.length && runs[runs.length - 1].text.slice(-1) === '\n') {
      runs[runs.length - 1].text = runs[runs.length - 1].text.slice(0, -1);
      if (!runs[runs.length - 1].text) runs.pop();
    }
    return runs;
  }

  function measureLine(ctx, text, style) {
    ctx.font = fontString(style);
    return ctx.measureText(text).width;
  }

  function noWrapWidth(ctx, runs) {
    let w = 0;
    for (const r of runs) {
      for (const part of r.text.split('\n')) w = Math.max(w, measureLine(ctx, part, r));
    }
    return w;
  }

  function wrapRuns(ctx, runs, maxWidth) {
    const lines = [];
    let line = [];
    let lineW = 0;
    function newLine() { lines.push(line); line = []; lineW = 0; }
    for (const run of runs) {
      const parts = run.text.split('\n');
      parts.forEach(function (part, pi) {
        if (pi > 0) newLine();
        if (!part) return;
        let buf = '';
        for (const ch of part) {
          const w = measureLine(ctx, ch, run);
          if (lineW + w > maxWidth && (line.length || lineW > 0)) {
            if (buf) line.push({ text: buf, style: run });
            buf = '';
            newLine();
          }
          buf += ch;
          lineW += w;
        }
        if (buf) line.push({ text: buf, style: run });
      });
    }
    lines.push(line);
    return lines;
  }

  function linesText(lines) {
    return lines.map(function (line) { return line.map(function (p) { return p.text; }).join(''); }).join('\n');
  }

  // ---------- 表格 ----------
  function tableLayout(t) {
    const ctx = measureCtx();
    const rows = t.cells.map(function (row) {
      return row.map(function (v) { return richRuns(v || ''); });
    });
    const cols = rows.length ? rows[0].length : 0;
    const colW = [];
    for (let c = 0; c < cols; c++) {
      let w = MIN_COL;
      for (const row of rows) w = Math.max(w, noWrapWidth(ctx, row[c] || []) + CELL_PAD * 2);
      colW.push(Math.min(MAX_COL, w));
    }
    const cells = rows.map(function (row) {
      const out = [];
      for (let c = 0; c < cols; c++) {
        const lines = wrapRuns(ctx, row[c] || [], Math.max(20, colW[c] - CELL_PAD * 2));
        out.push({ lines: lines, h: lines.length * CELL_LH + CELL_PAD * 2 });
      }
      return out;
    });
    const rowH = cells.map(function (row) {
      return row.reduce(function (m, cell) { return Math.max(m, cell.h); }, CELL_LH + CELL_PAD * 2);
    });
    const tableW = colW.reduce(function (a, w) { return a + w; }, 0);
    return {
      title: t.name || '未命名表格',
      colW: colW,
      rowH: rowH,
      cells: cells,
      tableW: tableW,
      width: Math.max(tableW + PAD * 2, 220),
      height: PAD + TITLE_SIZE + TITLE_GAP + rowH.reduce(function (a, h) { return a + h; }, 0) + PAD,
      bg: t.cellBg || {}
    };
  }

  function drawRuns(ctx, lines, x, top, lh) {
    lines.forEach(function (line, i) {
      let cx = x;
      const baseline = top + lh * i + lh / 2;
      ctx.textBaseline = 'middle';
      for (const part of line) {
        ctx.font = fontString(part.style);
        ctx.fillStyle = part.style.color || DEFAULT_COLOR;
        ctx.fillText(part.text, cx, baseline);
        const w = ctx.measureText(part.text).width;
        if (part.style.underline) {
          ctx.strokeStyle = part.style.color || DEFAULT_COLOR;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(cx, baseline + part.style.size * 0.42);
          ctx.lineTo(cx + w, baseline + part.style.size * 0.42);
          ctx.stroke();
        }
        if (part.style.strike) {
          ctx.strokeStyle = part.style.color || DEFAULT_COLOR;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(cx, baseline + 1);
          ctx.lineTo(cx + w, baseline + 1);
          ctx.stroke();
        }
        cx += w;
      }
    });
  }

  function renderTableExport(t) {
    const lay = tableLayout(t);
    const made = makeCanvas(lay.width, lay.height);
    const ctx = made.ctx;
    ctx.fillStyle = DEFAULT_COLOR;
    ctx.font = '700 ' + TITLE_SIZE + 'px ' + FONT_STACK;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(lay.title, PAD, PAD + TITLE_SIZE);
    const top = PAD + TITLE_SIZE + TITLE_GAP;

    let y = top;
    lay.cells.forEach(function (row, r) {
      let x = PAD;
      row.forEach(function (cell, c) {
        const bg = hex6(lay.bg[r + ':' + c]);
        if (bg) {
          ctx.fillStyle = bg;
          ctx.fillRect(x, y, lay.colW[c], lay.rowH[r]);
        }
        drawRuns(ctx, cell.lines, x + CELL_PAD, y + CELL_PAD, CELL_LH);
        x += lay.colW[c];
      });
      y += lay.rowH[r];
    });

    ctx.strokeStyle = '#9aa8a4';
    ctx.lineWidth = 1;
    let gy = top;
    for (let r = 0; r < lay.rowH.length; r++) {
      ctx.beginPath();
      ctx.moveTo(PAD, gy);
      ctx.lineTo(PAD + lay.tableW, gy);
      ctx.stroke();
      gy += lay.rowH[r];
    }
    ctx.beginPath();
    ctx.moveTo(PAD, gy);
    ctx.lineTo(PAD + lay.tableW, gy);
    ctx.stroke();
    let gx = PAD;
    for (let c = 0; c <= lay.colW.length; c++) {
      ctx.beginPath();
      ctx.moveTo(gx, top);
      ctx.lineTo(gx, gy);
      ctx.stroke();
      if (c < lay.colW.length) gx += lay.colW[c];
    }

    return { canvas: made.canvas, width: lay.width, height: lay.height };
  }

  // ---------- 流程图 ----------
  function flowLayout(fc) {
    const ctx = measureCtx();
    const fontSize = 14, lineHeight = 20, padX = 14;
    let minX = 0, minY = 0, maxX = 0, maxY = 0;
    if (fc.nodes.length) {
      minX = Math.min.apply(null, fc.nodes.map(function (n) { return n.x; }));
      minY = Math.min.apply(null, fc.nodes.map(function (n) { return n.y; }));
      maxX = Math.max.apply(null, fc.nodes.map(function (n) { return n.x + n.w; }));
      maxY = Math.max.apply(null, fc.nodes.map(function (n) { return n.y + n.h; }));
    }
    const margin = 40;
    const chartW = Math.max(maxX - minX + margin * 2, 320);
    const chartH = Math.max(maxY - minY + margin * 2, 200);
    const originX = PAD + margin - minX;
    const originY = PAD + TITLE_SIZE + TITLE_GAP + margin - minY;

    const nodes = fc.nodes.map(function (n) {
      const lines = geom.wrapText(n.text, n.w - padX * 2, fontSize);
      return {
        id: n.id,
        x: n.x + originX, y: n.y + originY, w: n.w, h: n.h,
        bg: hex6(n.bg), lines: lines, lineHeight: lineHeight, fontSize: fontSize
      };
    });
    const byId = {};
    for (const n of nodes) byId[n.id] = n;
    const edges = [];
    for (const e of fc.edges) {
      const a = byId[e.from], b = byId[e.to];
      if (!a || !b) continue;
      const seg = geom.clipSegment(a, b);
      edges.push({ seg: seg, labelLines: String(e.label || '').split(/\r?\n/).filter(function (l) { return l !== ''; }) });
    }
    return {
      title: fc.name || '未命名流程图',
      nodes: nodes,
      edges: edges,
      width: chartW + PAD * 2,
      height: PAD + TITLE_SIZE + TITLE_GAP + chartH + PAD
    };
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function renderFlowExport(fc) {
    const lay = flowLayout(fc);
    const made = makeCanvas(lay.width, lay.height);
    const ctx = made.ctx;
    ctx.fillStyle = DEFAULT_COLOR;
    ctx.font = '700 ' + TITLE_SIZE + 'px ' + FONT_STACK;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(lay.title, PAD, PAD + TITLE_SIZE);

    for (const e of lay.edges) {
      const s = e.seg;
      ctx.strokeStyle = '#8fb8b2';
      ctx.fillStyle = '#8fb8b2';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
      const ang = Math.atan2(s.y2 - s.y1, s.x2 - s.x1);
      ctx.beginPath();
      ctx.moveTo(s.x2, s.y2);
      ctx.lineTo(s.x2 - 9 * Math.cos(ang - 0.42), s.y2 - 9 * Math.sin(ang - 0.42));
      ctx.lineTo(s.x2 - 9 * Math.cos(ang + 0.42), s.y2 - 9 * Math.sin(ang + 0.42));
      ctx.closePath();
      ctx.fill();

      if (e.labelLines.length) {
        const mid = geom.midPoint(s.x1, s.y1, s.x2, s.y2);
        ctx.font = '400 12px ' + FONT_STACK;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        e.labelLines.forEach(function (line, i) {
          const ly = mid.y - 5 - (e.labelLines.length - 1) * 7 + i * 14;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 4;
          ctx.strokeText(line, mid.x, ly);
          ctx.fillStyle = '#5d6f69';
          ctx.fillText(line, mid.x, ly);
        });
        ctx.textAlign = 'left';
      }
    }

    for (const n of lay.nodes) {
      ctx.beginPath();
      roundRect(ctx, n.x, n.y, n.w, n.h, 10);
      ctx.fillStyle = n.bg || '#ffffff';
      ctx.fill();
      ctx.strokeStyle = '#9fc7c3';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      const total = n.lines.length * n.lineHeight;
      const startTop = n.y + n.h / 2 - total / 2;
      ctx.font = '400 ' + n.fontSize + 'px ' + FONT_STACK;
      ctx.fillStyle = DEFAULT_COLOR;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      n.lines.forEach(function (line, i) {
        ctx.fillText(line, n.x + n.w / 2, startTop + n.lineHeight * i + n.lineHeight / 2);
      });
      ctx.textAlign = 'left';
    }

    return { canvas: made.canvas, width: lay.width, height: lay.height };
  }

  // ---------- 图片 → 单页 PDF ----------
  function pdfFilename(name) {
    const base = String(name == null ? '' : name).replace(/[\\/:*?"<>|\u0000-\u001f]/g, '').trim();
    return (base || '未命名') + '.pdf';
  }

  function asciiBytes(s) {
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i) & 0xff;
    return out;
  }

  function pdfFromCanvas(canvas, width, height) {
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
    const bin = atob(base64);
    const jpeg = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) jpeg[i] = bin.charCodeAt(i);

    const pageW = +(width * 0.75).toFixed(2);
    const pageH = +(height * 0.75).toFixed(2);
    const parts = [];
    const offsets = [];
    let length = 0;
    function add(u8) { parts.push(u8); length += u8.length; }
    function addStr(s) { add(asciiBytes(s)); }
    function beginObj(n) { offsets[n] = length; addStr(n + ' 0 obj\n'); }
    function endObj() { addStr('endobj\n'); }

    addStr('%PDF-1.4\n');
    beginObj(1);
    addStr('<< /Type /Catalog /Pages 2 0 R >>\n');
    endObj();
    beginObj(2);
    addStr('<< /Type /Pages /Kids [3 0 R] /Count 1 >>\n');
    endObj();
    beginObj(3);
    addStr('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + pageW + ' ' + pageH +
      '] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\n');
    endObj();
    beginObj(4);
    addStr('<< /Type /XObject /Subtype /Image /Width ' + canvas.width + ' /Height ' + canvas.height +
      ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpeg.length + ' >>\nstream\n');
    add(jpeg);
    addStr('\nendstream\n');
    endObj();
    const content = 'q ' + pageW + ' 0 0 ' + pageH + ' 0 0 cm /Im0 Do Q';
    beginObj(5);
    addStr('<< /Length ' + content.length + ' >>\nstream\n' + content + '\nendstream\n');
    endObj();

    const xrefPos = length;
    let xref = 'xref\n0 6\n0000000000 65535 f \n';
    for (let i = 1; i <= 5; i++) xref += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
    addStr(xref);
    addStr('trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xrefPos + '\n%%EOF');

    const out = new Uint8Array(length);
    let at = 0;
    for (const p of parts) { out.set(p, at); at += p.length; }
    return out;
  }

  function previewDownload(out, filename) {
    const img = el('img', { class: 'export-preview', alt: filename });
    img.src = out.canvas.toDataURL('image/png');
    RS.ui.openModal({
      title: '导出 PDF',
      body: el('div', null,
        img,
        el('div', { class: 'hint', text: '确认后下载 PDF 文件：' + filename })
      ),
      actions: [
        { label: '取消' },
        {
          label: '下载', kind: 'primary',
          onClick: function (close) {
            const bytes = pdfFromCanvas(out.canvas, out.width, out.height);
            RS.util.downloadBlob(filename, new Blob([bytes], { type: 'application/pdf' }));
            close();
            RS.ui.toast('PDF 已导出');
          }
        }
      ]
    });
  }

  function exportTable(t) {
    previewDownload(renderTableExport(t), pdfFilename(t.name));
  }

  function exportFlowchart(fc) {
    previewDownload(renderFlowExport(fc), pdfFilename(fc.name));
  }

  RS.printers = {
    richRuns: richRuns,
    tableLayout: tableLayout,
    flowLayout: flowLayout,
    renderTableExport: renderTableExport,
    renderFlowExport: renderFlowExport,
    pdfFilename: pdfFilename,
    pdfFromCanvas: pdfFromCanvas,
    exportTable: exportTable,
    exportFlowchart: exportFlowchart
  };
})();
