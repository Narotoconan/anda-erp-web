import type { VbenFormSchema } from '#/adapter/form';
import type { GoodsCategory, GoodsCategoryNodeType } from '#/api';

import { z } from '#/adapter/form';
import { unicodeTextRule } from '#/forms/validation';

import { MAX_SORT_ORDER, nodeTypeOptions } from './model';

export function searchFields(): VbenFormSchema[] {
  return [
    {
      component: 'Input',
      fieldName: 'keyword',
      label: '关键词',
      componentProps: {
        allowClear: true,
        placeholder: '类目名称或编码',
      },
    },
    {
      component: 'Select',
      fieldName: 'node_type',
      label: '节点类型',
      componentProps: {
        allowClear: true,
        options: nodeTypeOptions,
        placeholder: '全部类型',
      },
    },
  ];
}

export interface CategoryFieldOptions {
  action: 'createChild' | 'createRoot' | 'edit';
  initialNodeType: GoodsCategoryNodeType;
  target?: GoodsCategory;
}

function sortOrderRule() {
  return z
    .union([z.number(), z.string(), z.null(), z.undefined()])
    .refine((value) => {
      if (value === undefined || value === null || value === '') return true;
      const num = typeof value === 'number' ? value : Number(value.trim());
      return Number.isInteger(num) && num >= 0 && num <= MAX_SORT_ORDER;
    }, '请输入 0–2147483647 之间的整数');
}

export function categoryFields(
  options: CategoryFieldOptions,
): VbenFormSchema[] {
  const { action, initialNodeType, target } = options;
  const fullSpanItemClass = 'erp-body erp-editor-field mb-0 pb-0 col-span-full';
  const isChildCreate = action === 'createChild';
  const isEditingGoods = action === 'edit' && target?.node_type === 'goods';
  const hasLegacyCategoryUnit =
    action === 'edit' &&
    target?.node_type === 'category' &&
    Boolean(target.stat_unit);
  const showUnitField =
    isChildCreate || isEditingGoods || hasLegacyCategoryUnit;

  const fields: VbenFormSchema[] = [];

  // 仅新增下级时可选节点类型；新建一级固定为分类、编辑时类型不可修改，不在表单中重复展示。
  if (isChildCreate) {
    fields.push({
      component: 'Input',
      fieldName: 'node_type',
      label: '节点类型',
      formItemClass: fullSpanItemClass,
      defaultValue: initialNodeType,
    });
  }

  fields.push({
    component: 'Input',
    fieldName: 'name',
    label: '类目名称',
    formItemClass: fullSpanItemClass,
    componentProps: {
      placeholder: '请输入 2–50 个字符',
    },
    defaultValue: target?.name ?? '',
    rules: unicodeTextRule({
      min: 2,
      max: 50,
      message: '请输入 2–50 个字符',
    }),
  });

  if (isChildCreate) {
    fields.push({
      component: 'Input',
      fieldName: 'stat_unit',
      label: '统计单位',
      componentProps: {
        placeholder: '如：具、箱、台（1–10 个字符）',
      },
      defaultValue: '',
      dependencies: {
        triggerFields: ['node_type'],
        resolve: ({ values }) => {
          const isGoods = (values.node_type ?? initialNodeType) === 'goods';
          return {
            if: isGoods,
            required: isGoods,
            rules: isGoods
              ? unicodeTextRule({
                  min: 1,
                  max: 10,
                  message: '货物节点须填写统计单位（1–10 个字符）',
                })
              : undefined,
          };
        },
      },
    });
  } else if (isEditingGoods || hasLegacyCategoryUnit) {
    fields.push({
      component: 'Input',
      fieldName: 'stat_unit',
      label: '统计单位',
      componentProps: {
        placeholder: '如：具、箱、台（1–10 个字符）',
      },
      defaultValue: target?.stat_unit ?? '',
      rules: isEditingGoods
        ? unicodeTextRule({
            min: 1,
            max: 10,
            message: '货物节点须填写统计单位（1–10 个字符）',
          })
        : unicodeTextRule({
            max: 10,
            message: '最多 10 个字符',
          }).nullish(),
    });
  }

  fields.push({
    component: 'InputNumber',
    fieldName: 'sort_order',
    label: '排序编码',
    description: '数值越小越靠前，留空排在末尾',
    formItemClass: showUnitField ? undefined : fullSpanItemClass,
    componentProps: {
      min: 0,
      max: MAX_SORT_ORDER,
      precision: 0,
      placeholder: '选填，非负整数',
    },
    defaultValue: target?.sort_order ?? undefined,
    rules: sortOrderRule(),
  });

  return fields;
}
