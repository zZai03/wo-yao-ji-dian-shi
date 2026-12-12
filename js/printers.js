(function () {
  const RS = (window.RS = window.RS || {});
  const el = RS.util.el;
  const geom = RS.flowgeom;

  function sheetEl() { return document.getElementById('print-sheet'); }

  function doPrint(title) {
    const old = document.title;
    if (title) document.title = title;
    window.print();
    setTimeout(function () { document.title = old; }, 500);
  }

  function buildPrintTable(t) {
    const s = sheetEl();
    s.innerHTML = '';
    s.append(el('h1', { class: 'print-title', text: t.name }));
    const table = el('table', { class: 'print-table' });
    const tbody = el('tbody');
    t.cells.forEach(function (row, r) {
      const tr = el('tr');
      row.forEach(function (v, c) {
        const td = el('td', { html: RS.richtext.render(v || '') });
        const bg = t.cellBg && t.cellBg[r + ':' + c];
        if (typeof bg === 'string' && /^#[0-9a-fA-F]{6}$/.test(bg)) {
          td.style.background = bg;
          td.style.webkitPrintColorAdjust = 'exact';
          td.style.printColorAdjust = 'exact';
        }
        tr.append(td);
      });
      tbody.append(tr);
    });
    table.append(tbody);
    s.append(table);
    return s;
  }

  function buildPrintFlowchart(fc) {
    const s = sheetEl();
    s.innerHTML = '';
    s.append(el('h1', { class: 'print-title', text: fc.name }));
    const fontSize = 14, lineHeight = 20, padX = 14;
    let minX = 0, minY = 0, maxX = 0, maxY = 0;
    if (fc.nodes.length) {
      minX = Math.min.apply(null, fc.nodes.map(function (n) { return n.x; }));
      minY = Math.min.apply(null, fc.nodes.map(function (n) { return n.y; }));
      maxX = Math.max.apply(null, fc.nodes.map(function (n) { return n.x + n.w; }));
      maxY = Math.max.apply(null, fc.nodes.map(function (n) { return n.y + n.h; }));
    }
    const margin = 40;
    const width = Math.max(maxX - minX + margin * 2, 320);
    const height = Math.max(maxY - minY + margin * 2, 200);
    const offsetX = margin - minX, offsetY = margin - minY;

    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    svg.setAttribute('width', '100%');
    svg.setAttribute('style', 'max-height: 900px;');

    const defs = document.createElementNS(svgNS, 'defs');
    defs.innerHTML = '<marker id="pr-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#8fb8b2"/></marker>';
    svg.append(defs);

    function mk(tag, attrs) {
      const n = document.createElementNS(svgNS, tag);
      for (const k of Object.keys(attrs)) n.setAttribute(k, attrs[k]);
      return n;
    }

    const nodeById = {};
    for (const n of fc.nodes) nodeById[n.id] = { x: n.x + offsetX, y: n.y + offsetY, w: n.w, h: n.h };

    for (const e of fc.edges) {
      const a = nodeById[e.from], b = nodeById[e.to];
      if (!a || !b) continue;
      const seg = geom.clipSegment(a, b);
      svg.append(mk('line', {
        x1: seg.x1, y1: seg.y1, x2: seg.x2, y2: seg.y2,
        stroke: '#8fb8b2', 'stroke-width': 1.6, 'marker-end': 'url(#pr-arrow)'
      }));
      if (e.label) {
        const mid = geom.midPoint(seg.x1, seg.y1, seg.x2, seg.y2);
        const lines = e.label.split(/\r?\n/);
        const t = mk('text', {
          x: mid.x,
          'text-anchor': 'middle', 'font-size': 12,
          fill: '#5d6f69', 'paint-order': 'stroke', stroke: '#ffffff', 'stroke-width': 4
        });
        lines.forEach(function (line, i) {
          const span = document.createElementNS(svgNS, 'tspan');
          span.setAttribute('x', mid.x);
          if (i === 0) span.setAttribute('y', mid.y - 5 - (lines.length - 1) * 7);
          else span.setAttribute('dy', 14);
          span.textContent = line === '' ? ' ' : line;
          t.append(span);
        });
        svg.append(t);
      }
    }

    for (const n of fc.nodes) {
      const q = nodeById[n.id];
      svg.append(mk('rect', {
        x: q.x, y: q.y, width: q.w, height: q.h, rx: 10,
        fill: '#ffffff', stroke: '#9fc7c3', 'stroke-width': 1.4
      }));
      const lines = geom.wrapText(n.text, n.w - padX * 2, fontSize);
      const total = lines.length * lineHeight;
      const startY = q.y + q.h / 2 - total / 2 + lineHeight / 2 + 4;
      lines.forEach(function (line, i) {
        const t = mk('text', {
          x: q.x + q.w / 2, y: startY + i * lineHeight,
          'text-anchor': 'middle', 'font-size': fontSize, fill: '#26332f'
        });
        t.textContent = line;
        svg.append(t);
      });
    }
    s.append(svg);
    return s;
  }

  function printTable(t) {
    buildPrintTable(t);
    doPrint(t.name);
  }

  function printFlowchart(fc) {
    buildPrintFlowchart(fc);
    doPrint(fc.name);
  }

  RS.printers = {
    buildPrintTable: buildPrintTable,
    buildPrintFlowchart: buildPrintFlowchart,
    printTable: printTable,
    printFlowchart: printFlowchart,
    doPrint: doPrint
  };
})();
