export type RallyStoryRef = {
  ObjectID?: number;
  _refObjectName?: string;
};

export type RallyStoryTag = {
  Name: string;
};

export type RallyStoryTagCollection = {
  _tagsNameArray?: RallyStoryTag[];
};

export type RallyStoryRaw = {
  _refObjectName?: string;
  ObjectID: number;
  _type?: string;
  FormattedID: string;
  UnifiedParent?: RallyStoryRef | null;
  Project?: RallyStoryRef | null;
  LastUpdateDate?: string | Date | null;
  Tags?: RallyStoryTagCollection | null;
  Iteration?: RallyStoryRef | null;
  Owner?: RallyStoryRef | null;
};

export type MappedStory = {
  rallyObjectId: number;
  name: string;
  type: string;
  formattedId: string;
  createdAt: Date | null;
  updatedAt: Date | null;
  unifiedParentObjectId: number | null;
  projectObjectId: number | null;
  lastUpdateDate: Date | null;
  tags: string[] | null;
  iterationName: string | null;
  ownerName: string | null;
};

export type StoryMysqlRow = {
  rally_object_id: number;
  name: string;
  _type: string;
  rally_formatted_id: string;
  created_at: Date;
  updated_at: Date;
  UnifiedParent: number | null;
  project: number | null;
  last_update_date: Date | null;
  tags: string | null;
  Iteration: string | null;
  Owner: string | null;
};
