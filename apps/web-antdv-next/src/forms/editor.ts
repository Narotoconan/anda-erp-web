import type { VbenFormSchema } from '#/adapter/form';
import type { EntityStatus } from '#/api';

import { h } from 'vue';

import RecordStatus from './record-status.vue';

import './editor.css';

export function editorModalOptions(editing: boolean, confirming = false) {
  if (confirming)
    return {
      class:
        'erp-status-dialog w-[420px] max-w-[calc(100vw-32px)] overflow-hidden rounded-[24px]!',
      centered: true,
      bordered: false,
      headerClass: 'px-10 pt-6 pb-3',
      contentClass: 'min-h-0 px-5 pt-0 pb-1',
      footerClass: 'erp-status-footer gap-3 px-5 pt-5 pb-5',
    };
  if (!editing) return { contentClass: 'min-h-0 px-5 pb-5' };
  return {
    class:
      'erp-editor w-[660px] max-w-[calc(100vw-20px)] rounded-[22px]! overflow-hidden',
    bordered: false,
    centered: true,
    headerClass: 'px-5 sm:px-6 pt-5 pb-4',
    contentClass: 'min-h-0 bg-muted/50 p-4 sm:px-6 sm:py-5',
    footerClass: 'erp-editor-footer gap-2 px-5 py-4 sm:px-6',
  };
}
export const editorFieldConfig = {
  controlClass: 'w-full',
  formItemClass: 'erp-body erp-editor-field mb-0 pb-0',
};

export const detailModalOptions = {
  class: 'w-[520px] max-w-[calc(100vw-20px)] rounded-[22px]! overflow-hidden',
  bordered: false,
  centered: true,
  headerClass: 'px-5 pt-5 pb-4',
  contentClass: 'min-h-0 px-5',
  footerClass: 'erp-editor-footer gap-2 px-5 py-4',
};

/** 叠于编辑弹窗或表单页之上的二层确认弹窗配置：更紧凑、轻模糊景深、去关闭叉防歧义。 */
export const nestedConfirmModalOptions = {
  animationType: 'scale' as const,
  bordered: false,
  centered: true,
  class:
    'erp-status-dialog erp-nested-confirm w-[360px] max-w-[calc(100vw-32px)] overflow-hidden rounded-[24px]!',
  closable: false,
  closeOnClickModal: false,
  closeOnPressEscape: true,
  contentClass:
    'erp-body text-foreground/80 min-h-0 px-6 pt-0 pb-1 text-center text-pretty',
  draggable: false,
  footerClass: 'erp-status-footer gap-2.5 px-5 pt-5 pb-5',
  fullscreenButton: false,
  headerClass: 'px-6 pt-6 pb-2.5',
  overlayBlur: 2,
};

type Group = Extract<VbenFormSchema, { type: 'group' }>;
export type EditorField = Group['children'][number];

export function editorGroup(
  title: string,
  children: EditorField[],
  record?: { code?: string; status: EntityStatus },
): Group {
  return {
    type: 'group',
    title,
    children,
    extra: record
      ? () => h(RecordStatus, { status: record.status, code: record.code })
      : undefined,
    collapsible: false,
    formItemClass: 'bg-card rounded-2xl p-4 shadow-sm sm:p-5',
    wrapperClass: 'grid-cols-1 gap-4 sm:grid-cols-2',
  };
}
