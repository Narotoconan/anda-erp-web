/** 剔除空字符串、纯空白和空值，匹配后端可选查询筛选契约。 */
export function cleanFilters<T extends Record<string, any>>(
  values: T,
): Partial<T> {
  const cleaned: Partial<T> = {};
  for (const [key, raw] of Object.entries(values)) {
    if (typeof raw === 'string') {
      const value = raw.trim();
      if (value) cleaned[key as keyof T] = value as T[keyof T];
    } else if (raw !== undefined && raw !== null) {
      cleaned[key as keyof T] = raw;
    }
  }
  return cleaned;
}

export function toSelectOptions<T extends string>(
  labels: Record<T, string>,
  order?: readonly T[],
): { label: string; value: T }[] {
  const keys = order ?? (Object.keys(labels) as T[]);
  return keys.map((value) => ({ value, label: labels[value] }));
}
