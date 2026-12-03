import { t } from './i18n.js';

export const ALL_ROLES = [
  'learner',
  'manager',
  'org_admin',
  'faculty',
  'content_editor',
  'reviewer',
  'super_admin',
];

const PERMISSION_MATRIX = {
  take_learning: {
    learner: 'self',
    manager: 'self',
    org_admin: 'self',
    faculty: 'self',
    content_editor: 'self',
    reviewer: 'self',
    super_admin: 'self',
  },
  view_own_profile: {
    learner: 'self',
    manager: 'self',
    org_admin: 'self',
    faculty: 'self',
    content_editor: 'self',
    reviewer: 'self',
    super_admin: 'self',
  },
  view_team_results: {
    manager: 'own_teams',
    org_admin: 'org',
    faculty: 'own_classes',
    super_admin: 'global',
  },
  assign_paths: {
    manager: 'own_teams',
    org_admin: 'org',
    faculty: 'own_classes',
    super_admin: 'global',
  },
  manage_users: {
    org_admin: 'org',
    super_admin: 'global',
  },
  download_reports: {
    manager: 'own_teams',
    org_admin: 'org',
    faculty: 'own_classes',
    super_admin: 'global',
  },
  edit_content: {
    content_editor: 'global',
    super_admin: 'global',
  },
  approve_content: {
    reviewer: 'global',
    super_admin: 'global',
  },
  manage_organisations: {
    super_admin: 'global',
  },
};

const SCOPE_RANK = { self: 0, own_classes: 1, own_teams: 1, org: 2, global: 3 };

export function permissionScope(roles = [], permission) {
  let best = null;
  for (const role of roles) {
    const scope = PERMISSION_MATRIX[permission]?.[role];
    if (scope && (best === null || SCOPE_RANK[scope] > SCOPE_RANK[best])) {
      best = scope;
    }
  }
  return best;
}

export function hasPermission(roles = [], permission) {
  return permissionScope(roles, permission) !== null;
}

export const MENU_ITEMS = [
  { href: '/home', labelKey: 'menu.home', permission: 'take_learning' },
  { href: '/paths', labelKey: 'menu.paths', permission: 'take_learning' },
  { href: '/scenarios', labelKey: 'menu.scenarios', permission: 'take_learning' },
  { href: '/certificates', labelKey: 'menu.certificates', permission: 'view_own_profile' },
  { href: '/profile', labelKey: 'menu.profile', permission: 'view_own_profile' },
  { href: '/employer', labelKey: 'menu.readiness', permission: 'view_team_results' },
  { href: '/employer/assign', labelKey: 'menu.assign', permission: 'assign_paths' },
  { href: '/employer/hiring', labelKey: 'menu.hiring', permission: 'assign_paths' },
  { href: '/org/users', labelKey: 'menu.people', permission: 'manage_users' },
  { href: '/org/settings', labelKey: 'menu.settings', permission: 'manage_users' },
  { href: '/employer/reports', labelKey: 'menu.reports', permission: 'download_reports' },
  { href: '/studio', labelKey: 'menu.studio', permission: 'edit_content' },
  { href: '/review', labelKey: 'menu.review', permission: 'approve_content' },
  { href: '/admin', labelKey: 'menu.organisations', permission: 'manage_organisations' },
];

export function menuForRoles(roles = []) {
  return MENU_ITEMS.filter((item) => hasPermission(roles, item.permission)).map((item) => ({
    href: item.href,
    label: t(item.labelKey),
  }));
}

export function formatRoles(roles = []) {
  const list = roles.length > 1 ? roles.filter((r) => r !== 'learner') : roles;
  return list.map((r) => t(`role.${r}`)).join(' · ');
}
