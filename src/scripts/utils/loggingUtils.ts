// src/utils/withErrorLogging.ts
import logger from "../logger";

export async function withErrorLogging<T>(
  fn: () => Promise<T>,
  context: string,
  extra?: Record<string, any>
): Promise<T | null> {
  try {
    return await fn();
  } catch (error) {
    logger.error(`Error in ${context}:`, {
      error: error instanceof Error ? error.stack : error,
      ...extra,
    });
    return null;
  }
}
