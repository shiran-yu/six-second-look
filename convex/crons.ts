import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

crons.interval("delete expired pages", { hours: 1 }, internal.resumes.purgeExpired, {});
crons.interval("delete unused uploads", { hours: 2 }, internal.resumes.sweepUploads, {});
crons.interval("close old rooms", { hours: 1 }, internal.rooms.clearOld, {});
crons.interval("clear abandoned looks", { hours: 24 }, internal.looks.clearAbandoned, {});
crons.interval("clear old postings", { hours: 24 }, internal.resumes.clearOldPostings, {});
// Daily limits start at this minute too, so clearing the counters gives nobody a second share.
crons.daily("forget callers", { hourUTC: 0, minuteUTC: 1 }, internal.limits.forgetCallers, {});

export default crons;
