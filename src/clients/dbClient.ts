// src/dbClient.ts
import sql from "mssql";
import { DB_CONFIG } from "../config";

export const dbPool: Promise<sql.ConnectionPool> = (async () => {
  try {
    const pool = await new sql.ConnectionPool(DB_CONFIG).connect();
    console.log("Connected to SQL Server");
    return pool;
  } catch (err) {
    console.error("Database Connection Failed!", err);
    process.exit(1);
  }
})();
