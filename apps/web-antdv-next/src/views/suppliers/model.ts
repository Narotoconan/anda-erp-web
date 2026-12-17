import type {
  Supplier,
  SupplierContact,
  SupplierInput,
  SupplierSource,
} from '#/api';

export type SupplierAction =
  | 'create'
  | 'delete'
  | 'disable'
  | 'edit'
  | 'enable'
  | 'view';

export const sourceLabels: Record<SupplierSource, string> = {
  regional_agent: '区域代理',
  manufacturer_direct: '厂家直供',
  online_shop: '线上店铺',
  other: '其他',
};

export const sourceOrder: readonly SupplierSource[] = [
  'regional_agent',
  'manufacturer_direct',
  'online_shop',
  'other',
];

export const sourceBadgeClasses: Record<SupplierSource, string> = {
  regional_agent:
    'bg-teal-50 text-teal-800 dark:bg-teal-400/15 dark:text-teal-200',
  manufacturer_direct:
    'bg-blue-50 text-blue-800 dark:bg-blue-400/15 dark:text-blue-200',
  online_shop:
    'bg-violet-50 text-violet-800 dark:bg-violet-400/15 dark:text-violet-200',
  other: 'bg-muted text-foreground/80 dark:text-foreground/85',
};

export const quickPlatforms = [
  '1688',
  '淘宝',
  '天猫',
  '京东',
  '拼多多',
] as const;

export function canWrite(roles: string[]) {
  return roles.includes('super_admin') || roles.includes('admin');
}

export function validShop(value: string) {
  const link = value.trim();
  if (
    !/^https?:\/\/[^/\s?#]+/iu.test(link) ||
    /[\s\\]/u.test(link) ||
    (link.match(/./gsu)?.length ?? 0) > 2048
  )
    return false;
  return URL.canParse(link);
}

export function detectPlatformFromUrl(url: string): string | undefined {
  const link = url.trim();
  if (!link) return undefined;
  let host: string;
  try {
    host = new URL(link).hostname.toLowerCase();
  } catch {
    const match = link.toLowerCase().match(/^(?:https?:\/\/)?([^/\s?#]+)/u);
    host = match?.[1] ?? '';
  }
  if (!host) return undefined;
  if (host === '1688.com' || host.endsWith('.1688.com')) return '1688';
  if (host === 'tmall.com' || host.endsWith('.tmall.com')) return '天猫';
  if (host === 'taobao.com' || host.endsWith('.taobao.com')) return '淘宝';
  if (host === 'jd.com' || host.endsWith('.jd.com')) return '京东';
  if (
    host === 'pinduoduo.com' ||
    host.endsWith('.pinduoduo.com') ||
    host === 'yangkeduo.com' ||
    host.endsWith('.yangkeduo.com')
  )
    return '拼多多';
  return undefined;
}

export function formatShopHost(url: string): string {
  const link = url.trim();
  if (!link) return '';
  try {
    const parsed = new URL(link);
    const path = parsed.pathname === '/' ? '' : parsed.pathname;
    return `${parsed.host}${path}`;
  } catch {
    return link;
  }
}

export function contactError(row: SupplierContact) {
  const n = row.name.trim().match(/./gsu)?.length ?? 0;
  const info = row.contact_info.trim().match(/./gsu)?.length ?? 0;
  return {
    name: n > 0 && n <= 10 ? '' : '请输入 1–10 个字符',
    contact_info: info > 0 && info <= 100 ? '' : '请输入 1–100 个字符',
  };
}

export function normalizeSupplier(data: SupplierInput): SupplierInput {
  return {
    name: data.name.trim(),
    source: data.source,
    ...(data.source === 'online_shop'
      ? {
          purchase_platform: data.purchase_platform?.trim(),
          shop_url: data.shop_url?.trim(),
        }
      : {}),
    contacts:
      data.contacts?.map((row) => ({
        name: row.name.trim(),
        contact_info: row.contact_info.trim(),
      })) ?? [],
  };
}

export function supplierChanges(target: Supplier, data: SupplierInput) {
  const next = normalizeSupplier(data);
  const changes: Partial<SupplierInput> = {};
  if (next.name !== target.name) changes.name = next.name;
  if (next.source !== target.source) changes.source = next.source;
  if (next.source === 'online_shop') {
    if (changes.source || next.purchase_platform !== target.purchase_platform)
      changes.purchase_platform = next.purchase_platform;
    if (changes.source || next.shop_url !== target.shop_url)
      changes.shop_url = next.shop_url;
  }
  if (
    next.contacts?.length !== target.contacts.length ||
    next.contacts.some(
      (row, i) =>
        row.name !== target.contacts[i]?.name ||
        row.contact_info !== target.contacts[i]?.contact_info,
    )
  )
    changes.contacts = next.contacts;
  return changes;
}
