import "server-only";
import { schedulerEnv } from "@/lib/config";

const INTERVAL_MS = 60_000;

// Survives dev-server module reloads, so there's only ever one timer per process.
const state = globalThis as typeof globalThis & { __contentStudioSchedulerTimer?: ReturnType<typeof setInterval> };

/** Check for due scheduled posts every minute, inside this server process. */
export function startSchedulerTimer() {
  if (state.__contentStudioSchedulerTimer) return;
  const env = schedulerEnv();
  if (!env.timerEnabled) return;
  if (!env.configured) {
    console.info(`[scheduler] scheduled publishing is off. Missing: ${env.missing.join(", ")}`);
    return;
  }

  let running = false;
  let lastError: string | null = null;
  const tick = async () => {
    if (running) return; // A slow run (many photos) never overlaps the next one.
    running = true;
    try {
      const { publishDueScheduledPosts } = await import("./publish-due");
      const result = await publishDueScheduledPosts();
      if (result.published || result.failed || result.recovered) console.info("[scheduler]", result);
      if (lastError) console.info("[scheduler] working again");
      lastError = null;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      // Log each distinct problem once instead of every minute.
      if (message !== lastError) {
        console.error("[scheduler] run failed:", message);
        if (/does not exist|schema cache/i.test(message)) {
          console.error("[scheduler] run supabase/migrations/0003_scheduled_posts.sql in your Supabase SQL editor to enable scheduling.");
        }
      }
      lastError = message;
    } finally {
      running = false;
    }
  };

  state.__contentStudioSchedulerTimer = setInterval(tick, INTERVAL_MS);
  state.__contentStudioSchedulerTimer.unref?.();
  setTimeout(tick, 5_000).unref?.();
  console.info("[scheduler] checking for scheduled posts every minute");
}
