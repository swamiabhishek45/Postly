/**
 * Starts the scheduled-post timer when the Next.js server boots.
 * Serverless hosts (Vercel) can't keep a timer alive, so there the
 * /api/cron/publish-scheduled endpoint is called by a cron job instead.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.VERCEL || process.env.NEXT_PHASE === "phase-production-build") return;
  const { startSchedulerTimer } = await import("./lib/scheduler/timer");
  startSchedulerTimer();
}
