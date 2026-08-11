function stable(value) {
  if (Array.isArray(value)) return value.map(stable);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.keys(value).sort().map(key => [key, stable(value[key])]));
}

function equal(a, b) {
  return JSON.stringify(stable(a)) === JSON.stringify(stable(b));
}

function diffCollections(before, after, { category, keyOf, labelOf, types = {} }) {
  const previous = new Map((before || []).map(item => [keyOf(item), item]));
  const current = new Map((after || []).map(item => [keyOf(item), item]));
  const changes = [];

  for (const [key, item] of current) {
    if (!previous.has(key)) {
      changes.push({ category, changeType: types.added || 'appeared', itemKey: key, summary: `${labelOf(item)} 已新增`, before: null, after: item });
    } else if (!equal(previous.get(key), item)) {
      changes.push({ category, changeType: types.changed || 'changed', itemKey: key, summary: `${labelOf(item)} 已变更`, before: previous.get(key), after: item });
    }
  }
  for (const [key, item] of previous) {
    if (!current.has(key)) {
      changes.push({ category, changeType: types.removed || 'disappeared', itemKey: key, summary: `${labelOf(item)} 已移除`, before: item, after: null });
    }
  }
  return changes;
}

function diffSecurity(before, after) {
  const changes = [];
  const keys = new Set([...Object.keys(before || {}), ...Object.keys(after || {})]);
  for (const key of keys) {
    if (!equal(before?.[key], after?.[key])) {
      changes.push({
        category: 'security', changeType: 'changed', itemKey: key,
        summary: `安全配置 ${key} 已变更`, before: before?.[key] ?? null, after: after?.[key] ?? null,
      });
    }
  }
  return changes;
}

module.exports = { equal, diffCollections, diffSecurity };
