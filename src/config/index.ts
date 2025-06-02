import dotenv from "dotenv";
dotenv.config();

export const RALLY_API_KEY = process.env.RALLY_API_KEY!;
export const API_VERSION = "2.0";
export const PROJECT_NAME = process.env.RALLY_PROJECT_NAME || "Kelp Desk";

export const DB_CONFIG = {
  server: process.env.DB_SERVER!,
  database: process.env.DB_DATABASE!,
  user: process.env.DB_USER!,
  password: process.env.DB_PASSWORD!,
  host: process.env.DB_HOST!,
  options: {
    trustServerCertificate: true,
  },
};
