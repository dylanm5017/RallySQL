import logger from "../logger";
import sql from "mssql";

export type ColumnMeta<T> = {
  name: string;
  type: any;
  options?: sql.IColumnOptions;
  getValue: (item: T, now: Date) => any;
};

/**
 * Fetch the real schema of [schema].[table] from INFORMATION_SCHEMA.
 */
async function fetchTableSchema(pool: sql.ConnectionPool, table: string) {
  const [schema, name] = table.split(".");
  logger.debug(`Fetching schema for table [${schema}].[${name}]`);
  const result = await pool
    .request()
    .input("schema", sql.NVarChar, schema)
    .input("table", sql.NVarChar, name).query(`
      SELECT 
        column_name, 
        data_type, 
        character_maximum_length, 
        is_nullable
      FROM INFORMATION_SCHEMA.COLUMNS
      WHERE table_schema = @schema AND table_name = @table
      ORDER BY ordinal_position
    `);
  return result.recordset as Array<{
    column_name: string;
    data_type: string;
    character_maximum_length: number | null;
    is_nullable: "YES" | "NO";
  }>;
}

/**
 * Compare your ColumnMeta[] to the real table schema,
 * and return an array of human-readable mismatches.
 */
function diffSchemas<T>(
  tvpCols: ColumnMeta<T>[],
  tableCols: Array<{
    column_name: string;
    data_type: string;
    character_maximum_length: number | null;
    is_nullable: "YES" | "NO";
  }>
) {
  const diffs: string[] = [];
  const tableMap = new Map(
    tableCols.map((c) => [c.column_name.toLowerCase(), c])
  );

  for (const col of tvpCols) {
    const tn = col.name.toLowerCase();
    const tbl = tableMap.get(tn);
    if (!tbl) {
      diffs.push(`• Column “${col.name}” exists in TVP but not in table.`);
      continue;
    }

    // type check (simple)
    const expectedType = tbl.data_type.toUpperCase();
    const actualType =
      col.type.name?.toUpperCase() ?? String(col.type).toUpperCase();
    if (!actualType.includes(expectedType)) {
      diffs.push(
        `• Column “${col.name}”: TVP type is ${actualType}, but table is ${expectedType}.`
      );
    }

    // nullability
    const tvpNullable = !!col.options?.nullable;
    const tblNullable = tbl.is_nullable === "YES";
    if (tvpNullable !== tblNullable) {
      diffs.push(
        `• Column “${col.name}”: TVP nullable=${tvpNullable}, table nullable=${tblNullable}.`
      );
    }

    // length (for nvarchar)
    if (
      tbl.character_maximum_length !== null &&
      typeof col.options?.length === "number"
    ) {
      const tvpLen = col.options.length;
      const tblLen = tbl.character_maximum_length;
      if (tvpLen > tblLen) {
        diffs.push(
          `• Column “${col.name}”: TVP length=${tvpLen}, but table max length=${tblLen}.`
        );
      }
    }
  }

  // also check for columns in table that TVP omits
  for (const tbl of tableCols) {
    if (
      !tvpCols.find(
        (c) => c.name.toLowerCase() === tbl.column_name.toLowerCase()
      )
    ) {
      diffs.push(
        `• Column “${tbl.column_name}” exists in table but not in TVP.`
      );
    }
  }

  return diffs;
}

/**
 * Generic bulk insert with schema-vs-data diagnostics.
 */
export async function genericBulkInsert<T>(
  pool: sql.ConnectionPool,
  table: string,
  items: T[],
  colsMeta: ColumnMeta<T>[]
): Promise<void> {
  logger.info(
    `Preparing bulk insert into [${table}]. Item count: ${items.length}`
  );
  // 1) Build the TVP
  const tvp = new sql.Table(table);
  for (const col of colsMeta) {
    tvp.columns.add(col.name, col.type, col.options);
  }
  logger.debug(
    `[${table}] TVP columns: ${colsMeta.map((c) => c.name).join(", ")}`
  );

  const now = new Date();
  for (const item of items) {
    const row = colsMeta.map((c) => c.getValue(item, now));
    tvp.rows.add(...row);
  }

  // 2) Pre-fetch real table schema
  let tableSchema;
  try {
    tableSchema = await fetchTableSchema(pool, table);
    logger.debug(`[${table}] Fetched table schema from DB.`);
  } catch (err) {
    logger.error(`Could not read schema of [${table}]:`, {
      error: err instanceof Error ? err.stack : err,
    });
  }

  // 3) Attempt bulk insert
  try {
    await pool.request().bulk(tvp);
    logger.info(`Bulk‐loaded ${items.length} records into [${table}]`);
  } catch (bulkErr) {
    logger.error(`Bulk insert into [${table}] failed:`, {
      error: bulkErr instanceof Error ? bulkErr.stack : bulkErr,
    });

    // 4) Log your TVP schema
    logger.info(`[${table}] TVP definition:`);
    for (const c of tvp.columns) {
      logger.info(
        ` - ${c.name} : ${c.type.toString()} (nullable=${!!c.nullable}${
          "length" in c ? `, length=${(c as any).length}` : ""
        })`
      );
    }

    // 5) Log the real table schema & diffs
    if (tableSchema) {
      logger.info(`[${table}] Real table schema:`);
      tableSchema.forEach((col) =>
        logger.info(
          ` - ${col.column_name} | ${col.data_type}${
            col.character_maximum_length
              ? `(${col.character_maximum_length})`
              : ""
          } | nullable=${col.is_nullable}`
        )
      );

      const diffs = diffSchemas(colsMeta, tableSchema);
      if (diffs.length) {
        logger.error(`[${table}] Schema mismatches:`);
        diffs.forEach((d) => logger.error(d));
      } else {
        logger.info(`[${table}] No schema mismatches detected.`);
      }
    }

    // 6) Show a few sample rows so you can eyeball data issues
    logger.info(`[${table}] 🔍 Sample TVP rows:`);
    tvp.rows
      .slice(0, 5)
      .forEach((r, i) => logger.info(`Row ${i}: ${JSON.stringify(r)}`));

    throw bulkErr;
  }
}
