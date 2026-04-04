import rallyClient from "../../clients/rallyClient";
import { fetchWithRetry } from "../../apis/fetchUtils";
import type { RallyProjectRaw } from "./types";

const PROJECT_FETCH_FIELDS = ["ObjectID", "Name"] as const;

async function queryProjects(): Promise<RallyProjectRaw[]> {
  const result = await rallyClient.query({
    type: "project",
    fetch: [...PROJECT_FETCH_FIELDS],
    limit: 10,
  });

  return result.Results as RallyProjectRaw[];
}

export async function fetchAllProjectsRaw(): Promise<RallyProjectRaw[]> {
  return fetchWithRetry(() => queryProjects());
}
