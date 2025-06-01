import rallyClient from "../clients/rallyClient";
import { ColumnDef } from "../schema/COLUMN_TYPE";
import { STROY_COLUMNS } from "../schema/STORY_COLUMNS";

// Define types for just the fields you need
export interface Story {
  Name: string;
  ObjectID: number;
  _type: string;
  FormattedID: string;
  CreatedAt?: Date;
  UpdatedAt?: Date;
  UnifiedParent?: number;
  Project?: number;
  LastUpdateDate?: Date;
}

function hasRallyField(
  col: ColumnDef<Story>
): col is ColumnDef<Story> & { rallyField: keyof Story } {
  return typeof col.rallyField === "string";
}

const rallyCols = STROY_COLUMNS.filter(hasRallyField);
const fetchFields = rallyCols.map((c) => c.rallyField);

// Multi Story Select
export const fetchAllStories = async (): Promise<Story[]> => {
  const pageSize = 200; // how many per request (max around 200 for Rally)
  let start = 1; // Rally is 1-based by default
  let allStories: Story[] = [];
  let totalResultCount = Infinity;

  while (allStories.length < totalResultCount) {
    const { Results, TotalResultCount } = await rallyClient.query({
      type: "hierarchicalrequirement",
      fetch: fetchFields,
      pagesize: pageSize,
      limit: Infinity,
      start,
      workspaceScopeDown: true,
    });

    totalResultCount = TotalResultCount;
    if (Results.length === 0) break;

    // fix up nested refs // convert Parent to just ObjectID of parent story
    Results.forEach((item: any) => {
      if (item.UnifiedParent) item.UnifiedParent = item.UnifiedParent.ObjectID;
      if (item.Project) item.Project = item.Project.ObjectID;
    });

    // map each raw item into our Story type
    const pageStories: Story[] = Results.map((item: any) => ({
      Name: item._refObjectName,
      ObjectID: item.ObjectID,
      _type: item._type,
      FormattedID: item.FormattedID,
      UnifiedParent: item.UnifiedParent || null,
      Project: item.Project || null,
      LastUpdateDate: item.LastUpdateDate
        ? new Date(item.LastUpdateDate)
        : undefined,
    }));

    allStories = allStories.concat(pageStories);
    start += Results.length; // next offset = where this page left off

    // if for some reason we got back fewer than we asked, we’re done early
    if (Results.length < pageSize) break;
  }

  return allStories;
};
