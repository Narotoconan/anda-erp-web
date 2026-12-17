import type { VbenFormSchema } from '#/adapter/form';
import type { Supplier } from '#/api';

import { z } from '#/adapter/form';
import { statusOptions } from '#/forms/labels';
import { unicodeLength, unicodeTextRule } from '#/forms/validation';
import { toSelectOptions } from '#/utils/filters';

import { sourceLabels, sourceOrder, validShop } from './model';

const typeOptions = toSelectOptions(sourceLabels, sourceOrder);

export function searchFields(): VbenFormSchema[] {
  return [
    {
      component: 'Input',
      fieldName: 'keyword',
      label: '关键词',
      componentProps: {
        allowClear: true,
        placeholder: '名称、编号、联系人或联系方式',
      },
    },
    {
      component: 'Select',
      fieldName: 'source',
      label: '来源',
      componentProps: { allowClear: true, options: typeOptions },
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

export function supplierFields(target?: Supplier): VbenFormSchema[] {
  const hint = '请输入 2–50 个字符';
  return [
    {
      component: 'Input',
      fieldName: 'name',
      label: '供应商名称',
      formItemClass: 'erp-body erp-editor-field mb-0 pb-0 sm:col-span-2',
      defaultValue: target?.name ?? '',
      componentProps: {
        placeholder: hint,
        size: 'large',
        class: 'supplier-name',
      },
      rules: unicodeTextRule({ min: 2, max: 50, message: hint }),
    },
    {
      component: 'Select',
      fieldName: 'source',
      label: '供应商来源',
      formItemClass: 'erp-body erp-editor-field mb-0 pb-0 sm:col-span-2',
      componentProps: { options: typeOptions, placeholder: '请选择来源' },
      defaultValue: target?.source ?? 'regional_agent',
      rules: 'selectRequired',
    },
    {
      component: 'Input',
      fieldName: 'purchase_platform',
      label: '采购平台',
      defaultValue: target?.purchase_platform ?? '',
      componentProps: { placeholder: '如 1688' },
      dependencies: {
        triggerFields: ['source'],
        resolve: ({ values }) => ({
          show: values.source === 'online_shop',
          rules:
            values.source === 'online_shop'
              ? z
                  .string()
                  .trim()
                  .min(1, '请输入采购平台')
                  .refine(
                    (v) => unicodeLength(v, false) <= 10,
                    '最多 10 个字符',
                  )
              : undefined,
        }),
      },
    },
    {
      component: 'Input',
      fieldName: 'shop_url',
      label: '店铺链接',
      defaultValue: target?.shop_url ?? '',
      componentProps: { placeholder: 'https://' },
      dependencies: {
        triggerFields: ['source'],
        resolve: ({ values }) => ({
          show: values.source === 'online_shop',
          rules:
            values.source === 'online_shop'
              ? z
                  .string()
                  .refine(
                    (v) => unicodeLength(v) <= 2048,
                    '链接最多 2048 个字符',
                  )
                  .refine(validShop, '请输入完整的 HTTP 或 HTTPS 链接')
              : undefined,
        }),
      },
    },
  ];
}
