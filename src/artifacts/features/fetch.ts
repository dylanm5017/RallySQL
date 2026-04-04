import rallyClient from "../../clients/rallyClient";
import { fetchWithRetry } from "../../apis/fetchUtils";
import type { RallyFeatureRaw } from "./types";

const FEATURE_FETCH_FIELDS = [
  "ObjectID",
  "Name",
  "Description",
  "FormattedID",
  "Workspace",
  "Project",
  "CreatedBy",
  "Owner",
  "PlannedStartDate",
  "PlannedEndDate",
  "c_QuickbooksCustomerNameID",
  "c_QuickbooksServices",
  "c_SOWExpiration",
  "State",
  "Parent",
  "LastUpdateDate",
  "_type",
  "Tags",
] as const;

const FEATURE_PAGE_SIZE = 200;

async function queryFeatures(query?: string): Promise<RallyFeatureRaw[]> {
  let start = 1;
  let totalResultCount = Infinity;
  let allFeatures: RallyFeatureRaw[] = [];

  while (allFeatures.length < totalResultCount) {
    const { Results, TotalResultCount } = await rallyClient.query({
      type: "PortfolioItem/Feature",
      fetch: [...FEATURE_FETCH_FIELDS],
      pagesize: FEATURE_PAGE_SIZE,
      limit: Infinity,
      start,
      query,
      workspaceScopeDown: true,
    });

    totalResultCount = TotalResultCount;
    if (Results.length === 0) {
      break;
    }

    allFeatures = allFeatures.concat(Results as RallyFeatureRaw[]);
    start += Results.length;
  }

  return allFeatures;
}

export async function fetchAllFeaturesRaw(): Promise<RallyFeatureRaw[]> {
  return fetchWithRetry(() => queryFeatures());
}

export async function fetchFeaturesSinceLastSyncRaw(
  lastSyncDate: Date
): Promise<RallyFeatureRaw[]> {
  const query = `(LastUpdateDate > "${lastSyncDate.toISOString()}")`;
  return fetchWithRetry(() => queryFeatures(query));
}
