export const statusLabels = { enabled: '启用', disabled: '停用' };
export const statusOptions = Object.entries(statusLabels).map(
  ([value, label]) => ({ value, label }),
);
export const roleLabels = {
  user: '普通用户',
  admin: '管理员',
  super_admin: '超级管理员',
};
export const discardPrompt = '有尚未保存的修改，确定放弃吗？';
export const unchangedMessage = '资料没有变化';
