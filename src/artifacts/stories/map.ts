import type { MappedStory, RallyStoryRaw } from "./types";

export function mapRallyStory(raw: RallyStoryRaw): MappedStory {
  const tags =
    raw.Tags && Array.isArray(raw.Tags._tagsNameArray)
      ? raw.Tags._tagsNameArray.map((tag) => tag.Name)
      : [];

  return {
    rallyObjectId: raw.ObjectID,
    name: raw._refObjectName || "",
    type: "User Story",
    formattedId: raw.FormattedID,
    createdAt: null,
    updatedAt: null,
    unifiedParentObjectId: raw.UnifiedParent?.ObjectID ?? null,
    projectObjectId: raw.Project?.ObjectID ?? null,
    lastUpdateDate: raw.LastUpdateDate ? new Date(raw.LastUpdateDate) : null,
    tags,
    iterationName: raw.Iteration?._refObjectName ?? null,
    ownerName: raw.Owner?._refObjectName ?? null,
  };
}

export function mapRallyStories(rawStories: RallyStoryRaw[]): MappedStory[] {
  return rawStories.map(mapRallyStory);
}
