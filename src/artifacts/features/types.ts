export type RallyFeatureRef = {
  ObjectID?: number;
  _refObjectName?: string;
};

export type RallyFeatureTag = {
  Name: string;
};

export type RallyFeatureTagCollection = {
  _tagsNameArray?: RallyFeatureTag[];
};

export type RallyFeatureRaw = {
  Name?: string;
  ObjectID: number;
  Workspace?: RallyFeatureRef | null;
  Project?: RallyFeatureRef | null;
  CreatedBy?: RallyFeatureRef | null;
  Description?: string | null;
  FormattedID?: string | null;
  Owner?: RallyFeatureRef | null;
  PlannedStartDate?: string | Date | null;
  PlannedEndDate?: string | Date | null;
  c_QuickbooksCustomerNameID?: string | null;
  c_QuickbooksServices?: string | null;
  c_SOWExpiration?: string | Date | null;
  State?: RallyFeatureRef | null;
  Parent?: RallyFeatureRef | null;
  LastUpdateDate?: string | Date | null;
  _type?: string;
  Tags?: RallyFeatureTagCollection | null;
};

export type MappedFeature = {
  rallyObjectId: number;
  name: string;
  description: string | null;
  formattedId: string | null;
  workspaceObjectId: number | null;
  projectObjectId: number | null;
  createdByName: string | null;
  ownerName: string | null;
  plannedStartDate: Date | null;
  plannedEndDate: Date | null;
  quickbooksCustomerNameId: string | null;
  quickbooksServices: string | null;
  sowExpiration: Date | null;
  stateName: string | null;
  parentObjectId: number | null;
  createdAt: Date | null;
  updatedAt: Date | null;
  lastUpdateDate: Date | null;
  type: string;
  tags: string[] | null;
};

export type FeatureMysqlRow = {
  rally_object_id: number;
  name: string;
  description: string | null;
  rally_formatted_id: string;
  workspace: number | null;
  project: number | null;
  created_by: string | null;
  owner: string | null;
  planned_start_date: Date | null;
  planned_end_date: Date | null;
  quickbooks_customer_name_id: string | null;
  quickbooks_services: string | null;
  sow_expiration: Date | null;
  state: string | null;
  created_at: Date;
  updated_at: Date;
  parent: number | null;
  last_update_date: Date | null;
  _type: string;
  tags: string | null;
};
