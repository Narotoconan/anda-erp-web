import type { Customer, CustomerContact, CustomerInput } from '#/api';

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
export function contactError(row: CustomerContact) {
  const name = row.name?.trim().match(/./gsu)?.length ?? 0;
  if (name && (name < 2 || name > 10)) return 'contactNameHint';
  if ((row.description?.trim().match(/./gsu)?.length ?? 0) > 10)
    return 'descriptionHint';
  const info = row.contact_info?.trim().match(/./gsu)?.length ?? 0;
  if (name && !info) return 'infoRequired';
  if (info > 15) return 'infoHint';
  return undefined;
}
export function contactSummary(rows: CustomerContact[]) {
  return (
    rows
      .map((row) =>
        [row.name, row.description, row.contact_info]
          .filter(Boolean)
          .join(' · '),
      )
      .join(' / ') || '—'
  );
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
