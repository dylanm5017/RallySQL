import type { MappedStory, StoryMysqlRow } from "../types";

export function adaptStoryToMysqlRow(
  story: MappedStory,
  now: Date = new Date()
): StoryMysqlRow {
  return {
    rally_object_id: story.rallyObjectId,
    name: story.name,
    _type: story.type,
    rally_formatted_id: story.formattedId,
    created_at: story.createdAt ?? now,
    updated_at: story.updatedAt ?? now,
    UnifiedParent: story.unifiedParentObjectId,
    project: story.projectObjectId,
    last_update_date: story.lastUpdateDate,
    tags: !story.tags || story.tags.length === 0 ? null : story.tags.join(","),
    Iteration: story.iterationName,
    Owner: story.ownerName,
  };
}

export function adaptStoriesToMysqlRows(
  stories: MappedStory[],
  now: Date = new Date()
): StoryMysqlRow[] {
  return stories.map((story) => adaptStoryToMysqlRow(story, now));
}
