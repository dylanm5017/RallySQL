import rallyClient from "../../clients/rallyClient";
import { fetchWithRetry } from "../../apis/fetchUtils";
import type { RallyInitiativeRaw } from "./types";

const INITIATIVE_FETCH_FIELDS = [
  "ObjectID",
  "Name",
  "FormattedID",
  "CreationDate",
  "Project",
  "CreatedBy",
  "Owner",
  "c_FixedBidRate",
  "c_HourlyRate",
  "c_QuickbooksCustomerNameID",
  "c_QuickbooksServices",
  "Parent",
  "c_VoluntarySpend",
  "State",
  "Tags",
  "LastUpdateDate",
  "_type",
] as const;

const INITIATIVE_PAGE_SIZE = 200;

async function queryInitiatives(query?: string): Promise<RallyInitiativeRaw[]> {
  let start = 1;
  let totalResultCount = Infinity;
  let allInitiatives: RallyInitiativeRaw[] = [];

  while (allInitiatives.length < totalResultCount) {
    const { Results, TotalResultCount } = await rallyClient.query({
      type: "PortfolioItem/Initiative",
      fetch: [...INITIATIVE_FETCH_FIELDS],
      pagesize: INITIATIVE_PAGE_SIZE,
      limit: Infinity,
      start,
      query,
      workspaceScopeDown: true,
      workspaceScopeUp: query ? true : undefined,
    });

    totalResultCount = TotalResultCount;
    if (Results.length === 0) {
      break;
    }

    allInitiatives = allInitiatives.concat(Results as RallyInitiativeRaw[]);
    start += Results.length;
  }

  return allInitiatives;
}

export async function fetchAllInitiativesRaw(): Promise<RallyInitiativeRaw[]> {
  return fetchWithRetry(() => queryInitiatives());
}

export async function fetchInitiativesSinceLastSyncRaw(
  lastSyncDate: Date
): Promise<RallyInitiativeRaw[]> {
  const query = `(LastUpdateDate > "${lastSyncDate.toISOString()}")`;
  return fetchWithRetry(() => queryInitiatives(query));
}
