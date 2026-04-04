import rallyClient from "../../clients/rallyClient";
import { fetchWithRetry } from "../../apis/fetchUtils";
import type { RallyWorkspaceRaw } from "./types";

const WORKSPACE_FETCH_FIELDS = ["ObjectID", "Name"] as const;

async function queryWorkspaces(): Promise<RallyWorkspaceRaw[]> {
  const result = await rallyClient.query({
    type: "workspace",
    fetch: [...WORKSPACE_FETCH_FIELDS],
    limit: 10,
  });

  return result.Results as RallyWorkspaceRaw[];
}

export async function fetchAllWorkspacesRaw(): Promise<RallyWorkspaceRaw[]> {
  return fetchWithRetry(() => queryWorkspaces());
}
