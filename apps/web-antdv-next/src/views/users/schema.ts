import type { VbenFormSchema } from '#/adapter/form';
import type { UserAccount } from '#/api';

import { textRule } from '#/forms/account';
import { $t } from '#/locales';

function roleOptions(superAdmin: boolean) {
  return (superAdmin ? ['user', 'admin', 'super_admin'] : ['user']).map(
    (value) => ({
      value,
      label: $t(`page.auth.roles.${value}`),
    }),
  );
}

export function searchFields(superAdmin: boolean): VbenFormSchema[] {
  const fields: VbenFormSchema[] = [
    {
      component: 'Input',
      fieldName: 'username',
      label: $t('authentication.username'),
      componentProps: { allowClear: true },
    },
    {
      component: 'Input',
      fieldName: 'nickname',
      label: $t('page.auth.nickname'),
      componentProps: { allowClear: true },
    },
    {
      component: 'Select',
      fieldName: 'status',
      label: $t('users.status'),
      componentProps: {
        allowClear: true,
        options: ['enabled', 'disabled'].map((value) => ({
          value,
          label: $t(`users.${value}`),
        })),
      },
    },
  ];
  if (superAdmin) {
    fields.push({
      component: 'Select',
      fieldName: 'role',
      label: $t('page.auth.role'),
      componentProps: { allowClear: true, options: roleOptions(true) },
    });
  }
  return fields;
}

export function profileFields(
  superAdmin: boolean,
  user?: UserAccount,
): VbenFormSchema[] {
  return [
    {
      component: 'Input',
      fieldName: 'username',
      label: $t('authentication.username'),
      componentProps: {
        autocomplete: 'off',
        placeholder: $t('users.usernameHint'),
      },
      defaultValue: user?.username,
      rules: textRule('username'),
    },
    {
      component: 'Input',
      fieldName: 'nickname',
      label: $t('page.auth.nickname'),
      componentProps: { placeholder: $t('users.nicknameHint') },
      defaultValue: user?.nickname,
      rules: textRule('nickname'),
    },
    {
      component: 'Select',
      fieldName: 'role',
      label: $t('page.auth.role'),
      defaultValue: user?.role ?? 'user',
      rules: 'selectRequired',
      componentProps: {
        disabled: !superAdmin,
        options: roleOptions(superAdmin),
      },
    },
  ];
}
