import rallyClient from "../clients/rallyClient";
import logger from "../scripts/logger";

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
    logger.info("No type specified, skipping deleted items fetch.");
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
    logger.info(
      `No deleted items found after ${lastSyncDate.toISOString()} for type "${type}".`
    );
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
