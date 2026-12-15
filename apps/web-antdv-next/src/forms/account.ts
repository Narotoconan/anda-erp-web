import type { VbenFormSchema } from '#/adapter/form';

import { z } from '#/adapter/form';
import { $t } from '#/locales';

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
