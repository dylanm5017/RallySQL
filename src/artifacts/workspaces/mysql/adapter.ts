import type { MappedWorkspace, WorkspaceMysqlRow } from "../types";

export function adaptWorkspaceToMysqlRow(
  workspace: MappedWorkspace,
  now: Date = new Date()
): WorkspaceMysqlRow {
  return {
    rally_object_id: workspace.rallyObjectId,
    name: workspace.name || "",
    created_at: workspace.createdAt ?? now,
    updated_at: workspace.updatedAt ?? now,
  };
}

export function adaptWorkspacesToMysqlRows(
  workspaces: MappedWorkspace[],
  now: Date = new Date()
): WorkspaceMysqlRow[] {
  return workspaces.map((workspace) => adaptWorkspaceToMysqlRow(workspace, now));
}
