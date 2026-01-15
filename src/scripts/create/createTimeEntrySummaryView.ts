import logger from "../logger";
import type { Connection } from "mysql2/promise";

export async function ensureTimeEntrySummaryView(
  connection: Connection
): Promise<void> {
  if (!connection) {
    throw new Error("Database connection is not established");
  }

  const viewSql = `
    CREATE OR REPLACE VIEW \`rally\`.\`TimeEntrySummary\` AS
    SELECT
      tei.rally_object_id AS time_entry_item_oid,
      tev.rally_object_id AS time_entry_value_oid,
      tei.User AS user_name,
      tei.Task AS task_oid,
      tei.WorkProduct AS work_product_oid,
      tei.Project AS project_oid,
      tei.WeekStartDate AS week_start_date,
      tev.DateVal AS entry_date,
      tev.Hours AS hours
    FROM \`rally\`.\`TimeEntryItems\` tei
    JOIN \`rally\`.\`TimeEntryValues\` tev
      ON tev.TimeEntryItem = tei.rally_object_id;
  `;

  try {
    logger.info("Ensuring rally.TimeEntrySummary view exists");
    await connection.query(viewSql);
    logger.info("rally.TimeEntrySummary view is ready");
  } catch (err) {
    logger.error("Error creating TimeEntrySummary view:", {
      error: err instanceof Error ? err.stack : err,
    });
    throw err;
  }
}
