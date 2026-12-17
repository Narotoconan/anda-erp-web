import type { Brand, BrandInput, CrudAction } from '#/api';

export type BrandAction = CrudAction;

export function normalizeBrand(values: BrandInput): BrandInput {
  return {
    name: values.name.trim(),
    company_name: values.company_name?.trim() || null,
    remark: values.remark?.trim() || null,
  };
}

export function brandChanges(original: Brand, values: BrandInput) {
  const next = normalizeBrand(values);
  const changes: Partial<BrandInput> = {};
  if (next.name !== original.name) changes.name = next.name;
  for (const field of ['company_name', 'remark'] as const) {
    if (next[field] !== (original[field] ?? null)) changes[field] = next[field];
  }
  return changes;
}
