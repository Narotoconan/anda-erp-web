import type { VbenFormSchema } from '#/adapter/form';
import type { Brand } from '#/api';

import { z } from '#/adapter/form';
import { $t } from '#/locales';

export function searchFields(): VbenFormSchema[] {
  return [
    {
      component: 'Input',
      fieldName: 'keyword',
      label: $t('brands.keyword'),
      componentProps: {
        allowClear: true,
        placeholder: $t('brands.placeholder'),
      },
    },
    {
      component: 'Select',
      fieldName: 'status',
      label: $t('brands.status'),
      componentProps: {
        allowClear: true,
        options: ['enabled', 'disabled'].map((value) => ({
          value,
          label: $t(`brands.${value}`),
        })),
      },
    },
  ];
}

export function brandFields(target?: Brand): VbenFormSchema[] {
  return (['name', 'company_name', 'remark'] as const).map((fieldName) => {
    const hint = $t(`brands.${fieldName}Hint`);
    const max = { name: 50, company_name: 100, remark: 255 }[fieldName];
    const rule = z.string({ error: hint }).refine((value) => {
      const length = value.trim().match(/./gsu)?.length ?? 0;
      return length <= max && (fieldName !== 'name' || length >= 2);
    }, hint);
    return {
      fieldName,
      label: $t(`brands.${fieldName}`),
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
