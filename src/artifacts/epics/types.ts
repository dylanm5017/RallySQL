export type RallyEpicRef = {
  ObjectID?: number;
  _refObjectName?: string;
};

export type RallyEpicTag = {
  Name: string;
};

export type RallyEpicTagCollection = {
  _tagsNameArray?: RallyEpicTag[];
};

export type RallyEpicRaw = {
  Name?: string;
  ObjectID: number;
  Description?: string | null;
  FormattedID?: string | null;
  Workspace?: RallyEpicRef | null;
  Project?: RallyEpicRef | null;
  CreatedBy?: RallyEpicRef | null;
  Owner?: RallyEpicRef | null;
  PlannedStartDate?: string | Date | null;
  PlannedEndDate?: string | Date | null;
  c_ClientPreSubContractRate?: number | null;
  c_FixedBidRate?: number | null;
  c_HourlyRate?: number | null;
  c_MSA?: string | null;
  c_NDA?: string | null;
  c_QuickbooksCustomerNameID?: string | null;
  c_QuickbooksServices?: string | null;
  c_SOWExpiration?: string | Date | null;
  c_TargetBillHours?: number | null;
  Parent?: RallyEpicRef | null;
  LastUpdateDate?: string | Date | null;
  _type?: string;
  Tags?: RallyEpicTagCollection | null;
};

export type MappedEpic = {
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
  clientPreSubContractRate: number | null;
  fixedBidRate: number | null;
  hourlyRate: number | null;
  msa: string | null;
  nda: string | null;
  quickbooksCustomerNameId: string | null;
  quickbooksServices: string | null;
  sowExpiration: Date | null;
  targetBillHours: number | null;
  parentObjectId: number | null;
  createdAt: Date | null;
  updatedAt: Date | null;
  lastUpdateDate: Date | null;
  type: string;
  tags: string[] | null;
};

export type EpicMysqlRow = {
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
  c_ClientPreSubContractRate: number | null;
  c_FixedBidRate: number | null;
  c_HourlyRate: number | null;
  c_MSA: string | null;
  c_NDA: string | null;
  c_QuickbooksCustomerNameID: string | null;
  c_QuickbooksServices: string | null;
  c_SOWExpiration: Date | null;
  c_TargetBillHours: number | null;
  parent: number | null;
  created_at: Date;
  updated_at: Date;
  last_update_date: Date | null;
  _type: string;
  tags: string | null;
};
