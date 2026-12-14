import type { VbenFormSchema } from '#/adapter/form';
import type { UserAccount } from '#/api';

import { z } from '#/adapter/form';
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

// 后端按 Unicode 字符数校验，不能用 UTF-16 的 length 或输入框 maxlength。
export function textRule(field: 'nickname' | 'password' | 'username') {
  const password = field === 'password';
  const hint = $t(`users.${field}Hint`);
  return z.string({ error: hint }).refine((raw) => {
    const value = password ? raw : raw.trim();
    const length = value.match(/./gsu)?.length ?? 0;
    if (password) {
      return (
        length >= 6 && length <= 64 && /[a-z]/i.test(raw) && /\d/.test(raw)
      );
    }
    return (
      length >= 2 &&
      length <= (field === 'username' ? 64 : 128) &&
      !/\p{Cc}/u.test(value)
    );
  }, hint);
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

export function passwordFields(self: boolean): VbenFormSchema[] {
  const fields: VbenFormSchema[] = [];
  if (self) {
    fields.push({
      component: 'VbenInputPassword',
      fieldName: 'oldPassword',
      label: $t('users.oldPassword'),
      componentProps: { autocomplete: 'current-password' },
      rules: 'required',
    });
  }
  fields.push(
    {
      component: 'VbenInputPassword',
      fieldName: 'password',
      label: $t('users.newPassword'),
      componentProps: {
        autocomplete: 'new-password',
        passwordStrength: true,
        placeholder: $t('users.newPassword'),
      },
      description: $t('users.passwordHint'),
      rules: textRule('password'),
    },
    {
      component: 'VbenInputPassword',
      fieldName: 'confirm',
      label: $t('users.confirmPassword'),
      componentProps: { autocomplete: 'new-password' },
      dependencies: {
        triggerFields: ['password'],
        resolve: ({ values }) => ({
          rules: z
            .string({ error: $t('users.mismatch') })
            .refine(
              (value) => !!value && value === values.password,
              $t('users.mismatch'),
            ),
        }),
      },
    },
  );
  return fields;
}
