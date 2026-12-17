import { z } from '#/adapter/form';

/** 后端按 Unicode 字符数校验，不能用 UTF-16 的 length 或输入框 maxlength。 */
export function unicodeLength(value?: null | string, trim = true) {
  const text = trim ? (value ?? '').trim() : (value ?? '');
  return text.match(/./gsu)?.length ?? 0;
}

export interface UnicodeTextRuleOptions {
  max: number;
  message: string;
  min?: number;
  trim?: boolean;
}

export function unicodeTextRule({
  max,
  message,
  min,
  trim = true,
}: UnicodeTextRuleOptions) {
  return z.string({ error: message }).refine((value) => {
    const length = unicodeLength(value, trim);
    return length <= max && (min === undefined || length >= min);
  }, message);
}

export function unicodeCountFormatter(max: number) {
  return ({ value }: { value: string }) => `${unicodeLength(value)} / ${max}`;
}
