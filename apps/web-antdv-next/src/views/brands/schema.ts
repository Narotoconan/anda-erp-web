import type { VbenFormSchema } from '#/adapter/form';
import type { Brand } from '#/api';
import type { EditorField } from '#/forms/editor';

import { z } from '#/adapter/form';
import { statusOptions } from '#/forms/labels';

export function searchFields(): VbenFormSchema[] {
  return [
    {
      component: 'Input',
      fieldName: 'keyword',
      label: '关键词',
      componentProps: {
        allowClear: true,
        placeholder: '搜索品牌名称、企业名称、编码或备注',
      },
    },
    {
      component: 'Select',
      fieldName: 'status',
      label: '状态',
      componentProps: {
        allowClear: true,
        options: statusOptions,
      },
    },
  ];
}

const brandLabels = {
  name: '品牌名称',
  company_name: '品牌企业名称',
  remark: '备注',
};
const brandHints = {
  name: '请输入 2–50 个字符',
  company_name: '最多 100 个字符',
  remark: '最多 255 个字符',
};
export function brandFields(target?: Brand): EditorField[] {
  return (['name', 'company_name', 'remark'] as const).map((fieldName) => {
    const hint = brandHints[fieldName];
    const max = { name: 50, company_name: 100, remark: 255 }[fieldName];
    const rule = z.string({ error: hint }).refine((value) => {
      const length = value.trim().match(/./gsu)?.length ?? 0;
      return length <= max && (fieldName !== 'name' || length >= 2);
    }, hint);
    return {
      fieldName,
      formItemClass: fieldName === 'remark' ? 'col-span-full pb-4' : '',
      label: brandLabels[fieldName],
      component: fieldName === 'remark' ? 'Textarea' : 'Input',
      componentProps: {
        placeholder: hint,
        ...(fieldName === 'remark'
          ? {
              rows: 3,
              showCount: {
                formatter: ({ value }: { value: string }) =>
                  `${value.trim().match(/./gsu)?.length ?? 0} / ${max}`,
              },
            }
          : {}),
      },
      defaultValue: target?.[fieldName] ?? '',
      rules: fieldName === 'name' ? rule : rule.nullish(),
    };
  });
}
