export type RallyInitiativeRef = {
  ObjectID?: number;
  _refObjectName?: string;
};

export type RallyInitiativeTag = {
  Name: string;
};

export type RallyInitiativeTagCollection = {
  _tagsNameArray?: RallyInitiativeTag[];
};

export type RallyInitiativeRaw = {
  Name?: string;
  ObjectID: number;
  CreationDate?: string | Date | null;
  CreatedBy?: RallyInitiativeRef | null;
  Parent?: RallyInitiativeRef | null;
  State?: RallyInitiativeRef | null;
  FormattedID?: string | null;
  Owner?: RallyInitiativeRef | null;
  c_HourlyRate?: number | null;
  Project?: RallyInitiativeRef | null;
  c_VoluntarySpend?: boolean | null;
  c_FixedBidRate?: number | null;
  Tags?: RallyInitiativeTagCollection | null;
  c_QuickbooksCustomerNameID?: string | null;
  c_QuickbooksServices?: string | null;
  LastUpdateDate?: string | Date | null;
  _type?: string;
};

export type MappedInitiative = {
  rallyObjectId: number;
  name: string;
  formattedId: string | null;
  creationDate: Date | null;
  projectObjectId: number | null;
  createdByName: string | null;
  ownerName: string | null;
  fixedBidRate: number | null;
  hourlyRate: number | null;
  quickbooksCustomerNameId: string | null;
  quickbooksServices: string | null;
  parentObjectId: number | null;
  createdAt: Date | null;
  updatedAt: Date | null;
  voluntarySpend: boolean | null;
  stateName: string | null;
  tags: string[] | null;
  lastUpdateDate: Date | null;
  type: string;
};

export type InitiativeMysqlRow = {
  rally_object_id: number;
  name: string;
  rally_formatted_id: string;
  creation_date: Date | null;
  project: number | null;
  created_by: string | null;
  owner: string | null;
  c_FixedBidRate: number | null;
  c_HourlyRate: number | null;
  c_QuickbooksCustomerNameID: string | null;
  c_QuickbooksServices: string | null;
  parent: number | null;
  created_at: Date;
  updated_at: Date;
  c_VoluntarySpend: boolean | null;
  state: string | null;
  tags: string | null;
  last_update_date: Date | null;
  _type: string;
};
