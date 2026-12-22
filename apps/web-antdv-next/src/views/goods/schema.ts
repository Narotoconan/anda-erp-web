import type { ComputedRef } from 'vue';

import type { BrandSelectOption, CategorySelectTreeNode } from './model';

import type { VbenFormSchema } from '#/adapter/form';
import type { EditorField } from '#/forms/editor';

import { z } from '#/adapter/form';
import { statusOptions } from '#/forms/labels';
import { unicodeCountFormatter, unicodeTextRule } from '#/forms/validation';

import './goods-tree-select.css';

const categoryTreeDropdownClasses = {
  popup: { root: 'goods-category-tree-dropdown' },
};

export interface GoodsSearchSchemaOptions {
  brandLoading: ComputedRef<boolean>;
  brandOptions: ComputedRef<BrandSelectOption[]>;
  categoryLoading: ComputedRef<boolean>;
  categoryTree: ComputedRef<CategorySelectTreeNode[]>;
}

export function searchFields(
  options: GoodsSearchSchemaOptions,
): VbenFormSchema[] {
  return [
    {
      component: 'Input',
      fieldName: 'keyword',
      label: '关键词',
      componentProps: {
        allowClear: true,
        placeholder: '品牌名称或货物节点名称',
      },
    },
    {
      component: 'Select',
      fieldName: 'brand_ids',
      label: '品牌',
      componentProps: () => ({
        allowClear: true,
        loading: options.brandLoading.value,
        maxTagCount: 'responsive',
        mode: 'multiple',
        options: options.brandOptions.value,
        placeholder: '全部品牌（可多选）',
        showSearch: { optionFilterProp: 'label' },
      }),
    },
    {
      component: 'TreeSelect',
      fieldName: 'goods_category_ids',
      label: '货物类目',
      componentProps: () => ({
        allowClear: true,
        classes: categoryTreeDropdownClasses,
        loading: options.categoryLoading.value,
        maxTagCount: 'responsive',
        multiple: true,
        placeholder: '全部货物节点（可多选）',
        showCheckedStrategy: 'SHOW_CHILD',
        showSearch: { treeNodeFilterProp: 'title' },
        treeCheckable: true,
        treeData: options.categoryTree.value,
        treeDefaultExpandAll: true,
        treeExpandAction: 'click',
        treeIcon: true,
      }),
    },
    {
      component: 'Select',
      fieldName: 'status',
      label: '状态',
      componentProps: {
        allowClear: true,
        options: statusOptions,
        placeholder: '全部状态',
      },
    },
  ];
}

export interface CreateGoodsSchemaOptions {
  brandLoading: ComputedRef<boolean>;
  brandOptions: ComputedRef<BrandSelectOption[]>;
  categoryLoading: ComputedRef<boolean>;
  categoryTree: ComputedRef<CategorySelectTreeNode[]>;
}

const remarkRule = unicodeTextRule({
  max: 255,
  message: '备注最多 255 个字符',
});

export function createGoodsFields(
  options: CreateGoodsSchemaOptions,
): EditorField[] {
  return [
    {
      component: 'Select',
      fieldName: 'brand_id',
      label: '品牌',
      defaultValue: undefined,
      componentProps: () => ({
        allowClear: true,
        loading: options.brandLoading.value,
        options: options.brandOptions.value,
        placeholder: '请选择启用的品牌',
        showSearch: { optionFilterProp: 'label' },
      }),
      rules: z.string({ error: '请选择品牌' }).min(1, '请选择品牌'),
    },
    {
      component: 'TreeSelect',
      fieldName: 'goods_category_id',
      label: '货物节点',
      defaultValue: undefined,
      componentProps: () => ({
        allowClear: true,
        classes: categoryTreeDropdownClasses,
        loading: options.categoryLoading.value,
        placeholder: '沿目录选择货物节点',
        showSearch: { treeNodeFilterProp: 'title' },
        treeData: options.categoryTree.value,
        treeDefaultExpandAll: true,
        treeExpandAction: 'click',
        treeIcon: true,
      }),
      rules: z.string({ error: '请选择货物节点' }).min(1, '请选择货物节点'),
    },
    {
      component: 'Textarea',
      fieldName: 'remark',
      formItemClass: 'col-span-full',
      label: '备注',
      defaultValue: '',
      componentProps: {
        placeholder: '选填，最多 255 个字符',
        rows: 3,
        showCount: { formatter: unicodeCountFormatter(255) },
      },
      rules: remarkRule.nullish(),
    },
  ];
}
