import type { VbenFormSchema } from '#/adapter/form';
import type { Brand } from '#/api';
import type { EditorField } from '#/forms/editor';

import { statusOptions } from '#/forms/labels';
import { unicodeCountFormatter, unicodeTextRule } from '#/forms/validation';

export function searchFields(): VbenFormSchema[] {
  return [
    {
      component: 'Input',
      fieldName: 'keyword',
      label: '关键词',
      componentProps: {
        allowClear: true,
        placeholder: '品牌名、企业名、编码或备注',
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
    const rule = unicodeTextRule({
      max,
      message: hint,
      min: fieldName === 'name' ? 2 : undefined,
    });
    return {
      fieldName,
      formItemClass: fieldName === 'remark' ? 'col-span-full' : '',
      label: brandLabels[fieldName],
      component: fieldName === 'remark' ? 'Textarea' : 'Input',
      componentProps: {
        placeholder: hint,
        ...(fieldName === 'remark'
          ? {
              rows: 3,
              showCount: { formatter: unicodeCountFormatter(max) },
            }
          : {}),
      },
      defaultValue: target?.[fieldName] ?? '',
      rules: fieldName === 'name' ? rule : rule.nullish(),
    };
  });
}
