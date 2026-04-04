import rallyClient from "../../clients/rallyClient";
import { fetchWithRetry } from "../../apis/fetchUtils";
import type { RallyCompanyRaw } from "./types";

const COMPANY_FETCH_FIELDS = [
  "ObjectID",
  "Name",
  "_type",
  "Description",
  "FormattedID",
  "Workspace",
  "CreatedBy",
  "LastUpdateDate",
  "Owner",
  "Project",
  "State",
  "PlannedStartDate",
  "PlannedEndDate",
  "c_ClientPreSubContractRate",
  "c_FixedBidRate",
  "c_HourlyRate",
  "c_MSA",
  "c_QuickbooksCustomerNameID",
  "c_QuickbooksServices",
  "c_SOWExpiration",
  "c_SprintlyBillTarget",
  "c_TargetBillHours",
  "c_VoluntarySpend",
] as const;

const COMPANY_PAGE_SIZE = 200;

async function queryCompanies(): Promise<RallyCompanyRaw[]> {
  let start = 1;
  let totalResultCount = Infinity;
  let allCompanies: RallyCompanyRaw[] = [];

  while (allCompanies.length < totalResultCount) {
    const { Results, TotalResultCount } = await rallyClient.query({
      type: "PortfolioItem/Company",
      fetch: [...COMPANY_FETCH_FIELDS],
      pagesize: COMPANY_PAGE_SIZE,
      limit: Infinity,
      start,
      workspaceScopeDown: true,
    });

    totalResultCount = TotalResultCount;
    if (Results.length === 0) {
      break;
    }

    allCompanies = allCompanies.concat(Results as RallyCompanyRaw[]);
    start += Results.length;
  }

  return allCompanies;
}

export async function fetchAllCompaniesRaw(): Promise<RallyCompanyRaw[]> {
  return fetchWithRetry(() => queryCompanies());
}
