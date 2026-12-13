// 仅用于本地演练的凭据无关假数据库（改编自官方 password 示例，增加 delete/lt）。
// 不要把它打进 Function 包。
export function createFakeDb(control = { mode: 'ok', dropTable: null, rejectTable: null, writes: [] }) {
  if (!Array.isArray(control.writes)) control.writes = [];
  const tables = new Map();
  const rows = (table) => {
    if (!tables.has(table)) tables.set(table, []);
    return tables.get(table);
  };
  const pick = (row, columns) => (columns === '*' || columns === null
    ? { ...row }
    : Object.fromEntries(columns.split(',').map((c) => [c.trim(), row[c.trim()]])));

  const takeMode = (table) => {
    if (control.dropTable === table) { control.dropTable = null; return 'drop'; }
    if (control.rejectTable === table) { control.rejectTable = null; return 'reject'; }
    const mode = control.mode ?? 'ok';
    control.mode = 'ok';
    return mode;
  };

  function builder(table, mode, values) {
    const filters = [];
    let columns = '*';
    let orderBy = null, maxRows = Infinity, execution;
    const run = () => {
      const list = rows(table);
      const match = (row) => filters.every((f) => {
        if (f[0] === 'eq') return row[f[1]] === f[2];
        if (f[0] === 'lt') return String(row[f[1]]) < String(f[2]);
        return false;
      });

      if (mode === 'read') {
        const selected = list.filter(match);
        if (orderBy) selected.sort((a, b) => String(a[orderBy]).localeCompare(String(b[orderBy])));
        return { data: selected.slice(0, maxRows).map((row) => pick(row, columns)), error: null };
      }

      control.writes.push(table);

      if (mode === 'insert') {
        const unique = (values.onConflict ?? '').split(',').map((c) => c.trim()).filter(Boolean);
        if (unique.length && list.some((row) => unique.every((key) => row[key] === values.row[key]))) {
          return { data: [], error: null };
        }
        const writeMode = takeMode(table);
        if (writeMode === 'reject') return { data: null, error: { code: 'write_failed', status: 409 } };
        list.push({ ...values.row });
        if (writeMode === 'drop') throw new Error('simulated response loss');
        return { data: [pick(values.row, columns)], error: null };
      }

      const writeMode = takeMode(table);
      if (writeMode === 'reject') return { data: null, error: { code: 'write_failed', status: 409 } };
      const matched = list.filter(match);
      if (mode === 'delete') {
        for (const row of matched) list.splice(list.indexOf(row), 1);
      } else {
        for (const row of matched) Object.assign(row, values.row);
      }
      if (writeMode === 'drop') throw new Error('simulated response loss');
      return { data: matched.map((row) => pick(row, columns)), error: null };
    };

    const chain = {
      eq(key, value) { filters.push(['eq', key, value]); return chain; },
      lt(key, value) { filters.push(['lt', key, value]); return chain; },
      limit(count) { maxRows = count; return chain; },
      order(name) { orderBy = String(name); return chain; },
      select(names) { if (typeof names === 'string') columns = names; return chain; },
      then(resolve, reject) { execution ??= Promise.resolve().then(run); return execution.then(resolve, reject); },
    };
    return chain;
  }

  return {
    from(table) {
      return {
        select: (columns) => builder(table, 'read', null).select(columns),
        insertIfAbsent: (row, options) => builder(table, 'insert', { row, onConflict: options?.onConflict }),
        update: (row) => builder(table, 'update', { row }),
        delete: () => builder(table, 'delete', null),
      };
    },
    dump: (table) => rows(table).map((row) => ({ ...row })),
  };
}