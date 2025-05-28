import rally from "rally";
import dotenv from "dotenv";
import { RALLY_API_KEY } from "../config";
dotenv.config();

const rallyClient = rally({
  apiKey: RALLY_API_KEY,
  requestOptions: {
    headers: {
      "X-RallyIntegrationName": "Planning Software",
      "X-RallyIntegrationVersion": "1.0",
    },
  },
});

export default rallyClient;
