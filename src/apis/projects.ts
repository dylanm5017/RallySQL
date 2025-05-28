import rallyClient from "../clients/rallyClient";

// Define types or interfaces for better type safety
export interface Project {
  Name: string;
  ObjectID: string;
}

// Fetch a list of projects, limited to 10
export const fetchProjects = async (): Promise<Project[]> => {
  const result = await rallyClient.query({
    type: "project",
    fetch: ["Name", "ObjectID"],
    limit: 10,
  });

  return result.Results.map((item: any) => ({
    Name: item.Name,
    ObjectID: item._ref,
  }));
};
