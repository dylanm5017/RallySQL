import rallyClient from "../clients/rallyClient";

// Define types for just the fields you need
export interface Story {
  Name: string;
  ObjectID: number;
  _type: string;
  FormattedID: string;
  CreatedAt?: Date;
  UpdatedAt?: Date;
}

// Fetch the first 10 stories, no filters
export const fetchStories = async (): Promise<Story[]> => {
  const { Results } = await rallyClient.query({
    type: "hierarchicalrequirement",
    fetch: ["Name", "ObjectID", "_type", "FormattedID"],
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
        FormattedID: item.FormattedID,
      } as Story)
  );
};

// Multi Story Select
export const fetchAllStories = async (): Promise<Story[]> => {
  const pageSize = 200; // how many per request (max around 200 for Rally)
  let start = 1; // Rally is 1-based by default
  let allStories: Story[] = [];
  let totalResultCount = Infinity;

  while (allStories.length < totalResultCount) {
    const response = await rallyClient.query({
      type: "hierarchicalrequirement",
      fetch: ["Name", "ObjectID", "_type", "FormattedID"],
      start,
      limit: pageSize,
    });

    const { Results, TotalResultCount } = response;
    totalResultCount = TotalResultCount; // set once on first page

    // map each raw item into our Story type
    const pageStories = Results.map((item: any) => ({
      Name: item._refObjectName,
      ObjectID: item.ObjectID,
      _type: item._type,
      FormattedID: item.FormattedID,
    }));

    allStories = allStories.concat(pageStories);
    start += Results.length; // next offset = where this page left off

    // if for some reason we got back fewer than we asked, we’re done early
    if (Results.length < pageSize) break;
  }

  return allStories;
};
