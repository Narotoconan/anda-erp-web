import type { VbenFormSchema } from '#/adapter/form';

import './editor.css';

export function editorModalOptions(editing: boolean) {
  if (!editing) return { contentClass: 'min-h-0 px-5 pb-5' };
  return {
    class:
      'erp-editor w-[660px] max-w-[calc(100vw-20px)] rounded-[22px] overflow-hidden',
    bordered: false,
    centered: true,
    headerClass: 'px-5 sm:px-6 pt-5 pb-4',
    contentClass: 'min-h-0 bg-muted/50 p-4 sm:px-6 sm:py-5',
    footerClass: 'erp-editor-footer gap-2 px-5 py-4 sm:px-6',
  };
}
type Group = Extract<VbenFormSchema, { type: 'group' }>;
export type EditorField = Group['children'][number];

export function editorGroup(
  title: string,
  children: EditorField[],
  extra?: string,
): Group {
  return {
    type: 'group',
    title,
    children,
    extra,
    collapsible: false,
    formItemClass: 'bg-card rounded-2xl p-4 shadow-sm sm:p-5',
    wrapperClass: 'grid-cols-1 gap-4 sm:grid-cols-2',
  };
}
