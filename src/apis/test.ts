import rallyClient from "../clients/rallyClient";

export const fetchTest = async (limit = Infinity) => {
  // Filter
  const fetchFields = ["Name", "ObjectID", "LastUpdateDate"];

  const query = '(LastUpdateDate > "2025-05-21T00:00:00Z")';

  console.log("Fetching...");
  const result = await rallyClient.query({
    type: "Task",
    fetch: fetchFields,
    limit,
    query,
  });

  if (!result || !result.Results || result.Results.length === 0) {
    console.log("No results found.");
    return;
  }

  console.log("Fetched results:", result.Results.length);

  // log raw results
  //console.log("Raw results:", JSON.stringify(result.Results, null, 2));

  // Extract LastUpdateDate from the first result
  const LastUpdateDate = result.Results.map((item: any) => {
    return {
      Name: item.Name,
      ObjectID: item.ObjectID,
      LastUpdateDate: item.LastUpdateDate
        ? new Date(item.LastUpdateDate)
        : undefined,
    };
  });

  //console.log("results", LastUpdateDate);
};

async function main() {
  try {
    await fetchTest();
    console.log("Fetched  successfully.");
  } catch (error) {
    console.error("Error fetching :", error);
  }
}

main();
