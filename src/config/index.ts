import dotenv from "dotenv";
dotenv.config();

export const RALLY_API_KEY = process.env.RALLY_API_KEY!;
export const API_VERSION = "2.0";
export const PROJECT_NAME = process.env.RALLY_PROJECT_NAME || "Kelp Desk";
export const DB_PORT = Number(process.env.DB_PORT || 3306);
export const DB_HOST = process.env.DB_HOST || "localhost";
export const DB_DATABASE = process.env.DB_DATABASE || "rally";

export const DB_CONFIG = {
  server: process.env.DB_SERVER || DB_HOST,
  database: DB_DATABASE,
  user: process.env.DB_USER!,
  password: process.env.DB_PASSWORD!,
  host: DB_HOST,
  port: DB_PORT,
  options: {
    trustServerCertificate: true,
  },
};
