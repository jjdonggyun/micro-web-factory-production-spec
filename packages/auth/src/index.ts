import type { WorkspaceRole } from "@factory/contracts";

const roleRank: Record<WorkspaceRole, number> = {
  OWNER: 40,
  ADMIN: 30,
  EDITOR: 20,
  VIEWER: 10,
};

export type WorkspaceAction =
  | "workspace.read"
  | "workspace.manage"
  | "site.read"
  | "site.create"
  | "site.update"
  | "audit.read";

const minimumRoleByAction: Record<WorkspaceAction, WorkspaceRole> = {
  "workspace.read": "VIEWER",
  "workspace.manage": "OWNER",
  "site.read": "VIEWER",
  "site.create": "ADMIN",
  "site.update": "EDITOR",
  "audit.read": "ADMIN",
};

export function canPerformWorkspaceAction(role: WorkspaceRole, action: WorkspaceAction): boolean {
  return roleRank[role] >= roleRank[minimumRoleByAction[action]];
}

export function assertWorkspaceAction(role: WorkspaceRole, action: WorkspaceAction): void {
  if (!canPerformWorkspaceAction(role, action)) {
    throw new Error(`Workspace role ${role} cannot perform ${action}`);
  }
}
