export type RallyWorkspaceRaw = {
  Name?: string;
  ObjectID: number;
};

export type MappedWorkspace = {
  rallyObjectId: number;
  name: string;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type WorkspaceMysqlRow = {
  rally_object_id: number;
  name: string;
  created_at: Date;
  updated_at: Date;
};
