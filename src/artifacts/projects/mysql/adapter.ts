import type { MappedProject, ProjectMysqlRow } from "../types";

export function adaptProjectToMysqlRow(
  project: MappedProject,
  now: Date = new Date()
): ProjectMysqlRow {
  return {
    rally_object_id: project.rallyObjectId,
    name: project.name || "",
    created_at: project.createdAt ?? now,
    updated_at: project.updatedAt ?? now,
  };
}

export function adaptProjectsToMysqlRows(
  projects: MappedProject[],
  now: Date = new Date()
): ProjectMysqlRow[] {
  return projects.map((project) => adaptProjectToMysqlRow(project, now));
}
