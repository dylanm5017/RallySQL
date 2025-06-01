import rallyClient from "../clients/rallyClient";

export const fetchTest = async (limit = Infinity) => {
  // You can still fetch “Type” if you want to inspect the user‐friendly name,
  // but filter on _ObjectType to keep WSAPI happy:
  const fetchFields = ["ObjectID", "Type", "DeletionDate", "ItemOID"];

  // NOTE: use _ObjectType here
  const query =
    '(DeletionDate > "2025-05-31T00:00:00Z") AND (_ObjectType = "Task")';

  console.log("Fetching...");
  const result = await rallyClient.query({
    type: "recyclebinentry",
    fetch: fetchFields,
    limit,
    query,
  });

  if (!result || !result.Results || result.Results.length === 0) {
    console.log("No results found.");
    return;
  }

  console.log("Fetched results:", result.Results.length);
  result.Results.forEach((item: any) => {
    // item.Type._refObjectName should be “Task”
    item.Type = item.Type?._refObjectName || "Unknown";
    console.log(
      `ObjectID: ${item.ObjectID}, Type: ${item.Type}, ItemOID: ${item.ItemOID}`
    );
  });
};

async function main() {
  try {
    await fetchTest();
    console.log("Fetched successfully.");
  } catch (error) {
    console.error("Error fetching:", error);
  }
}

main();
