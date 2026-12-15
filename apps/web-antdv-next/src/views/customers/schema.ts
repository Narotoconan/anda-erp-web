import type { VbenFormSchema } from '#/adapter/form';
import type { Customer } from '#/api';

import { z } from '#/adapter/form';
import { $t } from '#/locales';

function typeOptions() {
  return ['organization', 'individual'].map((value) => ({
    value,
    label: $t(`customers.${value}`),
  }));
}
export function searchFields(): VbenFormSchema[] {
  return [
    {
      component: 'Input',
      fieldName: 'keyword',
      label: $t('customers.keyword'),
      componentProps: {
        allowClear: true,
        placeholder: $t('customers.placeholder'),
      },
    },
    {
      component: 'Select',
      fieldName: 'customer_type',
      label: $t('customers.type'),
      componentProps: { allowClear: true, options: typeOptions() },
    },
    {
      component: 'Select',
      fieldName: 'status',
      label: $t('customers.status'),
      componentProps: {
        allowClear: true,
        options: ['enabled', 'disabled'].map((value) => ({
          value,
          label: $t(`customers.${value}`),
        })),
      },
    },
  ];
}

export function customerFields(target?: Customer): VbenFormSchema[] {
  const hint = $t('customers.nameHint');
  return [
    {
      component: 'Input',
      fieldName: 'name',
      label: $t('customers.name'),
      defaultValue: target?.name ?? '',
      componentProps: { placeholder: hint },
      rules: z.string({ error: hint }).refine((value) => {
        const length = value.trim().match(/./gsu)?.length ?? 0;
        return length >= 2 && length <= 50;
      }, hint),
    },
    {
      component: 'RadioGroup',
      fieldName: 'customer_type',
      label: $t('customers.type'),
      componentProps: { options: typeOptions() },
      defaultValue: target?.customer_type,
      rules: 'selectRequired',
    },
  ];
}
