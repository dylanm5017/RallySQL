export type RallyProjectRaw = {
  Name?: string;
  ObjectID: number;
};

export type MappedProject = {
  rallyObjectId: number;
  name: string;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type ProjectMysqlRow = {
  rally_object_id: number;
  name: string;
  created_at: Date;
  updated_at: Date;
};
