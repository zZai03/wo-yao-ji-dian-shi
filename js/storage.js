(function () {
  const RS = (window.RS = window.RS || {});
  const util = RS.util;

  const VERSION = 1;

  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function str(v, d) { return typeof v === 'string' ? v : (d || ''); }
  function num(v, d) { return typeof v === 'number' && isFinite(v) ? v : (d || 0); }

  function makeDefaultDb() {
    return {
      version: VERSION,
      note: '',
      motto: '',
      pins: [],
      plans: { tables: [], flowcharts: [] },
      favorites: {
        rootId: 'root',
        nodes: {
          root: {
            id: 'root', type: 'collection', name: '收藏夹', parentId: null,
            children: [], createdAt: 0, updatedAt: 0
          }
        }
      },
      study: { lessons: [], qas: [] },
      feelings: []
    };
  }

  function normalizeAttachments(list) {
    if (!Array.isArray(list)) return [];
    const out = [];
    for (const a of list) {
      if (!isObj(a)) continue;
      if (a.type === 'image' && typeof a.dataUrl === 'string' && a.dataUrl.indexOf('data:') === 0) {
        out.push({ id: str(a.id) || util.uid(), type: 'image', dataUrl: a.dataUrl, fileName: str(a.fileName) || '图片' });
      } else if (a.type === 'link' && typeof a.url === 'string' && a.url) {
        out.push({ id: str(a.id) || util.uid(), type: 'link', url: a.url, label: str(a.label) || a.url });
      }
    }
    return out;
  }

  function normalizeDocBase(n, extra) {
    const doc = {
      id: str(n.id) || util.uid(),
      name: str(n.name) || '未命名',
      areaPinned: n.areaPinned === true,
      attachments: normalizeAttachments(n.attachments),
      createdAt: num(n.createdAt) || Date.now(),
      updatedAt: num(n.updatedAt) || Date.now()
    };
    if (extra) Object.assign(doc, extra);
    return doc;
  }

  function normalizeTable(t) {
    const raw = Array.isArray(t.cells) ? t.cells : [];
    const rows = Math.max(raw.length, 1);
    let maxCols = 1;
    for (const r of raw) if (Array.isArray(r)) maxCols = Math.max(maxCols, r.length);
    const cells = [];
    for (let i = 0; i < rows; i++) {
      const row = [];
      for (let j = 0; j < maxCols; j++) {
        const v = raw[i] && raw[i][j];
        row.push(v == null ? '' : String(v));
      }
      cells.push(row);
    }
    const cellBg = {};
    if (isObj(t.cellBg)) {
      for (const key of Object.keys(t.cellBg)) {
        const m = key.match(/^(\d+):(\d+)$/);
        if (!m) continue;
        const r = +m[1], c = +m[2];
        if (r >= rows || !cells[r] || c >= cells[r].length) continue;
        const v = t.cellBg[key];
        if (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v)) cellBg[key] = v.toLowerCase();
      }
    }
    return {
      id: str(t.id) || util.uid(),
      name: str(t.name) || '未命名表格',
      areaPinned: t.areaPinned === true,
      cellBg: cellBg,
      cells: cells,
      createdAt: num(t.createdAt) || Date.now(),
      updatedAt: num(t.updatedAt) || Date.now()
    };
  }

  function normalizeFlowchart(f) {
    const nodes = [];
    const ids = new Set();
    if (Array.isArray(f.nodes)) {
      for (const n of f.nodes) {
        if (!isObj(n)) continue;
        const id = str(n.id) || util.uid();
        if (ids.has(id)) continue;
        ids.add(id);
        nodes.push({
          id: id,
          x: num(n.x), y: num(n.y),
          w: Math.max(60, num(n.w, 150)), h: Math.max(40, num(n.h, 58)),
          text: str(n.text),
          bg: /^#[0-9a-f]{6}$/i.test(str(n.bg)) ? str(n.bg).toLowerCase() : ''
        });
      }
    }
    const edges = [];
    const seen = new Set();
    if (Array.isArray(f.edges)) {
      for (const e of f.edges) {
        if (!isObj(e)) continue;
        const from = str(e.from), to = str(e.to);
        if (!ids.has(from) || !ids.has(to) || from === to) continue;
        const pair = from + '>' + to;
        if (seen.has(pair)) continue;
        seen.add(pair);
        edges.push({ id: str(e.id) || util.uid(), from: from, to: to, label: str(e.label) });
      }
    }
    return {
      id: str(f.id) || util.uid(),
      name: str(f.name) || '未命名流程图',
      areaPinned: f.areaPinned === true,
      nodes: nodes,
      edges: edges,
      createdAt: num(f.createdAt) || Date.now(),
      updatedAt: num(f.updatedAt) || Date.now()
    };
  }

  function normalizeFavorites(fav) {
    const defaults = makeDefaultDb().favorites;
    const nodes = {};
    if (isObj(fav) && isObj(fav.nodes)) {
      for (const key of Object.keys(fav.nodes)) {
        const n = fav.nodes[key];
        if (!isObj(n)) continue;
        if (n.type !== 'collection' && n.type !== 'item') continue;
        const id = str(n.id) || key;
        if (!id || id === '__proto__') continue;
        if (n.type === 'collection') {
          nodes[id] = {
            id: id, type: 'collection', name: str(n.name) || '收藏夹',
            areaPinned: n.areaPinned === true,
            parentId: n.parentId == null ? null : str(n.parentId),
            children: Array.isArray(n.children) ? n.children.filter(function (c) { return typeof c === 'string'; }) : [],
            createdAt: num(n.createdAt), updatedAt: num(n.updatedAt)
          };
        } else {
          nodes[id] = {
            id: id, type: 'item', name: str(n.name) || '未命名收藏',
            areaPinned: n.areaPinned === true,
            parentId: n.parentId == null ? null : str(n.parentId),
            topic: str(n.topic),
            attachments: normalizeAttachments(n.attachments),
            createdAt: num(n.createdAt), updatedAt: num(n.updatedAt)
          };
        }
      }
    }
    if (!nodes.root) nodes.root = defaults.nodes.root;
    const root = nodes.root;
    root.type = 'collection';
    root.parentId = null;
    root.areaPinned = false;
    if (!Array.isArray(root.children)) root.children = [];

    for (const id of Object.keys(nodes)) {
      const n = nodes[id];
      if (id === 'root') continue;
      const p = nodes[n.parentId];
      if (!p || p.type !== 'collection') {
        n.parentId = 'root';
      }
    }
    for (const id of Object.keys(nodes)) {
      const n = nodes[id];
      if (n.type === 'collection') {
        const seen = new Set();
        n.children = n.children.filter(function (cid) {
          if (cid === id || cid === 'root' && id !== 'root') return false;
          if (!nodes[cid] || seen.has(cid)) return false;
          seen.add(cid);
          return true;
        });
        for (const cid of n.children) nodes[cid].parentId = id;
      }
    }
    const placed = new Set(['root']);
    (function walk(id) {
      const n = nodes[id];
      if (!n || n.type !== 'collection') return;
      for (const cid of n.children) { if (!placed.has(cid)) { placed.add(cid); walk(cid); } }
    })('root');
    for (const id of Object.keys(nodes)) {
      if (placed.has(id)) continue;
      root.children.push(id);
      nodes[id].parentId = 'root';
    }
    return { rootId: 'root', nodes: nodes };
  }

  function normalizePlanDocArray(list, normalizer) {
    if (!Array.isArray(list)) return [];
    return list.filter(isObj).map(normalizer);
  }

  function normalizeDb(raw) {
    const db = makeDefaultDb();
    if (!isObj(raw)) return db;
    db.note = str(raw.note);
    db.motto = str(raw.motto);
    if (Array.isArray(raw.pins)) {
      const seen = new Set();
      for (const p of raw.pins) {
        if (!isObj(p)) continue;
        const area = str(p.area), kind = str(p.kind), docId = str(p.docId);
        if (!area || !kind || !docId) continue;
        const key = area + ':' + kind + ':' + docId;
        if (seen.has(key)) continue;
        seen.add(key);
        db.pins.push({ area: area, kind: kind, docId: docId, createdAt: num(p.createdAt) || Date.now() });
      }
    }
    if (isObj(raw.plans)) {
      db.plans.tables = normalizePlanDocArray(raw.plans.tables, normalizeTable);
      db.plans.flowcharts = normalizePlanDocArray(raw.plans.flowcharts, normalizeFlowchart);
    }
    db.favorites = normalizeFavorites(raw.favorites);
    if (isObj(raw.study)) {
      db.study.lessons = normalizePlanDocArray(raw.study.lessons, function (n) {
        return normalizeDocBase(n, { topic: str(n.topic) });
      });
      db.study.qas = normalizePlanDocArray(raw.study.qas, function (n) {
        const doc = normalizeDocBase(n, { question: str(n.question), answer: str(n.answer) });
        doc.name = doc.name.replace(/^路漫漫(\s+\d+)?$/, '惑与解$1');
        return doc;
      });
    }
    if (Array.isArray(raw.feelings)) {
      db.feelings = normalizePlanDocArray(raw.feelings, function (n) {
        return normalizeDocBase(n, { topic: str(n.topic) });
      });
    }
    return db;
  }

  function createMemoryBackend(initial) {
    let stored = initial === undefined ? null : initial;
    return {
      kind: 'memory',
      load: function () { return Promise.resolve(stored); },
      save: function (json) { stored = json; return Promise.resolve(); },
      peek: function () { return stored; }
    };
  }

  function createLocalStorageBackend(keyName) {
    const key = keyName || 'rsdg_db';
    return {
      kind: 'localStorage',
      load: function () {
        try { return Promise.resolve(localStorage.getItem(key)); }
        catch (e) { return Promise.resolve(null); }
      },
      save: function (json) {
        try { localStorage.setItem(key, json); return Promise.resolve(); }
        catch (e) { return Promise.reject(new Error('本地存储空间不足')); }
      }
    };
  }

  function createIndexedDbBackend(dbName, storeName, keyName) {
    let dbPromise = null;
    function open() {
      if (dbPromise) return dbPromise;
      dbPromise = new Promise(function (resolve, reject) {
        const req = indexedDB.open(dbName || 'rensheng_digao', 1);
        req.onupgradeneeded = function () { req.result.createObjectStore(storeName || 'kv'); };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { reject(req.error || new Error('IndexedDB 打开失败')); };
        req.onblocked = function () { reject(new Error('IndexedDB 被占用')); };
      });
      return dbPromise;
    }
    return {
      kind: 'indexeddb',
      load: function () {
        return open().then(function (db) {
          return new Promise(function (resolve, reject) {
            const t = db.transaction(storeName || 'kv', 'readonly');
            const req = t.objectStore(storeName || 'kv').get(keyName || 'db');
            req.onsuccess = function () { resolve(req.result == null ? null : req.result); };
            req.onerror = function () { reject(req.error); };
          });
        });
      },
      save: function (json) {
        return open().then(function (db) {
          return new Promise(function (resolve, reject) {
            const t = db.transaction(storeName || 'kv', 'readwrite');
            const req = t.objectStore(storeName || 'kv').put(json, keyName || 'db');
            req.onsuccess = function () { resolve(); };
            req.onerror = function () { reject(req.error); };
          });
        });
      }
    };
  }

  function pickBrowserBackend() {
    const mem = createMemoryBackend();
    return Promise.resolve().then(function () {
      if (typeof indexedDB !== 'undefined') {
        const b = createIndexedDbBackend();
        return b.load().then(function (v) { b.initialValue = v; return b; }).catch(function () { return null; });
      }
      return null;
    }).then(function (b) {
      if (b) return b;
      if (typeof localStorage !== 'undefined') {
        try {
          const probe = '__rsdg_probe__';
          localStorage.setItem(probe, '1');
          localStorage.removeItem(probe);
          return createLocalStorageBackend();
        } catch (e) { /* fallthrough */ }
      }
      return mem;
    });
  }

  function loadDb(backend) {
    return Promise.resolve(backend.load()).catch(function () { return null; }).then(function (raw) {
      if (backend.initialValue !== undefined && raw == null) raw = backend.initialValue;
      let parsed = null;
      let corrupted = false;
      if (typeof raw === 'string' && raw.length) {
        try { parsed = JSON.parse(raw); }
        catch (e) { corrupted = true; }
      } else if (raw && typeof raw === 'object') {
        parsed = raw;
      }
      return { db: normalizeDb(parsed), corrupted: corrupted, hadRaw: raw != null };
    });
  }

  const MIRROR_KEY = 'rsdg_mirror';

  function readMirror() {
    try { return localStorage.getItem(MIRROR_KEY); } catch (e) { return null; }
  }

  function createAutoSaver(backend, opts) {
    opts = opts || {};
    const delay = opts.delay || 300;
    const mirror = opts.mirror !== false;
    let timer = null;
    let pending = null;
    let onError = null;
    const api = {
      schedule: function (db) {
        pending = db;
        if (timer) clearTimeout(timer);
        timer = setTimeout(function () { api.flush(); }, delay);
      },
      flush: function (dbIfIdle) {
        if (!pending && dbIfIdle) pending = dbIfIdle;
        if (timer) { clearTimeout(timer); timer = null; }
        if (!pending) return Promise.resolve();
        const data = pending;
        pending = null;
        let json;
        try { json = JSON.stringify(data); }
        catch (e) { if (onError) onError(e); return Promise.resolve(); }
        if (mirror) {
          try { localStorage.setItem(MIRROR_KEY, json); } catch (e) { /* 镜像失败不阻断主存储 */ }
        }
        return Promise.resolve()
          .then(function () { return backend.save(json); })
          .catch(function (e) {
            pending = data;
            if (onError) onError(e);
          });
      },
      setErrorHandler: function (fn) { onError = fn; },
      hasPending: function () { return !!pending; }
    };
    return api;
  }

  RS.storage = {
    VERSION: VERSION,
    makeDefaultDb: makeDefaultDb,
    normalizeDb: normalizeDb,
    createMemoryBackend: createMemoryBackend,
    createLocalStorageBackend: createLocalStorageBackend,
    createIndexedDbBackend: createIndexedDbBackend,
    pickBrowserBackend: pickBrowserBackend,
    loadDb: loadDb,
    createAutoSaver: createAutoSaver,
    readMirror: readMirror,
    MIRROR_KEY: MIRROR_KEY
  };
})();
