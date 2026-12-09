(function () {
  const RS = (window.RS = window.RS || {});

  function rectCenter(r) {
    return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
  }

  function clipT(px, py, dx, dy, rect) {
    let t0 = 0, t1 = 1;
    const p = [-dx, dx, -dy, dy];
    const q = [px - rect.x, rect.x + rect.w - px, py - rect.y, rect.y + rect.h - py];
    for (let i = 0; i < 4; i++) {
      if (p[i] === 0) {
        if (q[i] < 0) return null;
      } else {
        const r = q[i] / p[i];
        if (p[i] < 0) {
          if (r > t1) return null;
          if (r > t0) t0 = r;
        } else {
          if (r < t0) return null;
          if (r < t1) t1 = r;
        }
      }
    }
    return { t0: t0, t1: t1 };
  }

  function clipSegment(a, b) {
    const ca = rectCenter(a);
    const cb = rectCenter(b);
    let dx = cb.x - ca.x, dy = cb.y - ca.y;
    if (dx === 0 && dy === 0) dx = 1;
    const ra = clipT(ca.x, ca.y, dx, dy, a);
    const rb = clipT(ca.x, ca.y, dx, dy, b);
    if (!ra || !rb || ra.t1 > rb.t0) {
      return { x1: ca.x, y1: ca.y, x2: cb.x, y2: cb.y };
    }
    return {
      x1: ca.x + dx * ra.t1, y1: ca.y + dy * ra.t1,
      x2: ca.x + dx * rb.t0, y2: ca.y + dy * rb.t0
    };
  }

  function midPoint(x1, y1, x2, y2) {
    return { x: (x1 + x2) / 2, y: (y1 + y2) / 2 };
  }

  function charWidth(ch, fontSize) {
    if (/[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef\u3000-\u303f]/.test(ch)) return fontSize;
    if (/[A-Za-z0-9]/.test(ch)) return fontSize * 0.56;
    return fontSize * 0.42;
  }

  function wrapText(text, maxWidth, fontSize) {
    fontSize = fontSize || 14;
    const lines = [];
    const raws = String(text == null ? '' : text).split('\n');
    for (const raw of raws) {
      let line = '', w = 0;
      for (const ch of raw) {
        const cw = charWidth(ch, fontSize);
        if (w + cw > maxWidth && line) {
          lines.push(line);
          line = ch; w = cw;
        } else {
          line += ch; w += cw;
        }
      }
      lines.push(line);
    }
    return lines;
  }

  RS.flowgeom = { rectCenter: rectCenter, clipSegment: clipSegment, midPoint: midPoint, wrapText: wrapText, charWidth: charWidth };
})();
