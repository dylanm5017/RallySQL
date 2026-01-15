import rallyClient from "../clients/rallyClient";
import { ColumnDef } from "../schema/COLUMN_TYPE";
import { USER_COLUMNS } from "../schema/USER_COLUMNS";
import logger from "../scripts/logger";

export interface User {
  ObjectID: number;
  UserName?: string;
  EmailAddress?: string;
  DisplayName?: string;
  FirstName?: string;
  LastName?: string;
  Role?: string;
  Department?: string;
  Disabled?: boolean;
  LastLoginDate?: Date;
  CreationDate?: Date;
  LastUpdateDate?: Date;
  _type?: string;
}

function hasRallyField(
  col: ColumnDef<User>
): col is ColumnDef<User> & { rallyField: keyof User } {
  return typeof col.rallyField === "string";
}

const rallyCols = USER_COLUMNS.filter(hasRallyField);
const fetchFields = rallyCols.map((c) => c.rallyField);

export const fetchAllUsers = async (): Promise<User[]> => {
  const pageSize = 200;
  let start = 1;
  let allUsers: User[] = [];
  let totalResultCount = Infinity;

  while (allUsers.length < totalResultCount) {
    const { Results, TotalResultCount } = await rallyClient.query({
      type: "User",
      fetch: fetchFields,
      pagesize: pageSize,
      limit: Infinity,
      start,
      workspaceScopeDown: true,
    });

    totalResultCount = TotalResultCount;

    if (Results.length === 0) break;

    const pageUsers = transformResultsToUsers(Results);
    allUsers = allUsers.concat(pageUsers);
    start += Results.length;
  }

  return allUsers;
};

export const fetchUsersSinceLastSync = async (
  lastSyncDate: Date | null = null
): Promise<User[]> => {
  const query = lastSyncDate
    ? `(LastUpdateDate > "${lastSyncDate.toISOString()}")`
    : undefined;

  if (!query) {
    logger.info("No last sync date provided, returning empty users list.");
    return [];
  }

  const pageSize = 200;
  let start = 1;
  let usersToUpdate: User[] = [];
  let totalResultCount = Infinity;

  while (usersToUpdate.length < totalResultCount) {
    const { Results, TotalResultCount } = await rallyClient.query({
      type: "User",
      fetch: fetchFields,
      pagesize: pageSize,
      limit: Infinity,
      start,
      query,
      workspaceScopeDown: true,
    });

    totalResultCount = TotalResultCount;

    if (Results.length === 0) break;

    const pageUsers = transformResultsToUsers(Results);
    usersToUpdate = usersToUpdate.concat(pageUsers);
    start += Results.length;
  }

  return usersToUpdate;
};

function transformResultsToUsers(Results: any): User[] {
  return Results.filter((item: any) => item && item.ObjectID).map(
    (item: any) => ({
      ObjectID: item.ObjectID,
      UserName: item.UserName,
      EmailAddress: item.EmailAddress,
      DisplayName: item.DisplayName,
      FirstName: item.FirstName,
      LastName: item.LastName,
      Role: item.Role,
      Department: item.Department,
      Disabled: item.Disabled ?? undefined,
      LastLoginDate: item.LastLoginDate
        ? new Date(item.LastLoginDate)
        : undefined,
      CreationDate: item.CreationDate ? new Date(item.CreationDate) : undefined,
      LastUpdateDate: item.LastUpdateDate
        ? new Date(item.LastUpdateDate)
        : undefined,
      _type: "User",
    })
  );
}
