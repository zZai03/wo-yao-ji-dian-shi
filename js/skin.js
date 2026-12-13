// 皮肤系统：经典 / 个性双分类 + 白天 / 夜间模式
// 偏好存 localStorage['rsdg_skin']（界面偏好，不入 db / 备份），与悬浮窗 / 云存档同模式
(function () {
  'use strict';

  const KEY = 'rsdg_skin';
  const DEFAULT_ID = 'qingci';

  // 设计变量基准（与 css :root 一致）；皮肤只覆盖需要的键
  const BASE = {
    '--bg': '#e9efed', '--paper': '#f6f9f8', '--card': '#ffffff',
    '--ink': '#26332f', '--ink-2': '#5d6f69', '--muted': '#94a5a0', '--line': '#e3ebe8',
    '--accent': '#2fa39b', '--accent-ink': '#217f78', '--accent-soft': '#e0f2ef',
    '--warn': '#e0a33c', '--warn-soft': '#fbefd8', '--danger': '#d66a5f',
    '--shadow': '0 6px 20px rgba(38,60,54,0.07)',
    '--sunken': '#e8eeec', '--sunken-2': '#f4f8f7', '--faint': '#b9c7c3',
    '--line-strong': '#cfe0dc', '--dot': '#dbe6e2', '--edge': '#8fb8b2',
    '--frame': '#dde8e4', '--area-dot': '#bfe0dc',
    '--accent-ring': 'rgba(47,163,155,0.55)', '--accent-shadow': 'rgba(47,163,155,0.28)'
  };

  // 经典：纯色界面，无背景画；含现用青瓷与多种卡其 / 大地色系
  const CLASSIC = [
    {
      id: 'qingci', name: '青瓷', group: 'classic',
      vars: {} // 即默认
    },
    {
      id: 'khaki', name: '卡其', group: 'classic',
      vars: {
        '--bg': '#ece6d8', '--paper': '#f7f3e9', '--card': '#fffdf7',
        '--ink': '#3a352a', '--ink-2': '#6b6353', '--muted': '#a39a86', '--line': '#e4dcc9',
        '--accent': '#a98b4f', '--accent-ink': '#8a6d35', '--accent-soft': '#f0e7d2',
        '--sunken': '#e7dfcd', '--sunken-2': '#f3eddd', '--faint': '#bdb29a',
        '--line-strong': '#d8cdb4', '--dot': '#ddd3bd', '--edge': '#b39a63',
        '--frame': '#ddd3bd', '--area-dot': '#d8c79a',
        '--accent-ring': 'rgba(169,139,79,0.55)', '--accent-shadow': 'rgba(169,139,79,0.28)',
        '--shadow': '0 6px 20px rgba(70,60,40,0.08)'
      }
    },
    {
      id: 'oat', name: '燕麦', group: 'classic',
      vars: {
        '--bg': '#f0ece4', '--paper': '#faf7f1', '--card': '#fffefb',
        '--ink': '#3d382f', '--ink-2': '#6e675a', '--muted': '#a89f8e', '--line': '#e7e1d5',
        '--accent': '#b08968', '--accent-ink': '#8f6a48', '--accent-soft': '#f2e8dd',
        '--sunken': '#eae4d8', '--sunken-2': '#f5f0e6', '--faint': '#c0b7a4',
        '--line-strong': '#ddd4c4', '--dot': '#e0d8c8', '--edge': '#bb9472',
        '--frame': '#e0d8c8', '--area-dot': '#dcc6ac',
        '--accent-ring': 'rgba(176,137,104,0.55)', '--accent-shadow': 'rgba(176,137,104,0.28)',
        '--shadow': '0 6px 20px rgba(75,62,45,0.08)'
      }
    },
    {
      id: 'clay', name: '陶土', group: 'classic',
      vars: {
        '--bg': '#efe2da', '--paper': '#f9f1ec', '--card': '#fffbf8',
        '--ink': '#3d2c26', '--ink-2': '#6d564c', '--muted': '#a89084', '--line': '#e6d6cc',
        '--accent': '#c0714f', '--accent-ink': '#a0563a', '--accent-soft': '#f4e2d8',
        '--sunken': '#e9dbd2', '--sunken-2': '#f5ebe4', '--faint': '#c2ab9e',
        '--line-strong': '#dcc7ba', '--dot': '#e0cabd', '--edge': '#c58060',
        '--frame': '#e0cabd', '--area-dot': '#e0b49c',
        '--accent-ring': 'rgba(192,113,79,0.55)', '--accent-shadow': 'rgba(192,113,79,0.28)',
        '--shadow': '0 6px 20px rgba(80,50,40,0.09)'
      }
    },
    {
      id: 'slate', name: '黛蓝', group: 'classic',
      vars: {
        '--bg': '#e4e9ef', '--paper': '#f2f5f9', '--card': '#fbfcfe',
        '--ink': '#28323f', '--ink-2': '#54627a', '--muted': '#8b98ab', '--line': '#dce3ec',
        '--accent': '#4a6fa5', '--accent-ink': '#3a5a8a', '--accent-soft': '#e2eaf5',
        '--sunken': '#dde4ee', '--sunken-2': '#eef2f8', '--faint': '#b3bfd0',
        '--line-strong': '#cdd8e6', '--dot': '#d3ddec', '--edge': '#7d9cc4',
        '--frame': '#d3ddec', '--area-dot': '#b9cbe6',
        '--accent-ring': 'rgba(74,111,165,0.55)', '--accent-shadow': 'rgba(74,111,165,0.28)',
        '--shadow': '0 6px 20px rgba(40,55,80,0.08)'
      }
    },
    {
      id: 'pine', name: '松烟', group: 'classic',
      vars: {
        '--bg': '#e3ebe5', '--paper': '#f1f6f2', '--card': '#fbfdfb',
        '--ink': '#26332c', '--ink-2': '#54685c', '--muted': '#8ba093', '--line': '#dae5dd',
        '--accent': '#4f8a63', '--accent-ink': '#3c7050', '--accent-soft': '#e0efe5',
        '--sunken': '#dce7df', '--sunken-2': '#edf4ee', '--faint': '#b2c4b8',
        '--line-strong': '#cdded2', '--dot': '#d2e0d6', '--edge': '#7fae90',
        '--frame': '#d2e0d6', '--area-dot': '#b6d6c2',
        '--accent-ring': 'rgba(79,138,99,0.55)', '--accent-shadow': 'rgba(79,138,99,0.28)',
        '--shadow': '0 6px 20px rgba(38,60,48,0.08)'
      }
    }
  ];

  // 个性：磨砂卡片透出背景画，功能区按键各自渐变
  const PERSONAL = [
    {
      id: 'sky', name: '蓝天白云', group: 'personal',
      vars: {
        '--bg': '#bfe3f7', '--paper': '#dff1fc', '--card': 'rgba(255,255,255,0.82)',
        '--ink': '#1d3a5f', '--ink-2': '#3f6285', '--muted': '#6f8fb0', '--line': 'rgba(120,170,210,0.4)',
        '--accent': '#2f8fd0', '--accent-ink': '#1d6aa8', '--accent-soft': 'rgba(210,235,250,0.9)',
        '--sunken': 'rgba(225,242,252,0.85)', '--sunken-2': 'rgba(240,250,255,0.8)', '--faint': '#9dbdd8',
        '--line-strong': 'rgba(120,170,210,0.55)', '--dot': 'rgba(120,170,210,0.4)', '--edge': '#5a9fd0',
        '--frame': 'rgba(120,170,210,0.5)', '--area-dot': '#9fd0f0',
        '--accent-ring': 'rgba(47,143,208,0.55)', '--accent-shadow': 'rgba(47,143,208,0.3)',
        '--shadow': '0 8px 24px rgba(40,90,140,0.12)',
        '--a1': 'linear-gradient(135deg,#2a5f9e,#3a78bd)', '--a2': 'linear-gradient(135deg,#1a5f6a,#237a86)',
        '--a3': 'linear-gradient(135deg,#9c4a1e,#b05626)', '--a4': 'linear-gradient(135deg,#4a3d8f,#5e4fa8)'
      },
      art: skyArt
    },
    {
      id: 'mountains', name: '绿色青山', group: 'personal',
      vars: {
        '--bg': '#cfe3cf', '--paper': '#e8f2e9', '--card': 'rgba(255,255,255,0.84)',
        '--ink': '#22392c', '--ink-2': '#3c5a45', '--muted': '#6f8f78', '--line': 'rgba(110,160,120,0.4)',
        '--accent': '#3f9159', '--accent-ink': '#2f7247', '--accent-soft': 'rgba(214,238,220,0.9)',
        '--sunken': 'rgba(226,240,228,0.85)', '--sunken-2': 'rgba(240,248,241,0.8)', '--faint': '#a3c2ab',
        '--line-strong': 'rgba(110,160,120,0.55)', '--dot': 'rgba(110,160,120,0.4)', '--edge': '#5aa572',
        '--frame': 'rgba(110,160,120,0.5)', '--area-dot': '#a9d6b4',
        '--accent-ring': 'rgba(63,145,89,0.55)', '--accent-shadow': 'rgba(63,145,89,0.3)',
        '--shadow': '0 8px 24px rgba(40,80,50,0.12)',
        '--a1': 'linear-gradient(135deg,#2f6b45,#357a4e)', '--a2': 'linear-gradient(135deg,#1f6b5a,#2a8069)',
        '--a3': 'linear-gradient(135deg,#5a6b2f,#617235)', '--a4': 'linear-gradient(135deg,#2f5a4a,#3a6b58)'
      },
      art: mountainArt
    },
    {
      id: 'galaxy', name: '星河宇宙', group: 'personal',
      vars: {
        '--bg': '#0a1030', '--paper': '#101736', '--card': 'rgba(22,28,58,0.72)',
        '--ink': '#e9ecff', '--ink-2': '#b9c2e8', '--muted': '#8a93c0', '--line': 'rgba(140,150,210,0.28)',
        '--accent': '#8b7cf6', '--accent-ink': '#a99cff', '--accent-soft': 'rgba(120,110,220,0.22)',
        '--sunken': 'rgba(30,38,74,0.7)', '--sunken-2': 'rgba(24,30,62,0.7)', '--faint': '#6a73a0',
        '--line-strong': 'rgba(140,150,210,0.45)', '--dot': 'rgba(140,150,210,0.3)', '--edge': '#9a8cf0',
        '--frame': 'rgba(140,150,210,0.4)', '--area-dot': '#8b7cf6',
        '--accent-ring': 'rgba(139,124,246,0.6)', '--accent-shadow': 'rgba(139,124,246,0.35)',
        '--shadow': '0 8px 28px rgba(0,0,10,0.4)',
        '--a1': 'linear-gradient(135deg,#5b4bb0,#6f5fc4)', '--a2': 'linear-gradient(135deg,#176a7a,#1f8090)',
        '--a3': 'linear-gradient(135deg,#8c3a6b,#a84a80)', '--a4': 'linear-gradient(135deg,#3a3a8c,#4a4aa0)'
      },
      art: galaxyArt
    },
    {
      id: 'pets', name: '萌宠', group: 'personal',
      vars: {
        '--bg': '#fbe8d6', '--paper': '#fdf4e8', '--card': 'rgba(255,252,247,0.86)',
        '--ink': '#4a382c', '--ink-2': '#6b5644', '--muted': '#a08a72', '--line': 'rgba(190,150,110,0.35)',
        '--accent': '#e08a5a', '--accent-ink': '#a84e30', '--accent-soft': 'rgba(250,228,210,0.9)',
        '--sunken': 'rgba(248,236,222,0.85)', '--sunken-2': 'rgba(253,246,236,0.8)', '--faint': '#cdb49a',
        '--line-strong': 'rgba(190,150,110,0.5)', '--dot': 'rgba(190,150,110,0.35)', '--edge': '#e0996a',
        '--frame': 'rgba(190,150,110,0.45)', '--area-dot': '#f0c4a0',
        '--accent-ring': 'rgba(224,138,90,0.55)', '--accent-shadow': 'rgba(224,138,90,0.3)',
        '--shadow': '0 8px 24px rgba(120,80,50,0.12)',
        '--a1': 'linear-gradient(135deg,#a85236,#ad5638)', '--a2': 'linear-gradient(135deg,#7d5228,#8a5f30)',
        '--a3': 'linear-gradient(135deg,#a84a5a,#ad4f5e)', '--a4': 'linear-gradient(135deg,#6b6b35,#6f6f3a)'
      },
      art: petArt
    },
    {
      id: 'vinyl', name: '网易云红', group: 'personal',
      vars: {
        '--bg': '#a8281f', '--paper': '#c53a32', '--card': 'rgba(255,250,249,0.9)',
        '--ink': '#3d2422', '--ink-2': '#6b4a45', '--muted': '#a07a74', '--line': 'rgba(180,90,80,0.3)',
        '--accent': '#ec4141', '--accent-ink': '#b02a22', '--accent-soft': 'rgba(252,226,224,0.92)',
        '--sunken': 'rgba(250,235,233,0.88)', '--sunken-2': 'rgba(253,244,243,0.85)', '--faint': '#cba39c',
        '--line-strong': 'rgba(180,90,80,0.45)', '--dot': 'rgba(180,90,80,0.3)', '--edge': '#e06a60',
        '--frame': 'rgba(120,30,25,0.4)', '--area-dot': '#f0a8a0',
        '--accent-ring': 'rgba(236,65,65,0.55)', '--accent-shadow': 'rgba(160,30,25,0.35)',
        '--shadow': '0 8px 26px rgba(120,20,15,0.25)',
        '--a1': 'linear-gradient(135deg,#b02a22,#c23a30)', '--a2': 'linear-gradient(135deg,#8c2230,#a02a3a)',
        '--a3': 'linear-gradient(135deg,#3a3a3a,#4a4a4a)', '--a4': 'linear-gradient(135deg,#a8421f,#b8522a)'
      },
      art: vinylArt
    },
    {
      id: 'vangogh-night', name: '星月夜', group: 'personal',
      vars: {
        '--bg': '#101c3e', '--paper': '#16244a', '--card': 'rgba(20,32,66,0.78)',
        '--ink': '#f2e9c9', '--ink-2': '#c9d4ee', '--muted': '#8fa0c8', '--line': 'rgba(150,170,220,0.28)',
        '--accent': '#f5c542', '--accent-ink': '#ffd75e', '--accent-soft': 'rgba(245,197,66,0.18)',
        '--sunken': 'rgba(28,42,80,0.75)', '--sunken-2': 'rgba(22,34,68,0.75)', '--faint': '#7286b0',
        '--line-strong': 'rgba(150,170,220,0.45)', '--dot': 'rgba(150,170,220,0.3)', '--edge': '#f0c850',
        '--frame': 'rgba(150,170,220,0.4)', '--area-dot': '#f5c542',
        '--accent-ring': 'rgba(245,197,66,0.6)', '--accent-shadow': 'rgba(245,197,66,0.3)',
        '--shadow': '0 8px 28px rgba(0,5,20,0.45)',
        '--a1': 'linear-gradient(135deg,#2a3a7a,#3a4a8c)', '--a2': 'linear-gradient(135deg,#1f4a5a,#2a5a6b)',
        '--a3': 'linear-gradient(135deg,#3a3a6b,#4a4a7a)', '--a4': 'linear-gradient(135deg,#2a4a3a,#355a48)'
      },
      art: starryArt
    },
    {
      id: 'vangogh-sun', name: '向日葵', group: 'personal',
      vars: {
        '--bg': '#efd68f', '--paper': '#f6e3a8', '--card': 'rgba(255,251,240,0.88)',
        '--ink': '#4a3a1a', '--ink-2': '#6b5628', '--muted': '#a08a52', '--line': 'rgba(180,140,60,0.35)',
        '--accent': '#d99a2b', '--accent-ink': '#8a5f15', '--accent-soft': 'rgba(248,232,190,0.92)',
        '--sunken': 'rgba(246,234,200,0.88)', '--sunken-2': 'rgba(252,245,222,0.85)', '--faint': '#c4ad76',
        '--line-strong': 'rgba(180,140,60,0.5)', '--dot': 'rgba(180,140,60,0.35)', '--edge': '#d9a441',
        '--frame': 'rgba(180,140,60,0.45)', '--area-dot': '#e8c46a',
        '--accent-ring': 'rgba(217,154,43,0.55)', '--accent-shadow': 'rgba(180,120,30,0.3)',
        '--shadow': '0 8px 24px rgba(120,90,30,0.15)',
        '--a1': 'linear-gradient(135deg,#8a5f15,#8f641a)', '--a2': 'linear-gradient(135deg,#855a15,#916619)',
        '--a3': 'linear-gradient(135deg,#6b6b2f,#6f6f32)', '--a4': 'linear-gradient(135deg,#7a4a2a,#8a5a35)'
      },
      art: sunflowerArt
    },
    {
      id: 'salary-cat', name: '月薪喵', group: 'personal',
      vars: {
        '--bg': '#fbe6bf', '--paper': '#fdf2d9', '--card': 'rgba(255,252,244,0.88)',
        '--ink': '#4a3520', '--ink-2': '#6b5230', '--muted': '#a08850', '--line': 'rgba(190,150,70,0.35)',
        '--accent': '#e8a92e', '--accent-ink': '#9a6a12', '--accent-soft': 'rgba(250,236,200,0.92)',
        '--sunken': 'rgba(248,238,212,0.88)', '--sunken-2': 'rgba(253,247,228,0.85)', '--faint': '#c8b078',
        '--line-strong': 'rgba(190,150,70,0.5)', '--dot': 'rgba(190,150,70,0.35)', '--edge': '#e0b04a',
        '--frame': 'rgba(190,150,70,0.45)', '--area-dot': '#f0cd82',
        '--accent-ring': 'rgba(232,169,46,0.55)', '--accent-shadow': 'rgba(190,130,30,0.3)',
        '--shadow': '0 8px 24px rgba(130,95,35,0.14)',
        '--a1': 'linear-gradient(135deg,#8a5f10,#8f6416)', '--a2': 'linear-gradient(135deg,#8a5f15,#96691c)',
        '--a3': 'linear-gradient(135deg,#8a5a2a,#9c6b35)', '--a4': 'linear-gradient(135deg,#a8421f,#b8522a)'
      },
      art: salaryCatArt
    },
    {
      id: 'shinchan', name: '蜡笔小新', group: 'personal',
      vars: {
        '--bg': '#cfeaff', '--paper': '#eaf6ff', '--card': 'rgba(255,255,255,0.9)',
        '--ink': '#2b3a55', '--ink-2': '#4a5a78', '--muted': '#8090ac', '--line': 'rgba(110,150,200,0.35)',
        '--accent': '#e8443a', '--accent-ink': '#c23328', '--accent-soft': 'rgba(252,226,224,0.92)',
        '--sunken': 'rgba(232,244,253,0.88)', '--sunken-2': 'rgba(244,250,255,0.85)', '--faint': '#a8bcd8',
        '--line-strong': 'rgba(110,150,200,0.5)', '--dot': 'rgba(110,150,200,0.35)', '--edge': '#5a9fd0',
        '--frame': 'rgba(110,150,200,0.45)', '--area-dot': '#9fd0f0',
        '--accent-ring': 'rgba(232,68,58,0.55)', '--accent-shadow': 'rgba(200,50,40,0.3)',
        '--shadow': '0 8px 24px rgba(50,80,130,0.14)',
        '--a1': 'linear-gradient(135deg,#c23328,#d04438)', '--a2': 'linear-gradient(135deg,#2b6cb0,#3576b8)',
        '--a3': 'linear-gradient(135deg,#27704c,#2f8055)', '--a4': 'linear-gradient(135deg,#b04e1e,#b05020)'
      },
      art: shinchanArt
    }
  ];

  // 夜间：皮肤自动关闭，统一深色界面
  const NIGHT = {
    id: 'night', name: '夜间', group: 'night',
    vars: {
      '--bg': '#10161a', '--paper': '#161d22', '--card': '#1c252b',
      '--ink': '#e6edf0', '--ink-2': '#aebcc2', '--muted': '#7d8f97', '--line': '#2a363d',
      '--accent': '#3fb8ad', '--accent-ink': '#5fd0c5', '--accent-soft': '#1e3a3a',
      '--warn': '#e0a33c', '--warn-soft': '#3a3020', '--danger': '#e07a6f',
      '--shadow': '0 6px 20px rgba(0,0,0,0.4)',
      '--sunken': '#222d34', '--sunken-2': '#1a2329', '--faint': '#5a6b73',
      '--line-strong': '#33424a', '--dot': '#26333a', '--edge': '#4a8f88',
      '--frame': '#2a363d', '--area-dot': '#3fb8ad',
      '--accent-ring': 'rgba(63,184,173,0.6)', '--accent-shadow': 'rgba(63,184,173,0.28)'
    }
  };

  const CATALOG = CLASSIC.concat(PERSONAL);
  const MANAGED = (function () {
    const set = {};
    Object.keys(BASE).forEach(function (k) { set[k] = 1; });
    CATALOG.concat([NIGHT]).forEach(function (s) { Object.keys(s.vars).forEach(function (k) { set[k] = 1; }); });
    ['--a1', '--a2', '--a3', '--a4'].forEach(function (k) { set[k] = 1; });
    return Object.keys(set);
  })();

  let state = { skin: DEFAULT_ID, mode: 'day' };

  function get(id) {
    for (let i = 0; i < CATALOG.length; i++) if (CATALOG[i].id === id) return CATALOG[i];
    return null;
  }

  function readState() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return { skin: DEFAULT_ID, mode: 'day' };
      const o = JSON.parse(raw);
      const skin = get(o && o.skin) ? o.skin : DEFAULT_ID;
      const mode = (o && o.mode === 'night') ? 'night' : 'day';
      return { skin: skin, mode: mode };
    } catch (_) { return { skin: DEFAULT_ID, mode: 'day' }; }
  }
  function writeState(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (_) {} }

  function varsFor(s) {
    if (s.mode === 'night') return NIGHT.vars;
    const skin = get(s.skin);
    const out = {};
    Object.keys(BASE).forEach(function (k) { out[k] = BASE[k]; });
    if (skin) Object.keys(skin.vars).forEach(function (k) { out[k] = skin.vars[k]; });
    return out;
  }

  // 把变量与属性写到任意根元素（documentElement 或测试沙箱 #phone）
  function applyTo(el, s) {
    MANAGED.forEach(function (k) { el.style.removeProperty(k); });
    const vars = varsFor(s);
    Object.keys(vars).forEach(function (k) { el.style.setProperty(k, vars[k]); });
    el.setAttribute('data-mode', s.mode);
    if (s.mode === 'night') {
      el.removeAttribute('data-skin');
      el.removeAttribute('data-group');
    } else {
      const skin = get(s.skin);
      el.setAttribute('data-skin', skin ? skin.id : DEFAULT_ID);
      el.setAttribute('data-group', skin ? skin.group : 'classic');
    }
  }

  function mountArt(s) {
    const phone = document.getElementById('phone');
    if (!phone) return;
    const old = phone.querySelector('.skin-art');
    if (old) old.remove();
    if (s.mode === 'night') return;
    const skin = get(s.skin);
    if (!skin || !skin.art) return;
    const layer = document.createElement('div');
    layer.className = 'skin-art';
    layer.setAttribute('aria-hidden', 'true');
    layer.innerHTML = typeof skin.art === 'function' ? skin.art() : skin.art;
    phone.prepend(layer);
  }

  function updateMeta(s) {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) return;
    const vars = varsFor(s);
    meta.setAttribute('content', vars['--paper'] || BASE['--paper']);
  }

  function apply(s) {
    state = { skin: s.skin, mode: s.mode };
    applyTo(document.documentElement, state);
    mountArt(state);
    updateMeta(state);
  }

  function setSkin(id) {
    if (!get(id)) id = DEFAULT_ID;
    const s = { skin: id, mode: 'day' }; // 选皮肤即退出夜间
    writeState(s); apply(s); return s;
  }
  function setMode(mode) {
    const s = { skin: state.skin, mode: mode === 'night' ? 'night' : 'day' };
    writeState(s); apply(s); return s;
  }
  function reset() { return setSkin(DEFAULT_ID); }

  // ---------- 面板 ----------
  function classicThumb(skin) {
    const v = varsFor({ skin: skin.id, mode: 'day' });
    return '<svg viewBox="0 0 120 62" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      '<rect width="120" height="62" fill="' + v['--bg'] + '"/>' +
      '<rect x="9" y="9" width="102" height="27" rx="6" fill="' + v['--card'] + '"/>' +
      '<rect x="16" y="16" width="42" height="5" rx="2.5" fill="' + v['--ink'] + '" opacity="0.85"/>' +
      '<rect x="16" y="26" width="62" height="3.5" rx="1.75" fill="' + v['--muted'] + '"/>' +
      '<circle cx="99" cy="22" r="6.5" fill="' + v['--accent'] + '"/>' +
      '<rect x="9" y="42" width="49" height="13" rx="4" fill="' + v['--accent-soft'] + '"/>' +
      '<rect x="62" y="42" width="49" height="13" rx="4" fill="' + v['--card'] + '"/>' +
      '</svg>';
  }
  function personalThumb(skin) {
    const v = skin.vars;
    return '<div class="skin-thumb-bg" style="background:' + (v['--a1'] || v['--bg']) + '">' +
      '<svg viewBox="0 0 120 62" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' + thumbMotif(skin.id) + '</svg></div>';
  }
  function thumbMotif(id) {
    switch (id) {
      case 'sky': return '<circle cx="92" cy="16" r="11" fill="#ffe9a8"/><ellipse cx="34" cy="30" rx="22" ry="11" fill="#fff" opacity=".9"/><ellipse cx="52" cy="26" rx="16" ry="9" fill="#fff" opacity=".9"/>';
      case 'mountains': return '<path d="M0 62 L34 24 L58 50 L82 18 L120 62 Z" fill="#2f6b45"/><path d="M0 62 L34 24 L48 40 L20 62 Z" fill="#3f9159" opacity=".7"/><circle cx="96" cy="14" r="8" fill="#ffe9a8"/>';
      case 'galaxy': return '<circle cx="60" cy="31" r="20" fill="#6f5fc4" opacity=".5"/><circle cx="60" cy="31" r="11" fill="#a99cff"/><circle cx="24" cy="16" r="2" fill="#fff"/><circle cx="98" cy="20" r="2.5" fill="#fff"/><circle cx="40" cy="50" r="1.8" fill="#fff"/><circle cx="86" cy="48" r="2" fill="#fff"/>';
      case 'pets': return '<circle cx="60" cy="34" r="18" fill="#e08a5a"/><path d="M44 22 L48 8 L56 20 Z" fill="#e08a5a"/><path d="M76 22 L72 8 L64 20 Z" fill="#e08a5a"/><circle cx="53" cy="32" r="2.6" fill="#3a2a1e"/><circle cx="67" cy="32" r="2.6" fill="#3a2a1e"/><path d="M56 40 Q60 44 64 40" stroke="#3a2a1e" stroke-width="2" fill="none"/>';
      case 'vinyl': return '<circle cx="60" cy="31" r="22" fill="#2a2a2a"/><circle cx="60" cy="31" r="15" fill="none" stroke="#4a4a4a" stroke-width="1.5"/><circle cx="60" cy="31" r="8" fill="#ec4141"/><circle cx="60" cy="31" r="2.5" fill="#fff"/>';
      case 'vangogh-night': return '<path d="M20 40 Q40 10 60 34 Q80 58 100 28" stroke="#f5c542" stroke-width="5" fill="none" opacity=".85"/><circle cx="92" cy="16" r="9" fill="#ffd75e"/><circle cx="30" cy="18" r="3" fill="#fff"/><circle cx="50" cy="50" r="2.5" fill="#fff"/>';
      case 'vangogh-sun': return '<g fill="#d99a2b"><ellipse cx="60" cy="14" rx="6" ry="12"/><ellipse cx="60" cy="48" rx="6" ry="12"/><ellipse cx="43" cy="31" rx="12" ry="6"/><ellipse cx="77" cy="31" rx="12" ry="6"/></g><circle cx="60" cy="31" r="10" fill="#7a4a1a"/>';
      case 'salary-cat': return '<circle cx="60" cy="34" r="17" fill="#e8a92e"/><path d="M45 22 L48 9 L56 20 Z" fill="#e8a92e"/><path d="M75 22 L72 9 L64 20 Z" fill="#e8a92e"/><circle cx="54" cy="32" r="2.4" fill="#4a3520"/><circle cx="66" cy="32" r="2.4" fill="#4a3520"/><circle cx="92" cy="46" r="8" fill="#f0cd82" stroke="#9a6a12" stroke-width="1.5"/>';
      case 'shinchan': return '<circle cx="60" cy="30" r="17" fill="#ffd9b0"/><path d="M43 24 Q60 8 77 24 L77 18 Q60 4 43 18 Z" fill="#2b2b2b"/><rect x="50" y="26" width="9" height="4" rx="2" fill="#2b2b2b"/><rect x="62" y="26" width="9" height="4" rx="2" fill="#2b2b2b"/><path d="M54 40 Q60 45 66 40" stroke="#c23328" stroke-width="2.5" fill="none"/>';
      default: return '';
    }
  }

  function openPanel(app) {
    const ui = RS.ui;
    const el = RS.util.el;
    let tab = get(state.skin) && get(state.skin).group === 'personal' ? 'personal' : 'classic';

    const panel = el('div', { class: 'skin-panel' });
    const modeRow = el('div', { class: 'skin-mode' });
    const dayBtn = el('button', { type: 'button', class: 'skin-mode-btn', text: '☀ 白天' });
    const nightBtn = el('button', { type: 'button', class: 'skin-mode-btn', text: '☾ 夜间' });
    modeRow.append(dayBtn, nightBtn);

    const tabs = el('div', { class: 'segmented skin-tabs' });
    const classicTab = el('button', { type: 'button', class: 'seg-btn', text: '经典' });
    const personalTab = el('button', { type: 'button', class: 'seg-btn', text: '个性' });
    tabs.append(classicTab, personalTab);

    const hint = el('p', { class: 'skin-night-hint', text: '夜间模式已开启，皮肤自动关闭；选择任一皮肤或切回白天即可恢复。' });
    const label = el('div', { class: 'skin-section-label' });
    const grid = el('div', { class: 'skin-grid' });
    panel.append(modeRow, tabs, hint, label, grid);

    function renderGrid() {
      grid.innerHTML = '';
      const list = tab === 'personal' ? PERSONAL : CLASSIC;
      label.textContent = tab === 'personal' ? '个性 · 背景与按键同变' : '经典 · 纯色界面';
      list.forEach(function (skin) {
        const active = state.mode === 'day' && state.skin === skin.id;
        const card = el('button', { type: 'button', class: 'skin-card' + (active ? ' active' : '') });
        card.setAttribute('data-skin-id', skin.id);
        const thumb = el('div', { class: 'skin-thumb' });
        thumb.innerHTML = skin.group === 'personal' ? personalThumb(skin) : classicThumb(skin);
        const name = el('div', { class: 'skin-name', text: skin.name });
        const check = el('span', { class: 'skin-check', text: '✓' });
        card.append(thumb, name, check);
        card.addEventListener('click', function () { setSkin(skin.id); render(); });
        grid.append(card);
      });
    }
    function render() {
      dayBtn.classList.toggle('active', state.mode === 'day');
      nightBtn.classList.toggle('active', state.mode === 'night');
      classicTab.classList.toggle('active', tab === 'classic');
      personalTab.classList.toggle('active', tab === 'personal');
      panel.classList.toggle('night-on', state.mode === 'night');
      renderGrid();
    }
    dayBtn.addEventListener('click', function () { setMode('day'); render(); });
    nightBtn.addEventListener('click', function () { setMode('night'); render(); });
    classicTab.addEventListener('click', function () { tab = 'classic'; render(); });
    personalTab.addEventListener('click', function () { tab = 'personal'; render(); });
    render();

    return ui.openModal({
      title: '皮肤',
      sheetClass: 'skin-modal',
      body: panel,
      actions: [
        { label: '恢复默认', onClick: function () { reset(); tab = 'classic'; render(); } },
        { label: '完成', kind: 'primary', onClick: function (close) { close(); } }
      ]
    });
  }

  // ---------- 背景画（原创 SVG，440×956） ----------
  function skyArt() {
    return '<svg viewBox="0 0 440 956" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      '<defs><linearGradient id="skg" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#7fc4f0"/><stop offset="0.5" stop-color="#a9d9f5"/><stop offset="1" stop-color="#dff1fc"/></linearGradient>' +
      '<radialGradient id="sksun" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#fff6d0"/><stop offset="0.6" stop-color="#ffe9a8" stop-opacity="0.7"/><stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/></radialGradient></defs>' +
      '<rect width="440" height="956" fill="url(#skg)"/>' +
      '<circle cx="350" cy="120" r="120" fill="url(#sksun)"/><circle cx="350" cy="120" r="34" fill="#fff3c4"/>' +
      '<g class="skin-cloud c1" opacity="0.92"><ellipse cx="90" cy="180" rx="60" ry="26" fill="#fff"/><ellipse cx="130" cy="168" rx="44" ry="24" fill="#fff"/><ellipse cx="55" cy="172" rx="34" ry="20" fill="#fff"/></g>' +
      '<g class="skin-cloud c2" opacity="0.8"><ellipse cx="300" cy="320" rx="70" ry="28" fill="#fff"/><ellipse cx="345" cy="306" rx="48" ry="24" fill="#fff"/></g>' +
      '<g class="skin-cloud c3" opacity="0.7"><ellipse cx="150" cy="520" rx="80" ry="30" fill="#fff"/><ellipse cx="200" cy="505" rx="50" ry="26" fill="#fff"/></g>' +
      '<g class="skin-cloud c4" opacity="0.6"><ellipse cx="330" cy="700" rx="66" ry="26" fill="#fff"/><ellipse cx="290" cy="690" rx="40" ry="22" fill="#fff"/></g>' +
      '<g class="skin-bird" stroke="#5a7fa0" stroke-width="2.5" fill="none" opacity="0.6"><path d="M70 400 q10 -10 20 0 q10 -10 20 0"/><path d="M120 430 q8 -8 16 0 q8 -8 16 0"/></g>' +
      '</svg>';
  }
  function mountainArt() {
    return '<svg viewBox="0 0 440 956" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      '<defs><linearGradient id="mtg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfe9d6"/><stop offset="0.45" stop-color="#e8f2e9"/><stop offset="1" stop-color="#f3f8f3"/></linearGradient></defs>' +
      '<rect width="440" height="956" fill="url(#mtg)"/>' +
      '<circle cx="340" cy="130" r="40" fill="#fff3c4" opacity="0.9"/>' +
      '<path d="M0 360 L110 200 L200 330 L300 170 L440 360 L440 956 L0 956 Z" fill="#9cc4a4" opacity="0.55"/>' +
      '<path d="M0 460 L90 300 L180 430 L280 280 L380 420 L440 360 L440 956 L0 956 Z" fill="#6fa57c" opacity="0.6"/>' +
      '<path d="M0 600 L120 430 L230 580 L340 420 L440 560 L440 956 L0 956 Z" fill="#3f9159" opacity="0.7"/>' +
      '<path d="M0 760 L100 620 L210 740 L320 600 L440 720 L440 956 L0 956 Z" fill="#2f6b45" opacity="0.8"/>' +
      '<g class="skin-mist" opacity="0.5"><ellipse cx="160" cy="470" rx="150" ry="20" fill="#fff"/><ellipse cx="320" cy="610" rx="130" ry="18" fill="#fff"/></g>' +
      '<g class="skin-bird" stroke="#2f5a3a" stroke-width="2.5" fill="none" opacity="0.5"><path d="M80 240 q10 -10 20 0 q10 -10 20 0"/><path d="M300 200 q8 -8 16 0 q8 -8 16 0"/></g>' +
      '</svg>';
  }
  function galaxyArt() {
    let stars = '';
    for (let i = 0; i < 70; i++) {
      const x = (i * 67) % 440, y = (i * 131) % 956;
      const r = (i % 3 === 0) ? 2.2 : 1.2;
      const op = 0.4 + (i % 5) * 0.13;
      const cls = (i % 4 === 0) ? ' class="skin-star tw"' : '';
      stars += '<circle' + cls + ' cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#fff" opacity="' + op.toFixed(2) + '"/>';
    }
    return '<svg viewBox="0 0 440 956" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      '<defs><radialGradient id="gxneb" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#8b7cf6" stop-opacity="0.55"/><stop offset="0.5" stop-color="#5b4bb0" stop-opacity="0.25"/><stop offset="1" stop-color="#5b4bb0" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="gxneb2" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#2fa8c0" stop-opacity="0.4"/><stop offset="1" stop-color="#2fa8c0" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="gxbg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#070b22"/><stop offset="0.5" stop-color="#0d1436"/><stop offset="1" stop-color="#131a44"/></linearGradient></defs>' +
      '<rect width="440" height="956" fill="url(#gxbg)"/>' +
      '<ellipse cx="120" cy="240" rx="200" ry="160" fill="url(#gxneb)"/><ellipse cx="340" cy="640" rx="190" ry="170" fill="url(#gxneb2)"/>' +
      '<ellipse cx="240" cy="470" rx="230" ry="70" fill="#c9b8ff" opacity="0.07" transform="rotate(-24 240 470)"/>' +
      stars +
      '<g class="skin-planet"><circle cx="350" cy="180" r="34" fill="#6f5fc4"/><ellipse cx="350" cy="180" rx="56" ry="14" fill="none" stroke="#a99cff" stroke-width="4" opacity="0.7" transform="rotate(-18 350 180)"/><circle cx="340" cy="170" r="8" fill="#8b7cf6" opacity="0.6"/></g>' +
      '<circle cx="80" cy="720" r="22" fill="#c9d4ee" opacity="0.85"/><circle cx="72" cy="712" r="5" fill="#9aa6cc" opacity="0.6"/><circle cx="90" cy="728" r="4" fill="#9aa6cc" opacity="0.5"/>' +
      '<g class="skin-shoot"><line x1="380" y1="120" x2="330" y2="170" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/><circle cx="380" cy="120" r="3" fill="#fff"/></g>' +
      '</svg>';
  }
  function petArt() {
    let paws = '';
    const spots = [[40, 160], [380, 240], [70, 420], [360, 520], [50, 700], [390, 780], [200, 880]];
    spots.forEach(function (p, i) {
      const rot = (i * 37) % 60 - 30;
      paws += '<g class="skin-paw" transform="translate(' + p[0] + ',' + p[1] + ') rotate(' + rot + ')" opacity="0.16" fill="#c98a5a">' +
        '<ellipse cx="0" cy="6" rx="11" ry="9"/><circle cx="-9" cy="-7" r="4.5"/><circle cx="-3" cy="-11" r="4.5"/><circle cx="4" cy="-11" r="4.5"/><circle cx="10" cy="-6" r="4.5"/></g>';
    });
    return '<svg viewBox="0 0 440 956" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      '<defs><linearGradient id="ptg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbe8d6"/><stop offset="1" stop-color="#fdf4e8"/></linearGradient></defs>' +
      '<rect width="440" height="956" fill="url(#ptg)"/>' + paws +
      '<g class="skin-cat" transform="translate(330,820)"><ellipse cx="0" cy="40" rx="58" ry="46" fill="#e08a5a"/><circle cx="0" cy="-6" r="40" fill="#e8996a"/>' +
      '<path d="M-34 -28 L-30 -58 L-12 -36 Z" fill="#e8996a"/><path d="M34 -28 L30 -58 L12 -36 Z" fill="#e8996a"/>' +
      '<path d="M-30 -32 L-27 -50 L-16 -36 Z" fill="#f4b896"/><path d="M30 -32 L27 -50 L16 -36 Z" fill="#f4b896"/>' +
      '<circle cx="-14" cy="-8" r="5" fill="#3a2a1e"/><circle cx="14" cy="-8" r="5" fill="#3a2a1e"/><circle cx="-12" cy="-10" r="1.8" fill="#fff"/><circle cx="16" cy="-10" r="1.8" fill="#fff"/>' +
      '<path d="M-6 6 Q0 12 6 6" stroke="#3a2a1e" stroke-width="2.5" fill="none"/><path d="M0 2 L0 6" stroke="#3a2a1e" stroke-width="2"/>' +
      '<path d="M-40 4 Q-58 0 -64 -8 M-40 10 Q-58 12 -64 16 M40 4 Q58 0 64 -8 M40 10 Q58 12 64 16" stroke="#c9784a" stroke-width="2" fill="none"/>' +
      '<path d="M50 60 Q90 40 80 0" stroke="#e08a5a" stroke-width="14" fill="none" stroke-linecap="round"/></g>' +
      '<g class="skin-ball" transform="translate(90,880)"><circle cx="0" cy="0" r="26" fill="#e8b04a"/><path d="M-26 0 Q0 -14 26 0 Q0 14 -26 0" stroke="#c98a2a" stroke-width="2.5" fill="none"/><path d="M0 -26 Q-12 0 0 26" stroke="#c98a2a" stroke-width="2.5" fill="none"/></g>' +
      '</svg>';
  }
  function vinylArt() {
    return '<svg viewBox="0 0 440 956" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      '<defs><linearGradient id="vng" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8c1f18"/><stop offset="0.5" stop-color="#b32e25"/><stop offset="1" stop-color="#c53a32"/></linearGradient>' +
      '<radialGradient id="vnlab" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#ff6a5e"/><stop offset="1" stop-color="#ec4141"/></radialGradient></defs>' +
      '<rect width="440" height="956" fill="url(#vng)"/>' +
      '<g opacity="0.1" stroke="#fff" stroke-width="2" fill="none"><path d="M40 120 q40 -30 80 0 t80 0 t80 0 t80 0"/><path d="M40 160 q40 -30 80 0 t80 0 t80 0 t80 0"/></g>' +
      '<g class="skin-vinyl" transform="translate(220,300)"><circle cx="0" cy="0" r="150" fill="#1e1e1e"/>' +
      '<circle cx="0" cy="0" r="130" fill="none" stroke="#333" stroke-width="2"/><circle cx="0" cy="0" r="110" fill="none" stroke="#2c2c2c" stroke-width="2"/>' +
      '<circle cx="0" cy="0" r="90" fill="none" stroke="#333" stroke-width="2"/><circle cx="0" cy="0" r="70" fill="none" stroke="#2c2c2c" stroke-width="2"/>' +
      '<circle cx="0" cy="0" r="48" fill="url(#vnlab)"/><circle cx="0" cy="0" r="10" fill="#fff"/>' +
      '<path d="M0 -150 A150 150 0 0 1 130 -75" stroke="#fff" stroke-width="3" opacity="0.12" fill="none"/></g>' +
      '<g class="skin-tonearm" transform="translate(360,180)"><circle cx="0" cy="0" r="16" fill="#3a3a3a"/><rect x="-6" y="0" width="12" height="150" rx="6" fill="#4a4a4a" transform="rotate(28)"/><rect x="-10" y="140" width="20" height="34" rx="5" fill="#2a2a2a" transform="rotate(28)"/></g>' +
      '<g class="skin-note n1" fill="#fff" opacity="0.5"><ellipse cx="80" cy="640" rx="11" ry="8"/><rect x="88" y="600" width="4" height="42"/><path d="M92 600 q22 6 22 22 q-10 -10 -22 -8 Z"/></g>' +
      '<g class="skin-note n2" fill="#fff" opacity="0.4"><ellipse cx="350" cy="720" rx="10" ry="7"/><rect x="357" y="684" width="4" height="38"/><path d="M361 684 q20 5 20 20 q-9 -9 -20 -7 Z"/></g>' +
      '<g class="skin-eq" transform="translate(60,860)" fill="#fff" opacity="0.35"><rect class="b1" x="0" y="0" width="12" height="50" rx="4"/><rect class="b2" x="20" y="0" width="12" height="50" rx="4"/><rect class="b3" x="40" y="0" width="12" height="50" rx="4"/><rect class="b4" x="60" y="0" width="12" height="50" rx="4"/><rect class="b5" x="80" y="0" width="12" height="50" rx="4"/></g>' +
      '</svg>';
  }
  function starryArt() {
    return '<svg viewBox="0 0 440 956" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      '<defs><linearGradient id="stg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d1838"/><stop offset="0.55" stop-color="#16244a"/><stop offset="1" stop-color="#1d2f5e"/></linearGradient>' +
      '<radialGradient id="stmoon" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#fff3c4"/><stop offset="0.55" stop-color="#f5c542" stop-opacity="0.8"/><stop offset="1" stop-color="#f5c542" stop-opacity="0"/></radialGradient></defs>' +
      '<rect width="440" height="956" fill="url(#stg)"/>' +
      '<g class="skin-swirl" fill="none" stroke-linecap="round">' +
      '<path d="M60 220 Q140 120 220 210 Q300 300 380 200" stroke="#3a5a9a" stroke-width="22" opacity="0.5"/>' +
      '<path d="M70 230 Q150 140 225 220 Q300 300 375 210" stroke="#5a7ac0" stroke-width="10" opacity="0.5"/>' +
      '<path d="M40 360 Q160 300 260 370 Q360 440 430 360" stroke="#2f4a86" stroke-width="20" opacity="0.45"/>' +
      '<path d="M50 368 Q165 312 262 378 Q360 444 425 368" stroke="#6a8ad0" stroke-width="7" opacity="0.4"/></g>' +
      '<circle cx="350" cy="150" r="80" fill="url(#stmoon)"/><circle cx="350" cy="150" r="30" fill="#ffe9a8"/>' +
      '<g class="skin-star tw" fill="#ffe9a8"><circle cx="90" cy="120" r="9"/><circle cx="90" cy="120" r="16" opacity="0.3"/></g>' +
      '<g class="skin-star tw2" fill="#fff3c4"><circle cx="180" cy="90" r="7"/><circle cx="180" cy="90" r="13" opacity="0.3"/></g>' +
      '<g fill="#c9d4ee" opacity="0.7"><circle cx="250" cy="140" r="3"/><circle cx="60" cy="300" r="2.5"/><circle cx="400" cy="320" r="3"/><circle cx="140" cy="430" r="2.5"/><circle cx="320" cy="470" r="2.5"/></g>' +
      '<path d="M70 956 Q60 760 80 640 Q95 560 78 500 Q100 560 96 660 Q110 780 100 956 Z" fill="#1a2a1e" opacity="0.9"/>' +
      '<path d="M78 640 Q70 600 84 560 Q92 600 88 640 Z" fill="#243a28" opacity="0.8"/>' +
      '<g opacity="0.85"><rect x="180" y="820" width="120" height="136" fill="#16244a"/><path d="M170 820 L240 770 L310 820 Z" fill="#1d2f5e"/><rect x="210" y="860" width="22" height="30" fill="#f5c542" opacity="0.8"/><rect x="252" y="860" width="22" height="30" fill="#f5c542" opacity="0.6"/><path d="M236 770 L236 730 L250 740 L236 750" fill="#2a3a6a"/></g>' +
      '</svg>';
  }
  function sunflowerArt() {
    function flower(cx, cy, s, rot) {
      let petals = '';
      for (let i = 0; i < 14; i++) {
        const a = i * (360 / 14);
        petals += '<ellipse cx="0" cy="-26" rx="9" ry="20" fill="#e8b02e" transform="rotate(' + a + ')"/>';
      }
      return '<g class="skin-flower" transform="translate(' + cx + ',' + cy + ') scale(' + s + ') rotate(' + rot + ')">' +
        '<g fill="#d99a2b">' + petals + '</g><circle cx="0" cy="0" r="17" fill="#7a4a1a"/><circle cx="0" cy="0" r="11" fill="#5a3512"/>' +
        '<g fill="#8a5f2a" opacity="0.6"><circle cx="-4" cy="-3" r="2"/><circle cx="4" cy="2" r="2"/><circle cx="0" cy="6" r="2"/><circle cx="-6" cy="4" r="1.6"/><circle cx="6" cy="-5" r="1.6"/></g></g>';
    }
    return '<svg viewBox="0 0 440 956" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      '<defs><linearGradient id="sfg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3e0a0"/><stop offset="0.5" stop-color="#f6e3a8"/><stop offset="1" stop-color="#efd68f"/></linearGradient></defs>' +
      '<rect width="440" height="956" fill="url(#sfg)"/>' +
      '<g stroke="#6b8f3a" stroke-width="10" fill="none" stroke-linecap="round"><path d="M120 956 Q110 760 130 620"/><path d="M300 956 Q310 780 290 660"/><path d="M210 956 Q205 820 215 720"/></g>' +
      '<g fill="#7aa544" opacity="0.85"><path d="M130 720 Q180 700 190 740 Q150 760 130 720 Z"/><path d="M290 760 Q240 740 232 782 Q272 800 290 760 Z"/><path d="M215 820 Q260 805 268 845 Q228 862 215 820 Z"/></g>' +
      flower(130, 580, 1.5, -8) + flower(290, 620, 1.3, 12) + flower(215, 690, 1.0, -4) +
      '<g class="skin-bee" transform="translate(360,420)"><ellipse cx="0" cy="0" rx="13" ry="9" fill="#e8b02e"/><path d="M-5 -8 L-5 8 M2 -9 L2 9" stroke="#4a3520" stroke-width="3"/><ellipse cx="-6" cy="-9" rx="8" ry="5" fill="#fff" opacity="0.7"/><ellipse cx="6" cy="-9" rx="8" ry="5" fill="#fff" opacity="0.7"/></g>' +
      '</svg>';
  }
  function salaryCatArt() {
    let coins = '';
    const cs = [[50, 200, 16], [390, 280, 20], [70, 480, 14], [380, 560, 18], [60, 760, 16], [390, 820, 22]];
    cs.forEach(function (c, i) {
      coins += '<g class="skin-coin f' + (i % 3) + '" transform="translate(' + c[0] + ',' + c[1] + ')"><circle cx="0" cy="0" r="' + c[2] + '" fill="#f0cd82" stroke="#c9962a" stroke-width="2.5"/>' +
        '<rect x="' + (-c[2] * 0.32) + '" y="' + (-c[2] * 0.32) + '" width="' + (c[2] * 0.64) + '" height="' + (c[2] * 0.64) + '" fill="none" stroke="#c9962a" stroke-width="2.5"/></g>';
    });
    return '<svg viewBox="0 0 440 956" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      '<defs><linearGradient id="scg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbe6bf"/><stop offset="1" stop-color="#fdf2d9"/></linearGradient></defs>' +
      '<rect width="440" height="956" fill="url(#scg)"/>' + coins +
      '<g class="skin-cat" transform="translate(220,800)"><ellipse cx="0" cy="60" rx="92" ry="74" fill="#e8a92e"/>' +
      '<ellipse cx="0" cy="70" rx="58" ry="52" fill="#f7d488"/><circle cx="0" cy="-10" r="62" fill="#f0b93e"/>' +
      '<path d="M-52 -44 L-46 -92 L-18 -56 Z" fill="#f0b93e"/><path d="M52 -44 L46 -92 L18 -56 Z" fill="#f0b93e"/>' +
      '<path d="M-46 -50 L-42 -78 L-26 -56 Z" fill="#f7d488"/><path d="M46 -50 L42 -78 L26 -56 Z" fill="#f7d488"/>' +
      '<path d="M-26 -16 Q-18 -24 -10 -16" stroke="#4a3520" stroke-width="4" fill="none" stroke-linecap="round"/>' +
      '<path d="M10 -16 Q18 -24 26 -16" stroke="#4a3520" stroke-width="4" fill="none" stroke-linecap="round"/>' +
      '<path d="M-8 6 Q0 14 8 6" stroke="#4a3520" stroke-width="3.5" fill="none"/><path d="M0 0 L0 6" stroke="#4a3520" stroke-width="3"/>' +
      '<path d="M-62 0 Q-86 -6 -94 -16 M-62 8 Q-86 12 -94 20 M62 0 Q86 -6 94 -16 M62 8 Q86 12 94 20" stroke="#c9862a" stroke-width="2.5" fill="none"/>' +
      '<g transform="translate(70,40)"><circle cx="0" cy="0" r="30" fill="#f0cd82" stroke="#c9962a" stroke-width="3"/><rect x="-9" y="-9" width="18" height="18" fill="none" stroke="#c9962a" stroke-width="3"/></g>' +
      '<path d="M-70 90 Q-110 60 -100 20" stroke="#e8a92e" stroke-width="20" fill="none" stroke-linecap="round"/></g>' +
      '<g class="skin-ingot" transform="translate(110,900)"><path d="M-34 0 Q0 -26 34 0 Q20 16 0 16 Q-20 16 -34 0 Z" fill="#f0cd82" stroke="#c9962a" stroke-width="2.5"/><ellipse cx="0" cy="-6" rx="16" ry="8" fill="#f7e0a8"/></g>' +
      '</svg>';
  }
  function shinchanArt() {
    return '<svg viewBox="0 0 440 956" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      '<defs><linearGradient id="shg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe3ff"/><stop offset="0.6" stop-color="#dff1ff"/><stop offset="1" stop-color="#eaf6ff"/></linearGradient></defs>' +
      '<rect width="440" height="956" fill="url(#shg)"/>' +
      '<circle cx="360" cy="110" r="34" fill="#ffe066"/>' +
      '<g class="skin-cloud c1" opacity="0.9"><ellipse cx="90" cy="160" rx="52" ry="22" fill="#fff"/><ellipse cx="125" cy="150" rx="36" ry="20" fill="#fff"/></g>' +
      '<g class="skin-cloud c2" opacity="0.8"><ellipse cx="320" cy="280" rx="58" ry="24" fill="#fff"/><ellipse cx="355" cy="270" rx="38" ry="20" fill="#fff"/></g>' +
      '<g opacity="0.85"><rect x="40" y="640" width="120" height="120" fill="#f4d9a8"/><path d="M30 640 L100 590 L170 640 Z" fill="#e8443a"/><rect x="80" y="690" width="40" height="70" fill="#8a5a2a"/><rect x="55" y="660" width="26" height="26" fill="#bfe3ff"/><rect x="120" y="660" width="26" height="26" fill="#bfe3ff"/></g>' +
      '<g opacity="0.8"><rect x="300" y="660" width="110" height="100" fill="#cfe3cf"/><path d="M292 660 L355 615 L418 660 Z" fill="#2f8055"/><rect x="335" y="700" width="36" height="60" fill="#8a5a2a"/></g>' +
      '<rect x="0" y="760" width="440" height="196" fill="#9cc4a4" opacity="0.5"/>' +
      '<g class="skin-shin" transform="translate(220,840)"><ellipse cx="0" cy="70" rx="46" ry="52" fill="#e8443a"/>' +
      '<rect x="-30" y="40" width="60" height="40" rx="8" fill="#ffd9b0"/><circle cx="0" cy="-6" r="52" fill="#ffd9b0"/>' +
      '<path d="M-52 -18 Q-40 -64 0 -60 Q40 -64 52 -18 Q40 -40 0 -38 Q-40 -40 -52 -18 Z" fill="#2b2b2b"/>' +
      '<rect x="-34" y="-22" width="26" height="9" rx="4.5" fill="#2b2b2b"/><rect x="8" y="-22" width="26" height="9" rx="4.5" fill="#2b2b2b"/>' +
      '<circle cx="-20" cy="-4" r="5" fill="#2b2b2b"/><circle cx="20" cy="-4" r="5" fill="#2b2b2b"/>' +
      '<path d="M-14 22 Q0 34 14 22" stroke="#c23328" stroke-width="4" fill="none" stroke-linecap="round"/>' +
      '<circle cx="-34" cy="14" r="7" fill="#f4a8a0" opacity="0.6"/><circle cx="34" cy="14" r="7" fill="#f4a8a0" opacity="0.6"/></g>' +
      '<g class="skin-crayon" transform="translate(90,900) rotate(-20)"><rect x="-8" y="-40" width="16" height="70" rx="4" fill="#e8443a"/><path d="M-8 -40 L0 -56 L8 -40 Z" fill="#ffd9b0"/><rect x="-8" y="-10" width="16" height="14" fill="#fff" opacity="0.5"/></g>' +
      '<g class="skin-crayon c2" transform="translate(350,910) rotate(18)"><rect x="-8" y="-40" width="16" height="70" rx="4" fill="#2f8055"/><path d="M-8 -40 L0 -56 L8 -40 Z" fill="#ffd9b0"/><rect x="-8" y="-10" width="16" height="14" fill="#fff" opacity="0.5"/></g>' +
      '</svg>';
  }

  RS.skin = {
    BASE: BASE,
    NIGHT: NIGHT,
    CLASSIC: CLASSIC,
    PERSONAL: PERSONAL,
    CATALOG: CATALOG,
    MANAGED: MANAGED,
    DEFAULT_ID: DEFAULT_ID,
    get: get,
    readState: readState,
    writeState: writeState,
    varsFor: varsFor,
    applyTo: applyTo,
    apply: apply,
    setSkin: setSkin,
    setMode: setMode,
    reset: reset,
    mountArt: mountArt,
    openPanel: openPanel,
    get state() { return { skin: state.skin, mode: state.mode }; }
  };

  // 启动即应用已保存偏好（#phone 存在时）
  state = readState();
  if (document.getElementById('phone')) apply(state);
})();