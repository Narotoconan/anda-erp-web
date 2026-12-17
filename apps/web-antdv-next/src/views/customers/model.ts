import type { Customer, CustomerContact, CustomerInput } from '#/api';

export const customerTypeLabels = { organization: '单位', individual: '个人' };
export const contactLabels = {
  name: '姓名',
  description: '描述',
  contact_info: '联系方式',
};
export type CustomerAction =
  | 'create'
  | 'delete'
  | 'disable'
  | 'edit'
  | 'enable'
  | 'view';

export function canWrite(roles: string[]) {
  return roles.includes('super_admin') || roles.includes('admin');
}

export function cleanContacts(rows: CustomerContact[]) {
  return rows
    .map((row) => ({
      name: row.name?.trim() || null,
      contact_info: row.contact_info?.trim() || null,
      description: row.description?.trim() || null,
    }))
    .filter((row) => row.name || row.contact_info || row.description);
}
export function contactError(
  row: CustomerContact,
): undefined | { field: keyof CustomerContact; message: string } {
  const name = row.name?.trim().match(/./gsu)?.length ?? 0;
  if (name && (name < 2 || name > 10))
    return { field: 'name', message: '联系人姓名须为 2–10 个字符' };
  if ((row.description?.trim().match(/./gsu)?.length ?? 0) > 10)
    return { field: 'description', message: '描述最多 10 个字符' };
  const info = row.contact_info?.trim().match(/./gsu)?.length ?? 0;
  if (name && !info)
    return { field: 'contact_info', message: '请补充联系方式' };
  if (info > 15)
    return { field: 'contact_info', message: '联系方式最多 15 个字符' };
  return undefined;
}
export function contactsChanged(
  original: CustomerContact[],
  rows: CustomerContact[],
) {
  return (
    JSON.stringify(cleanContacts(original)) !==
    JSON.stringify(cleanContacts(rows))
  );
}
export function normalizeCustomer(values: CustomerInput) {
  return {
    name: values.name.trim(),
    customer_type: values.customer_type,
    contacts: cleanContacts(values.contacts ?? []),
  };
}
export function customerChanges(target: Customer, values: CustomerInput) {
  const changes: Partial<CustomerInput> = {};
  if (target.name !== values.name.trim()) changes.name = values.name.trim();
  if (target.customer_type !== values.customer_type)
    changes.customer_type = values.customer_type;
  if (values.contacts && contactsChanged(target.contacts, values.contacts))
    changes.contacts = cleanContacts(values.contacts);
  return changes;
}
