import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

crons.interval("delete expired pages", { hours: 1 }, internal.resumes.purgeExpired, {});
crons.interval("delete unused uploads", { hours: 2 }, internal.resumes.sweepUploads, {});
crons.interval("clear abandoned looks", { hours: 24 }, internal.looks.clearAbandoned, {});
crons.interval("clear old postings", { hours: 24 }, internal.resumes.clearOldPostings, {});

export default crons;
