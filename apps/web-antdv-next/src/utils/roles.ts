export function isAdminRole(roles: readonly string[]) {
  return roles.includes('super_admin') || roles.includes('admin');
}
