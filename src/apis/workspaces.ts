import rallyClient from "../clients/rallyClient";
import { ColumnDef } from "../schema/COLUMN_TYPE";
import { WORKSPACE_COLUMNS } from "../schema/WORKSPACE_COLUMNS";

// Define types or interfaces for better type safety
export interface Workspace {
  Name: string;
  ObjectID: number;
  LastUpdateDate?: Date;
}

function hasRallyField(
  col: ColumnDef<Workspace>
): col is ColumnDef<Workspace> & { rallyField: keyof Workspace } {
  return typeof col.rallyField === "string";
}

const rallyCols = WORKSPACE_COLUMNS.filter(hasRallyField);
const fetchFields = rallyCols.map((c) => c.rallyField);

// Fetch all workspaces, limited to 10
export const fetchWorkspaces = async (limit = 10): Promise<Workspace[]> => {
  const result = await rallyClient.query({
    type: "workspace",
    fetch: fetchFields,
    limit,
  });

  return result.Results.map((item: any) => {
    const ws: Partial<Workspace> = {};

    for (const col of rallyCols) {
      ws[col.rallyField] = item[col.rallyField];
    }

    return ws as Workspace;
  });
};
