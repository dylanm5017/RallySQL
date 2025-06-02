import logger from "../scripts/logger";

export async function fetchWithRetry(fn: any, retries = 3, delay = 1000) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      if (attempt > 1) {
        logger.debug(`Retrying attempt ${attempt} of ${retries}...`);
      }
      return await fn();
    } catch (err) {
      if (attempt === retries) throw err;
      await new Promise((res) => setTimeout(res, delay));
    }
  }
}
