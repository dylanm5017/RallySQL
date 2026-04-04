import type { MappedProject, RallyProjectRaw } from "./types";

export function mapRallyProject(raw: RallyProjectRaw): MappedProject {
  return {
    rallyObjectId: raw.ObjectID,
    name: raw.Name || "",
    createdAt: null,
    updatedAt: null,
  };
}

export function mapRallyProjects(rawProjects: RallyProjectRaw[]): MappedProject[] {
  return rawProjects.map(mapRallyProject);
}
