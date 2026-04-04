import type { MappedTask, RallyTaskRaw } from "./types";

export function mapRallyTask(raw: RallyTaskRaw): MappedTask {
  const tags =
    raw.Tags && Array.isArray(raw.Tags._tagsNameArray)
      ? raw.Tags._tagsNameArray.map((tag) => tag.Name)
      : [];

  return {
    rallyObjectId: raw.ObjectID,
    name: raw._refObjectName || "",
    formattedId: raw.FormattedID || "",
    timeSpent: raw.TimeSpent ?? null,
    estimate: raw.Estimate ?? null,
    toDo: raw.ToDo ?? null,
    workProductObjectId: raw.WorkProduct?.ObjectID ?? null,
    createdByName: raw.CreatedBy?._refObjectName ?? null,
    projectObjectId: raw.Project?.ObjectID ?? null,
    state: raw.State ?? null,
    iterationName: raw.Iteration?._refObjectName ?? null,
    billable: raw.c_Billable ?? null,
    meeting: raw.c_Meeting ?? null,
    createdAt: null,
    updatedAt: null,
    lastUpdateDate: raw.LastUpdateDate ? new Date(raw.LastUpdateDate) : null,
    type: "Task",
    ownerName: raw.Owner?._refObjectName ?? null,
    tags,
  };
}

export function mapRallyTasks(rawTasks: RallyTaskRaw[]): MappedTask[] {
  return rawTasks.map(mapRallyTask);
}
