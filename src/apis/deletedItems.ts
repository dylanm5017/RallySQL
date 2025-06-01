import rallyClient from "../clients/rallyClient";

export interface DeletedItem {
  ObjectID: number;
  Type: string;
  DeletionDate: Date;
  ItemOID: number;
}

export const fetchDeletedItems = async (
  lastSyncDate: Date,
  type: string
): Promise<DeletedItem[]> => {
  if (!type) {
    console.log("Must specify a type to filter deleted items.");
    return [];
  }

  const fetchFields = ["ObjectID", "Type", "DeletionDate", "ItemOID"];
  const query = `(DeletionDate > "${lastSyncDate.toISOString()}")`;

  const result = await rallyClient.query({
    type: "recyclebinentry",
    fetch: fetchFields,
    limit: Infinity,
    query,
  });

  if (!result?.Results?.length) {
    console.log("No deleted items found.");
    return [];
  }

  const deletedItems: DeletedItem[] = result.Results.map((item: any) => ({
    ObjectID: item.ObjectID,
    Type: item.Type?._refObjectName ?? "Unknown",
    DeletionDate: new Date(item.DeletionDate),
    ItemOID: item.ItemOID,
  }));

  const filteredItems = deletedItems.filter((item) => item.Type === type);
  return filteredItems;
};

// Example usage (remove or comment out in production)
//fetchDeletedItems(new Date("2025-05-31"), "Task");
