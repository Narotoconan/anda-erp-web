import type { FormValues } from '@vben/common-ui';
import type { VxeTableGridOptions } from '@vben/plugins/vxe-table';

import type { ComponentPropsMap, ComponentType } from './component';

import { h } from 'vue';

import {
  setupVbenVxeTable,
  useVbenVxeGrid as useGrid,
} from '@vben/plugins/vxe-table';
import { useUserStore } from '@vben/stores';

import { Button, Image } from 'antdv-next';

import { useVbenForm } from './form';
import { alignNumericColumns } from './numeric-column';

import './vxe-table.css';

setupVbenVxeTable({
  configVxeTable: (vxeUI) => {
    vxeUI.setConfig({
      grid: {
        align: 'center',
        border: true,
        columnConfig: {
          resizable: true,
        },
        minHeight: 180,
        formConfig: {
          // 全局禁用vxe-table的表单配置，使用formOptions
          enabled: false,
        },
        proxyConfig: {
          autoLoad: true,
          response: {
            result: 'items',
            total: 'total',
            list: 'items',
          },
          showActiveMsg: true,
          showResponseMsg: false,
        },
        round: true,
        showOverflow: true,
        size: 'small',
      } as VxeTableGridOptions,
    });

    // 表格配置项可以用 cellRender: { name: 'CellImage' },
    vxeUI.renderer.add('CellImage', {
      renderTableDefault(renderOpts, params) {
        const { props } = renderOpts;
        const { column, row } = params;
        return h(Image, { src: row[column.field], ...props });
      },
    });

    // 表格配置项可以用 cellRender: { name: 'CellLink' },
    vxeUI.renderer.add('CellLink', {
      renderTableDefault(renderOpts) {
        const { props } = renderOpts;
        return h(
          Button,
          { size: 'small', type: 'link' },
          { default: () => props?.text },
        );
      },
    });

    // 这里可以自行扩展 vxe-table 的全局配置，比如自定义格式化
    // vxeUI.formats.add
  },
  useVbenForm,
});

export const useVbenVxeGrid = <
  T extends Record<string, any>,
  TFormValues extends FormValues = FormValues,
  TSubmitValues extends FormValues = TFormValues,
>(
  options: Parameters<
    typeof useGrid<
      T,
      ComponentType,
      ComponentPropsMap,
      TFormValues,
      TSubmitValues
    >
  >[0] & { gridOptions: { id: string } },
) => {
  const { gridOptions } = options;
  const userId = useUserStore().userInfo?.userId;
  const firstField = gridOptions.columns?.find(
    (column) => column?.field,
  )?.field;
  const canCustomize = ({ column }: { column: { field: string } }) =>
    !!column.field && column.field !== firstField && column.field !== 'actions';

  return useGrid<
    T,
    ComponentType,
    ComponentPropsMap,
    TFormValues,
    TSubmitValues
  >({
    ...options,
    gridOptions: {
      ...gridOptions,
      columns: gridOptions.columns && alignNumericColumns(gridOptions.columns),
      id: userId
        ? `${import.meta.env.VITE_APP_NAMESPACE}:grid:${userId}:${gridOptions.id}`
        : gridOptions.id,
      toolbarConfig: {
        custom: true,
        refresh: true,
        refreshOptions: { code: 'query' },
        zoom: false,
        ...gridOptions.toolbarConfig,
      },
      customConfig: {
        immediate: true,
        allowFixed: false,
        allowSort: true,
        allowVisible: true,
        // 面板不提供锁定列作为拖放目标，全选/取消全选也必须跳过它们。
        visibleMethod: canCustomize,
        checkMethod: canCustomize,
        ...gridOptions.customConfig,
        // VXE 的 storage: true 还会保存分页、对齐等设置，只保留以下三项。
        storage: userId ? {} : false,
        storeDriver: 'localStorage',
        storeOptions: { visible: true, sort: true, resizable: true },
      },
    },
  });
};

export type * from '@vben/plugins/vxe-table';
