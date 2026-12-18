import { createApp } from "./app.js";
import { loadEnv } from "./config/env.js";

const env = loadEnv();
const app = createApp(env);

app.listen(env.API_PORT, () => {
  // Log nothing derived from the environment (REQ-GLB-SEC-010).
  console.log("api started");
});
