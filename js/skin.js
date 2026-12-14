// 皮肤系统：经典 / 个性双分类 + 白天 / 夜间模式
// 偏好存 localStorage['rsdg_skin']（界面偏好，不入 db / 备份），与悬浮窗 / 云存档同模式
(function () {
  'use strict';

  const KEY = 'rsdg_skin';
  const DEFAULT_ID = 'qingci';
  // 素材图相对路径：index.html 在根目录，tests.html 在 tests/ 子目录
  const IMG_BASE = (location.pathname.indexOf('/tests/') >= 0 ? '../' : '') + 'img/skins/';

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
      id: 'monet', name: '日出·印象', group: 'personal',
      vars: {
        '--bg': '#cfe0e6', '--paper': '#dce9ec', '--card': 'rgba(244,250,251,0.86)',
        '--ink': '#23404a', '--ink-2': '#3c5a64', '--muted': '#6d8891', '--line': 'rgba(60,100,115,0.3)',
        '--accent': '#e8703a', '--accent-ink': '#b34a1a', '--accent-soft': 'rgba(232,112,58,0.16)',
        '--sunken': 'rgba(214,230,234,0.85)', '--sunken-2': 'rgba(228,240,243,0.85)', '--faint': '#9db4bb',
        '--line-strong': 'rgba(60,100,115,0.45)', '--dot': 'rgba(60,100,115,0.3)', '--edge': '#e8703a',
        '--frame': 'rgba(60,100,115,0.4)', '--area-dot': '#e8703a',
        '--accent-ring': 'rgba(232,112,58,0.55)', '--accent-shadow': 'rgba(200,90,40,0.3)',
        '--shadow': '0 8px 24px rgba(40,80,95,0.16)',
        '--a1': 'linear-gradient(135deg,#2f6b7a,#357686)', '--a2': 'linear-gradient(135deg,#a05a30,#ab6438)',
        '--a3': 'linear-gradient(135deg,#3a5a70,#44647c)', '--a4': 'linear-gradient(135deg,#b0501e,#bb5a26)'
      },
      img: 'monet.jpg', scene: true,
      art: monetScene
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
      id: 'nianhu', name: '黏糊小猫', group: 'personal',
      vars: {
        '--bg': '#cfdcae', '--paper': '#dde7c2', '--card': 'rgba(250,252,240,0.88)',
        '--ink': '#3a4220', '--ink-2': '#55603a', '--muted': '#7d8760', '--line': 'rgba(90,110,50,0.3)',
        '--accent': '#7a9a3a', '--accent-ink': '#4c6b1f', '--accent-soft': 'rgba(122,154,58,0.16)',
        '--sunken': 'rgba(222,232,196,0.88)', '--sunken-2': 'rgba(234,242,214,0.85)', '--faint': '#a8b48a',
        '--line-strong': 'rgba(90,110,50,0.45)', '--dot': 'rgba(90,110,50,0.3)', '--edge': '#7a9a3a',
        '--frame': 'rgba(90,110,50,0.4)', '--area-dot': '#8aa84a',
        '--accent-ring': 'rgba(122,154,58,0.55)', '--accent-shadow': 'rgba(90,120,40,0.3)',
        '--shadow': '0 8px 24px rgba(70,90,40,0.15)',
        '--a1': 'linear-gradient(135deg,#55702a,#5f7c32)', '--a2': 'linear-gradient(135deg,#6b4a2a,#775430)',
        '--a3': 'linear-gradient(135deg,#96524a,#9c584e)', '--a4': 'linear-gradient(135deg,#6b6b2f,#757536)'
      },
      img: 'nianhu.jpg', scene: true,
      art: nianhuScene
    },
    {
      id: 'salary-cat', name: '月薪喵', group: 'personal',
      vars: {
        '--bg': '#f3e3c2', '--paper': '#f8ecd2', '--card': 'rgba(255,252,244,0.9)',
        '--ink': '#4a3a26', '--ink-2': '#6b5638', '--muted': '#a08a62', '--line': 'rgba(160,130,80,0.32)',
        '--accent': '#d99a3a', '--accent-ink': '#8a5f15', '--accent-soft': 'rgba(248,232,190,0.92)',
        '--sunken': 'rgba(246,234,200,0.88)', '--sunken-2': 'rgba(252,245,222,0.85)', '--faint': '#c4ad76',
        '--line-strong': 'rgba(160,130,80,0.5)', '--dot': 'rgba(160,130,80,0.35)', '--edge': '#d9a441',
        '--frame': 'rgba(160,130,80,0.45)', '--area-dot': '#e8c46a',
        '--accent-ring': 'rgba(217,154,58,0.55)', '--accent-shadow': 'rgba(180,120,30,0.3)',
        '--shadow': '0 8px 24px rgba(120,90,30,0.15)',
        '--a1': 'linear-gradient(135deg,#8a5f15,#8f641a)', '--a2': 'linear-gradient(135deg,#2f6b80,#35768c)',
        '--a3': 'linear-gradient(135deg,#7a5a2a,#866432)', '--a4': 'linear-gradient(135deg,#3a6a9a,#4474a4)'
      },
      img: 'salary-cat.jpg', scene: true,
      art: salaryScene
    },
    {
      id: 'shinchan', name: '蜡笔小新', group: 'personal',
      vars: {
        '--bg': '#cfeaf2', '--paper': '#e2f3f8', '--card': 'rgba(255,255,255,0.9)',
        '--ink': '#2b3a55', '--ink-2': '#4a5a78', '--muted': '#8090ac', '--line': 'rgba(110,150,200,0.35)',
        '--accent': '#e8443a', '--accent-ink': '#c23328', '--accent-soft': 'rgba(252,226,224,0.92)',
        '--sunken': 'rgba(226,242,248,0.88)', '--sunken-2': 'rgba(238,248,252,0.85)', '--faint': '#a8bcd8',
        '--line-strong': 'rgba(110,150,200,0.5)', '--dot': 'rgba(110,150,200,0.35)', '--edge': '#5a9fd0',
        '--frame': 'rgba(110,150,200,0.45)', '--area-dot': '#9fd0f0',
        '--accent-ring': 'rgba(232,68,58,0.55)', '--accent-shadow': 'rgba(200,50,40,0.3)',
        '--shadow': '0 8px 24px rgba(50,80,130,0.14)',
        '--a1': 'linear-gradient(135deg,#c23328,#d04438)', '--a2': 'linear-gradient(135deg,#2b6cb0,#3576b8)',
        '--a3': 'linear-gradient(135deg,#27704c,#2f8055)', '--a4': 'linear-gradient(135deg,#8a5f0e,#946912)'
      },
      img: 'shinchan.jpg', scene: true,
      art: shinchanScene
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

  // 允许在夜间选择的星空皮肤（白天选项保持不变）
  const NIGHT_SKINS = ['galaxy', 'vangogh-night'];
  // 当前只开放这两款皮肤可选，其余皮肤在面板中显示为封锁状态（默认青瓷仅作回退）
  const OPEN_IDS = ['monet', 'salary-cat'];

  const CATALOG = CLASSIC.concat(PERSONAL);
  const MANAGED = (function () {
    const set = {};
    Object.keys(BASE).forEach(function (k) { set[k] = 1; });
    CATALOG.concat([NIGHT]).forEach(function (s) { Object.keys(s.vars).forEach(function (k) { set[k] = 1; }); });
    ['--a1', '--a2', '--a3', '--a4'].forEach(function (k) { set[k] = 1; });
    return Object.keys(set);
  })();

  let state = { skin: DEFAULT_ID, mode: 'day', nightSkin: '' };

  function get(id) {
    for (let i = 0; i < CATALOG.length; i++) if (CATALOG[i].id === id) return CATALOG[i];
    return null;
  }
  function nightSkinOf(value) {
    return NIGHT_SKINS.indexOf(value) >= 0 ? value : '';
  }

  function readState() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return { skin: DEFAULT_ID, mode: 'day', nightSkin: '' };
      const o = JSON.parse(raw);
      const skin = get(o && o.skin) ? o.skin : DEFAULT_ID;
      const mode = (o && o.mode === 'night') ? 'night' : 'day';
      return { skin: skin, mode: mode, nightSkin: nightSkinOf(o && o.nightSkin) };
    } catch (_) { return { skin: DEFAULT_ID, mode: 'day', nightSkin: '' }; }
  }
  function writeState(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (_) {} }

  function varsFor(s) {
    const skin = get(s.skin);
    if (s.mode === 'night') {
      const ns = s.nightSkin ? get(s.nightSkin) : null;
      if (ns && NIGHT_SKINS.indexOf(ns.id) >= 0) {
        const out = {};
        Object.keys(BASE).forEach(function (k) { out[k] = BASE[k]; });
        Object.keys(ns.vars).forEach(function (k) { out[k] = ns.vars[k]; });
        return out;
      }
      return NIGHT.vars;
    }
    const out = {};
    Object.keys(BASE).forEach(function (k) { out[k] = BASE[k]; });
    if (skin) Object.keys(skin.vars).forEach(function (k) { out[k] = skin.vars[k]; });
    return out;
  }

  // 夜间实际生效的皮肤：mode=night 且选了星空皮肤时返回该皮肤，纯夜间返回 null
  function effectiveSkin(s) {
    if (s.mode === 'night') {
      const id = nightSkinOf(s.nightSkin);
      return id ? get(id) : null;
    }
    return get(s.skin);
  }

  // 把变量与属性写到任意根元素（documentElement 或测试沙箱 #phone）
  function applyTo(el, s) {
    MANAGED.forEach(function (k) { el.style.removeProperty(k); });
    const vars = varsFor(s);
    Object.keys(vars).forEach(function (k) { el.style.setProperty(k, vars[k]); });
    el.setAttribute('data-mode', s.mode);
    const skin = effectiveSkin(s);
    if (!skin) {
      el.removeAttribute('data-skin');
      el.removeAttribute('data-group');
    } else {
      el.setAttribute('data-skin', skin.id);
      el.setAttribute('data-group', skin.group);
    }
  }

  function mountArt(s) {
    const phone = document.getElementById('phone');
    if (!phone) return;
    const old = phone.querySelector('.skin-art');
    if (old) old.remove();
    const skin = effectiveSkin(s);
    if (!skin || !skin.art) return;
    const layer = document.createElement('div');
    layer.className = 'skin-art' + (skin.scene ? ' skin-art-composed' : '');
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
    state = { skin: s.skin, mode: s.mode, nightSkin: nightSkinOf(s.nightSkin) };
    applyTo(document.documentElement, state);
    mountArt(state);
    updateMeta(state);
  }

  function setSkin(id) {
    if (!get(id)) id = DEFAULT_ID;
    const s = { skin: id, mode: 'day', nightSkin: state.nightSkin }; // 选皮肤即退出夜间，夜空选择保留
    writeState(s); apply(s); return s;
  }
  function setMode(mode) {
    const s = { skin: state.skin, mode: mode === 'night' ? 'night' : 'day', nightSkin: state.nightSkin };
    writeState(s); apply(s); return s;
  }
  // 夜间栏选星空皮肤（空串=纯深色夜间）
  function setNightSkin(id) {
    const s = { skin: state.skin, mode: 'night', nightSkin: nightSkinOf(id) };
    writeState(s); apply(s); return s;
  }
  function reset() {
    const s = { skin: DEFAULT_ID, mode: 'day', nightSkin: '' };
    writeState(s); apply(s); return s;
  }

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
    if (skin.img) {
      return '<div class="skin-thumb-bg skin-thumb-img" style="background-image:url(\'' + IMG_BASE + skin.img + '\')"></div>';
    }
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
      case 'vangogh-night': return '<path d="M20 40 Q40 10 60 34 Q80 58 100 28" stroke="#f5c542" stroke-width="5" fill="none" opacity=".85"/><circle cx="92" cy="16" r="9" fill="#ffd75e"/><circle cx="30" cy="18" r="3" fill="#fff"/><circle cx="50" cy="50" r="2.5" fill="#fff"/>';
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

    const hint = el('p', { class: 'skin-night-hint', text: '夜间默认纯深色界面，也可选用星空皮肤；白天的皮肤选择不受影响。' });
    const label = el('div', { class: 'skin-section-label' });
    const grid = el('div', { class: 'skin-grid' });
    panel.append(modeRow, tabs, hint, label, grid);

    function nightThumbNone() {
      return '<div class="skin-thumb-bg" style="background:' + NIGHT.vars['--bg'] + '">' +
        '<svg viewBox="0 0 120 62" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
        '<path d="M78 14 a18 18 0 1 0 16 28 a22 22 0 1 1 -16 -28 Z" fill="#e6edf0"/>' +
        '<circle cx="24" cy="18" r="1.8" fill="#fff" opacity=".7"/><circle cx="40" cy="44" r="1.4" fill="#fff" opacity=".5"/>' +
        '<circle cx="100" cy="50" r="1.6" fill="#fff" opacity=".6"/></svg></div>';
    }
    function makeCard(id, name, thumbHtml, active, onClick, locked) {
      const card = el('button', { type: 'button', class: 'skin-card' + (active ? ' active' : '') + (locked ? ' locked' : '') });
      card.setAttribute('data-skin-id', id);
      const thumb = el('div', { class: 'skin-thumb' });
      thumb.innerHTML = thumbHtml;
      const nameEl = el('div', { class: 'skin-name', text: name });
      const check = el('span', { class: 'skin-check', text: '✓' });
      card.append(thumb, nameEl, check);
      if (locked) {
        card.disabled = true;
        card.setAttribute('aria-disabled', 'true');
        const lock = el('span', { class: 'skin-lock', title: '暂未开放' });
        lock.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11 V7 a5 5 0 0 1 10 0 v4" fill="none" stroke="currentColor" stroke-width="2.6"/><rect x="5" y="11" width="14" height="9" rx="2.4" fill="currentColor"/></svg>';
        card.append(lock);
      } else {
        card.addEventListener('click', onClick);
      }
      return card;
    }
    function renderGrid() {
      grid.innerHTML = '';
      if (state.mode === 'night') {
        label.textContent = '夜间 · 深色界面或星空皮肤';
        grid.append(makeCard('night', '纯夜间', nightThumbNone(), !state.nightSkin, function () {
          setNightSkin(''); render();
        }));
        NIGHT_SKINS.forEach(function (id) {
          const skin = get(id);
          grid.append(makeCard(id, skin.name, personalThumb(skin), state.nightSkin === id, function () {
            setNightSkin(id); render();
          }));
        });
        return;
      }
      const list = tab === 'personal' ? PERSONAL : CLASSIC;
      label.textContent = tab === 'personal' ? '个性 · 背景与按键同变' : '经典 · 纯色界面';
      list.forEach(function (skin) {
        const active = state.skin === skin.id;
        const locked = OPEN_IDS.indexOf(skin.id) < 0 && !active;
        grid.append(makeCard(skin.id, skin.name,
          skin.group === 'personal' ? personalThumb(skin) : classicThumb(skin), active, function () {
            setSkin(skin.id); render();
          }, locked));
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
    const spots = [[40, 160], [380, 240], [70, 420], [360, 520], [50, 640], [396, 760], [248, 862]];
    spots.forEach(function (p, i) {
      const rot = (i * 37) % 60 - 30;
      paws += '<g class="skin-paw" transform="translate(' + p[0] + ',' + p[1] + ') rotate(' + rot + ')" opacity="0.14" fill="#c98a5a">' +
        '<ellipse cx="0" cy="6" rx="11" ry="9"/><circle cx="-9" cy="-7" r="4.5"/><circle cx="-3" cy="-11" r="4.5"/><circle cx="4" cy="-11" r="4.5"/><circle cx="10" cy="-6" r="4.5"/></g>';
    });
    // 小狗：奶油色垂耳坐姿（左下）
    const puppy = '<g class="skin-pet" transform="translate(86,852)">' +
      '<ellipse cx="0" cy="40" rx="26" ry="6" fill="#d9a06a" opacity="0.3"/>' +
      '<path d="M19 24 q16 -2 13 -16" stroke="#d9b48a" stroke-width="8" fill="none" stroke-linecap="round"/>' +
      '<ellipse cx="0" cy="24" rx="18" ry="16" fill="#d9b48a"/>' +
      '<ellipse cx="-6" cy="36" rx="6" ry="4.5" fill="#e8cba6"/><ellipse cx="6" cy="36" rx="6" ry="4.5" fill="#e8cba6"/>' +
      '<circle cx="0" cy="-2" r="18" fill="#d9b48a"/>' +
      '<ellipse cx="-17" cy="-1" rx="7" ry="12" fill="#b9885a" transform="rotate(14 -17 -1)"/><ellipse cx="17" cy="-1" rx="7" ry="12" fill="#b9885a" transform="rotate(-14 17 -1)"/>' +
      '<ellipse cx="0" cy="6" rx="8.5" ry="6" fill="#f0dcc0"/>' +
      '<circle cx="0" cy="3.5" r="2.6" fill="#4a3526"/>' +
      '<circle cx="-7" cy="-5" r="2.5" fill="#3a2a1e"/><circle cx="7" cy="-5" r="2.5" fill="#3a2a1e"/>' +
      '<circle cx="-6" cy="-6" r="0.9" fill="#fff"/><circle cx="8" cy="-6" r="0.9" fill="#fff"/>' +
      '<path d="M0 9 q0 6 4 6 q3 0 3 -4" fill="#e88a8a"/>' +
      '<circle cx="-15" cy="3" r="3" fill="#e8a88a" opacity="0.5"/><circle cx="15" cy="3" r="3" fill="#e8a88a" opacity="0.5"/></g>';
    // 小猫：橘色圆脸细身坐姿（右底）
    const kitten = '<g class="skin-pet" transform="translate(352,846)">' +
      '<ellipse cx="0" cy="47" rx="24" ry="6" fill="#d9a06a" opacity="0.3"/>' +
      '<path d="M16 36 q22 4 19 -15" stroke="#e08a5a" stroke-width="8" fill="none" stroke-linecap="round"/>' +
      '<ellipse cx="0" cy="28" rx="14" ry="17" fill="#e8996a"/>' +
      '<ellipse cx="-5" cy="41" rx="5.5" ry="4" fill="#f4b896"/><ellipse cx="6" cy="41" rx="5.5" ry="4" fill="#f4b896"/>' +
      '<path d="M-16 -10 L-20 -31 L-5 -19 Z" fill="#e8996a" stroke="#a8653a" stroke-width="2.4" stroke-linejoin="round"/>' +
      '<path d="M16 -10 L20 -31 L5 -19 Z" fill="#e8996a" stroke="#a8653a" stroke-width="2.4" stroke-linejoin="round"/>' +
      '<path d="M-14 -14 L-16 -25 L-8 -18 Z" fill="#f4b896"/><path d="M14 -14 L16 -25 L8 -18 Z" fill="#f4b896"/>' +
      '<circle cx="0" cy="0" r="18" fill="#e8996a"/>' +
      '<circle cx="-7" cy="-2" r="2.6" fill="#3a2a1e"/><circle cx="7" cy="-2" r="2.6" fill="#3a2a1e"/>' +
      '<circle cx="-6" cy="-3" r="0.9" fill="#fff"/><circle cx="8" cy="-3" r="0.9" fill="#fff"/>' +
      '<path d="M0 3 l-2.2 2 h4.4 Z" fill="#c96f4a"/>' +
      '<path d="M0 6 q-3 4 -6 1 M0 6 q3 4 6 1" stroke="#3a2a1e" stroke-width="1.8" fill="none" stroke-linecap="round"/>' +
      '<path d="M-18 1 h-10 M-18 5 h-9 M18 1 h10 M18 5 h9" stroke="#c9784a" stroke-width="1.6" stroke-linecap="round"/>' +
      '<circle cx="-12" cy="4" r="3" fill="#e8a88a" opacity="0.5"/><circle cx="12" cy="4" r="3" fill="#e8a88a" opacity="0.5"/></g>';
    // 小蓝鸟：停在底栏左侧伸入的树枝上（卡片下方空白带内）
    const bird = '<path d="M0 802 q70 -6 116 4" stroke="#8a5f38" stroke-width="7" fill="none" stroke-linecap="round"/>' +
      '<path d="M120 788 q14 -5 24 1" stroke="#6f9a4a" stroke-width="3" fill="none" stroke-linecap="round"/>' +
      '<g class="skin-pet" transform="translate(92,784)">' +
      '<path d="M-4 10 v8 M4 10 v8" stroke="#c9844a" stroke-width="2.2" stroke-linecap="round"/>' +
      '<ellipse cx="0" cy="0" rx="14" ry="11" fill="#7fb4d9"/>' +
      '<circle cx="-11" cy="-8" r="8.5" fill="#8fc2e2"/>' +
      '<path d="M-18 -8 l-7 2.5 l7 2.5 Z" fill="#e8a05a"/>' +
      '<circle cx="-13" cy="-10" r="2" fill="#2a3a4a"/><circle cx="-12.4" cy="-10.6" r="0.7" fill="#fff"/>' +
      '<ellipse cx="4" cy="0" rx="7" ry="5" fill="#6aa6cc" transform="rotate(-18 4 0)"/>' +
      '<path d="M12 -2 q8 -4 12 2 q-6 3 -12 0 Z" fill="#6aa6cc"/></g>' +
      '<path d="M164 778 q0 -12 10 -12 q-2 10 4 12 q-12 4 -14 0 Z" fill="#e8a05a" opacity="0.8"/>' +
      '<circle cx="180" cy="766" r="2" fill="#e8a05a" opacity="0.7"/>';
    // 睡成面包的小奶猫（底部中间）+ 毛线球
    const loaf = '<g class="skin-pet" transform="translate(208,898)">' +
      '<ellipse cx="0" cy="12" rx="32" ry="5" fill="#d9a06a" opacity="0.3"/>' +
      '<path d="M-26 10 q0 -16 13 -16 q4 -9 13 -9 q9 0 13 9 q13 0 13 16 q0 6 -6 6 h-40 q-6 0 -6 -6 Z" fill="#e8b06a" stroke="#a8653a" stroke-width="2.4" stroke-linejoin="round"/>' +
      '<path d="M-14 -6 L-17 -14 L-8 -9 Z" fill="#e8b06a" stroke="#a8653a" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M8 -8 L11 -15 L16 -8 Z" fill="#e8b06a" stroke="#a8653a" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M-12 0 q3.5 3 7 0 M5 0 q3.5 3 7 0" stroke="#7a4a26" stroke-width="1.8" fill="none" stroke-linecap="round"/>' +
      '<path d="M-2 4 l-1.6 1.6 h3.2 Z" fill="#c96f4a"/>' +
      '<path d="M20 -18 q6 -2 6 -8 M28 -8 q5 -1 5 -6" stroke="#b08a5a" stroke-width="2" fill="none" stroke-linecap="round"/></g>' +
      '<g class="skin-ball" transform="translate(140,904)"><circle cx="0" cy="0" r="17" fill="#e8b04a"/>' +
      '<path d="M-17 0 Q0 -9 17 0 Q0 9 -17 0" stroke="#c98a2a" stroke-width="2" fill="none"/><path d="M0 -17 Q-8 0 0 17" stroke="#c98a2a" stroke-width="2" fill="none"/></g>';
    // 小蝴蝶（底栏右侧）
    const butterfly = '<g class="skin-pet" transform="translate(256,788)">' +
      '<ellipse cx="-6" cy="-3" rx="7" ry="9" fill="#f0c4a0" transform="rotate(-22 -6 -3)"/><ellipse cx="6" cy="-3" rx="7" ry="9" fill="#f0c4a0" transform="rotate(22 6 -3)"/>' +
      '<ellipse cx="-5" cy="7" rx="5" ry="6" fill="#e8a88a" transform="rotate(-30 -5 7)"/><ellipse cx="5" cy="7" rx="5" ry="6" fill="#e8a88a" transform="rotate(30 5 7)"/>' +
      '<path d="M0 -10 v20" stroke="#7a5a3a" stroke-width="2" stroke-linecap="round"/>' +
      '<path d="M0 -10 q-5 -6 -8 -6 M0 -10 q5 -6 8 -6" stroke="#7a5a3a" stroke-width="1.6" fill="none" stroke-linecap="round"/></g>';
    return '<svg viewBox="0 0 440 956" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      '<defs><linearGradient id="ptg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbe8d6"/><stop offset="1" stop-color="#fdf4e8"/></linearGradient></defs>' +
      '<rect width="440" height="956" fill="url(#ptg)"/>' + paws +
      puppy + kitten + bird + loaf + butterfly +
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
  // ---------- 场景皮肤：照片元素二创重绘（花纹/家具/景物）+ 真实抠图素材 ----------
  // 抠图素材固定在底部空白带（功能区按键下方），保证按键不遮挡
  function sceneActor(file, cls) {
    return '<img class="skin-actor' + (cls ? ' ' + cls : '') + '" src="' + IMG_BASE + file + '" alt="">';
  }

  // 月薪喵简笔画小猫（按新参考红框三只重绘）：棕毛白身、蓝色泪眼、红舌头
  function kittyHead(mouth) {
    return '<path d="M-27 -38 L-30 -48 L-21 -46 L-20 -55 L-11 -50 L-9 -58 L-1 -52 L3 -59 L9 -51 L17 -56 L19 -47 L27 -49 L23 -40 Q31 -34 29 -24 Q27 -14 16 -12 L-14 -12 Q-26 -14 -29 -24 Q-31 -34 -27 -38 Z" fill="#c9a06d" stroke="#6b4a33" stroke-width="2.6" stroke-linejoin="round"/>' +
      '<path d="M-21 -46 L-26 -62 L-11 -53 Z" fill="#c9a06d" stroke="#6b4a33" stroke-width="2.2" stroke-linejoin="round"/>' +
      '<path d="M19 -46 L25 -62 L10 -53 Z" fill="#c9a06d" stroke="#6b4a33" stroke-width="2.2" stroke-linejoin="round"/>' +
      '<path d="M-19 -50 L-21 -57 L-14 -52 Z" fill="#e8b0a2"/><path d="M19 -50 L21 -57 L14 -52 Z" fill="#e8b0a2"/>' +
      '<ellipse cx="0" cy="-27" rx="17" ry="14" fill="#f7ead2"/>' +
      '<path d="M-8 -30 v7 M8 -30 v7" stroke="#5a8fd6" stroke-width="3.4" stroke-linecap="round"/>' +
      '<ellipse cx="-13" cy="-20" rx="3.6" ry="2.4" fill="#f0b8a4" opacity="0.8"/>' +
      '<ellipse cx="13" cy="-20" rx="3.6" ry="2.4" fill="#f0b8a4" opacity="0.8"/>' + mouth;
  }
  const KIT_MOUTH = {
    open: '<path d="M-4.5 -20 Q0 -23 4.5 -20 Q4.3 -13.5 0 -13.5 Q-4.3 -13.5 -4.5 -20 Z" fill="#b5372e" stroke="#6b4a33" stroke-width="1.8"/><path d="M-2.5 -15 Q0 -12.6 2.5 -15 Q0 -16.6 -2.5 -15 Z" fill="#f08a7a"/>',
    blow: '<ellipse cx="2.5" cy="-18" rx="2.6" ry="3.2" fill="#6b4a33"/>',
    tongue: '<path d="M-3.5 -20 Q0 -16.8 3.5 -20" stroke="#6b4a33" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M0 -17.2 Q-2.4 -12 0.4 -12 Q2.8 -12 1 -17.2 Z" fill="#e87a6a"/>'
  };
  // 四只小猫：爱心猫（标题右侧）/ 吹气猫（置顶卡右下角，缩小探出）/ 捂鼻猫（底部加大）/ 趴地猫（捂鼻猫旁）
  function salaryKittens() {
    const OUT = '#6b4a33';
    const heart = '<g class="skin-kit skin-kit-heart" transform="translate(258 92)">' +
      '<ellipse cx="0" cy="1.5" rx="21" ry="4" fill="#a9854e" opacity="0.22"/>' +
      '<path d="M14 -8 Q30 -10 33 -24 Q35 -33 27 -33 Q24 -26 20 -21" fill="none" stroke="' + OUT + '" stroke-width="10" stroke-linecap="round"/>' +
      '<path d="M14 -8 Q30 -10 33 -24 Q35 -33 27 -33 Q24 -26 20 -21" fill="none" stroke="#c9a06d" stroke-width="6" stroke-linecap="round"/>' +
      '<path d="M-16 0 Q-19 -16 -11 -27 Q-4 -36 6 -33 Q16 -29 16 -16 Q16 -5 13 0 Z" fill="#fdf9f0" stroke="' + OUT + '" stroke-width="2.6" stroke-linejoin="round"/>' +
      '<ellipse cx="-8" cy="-1" rx="6" ry="4" fill="#fdf9f0" stroke="' + OUT + '" stroke-width="2"/>' +
      '<ellipse cx="7" cy="-1" rx="6" ry="4" fill="#fdf9f0" stroke="' + OUT + '" stroke-width="2"/>' +
      kittyHead(KIT_MOUTH.open) +
      '<path d="M-14 -14 Q-8 -11 -3 -9" fill="none" stroke="' + OUT + '" stroke-width="7" stroke-linecap="round"/>' +
      '<path d="M14 -14 Q8 -11 3 -9" fill="none" stroke="' + OUT + '" stroke-width="7" stroke-linecap="round"/>' +
      '<path d="M-14 -14 Q-8 -11 -3 -9" fill="none" stroke="#fdf9f0" stroke-width="4" stroke-linecap="round"/>' +
      '<path d="M14 -14 Q8 -11 3 -9" fill="none" stroke="#fdf9f0" stroke-width="4" stroke-linecap="round"/>' +
      '<path transform="translate(0 -6) scale(0.62)" d="M0 8 C-10 -2 -17 -10 -8 -15 C-3 -18 0 -12 0 -9 C0 -12 3 -18 8 -15 C17 -10 10 -2 0 8 Z" fill="#e8483a" stroke="' + OUT + '" stroke-width="3.4" stroke-linejoin="round"/>' +
      '<circle cx="-2.5" cy="-10" r="1.5" fill="#ffd9d2" opacity="0.9"/>' +
      '</g>';
    const blow = '<g class="skin-kit skin-kit-blow" transform="translate(419 523) scale(0.6)">' +
      '<ellipse cx="4" cy="1.5" rx="18" ry="3.6" fill="#a9854e" opacity="0.2"/>' +
      '<path d="M-10 -6 Q-24 -12 -26 -22 Q-27 -29 -20 -28 Q-17 -22 -13 -18" fill="none" stroke="' + OUT + '" stroke-width="9" stroke-linecap="round"/>' +
      '<path d="M-10 -6 Q-24 -12 -26 -22 Q-27 -29 -20 -28 Q-17 -22 -13 -18" fill="none" stroke="#c9a06d" stroke-width="5.4" stroke-linecap="round"/>' +
      '<path d="M-13 0 Q-18 -14 -9 -24 Q0 -31 9 -27 Q17 -22 15 -12 Q14 -3 10 0 Z" fill="#fdf9f0" stroke="' + OUT + '" stroke-width="2.6" stroke-linejoin="round"/>' +
      '<ellipse cx="-5" cy="-1" rx="5.4" ry="3.6" fill="#fdf9f0" stroke="' + OUT + '" stroke-width="2"/>' +
      '<ellipse cx="8" cy="-1" rx="5.4" ry="3.6" fill="#fdf9f0" stroke="' + OUT + '" stroke-width="2"/>' +
      kittyHead(KIT_MOUTH.blow) +
      '<path d="M8 -24 Q10 -31 16 -28 Q22 -32 25 -26 Q31 -26 30 -20 Q28 -15 22 -17 Q18 -12 12 -15 Q6 -14 7 -19 Q4 -21 8 -24 Z" fill="#fdf9f0" stroke="' + OUT + '" stroke-width="2" stroke-linejoin="round"/>' +
      '</g>';
    const nose = '<g class="skin-kit skin-kit-nose" transform="translate(112 944) scale(1.9)">' +
      '<ellipse cx="0" cy="1.5" rx="22" ry="4.2" fill="#a9854e" opacity="0.22"/>' +
      '<path d="M17 -2 Q30 0 32 -8 Q33 -14 26 -13" fill="none" stroke="' + OUT + '" stroke-width="9" stroke-linecap="round"/>' +
      '<path d="M17 -2 Q30 0 32 -8 Q33 -14 26 -13" fill="none" stroke="#c9a06d" stroke-width="5.4" stroke-linecap="round"/>' +
      '<path d="M-17 0 Q-21 -15 -13 -25 Q-5 -33 6 -31 Q17 -27 17 -14 Q17 -4 13 0 Z" fill="#fdf9f0" stroke="' + OUT + '" stroke-width="2.6" stroke-linejoin="round"/>' +
      '<ellipse cx="-9" cy="-1" rx="6" ry="4" fill="#fdf9f0" stroke="' + OUT + '" stroke-width="2"/>' +
      '<ellipse cx="8" cy="-1" rx="6" ry="4" fill="#fdf9f0" stroke="' + OUT + '" stroke-width="2"/>' +
      kittyHead(KIT_MOUTH.tongue) +
      '<path d="M-15 -13 Q-9 -17 -3 -17 Q1 -17 3 -14" fill="none" stroke="' + OUT + '" stroke-width="8" stroke-linecap="round"/>' +
      '<path d="M-15 -13 Q-9 -17 -3 -17 Q1 -17 3 -14" fill="none" stroke="#fdf9f0" stroke-width="4.6" stroke-linecap="round"/>' +
      '<ellipse cx="-1" cy="-15" rx="3.4" ry="2.8" fill="#fdf9f0" stroke="' + OUT + '" stroke-width="1.8"/>' +
      '</g>';
    const loaf = '<g class="skin-kit skin-kit-loaf" transform="translate(240 946)">' +
      '<ellipse cx="0" cy="1" rx="41" ry="4.8" fill="#a9854e" opacity="0.22"/>' +
      '<path d="M33 -3 Q46 -3 46 -13 Q46 -22 37 -21" fill="none" stroke="' + OUT + '" stroke-width="9" stroke-linecap="round"/>' +
      '<path d="M33 -3 Q46 -3 46 -13 Q46 -22 37 -21" fill="none" stroke="#c9a06d" stroke-width="5.4" stroke-linecap="round"/>' +
      '<path d="M-41 -4 Q-44 -22 -30 -30 Q-16 -38 0 -37 Q18 -38 30 -30 Q43 -23 41 -6 Q39 1 28 2 L-28 2 Q-39 1 -41 -4 Z" fill="#f7ead2" stroke="' + OUT + '" stroke-width="2.6" stroke-linejoin="round"/>' +
      '<path d="M-7 -36 L0 -19 L8 -36 Q0 -39 -7 -36 Z" fill="#dfbe8a"/>' +
      '<path d="M-27 -32 L-32 -46 L-14 -37 Z" fill="#f7ead2" stroke="' + OUT + '" stroke-width="2.4" stroke-linejoin="round"/>' +
      '<path d="M27 -32 L32 -46 L14 -37 Z" fill="#f7ead2" stroke="' + OUT + '" stroke-width="2.4" stroke-linejoin="round"/>' +
      '<path d="M-25 -40 L-28 -48 L-18 -41 Z" fill="#e8b0a2"/><path d="M25 -40 L28 -48 L18 -41 Z" fill="#e8b0a2"/>' +
      '<path d="M-17 -16 q4.5 3 9 0 M8 -16 q4.5 3 9 0" stroke="' + OUT + '" stroke-width="2.4" fill="none" stroke-linecap="round"/>' +
      '<path d="M-2.5 -9 q2.5 2.6 2.5 0 q0 2.6 2.5 0" stroke="' + OUT + '" stroke-width="2" fill="none" stroke-linecap="round"/>' +
      '<ellipse cx="-24" cy="-9" rx="4" ry="2.6" fill="#f0b8a4" opacity="0.75"/>' +
      '<ellipse cx="24" cy="-9" rx="4" ry="2.6" fill="#f0b8a4" opacity="0.75"/>' +
      '<ellipse cx="-11" cy="-1" rx="7" ry="4.4" fill="#fdf9f0" stroke="' + OUT + '" stroke-width="2"/>' +
      '<ellipse cx="11" cy="-1" rx="7" ry="4.4" fill="#fdf9f0" stroke="' + OUT + '" stroke-width="2"/>' +
      '</g>';
    return heart + blow + nose + loaf;
  }

  // 月薪喵：奶油条纹墙 + 木地板房间（背景不变）；四只小猫均为场景内手绘（与背景融为一体，无抠图/截图感）
  function salaryScene() {
    let stripes = '';
    for (let x = 6; x < 440; x += 56) {
      stripes += '<rect x="' + x + '" y="0" width="12" height="642" fill="#ead3a1" opacity="0.6"/>';
    }
    let planks = '';
    for (let i = 0; i < 7; i++) {
      const y = 680 + i * 40;
      planks += '<line x1="0" y1="' + y + '" x2="440" y2="' + y + '" stroke="#bf9a62" stroke-width="2" opacity="0.4"/>';
      const off = (i % 2) ? 110 : 0;
      for (let x = 46 + off; x < 440; x += 220) {
        planks += '<line x1="' + x + '" y1="' + y + '" x2="' + x + '" y2="' + (y + 40) + '" stroke="#bf9a62" stroke-width="2" opacity="0.3"/>';
      }
    }
    return '<svg class="skin-scene" viewBox="0 0 440 956" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      '<defs>' +
      '<linearGradient id="salw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7ead0"/><stop offset="1" stop-color="#f0dcb2"/></linearGradient>' +
      '<linearGradient id="salf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ddbf88"/><stop offset="1" stop-color="#cfad70"/></linearGradient>' +
      '<linearGradient id="salsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe0ea"/><stop offset="1" stop-color="#eaf4ee"/></linearGradient>' +
      '</defs>' +
      '<rect width="440" height="956" fill="url(#salw)"/>' + stripes +
      '<g><rect x="26" y="118" width="112" height="134" rx="10" fill="#b98a55"/><rect x="34" y="126" width="96" height="118" rx="6" fill="url(#salsky)"/>' +
      '<line x1="82" y1="126" x2="82" y2="244" stroke="#b98a55" stroke-width="6"/><line x1="34" y1="186" x2="130" y2="186" stroke="#b98a55" stroke-width="6"/>' +
      '<circle cx="110" cy="154" r="13" fill="#ffe9a8" opacity="0.95"/></g>' +
      '<g><rect x="316" y="126" width="76" height="60" rx="6" fill="#fffdf6" stroke="#b98a55" stroke-width="5"/>' +
      '<path d="M330 172 q14 -20 28 0 q-8 10 -14 10 q-6 0 -14 -10 Z" fill="#e8a05a"/><circle cx="374" cy="144" r="4" fill="#7fb4c9"/></g>' +
      '<g><rect x="328" y="204" width="64" height="50" rx="6" fill="#fffdf6" stroke="#b98a55" stroke-width="5"/>' +
      '<path d="M340 240 q9 -14 18 0 M352 230 q8 -10 16 0" stroke="#7a9a5a" stroke-width="3" fill="none" stroke-linecap="round"/></g>' +
      '<g><rect x="20" y="330" width="120" height="10" rx="3" fill="#c1935c"/><rect x="28" y="340" width="8" height="24" fill="#b98a55"/><rect x="124" y="340" width="8" height="24" fill="#b98a55"/>' +
      '<rect x="46" y="302" width="26" height="28" rx="5" fill="#d98a5a"/>' +
      '<path d="M59 302 v-22 M59 292 q-16 -6 -20 -22 M59 284 q14 -8 18 -22" stroke="#7a9a5a" stroke-width="4" fill="none" stroke-linecap="round"/></g>' +
      '<g><rect x="296" y="484" width="130" height="100" rx="16" fill="#e7c391"/><rect x="288" y="518" width="24" height="66" rx="10" fill="#dfb87f"/><rect x="410" y="518" width="24" height="66" rx="10" fill="#dfb87f"/>' +
      '<rect x="304" y="496" width="54" height="42" rx="10" fill="#f0d4a8"/><rect x="364" y="496" width="54" height="42" rx="10" fill="#f0d4a8"/><rect x="312" y="584" width="98" height="10" rx="4" fill="#c9995f"/></g>' +
      '<rect x="0" y="634" width="440" height="30" fill="#d4af74"/><rect x="0" y="660" width="440" height="6" fill="#b8905c" opacity="0.55"/>' +
      '<rect x="0" y="664" width="440" height="292" fill="url(#salf)"/>' + planks +
      '<g><path d="M42 664 v-68 M42 630 q-22 -10 -28 -34 M42 612 q20 -12 26 -34 M42 648 q-16 -4 -22 -18" stroke="#6f9450" stroke-width="5" fill="none" stroke-linecap="round"/>' +
      '<path d="M26 664 h32 l-4 34 h-24 Z" fill="#c96f4a"/></g>' +
      salaryKittens() +
      '</svg>';
  }

  // 日出·印象：按新参考图重绘同题小品——顶部暖阳与粉橘天空、雾蓝色工业天际线、
  // 薰衣草色水面与橙色倒影柱，左下一艘双人小船完整露出（全手绘，无水印不裁切）
  function monetScene() {
    const water = ['#b9a8c4', '#cbb6c4', '#9aa3c0', '#d8c2c4', '#8d95b4', '#c4b2c8'];
    let strokes = '';
    for (let y = 500; y < 956; y += 24) {
      const row = Math.round((y - 500) / 24);
      for (let x = -16; x < 440; x += 48) {
        const c = water[(row * 2 + Math.round(x / 48)) % water.length];
        const w = 30 + ((row * 5 + x) % 3 + 3) % 3 * 9;
        const dy = (row + Math.round(x / 48)) % 2 * 3;
        strokes += '<rect x="' + (x + row % 2 * 16) + '" y="' + (y + dy) + '" width="' + w + '" height="' + (6 + row % 2) + '" rx="3" fill="' + c + '" opacity="' + (0.45 + row % 4 * 0.09) + '"/>';
      }
    }
    let reflect = '';
    for (let y = 508; y < 940; y += 16) {
      const row = (y - 508) / 16;
      const w = 16 + (row % 5) * 7 + (row > 18 ? 10 : 0);
      const jx = ((row * 7) % 5 - 2) * 4;
      reflect += '<rect x="' + (258 - w / 2 + jx) + '" y="' + y + '" width="' + w + '" height="' + (5 + row % 3) + '" rx="2.5" fill="' + (row % 2 ? '#f2a45f' : '#e9925a') + '" opacity="' + Math.max(0.25, 0.78 - row * 0.022).toFixed(2) + '"/>';
    }
    let sky = '';
    [[46, 128, 84, '#f6c9ac'], [180, 96, 70, '#f3b997'], [300, 150, 92, '#eeb9a5'], [96, 216, 60, '#e9b2ac'], [236, 250, 74, '#dcaeb4'], [356, 300, 66, '#d0a8bc'], [30, 330, 54, '#c9a6bd']].forEach(function (p, i) {
      sky += '<rect x="' + p[0] + '" y="' + p[1] + '" width="' + p[2] + '" height="' + (5 + i % 2 * 2) + '" rx="3" fill="' + p[3] + '" opacity="' + (0.5 + i % 3 * 0.1) + '"/>';
    });
    let skyline = '';
    [[28, 428, 10, 44], [52, 414, 7, 58], [74, 436, 22, 36], [108, 442, 14, 30], [150, 424, 9, 48], [176, 440, 26, 32], [214, 448, 12, 24], [246, 426, 8, 46], [268, 444, 30, 28], [318, 434, 10, 38], [346, 446, 24, 26], [386, 428, 8, 44], [404, 444, 22, 28]].forEach(function (b) {
      skyline += '<rect x="' + b[0] + '" y="' + b[1] + '" width="' + b[2] + '" height="' + b[3] + '" fill="#8f8fb0" opacity="0.38"/>';
      if (b[2] <= 12) skyline += '<rect x="' + (b[0] - 2) + '" y="' + (b[1] - 6) + '" width="' + (b[2] + 4) + '" height="6" fill="#8f8fb0" opacity="0.42"/>';
    });
    const boat = '<g class="skin-boat" transform="translate(122 902)">' +
      '<g opacity="0.16" fill="#4a5270" transform="translate(0 28) scale(1 -1)"><path d="M-60 0 Q-52 12 -24 14 L36 14 Q58 10 66 0 Q30 8 -14 8 Q-46 8 -60 0 Z"/></g>' +
      '<g opacity="0.12" stroke="#4a5270" stroke-width="2" stroke-linecap="round"><path d="M-52 24 h34"/><path d="M-38 30 h52"/><path d="M-22 36 h38"/></g>' +
      '<path d="M-60 0 Q-54 12 -26 14 L36 14 Q58 10 66 0 Q34 7 -12 7 Q-44 7 -60 0 Z" fill="#4c5470"/>' +
      '<path d="M-26 -1 Q-30 -18 -22 -30 Q-18 -36 -14 -32" stroke="#454d68" stroke-width="3.4" fill="none" stroke-linecap="round"/>' +
      '<circle cx="-24" cy="-40" r="5" fill="#3f4760"/>' +
      '<path d="M-24 -34 Q-18 -24 -12 -14 L-16 -12 Q-22 -22 -28 -30 Z" fill="#3f4760"/>' +
      '<path d="M-30 -28 L18 4" stroke="#5a6078" stroke-width="2.2" stroke-linecap="round"/>' +
      '<path d="M16 -2 Q14 -12 22 -16 Q28 -18 28 -12" stroke="#454d68" stroke-width="3.2" fill="none" stroke-linecap="round"/>' +
      '<circle cx="26" cy="-20" r="4.6" fill="#3f4760"/>' +
      '<path d="M22 -16 Q26 -8 30 0" stroke="#3f4760" stroke-width="4.4" fill="none" stroke-linecap="round"/>' +
      '</g>';
    return '<svg class="skin-scene" viewBox="0 0 440 956" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      '<defs>' +
      '<linearGradient id="mgs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f8d9c5"/><stop offset="0.34" stop-color="#f5c3a4"/><stop offset="0.52" stop-color="#eda88a"/><stop offset="0.68" stop-color="#d3a8b8"/><stop offset="0.8" stop-color="#b9a6c4"/></linearGradient>' +
      '<linearGradient id="mgw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c3b2c6"/><stop offset="0.5" stop-color="#a9a6c4"/><stop offset="1" stop-color="#bcb3d0"/></linearGradient>' +
      '<radialGradient id="mgsun" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#fff1cf"/><stop offset="0.42" stop-color="#f9cf9a" stop-opacity="0.85"/><stop offset="1" stop-color="#f2a86e" stop-opacity="0"/></radialGradient>' +
      '</defs>' +
      '<rect width="440" height="956" fill="url(#mgw)"/>' +
      '<rect width="440" height="508" fill="url(#mgs)"/>' + sky +
      '<circle cx="258" cy="62" r="96" fill="url(#mgsun)"/>' +
      '<circle cx="258" cy="62" r="27" fill="#f6c483"/><circle cx="258" cy="62" r="18" fill="#fbe7bd"/><circle cx="258" cy="62" r="9" fill="#fff6dd"/>' +
      skyline +
      '<rect x="0" y="486" width="440" height="22" fill="#d8c0c6" opacity="0.5"/>' +
      '<path d="M28 518 q8 4 20 2 q-7 4 -16 3 Z" fill="#5a5f7a" opacity="0.45"/>' +
      strokes + reflect +
      boat +
      '</svg>';
  }

  // 黏糊小猫：草绿底 + 白色涂鸦云/爱心/星星，底部带描边草坡承托两只小猫
  function nianhuScene() {
    let doodles = '';
    const hearts = [[64, 208, 0.9], [354, 158, 0.8], [330, 332, 0.7], [62, 424, 0.85], [394, 496, 0.75], [92, 596, 0.7], [286, 132, 0.6]];
    hearts.forEach(function (p) {
      const s = p[2];
      doodles += '<path transform="translate(' + p[0] + ' ' + p[1] + ') scale(' + s + ')" d="M0 8 C-10 -2 -17 -10 -8 -15 C-3 -18 0 -12 0 -9 C0 -12 3 -18 8 -15 C17 -10 10 -2 0 8 Z" fill="#f8f5e9" stroke="#3d4633" stroke-width="2.6" stroke-linejoin="round"/>';
    });
    const stars = [[126, 150, 6], [246, 214, 5], [396, 118, 5.5], [56, 320, 5], [366, 420, 4], [222, 560, 4.5], [131, 662, 4], [398, 588, 4]];
    stars.forEach(function (p, i) {
      const rot = (i * 29) % 50 - 25;
      let d = '';
      for (let k = 0; k < 8; k++) {
        const ang = (Math.PI / 4) * k - Math.PI / 2;
        const rr = (k % 2 === 0) ? p[2] * 2 : p[2] * 0.62;
        d += (k === 0 ? 'M' : 'L') + (p[0] + Math.cos(ang) * rr).toFixed(1) + ' ' + (p[1] + Math.sin(ang) * rr).toFixed(1) + ' ';
      }
      doodles += '<path transform="rotate(' + rot + ' ' + p[0] + ' ' + p[1] + ')" d="' + d + 'Z" fill="#f8f5e9" stroke="#3d4633" stroke-width="2" stroke-linejoin="round"/>';
    });
    let tufts = '';
    [[70, 900], [150, 880], [240, 866], [320, 876], [392, 898]].forEach(function (p) {
      tufts += '<path d="M' + (p[0] - 7) + ' ' + (p[1] - 10) + ' q4 6 2 10 M' + p[0] + ' ' + (p[1] - 13) + ' q1 8 0 13 M' + (p[0] + 7) + ' ' + (p[1] - 9) + ' q-3 6 -2 9" stroke="#5d6b43" stroke-width="2.4" fill="none" stroke-linecap="round"/>';
    });
    return '<svg class="skin-scene" viewBox="0 0 440 956" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      '<defs><linearGradient id="nhg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d8e3b8"/><stop offset="0.55" stop-color="#c9d6a3"/><stop offset="1" stop-color="#bccb94"/></linearGradient>' +
      '<radialGradient id="nhsun" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#f4f7e2" stop-opacity="0.9"/><stop offset="1" stop-color="#f4f7e2" stop-opacity="0"/></radialGradient></defs>' +
      '<rect width="440" height="956" fill="url(#nhg)"/>' +
      '<ellipse cx="352" cy="120" rx="120" ry="90" fill="url(#nhsun)"/>' +
      '<g opacity="0.5" fill="none" stroke="#eef2dd" stroke-linecap="round">' +
      '<path d="M28 250 q-30 -44 14 -58 q-2 -40 44 -34 q16 -30 50 -14 q30 -18 42 12" stroke-width="10"/>' +
      '<path d="M300 300 q46 -18 84 4 q34 2 44 34" stroke-width="9" opacity="0.7"/>' +
      '</g>' +
      doodles + tufts +
      '<path d="M-12 972 L-12 936 Q46 900 104 904 Q136 868 188 882 Q224 858 274 876 Q316 854 366 880 Q414 872 452 906 L452 972 Z" fill="#f8f5e9" stroke="#3d4633" stroke-width="5.5" stroke-linejoin="round"/>' +
      '</svg>' + sceneActor('nianhu-cut.png');
  }

  // 蜡笔小新：天蓝波点 + 蜡笔涂鸦（太阳/彩虹/爱心/星星/波浪线），底部白云承托
  function shinchanScene() {
    let dots = '';
    for (let i = 0; i < 30; i++) {
      const x = (i * 67 + 19) % 428 + 6;
      const y = (i * 113 + 47) % 908 + 10;
      dots += '<circle cx="' + x + '" cy="' + y + '" r="' + (2 + (i % 3)) + '" fill="#ffffff" opacity="0.42"/>';
    }
    let rays = '';
    for (let i = 0; i < 8; i++) {
      const ang = Math.PI / 4 * i;
      rays += '<line x1="' + (70 + Math.cos(ang) * 40).toFixed(1) + '" y1="' + (132 + Math.sin(ang) * 40).toFixed(1) +
        '" x2="' + (70 + Math.cos(ang) * 52).toFixed(1) + '" y2="' + (132 + Math.sin(ang) * 52).toFixed(1) +
        '" stroke="#f0b93c" stroke-width="5" stroke-linecap="round"/>';
    }
    let hearts = '';
    [[404, 210, 0.8], [24, 372, 0.7], [30, 610, 0.85], [410, 652, 0.7], [396, 470, 0.6]].forEach(function (p) {
      hearts += '<path transform="translate(' + p[0] + ' ' + p[1] + ') scale(' + p[2] + ')" d="M0 8 C-10 -2 -17 -10 -8 -15 C-3 -18 0 -12 0 -9 C0 -12 3 -18 8 -15 C17 -10 10 -2 0 8 Z" fill="#e8443a" opacity="0.85"/>';
    });
    let stars = '';
    [[392, 330, 7], [52, 260, 5], [366, 560, 5], [80, 694, 4.5], [250, 140, 4]].forEach(function (p) {
      let d = '';
      for (let k = 0; k < 10; k++) {
        const ang = Math.PI / 5 * k - Math.PI / 2;
        const rr = (k % 2 === 0) ? p[2] : p[2] * 0.45;
        d += (k === 0 ? 'M' : 'L') + (p[0] + Math.cos(ang) * rr).toFixed(1) + ' ' + (p[1] + Math.sin(ang) * rr).toFixed(1) + ' ';
      }
      stars += '<path d="' + d + 'Z" fill="#f7d54a" opacity="0.9"/>';
    });
    return '<svg class="skin-scene" viewBox="0 0 440 956" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      '<defs><linearGradient id="scg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d6eff7"/><stop offset="0.6" stop-color="#c6e6f1"/><stop offset="1" stop-color="#bfe2ee"/></linearGradient></defs>' +
      '<rect width="440" height="956" fill="url(#scg)"/>' + dots +
      '<circle cx="70" cy="132" r="30" fill="#ffd95e"/>' + rays +
      '<g fill="none" stroke-width="6" opacity="0.75">' +
      '<path d="M330 268 a44 44 0 0 1 88 0" stroke="#e8443a"/><path d="M338 268 a36 36 0 0 1 72 0" stroke="#f0c33c"/>' +
      '<path d="M346 268 a28 28 0 0 1 56 0" stroke="#4a90d9"/></g>' +
      hearts + stars +
      '<g fill="none" stroke-linecap="round" opacity="0.8">' +
      '<path d="M18 500 q10 -12 20 0 q10 12 20 0" stroke="#4a90d9" stroke-width="4"/>' +
      '<path d="M382 758 q10 -12 20 0 q10 12 20 0" stroke="#e8443a" stroke-width="4" opacity="0.7"/>' +
      '<path d="M22 800 q10 -12 20 0 q10 12 20 0" stroke="#5aa65a" stroke-width="4" opacity="0.8"/></g>' +
      '<g fill="#ffffff" opacity="0.92">' +
      '<ellipse cx="92" cy="936" rx="86" ry="34"/><ellipse cx="222" cy="948" rx="96" ry="40"/><ellipse cx="352" cy="936" rx="82" ry="32"/></g>' +
      '</svg>' + sceneActor('shinchan-cut.png');
  }

  RS.skin = {
    BASE: BASE,
    NIGHT: NIGHT,
    CLASSIC: CLASSIC,
    PERSONAL: PERSONAL,
    CATALOG: CATALOG,
    MANAGED: MANAGED,
    DEFAULT_ID: DEFAULT_ID,
    NIGHT_SKINS: NIGHT_SKINS,
    OPEN_IDS: OPEN_IDS,
    get: get,
    readState: readState,
    writeState: writeState,
    varsFor: varsFor,
    applyTo: applyTo,
    apply: apply,
    setSkin: setSkin,
    setMode: setMode,
    setNightSkin: setNightSkin,
    reset: reset,
    mountArt: mountArt,
    openPanel: openPanel,
    get state() { return { skin: state.skin, mode: state.mode, nightSkin: state.nightSkin }; }
  };

  // 启动即应用已保存偏好（#phone 存在时）
  state = readState();
  if (document.getElementById('phone')) apply(state);
})();