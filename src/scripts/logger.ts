// logger.js
const { createLogger, format, transports } = require("winston");
const path = require("path");
const fs = require("fs");

// Ensure the “logs” folder exists
const logDir = path.join(__dirname, "../logs");
if (!fs.existsSync(logDir)) {
  fs.mkdirSync(logDir);
}
const logLevel = process.env.LOG_LEVEL || "info";
const logger = createLogger({
  level: logLevel,
  format: format.combine(
    format.timestamp({ format: "YYYY-MM-DD HH:mm:ss" }),
    format.printf(
      ({
        timestamp,
        level,
        message,
        ...meta
      }: {
        timestamp?: string;
        level: string;
        message: string;
        [key: string]: any;
      }) => {
        const metaString = Object.keys(meta).length ? JSON.stringify(meta) : "";
        return `${timestamp} [${level.toUpperCase()}] ${message} ${metaString}`;
      }
    )
  ),
  transports: [
    // 1) debug.log will receive everything at "debug" level or higher:
    new transports.File({
      filename: path.join(logDir, "debug.log"),
      level: "debug",
      options: {
        flags: "w",
      },
    }),
    // 2) error.log will receive only "error" messages:
    new transports.File({
      filename: path.join(logDir, "error.log"),
      level: "error",
      options: {
        flags: "w",
      },
    }),
    // 3) (Optional) still log debug+ to console when not in production:
    new transports.Console({
      level: process.env.NODE_ENV === "production" ? "info" : "debug",
    }),
  ],
  exitOnError: false,
});

export default logger;
