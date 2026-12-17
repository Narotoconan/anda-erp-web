import { describe, expect, it } from 'vitest';

import { cleanFilters, toSelectOptions } from './filters';
import { isAdminRole } from './roles';

describe('filters & roles utilities', () => {
  it('cleanFilters 去除字符串首尾空白并跳过空值，保留有效非字符串筛选条件', () => {
    expect(
      cleanFilters({
        keyword: '  华为  ',
        empty: '   ',
        unset: undefined,
        cleared: null,
        score: 5,
        onlyCommented: true,
        zero: 0,
      }),
    ).toEqual({
      keyword: '华为',
      score: 5,
      onlyCommented: true,
      zero: 0,
    });
  });

  it('toSelectOptions 按默认键序或指定顺序生成下拉选项', () => {
    const labels = { a: '甲', b: '乙', c: '丙' } as const;
    expect(toSelectOptions(labels)).toEqual([
      { value: 'a', label: '甲' },
      { value: 'b', label: '乙' },
      { value: 'c', label: '丙' },
    ]);
    expect(toSelectOptions(labels, ['c', 'a'])).toEqual([
      { value: 'c', label: '丙' },
      { value: 'a', label: '甲' },
    ]);
  });

  it('isAdminRole 仅允许 super_admin 和 admin', () => {
    expect(isAdminRole(['super_admin'])).toBe(true);
    expect(isAdminRole(['admin'])).toBe(true);
    expect(isAdminRole(['user'])).toBe(false);
    expect(isAdminRole([])).toBe(false);
  });
});
