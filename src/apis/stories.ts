import rallyClient from "../clients/rallyClient";

// Define types for just the fields you need
export interface Story {
  Name: string;
  ObjectID: number;
  _type: string;
}

// Fetch the first 10 stories, no filters
export const fetchStories = async (): Promise<Story[]> => {
  const { Results } = await rallyClient.query({
    type: "hierarchicalrequirement",
    fetch: ["Name", "ObjectID", "_type"],
    limit: 1,
  });

  // Log the raw results for debugging
  // console.log("Raw Results:", Results);

  return Results.map(
    (item: any) =>
      ({
        Name: item._refObjectName,
        ObjectID: item.ObjectID,
        _type: item._type,
      } as Story)
  );
};
