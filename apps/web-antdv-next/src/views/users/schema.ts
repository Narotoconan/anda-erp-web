import type { VbenFormSchema } from '#/adapter/form';
import type { UserAccount } from '#/api';
import type { EditorField } from '#/forms/editor';

import { accountHints, textRule } from '#/forms/account';
import { roleLabels, statusOptions } from '#/forms/labels';
import { toSelectOptions } from '#/utils/filters';

function roleOptions(superAdmin: boolean) {
  return toSelectOptions(roleLabels).filter(
    ({ value }) => superAdmin || value === 'user',
  );
}

export function searchFields(superAdmin: boolean): VbenFormSchema[] {
  const fields: VbenFormSchema[] = [
    {
      component: 'Input',
      fieldName: 'username',
      label: '账号',
      componentProps: { allowClear: true },
    },
    {
      component: 'Input',
      fieldName: 'nickname',
      label: '昵称',
      componentProps: { allowClear: true },
    },
    {
      component: 'Select',
      fieldName: 'status',
      label: '账号状态',
      componentProps: {
        allowClear: true,
        options: statusOptions,
      },
    },
  ];
  if (superAdmin) {
    fields.push({
      component: 'Select',
      fieldName: 'role',
      label: '角色',
      componentProps: { allowClear: true, options: roleOptions(true) },
    });
  }
  return fields;
}

export function profileFields(
  superAdmin: boolean,
  user?: UserAccount,
): EditorField[] {
  return [
    {
      component: 'Input',
      fieldName: 'username',
      label: '账号',
      componentProps: {
        autocomplete: 'off',
        placeholder: accountHints.username,
      },
      defaultValue: user?.username,
      rules: textRule('username'),
    },
    {
      component: 'Input',
      fieldName: 'nickname',
      label: '昵称',
      componentProps: { placeholder: accountHints.nickname },
      defaultValue: user?.nickname,
      rules: textRule('nickname'),
    },
    {
      component: 'Select',
      fieldName: 'role',
      formItemClass: 'col-span-full',
      label: '角色',
      defaultValue: user?.role ?? 'user',
      rules: 'selectRequired',
      componentProps: {
        disabled: !superAdmin,
        options: roleOptions(superAdmin),
      },
    },
  ];
}
