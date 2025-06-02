// Uses mySQL database instead of MS SQL Server
import mysql from "mysql2/promise";
import { DB_CONFIG } from "../config";

export const dbPool: Promise<mysql.Connection> = (async () => {
  try {
    const connection = await mysql.createConnection({
      host: DB_CONFIG.host,
      user: DB_CONFIG.user,
      password: DB_CONFIG.password,
      database: DB_CONFIG.database,
    });
    console.log("Connected to MySQL Server");
    return connection;
  } catch (err) {
    console.error("Database Connection Failed!", err);
    process.exit(1);
  }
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
