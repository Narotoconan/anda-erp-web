import type { EditorField } from './editor';

import { z } from '#/adapter/form';

import { unicodeLength } from './validation';

export const accountHints = {
  username: '2–64 个字符，不能包含控制字符',
  nickname: '2–128 个字符，不能包含控制字符',
  password: '6–64 个字符，至少包含一个英文字母和一个数字',
};
// 后端按 Unicode 字符数校验，不能用 UTF-16 的 length 或输入框 maxlength。
export function textRule(field: 'nickname' | 'password' | 'username') {
  const password = field === 'password';
  const hint = accountHints[field];
  return z.string({ error: hint }).refine((raw) => {
    const value = password ? raw : raw.trim();
    const length = unicodeLength(value, false);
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

export function passwordFields(self: boolean): EditorField[] {
  const fields: EditorField[] = [];
  const confirmRequired = '请再次输入新密码';
  if (self) {
    fields.push({
      component: 'VbenInputPassword',
      fieldName: 'oldPassword',
      label: '旧密码',
      componentProps: { autocomplete: 'current-password' },
      rules: 'required',
    });
  }
  fields.push(
    {
      component: 'VbenInputPassword',
      fieldName: 'password',
      label: '新密码',
      componentProps: {
        autocomplete: 'new-password',
        passwordStrength: true,
        placeholder: '新密码',
      },
      description: accountHints.password,
      rules: textRule('password'),
    },
    {
      component: 'VbenInputPassword',
      fieldName: 'confirm',
      formFieldProps: { validateOnDependenciesChange: true },
      label: '确认新密码',
      componentProps: { autocomplete: 'new-password' },
      dependencies: {
        triggerFields: ['password'],
        resolve: ({ values }) => ({
          rules: z
            .string({ error: confirmRequired })
            .min(1, confirmRequired)
            .refine(
              (value) =>
                !value || !values.password || value === values.password,
              '两次输入的密码不一致',
            ),
        }),
      },
    },
  );
  return fields;
}
