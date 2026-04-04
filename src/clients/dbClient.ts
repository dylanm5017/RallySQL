// Uses mySQL database instead of MS SQL Server
import mysql from "mysql2/promise";
import { DB_CONFIG } from "../config";

const CONNECT_RETRIES = Number(process.env.DB_CONNECT_RETRIES || 10);
const CONNECT_RETRY_DELAY_MS = Number(
  process.env.DB_CONNECT_RETRY_DELAY_MS || 5000
);

async function delay(ms: number) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

export const dbPool: Promise<mysql.Connection> = (async () => {
  for (let attempt = 1; attempt <= CONNECT_RETRIES; attempt++) {
    try {
      const connection = await mysql.createConnection({
        host: DB_CONFIG.host,
        port: DB_CONFIG.port,
        user: DB_CONFIG.user,
        password: DB_CONFIG.password,
        database: DB_CONFIG.database,
      });
      console.log(
        `Connected to MySQL Server at ${DB_CONFIG.host}:${DB_CONFIG.port}/${DB_CONFIG.database}`
      );
      return connection;
    } catch (err) {
      console.error(
        `Database connection attempt ${attempt}/${CONNECT_RETRIES} failed.`,
        err
      );

      if (attempt === CONNECT_RETRIES) {
        console.error("Database Connection Failed after retries.");
        process.exit(1);
      }

      await delay(CONNECT_RETRY_DELAY_MS);
    }
  }

  throw new Error("Unreachable database connection state");
})();

// Export the connection pool for use in other modules
// example usage: import { dbPool } from './clients/mySqlDBClient';
export const getDbConnection = async () => {
  try {
    const connection = await dbPool;
    return connection;
  } catch (error) {
    console.error("Error getting database connection:", error);
    throw error;
  }
};
