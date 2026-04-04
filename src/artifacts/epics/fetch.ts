import rallyClient from "../../clients/rallyClient";
import { fetchWithRetry } from "../../apis/fetchUtils";
import type { RallyEpicRaw } from "./types";

const EPIC_FETCH_FIELDS = [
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
  "c_ClientPreSubContractRate",
  "c_FixedBidRate",
  "c_HourlyRate",
  "c_MSA",
  "c_NDA",
  "c_QuickbooksCustomerNameID",
  "c_QuickbooksServices",
  "c_SOWExpiration",
  "c_TargetBillHours",
  "Parent",
  "LastUpdateDate",
  "_type",
  "Tags",
] as const;

const EPIC_PAGE_SIZE = 200;

async function queryEpics(query?: string): Promise<RallyEpicRaw[]> {
  let start = 1;
  let totalResultCount = Infinity;
  let allEpics: RallyEpicRaw[] = [];

  while (allEpics.length < totalResultCount) {
    const { Results, TotalResultCount } = await rallyClient.query({
      type: "PortfolioItem/Epic",
      fetch: [...EPIC_FETCH_FIELDS],
      pagesize: EPIC_PAGE_SIZE,
      limit: 100000,
      start,
      query,
      workspaceScopeDown: true,
    });

    totalResultCount = TotalResultCount;
    if (Results.length === 0) {
      break;
    }

    allEpics = allEpics.concat(Results as RallyEpicRaw[]);
    start += Results.length;
  }

  return allEpics;
}

export async function fetchAllEpicsRaw(): Promise<RallyEpicRaw[]> {
  return fetchWithRetry(() => queryEpics());
}

export async function fetchEpicsSinceLastSyncRaw(
  lastSyncDate: Date
): Promise<RallyEpicRaw[]> {
  const query = `(LastUpdateDate > "${lastSyncDate.toISOString()}")`;
  return fetchWithRetry(() => queryEpics(query));
}
