import rallyClient from "../clients/rallyClient";
import { ColumnDef } from "../schema/COLUMN_TYPE";
import { PROJECT_COLUMNS } from "../schema/PROJECT_COLUMNS";

// Define types or interfaces for better type safety
export interface Project {
  Name: string;
  ObjectID: number;
  CreatedAt?: Date;
  UpdatedAt?: Date;
  LastUpdateDate?: Date;
}

function hasRallyField(
  col: ColumnDef<Project>
): col is ColumnDef<Project> & { rallyField: keyof Project } {
  return typeof col.rallyField === "string";
}

const rallyCols = PROJECT_COLUMNS.filter(hasRallyField);
const fetchFields = rallyCols.map((c) => c.rallyField);

// Fetch a list of projects, limited to 10
export const fetchProjects = async (): Promise<Project[]> => {
  const result = await rallyClient.query({
    type: "project",
    fetch: fetchFields,
    limit: 10,
  });

  return result.Results.map((item: any) => {
    const project: Partial<Project> = {};

    for (const col of rallyCols) {
      project[col.rallyField] = item[col.rallyField];
    }

    return project as Project;
  });
};
