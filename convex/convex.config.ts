import { defineApp } from "convex/server";
import { v } from "convex/values";
import aggregate from "@convex-dev/aggregate/convex.config.js";
import rateLimiter from "@convex-dev/rate-limiter/convex.config.js";
import staticHosting from "@convex-dev/static-hosting/convex.config";
import workpool from "@convex-dev/workpool/convex.config.js";

// Every key is optional: the core test runs on Convex alone.
const app = defineApp({
  httpPrefix: "/api",
  env: {
    FIRECRAWL_API_KEY: v.optional(v.string()),
    ASSEMBLYAI_API_KEY: v.optional(v.string()),
    HEDRA_API_KEY: v.optional(v.string()),
  },
});

app.use(staticHosting, { httpPrefix: "/" });
app.use(rateLimiter);
app.use(aggregate); // looks finished per resume and site-wide
app.use(workpool, { name: "postingPool" }); // Firecrawl free plan: two scrapes at a time

export default app;
