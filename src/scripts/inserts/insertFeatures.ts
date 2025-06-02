import logger from "../logger";
import { fetchAllFeatures, Feature } from "../../apis/features";
import { FEATURE_COLUMNS } from "../../schema/FEATURE_COLUMNS";
import { dbPool } from "../../clients/dbClient";
import { runPipeline } from "../utils/insertScriptRunner";
import { ensureTableExists } from "../utils/ensureTableExists";
import { chunkArray } from "../utils/chunkArray";
import { fetchWithRetry } from "../../apis/fetchUtils";

// Retrieve the Features from Rally
export async function getFeaturesFromRally(): Promise<Feature[]> {
  logger.info("Fetching Features from Rally…");
  try {
    const features = await fetchWithRetry(() => fetchAllFeatures());
    logger.info(`Fetched ${features.length} Features from Rally.`);
    return features;
  } catch (error) {
    logger.error("Error fetching Features from Rally:", {
      error: error instanceof Error ? error.stack : error,
    });
    return [];
  }
}

// CHUNK SIZE: tweak as appropriate (1000 is good for MySQL in most cases)
const CHUNK_SIZE = 1000;

export async function bulkInsertFeatures(features: Feature[]): Promise<void> {
  logger.info(
    `Starting bulk insert of ${features.length} Features into rally.Features`
  );

  const connection = await dbPool;

  // Ensure the Features table exists
  try {
    logger.debug("Ensuring rally.Features and staging table exist");
    await ensureTableExists(connection, "rally", "Features", FEATURE_COLUMNS);
    logger.info("rally.Features is ready");
  } catch (err) {
    logger.error("Error ensuring table exists for Features:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }

  const now = new Date();
  const columns = FEATURE_COLUMNS.map((col) => col.name);
  const placeholders = "(" + columns.map(() => "?").join(", ") + ")";

  // Chunk the features
  const featureChunks = chunkArray(features, CHUNK_SIZE);

  let totalInserted = 0;

  for (const chunk of featureChunks) {
    const rows: any[][] = [];
    for (const feature of chunk) {
      const values = FEATURE_COLUMNS.map((col) => col.getValue(feature, now));
      rows.push(values);
    }
    if (rows.length === 0) continue;

    const sql = `
      INSERT INTO \`rally\`.\`Features\` (${columns.join(", ")})
      VALUES ${rows.map(() => placeholders).join(",\n")}
      ON DUPLICATE KEY UPDATE
        ${columns.map((col) => `\`${col}\` = VALUES(\`${col}\`)`).join(", ")}
    `;
    const flatValues = rows.flat();

    try {
      await connection.query(sql, flatValues);
      totalInserted += rows.length;
      logger.info(
        `Inserted chunk of ${rows.length} Features (total so far: ${totalInserted})`
      );
    } catch (bulkErr) {
      logger.error("Bulk insert into rally.Features failed for a chunk:", {
        error: bulkErr instanceof Error ? bulkErr.stack : bulkErr,
      });
      throw bulkErr;
    }
  }

  logger.info(`Bulk‐loaded ${totalInserted} Features into rally.Features`);
}

export async function getAndInsertFeatures(): Promise<void> {
  await runPipeline<Feature>({
    fetchFn: getFeaturesFromRally,
    insertFn: bulkInsertFeatures,
    itemName: "Features",
  });
}
