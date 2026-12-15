import { formatDateTime } from '@vben/utils';

/** 后端返回不含时区标记的 UTC 时间，按本地时区展示。 */
export function formatApiTime(timestamp: string) {
  return formatDateTime(`${timestamp.replace(' ', 'T')}Z`);
}
