import type { VbenFormSchema } from '#/adapter/form';
import type { Customer } from '#/api';

import { z } from '#/adapter/form';
import { statusOptions } from '#/forms/labels';

import { customerTypeLabels } from './model';

function typeOptions() {
  return Object.entries(customerTypeLabels).map(([value, label]) => ({
    value,
    label,
  }));
}
export function searchFields(): VbenFormSchema[] {
  return [
    {
      component: 'Input',
      fieldName: 'keyword',
      label: '关键词',
      componentProps: {
        allowClear: true,
        placeholder: '搜索客户名称或编码',
      },
    },
    {
      component: 'Select',
      fieldName: 'customer_type',
      label: '客户类型',
      componentProps: { allowClear: true, options: typeOptions() },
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

export function customerFields(target?: Customer): VbenFormSchema[] {
  const hint = '请输入 2–50 个字符';
  return [
    {
      component: 'Input',
      fieldName: 'name',
      label: '客户名称',
      defaultValue: target?.name ?? '',
      componentProps: {
        placeholder: hint,
        size: 'large',
        class: 'customer-name',
      },
      rules: z.string({ error: hint }).refine((value) => {
        const length = value.trim().match(/./gsu)?.length ?? 0;
        return length >= 2 && length <= 50;
      }, hint),
    },
    {
      component: 'RadioGroup',
      fieldName: 'customer_type',
      label: '客户类型',
      componentProps: {
        options: typeOptions(),
        optionType: 'button',
        block: true,
        class: 'customer-type-picker',
      },
      defaultValue: target?.customer_type ?? 'organization',
      rules: 'selectRequired',
    },
  ];
}
