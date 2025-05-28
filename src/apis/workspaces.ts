import rallyClient from "../clients/rallyClient";

// Define types or interfaces for better type safety
export interface Workspace {
  Name: string;
  ObjectID: number;
}

// Fetch all workspaces, limited to 10
export const fetchWorkspaces = async (): Promise<Workspace[]> => {
  const result = await rallyClient.query({
    type: "workspace",
    fetch: ["Name", "ObjectID"],
    limit: 10,
  });

  return result.Results.map((item: Workspace) => ({
    Name: item.Name,
    ObjectID: item.ObjectID,
  }));
};
