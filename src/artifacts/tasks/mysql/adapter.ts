import type { MappedTask, TaskMysqlRow } from "../types";

export function adaptTaskToMysqlRow(
  task: MappedTask,
  now: Date = new Date()
): TaskMysqlRow {
  return {
    rally_object_id: task.rallyObjectId,
    name: task.name,
    rally_formatted_id: task.formattedId,
    TimeSpent: task.timeSpent,
    Estimate: task.estimate,
    ToDo: task.toDo,
    WorkProduct: task.workProductObjectId,
    CreatedBy: task.createdByName,
    Project: task.projectObjectId,
    State: task.state,
    Iteration: task.iterationName,
    c_Billable: task.billable,
    c_Meeting: task.meeting,
    created_at: task.createdAt ?? now,
    updated_at: task.updatedAt ?? now,
    last_update_date: task.lastUpdateDate,
    _type: task.type || "",
    Owner: task.ownerName,
    tags: !task.tags || task.tags.length === 0 ? null : task.tags.join(","),
  };
}

export function adaptTasksToMysqlRows(
  tasks: MappedTask[],
  now: Date = new Date()
): TaskMysqlRow[] {
  return tasks.map((task) => adaptTaskToMysqlRow(task, now));
}
