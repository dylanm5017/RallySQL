import type { MappedWorkspace, RallyWorkspaceRaw } from "./types";

export function mapRallyWorkspace(raw: RallyWorkspaceRaw): MappedWorkspace {
  return {
    rallyObjectId: raw.ObjectID,
    name: raw.Name || "",
    createdAt: null,
    updatedAt: null,
  };
}

export function mapRallyWorkspaces(
  rawWorkspaces: RallyWorkspaceRaw[]
): MappedWorkspace[] {
  return rawWorkspaces.map(mapRallyWorkspace);
}
