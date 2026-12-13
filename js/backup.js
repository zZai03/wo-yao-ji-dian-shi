(function () {
  const RS = (window.RS = window.RS || {});
  const util = RS.util;

  function makeBackupJson(db) {
    return JSON.stringify({
      app: '我要记点事',
      version: RS.storage.VERSION,
      exportedAt: new Date().toISOString(),
      db: db
    }, null, 2);
  }

  function backupFilename(d) {
    d = d || new Date();
    const p = util.pad2;
    return '我要记点事备份-' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + '.json';
  }

  function parseBackup(text) {
    let obj;
    try { obj = JSON.parse(String(text)); }
    catch (e) { return { ok: false, error: '文件不是有效的备份文件（JSON 解析失败）' }; }
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
      return { ok: false, error: '备份文件内容不正确' };
    }
    const raw = ('db' in obj && obj.db && typeof obj.db === 'object') ? obj.db : obj;
    const looksLikeDb = ('plans' in raw) || ('favorites' in raw) || ('study' in raw) || ('feelings' in raw) || ('note' in raw) || ('pins' in raw);
    if (!looksLikeDb) return { ok: false, error: '备份文件内容不正确，无法识别为我要记点事的数据' };
    const declared = (typeof raw.version === 'number' && isFinite(raw.version)) ? raw.version
      : (typeof obj.version === 'number' && isFinite(obj.version)) ? obj.version : 0;
    if (declared > RS.storage.VERSION) {
      return { ok: false, error: '备份来自更新版本的应用（数据版本 ' + declared + '，当前支持 ' + RS.storage.VERSION + '），请先升级应用再导入，避免丢失数据' };
    }
    return { ok: true, db: RS.storage.normalizeDb(raw) };
  }

  RS.backup = {
    makeBackupJson: makeBackupJson,
    backupFilename: backupFilename,
    parseBackup: parseBackup
  };
})();
