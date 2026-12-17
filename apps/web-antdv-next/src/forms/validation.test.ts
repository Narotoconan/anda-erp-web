import { assert, describe, expect, it } from 'vitest';

import {
  unicodeCountFormatter,
  unicodeLength,
  unicodeTextRule,
} from './validation';

describe('unicode validation helpers', () => {
  it('unicodeLength 按 Unicode 字符数计数（含代理对 emoji 与首尾空白处理）', () => {
    expect(unicodeLength('  😀ab  ')).toBe(3);
    expect(unicodeLength('  😀ab  ', false)).toBe(7);
    expect(unicodeLength(null)).toBe(0);
    expect(unicodeLength(undefined)).toBe(0);
  });

  it('unicodeTextRule 校验最小与最大 Unicode 字符数并返回自定义提示', () => {
    const rule = unicodeTextRule({ min: 2, max: 3, message: '请输入 2–3 字' });
    expect(rule.safeParse(' 😀 ').success).toBe(false);
    expect(rule.safeParse(' 😀😀 ').success).toBe(true);
    expect(rule.safeParse('😀😀😀').success).toBe(true);
    const tooLong = rule.safeParse('😀😀😀😀');
    assert(!tooLong.success);
    expect(tooLong.error.issues[0]?.message).toBe('请输入 2–3 字');
  });

  it('unicodeCountFormatter 按去空白后的 Unicode 字符数格式化计数', () => {
    const format = unicodeCountFormatter(10);
    expect(format({ value: ' 😀中a ' })).toBe('3 / 10');
  });
});
