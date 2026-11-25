"use client";

import { useEffect, useMemo, useState } from "react";
import { addDays, format, startOfDay } from "date-fns";
import { AlertCircle, CalendarClock, Link2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useApp } from "@/components/providers/app-provider";
import { useConnectLinkedIn } from "@/hooks/use-connect-linkedin";
import { errorMessage } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import { atLocalTime, defaultScheduleTime, timezoneLabel } from "@/lib/calendar";
import { MAX_SCHEDULE_AHEAD_DAYS, scheduleTimeProblem } from "@/lib/scheduler/validate";
import type { Draft } from "@/types";

export interface ScheduleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** What's being scheduled, shown in the description. */
  title: string;
  /** The current schedule, when rescheduling. */
  scheduledAt: string | null;
  /** Day to preselect for a new schedule (e.g. the calendar day that was clicked). */
  initialDay?: Date;
  /** Saves pending work and returns the draft to schedule and, optionally, the exact text to post. */
  prepare: () => Promise<{ draftId: string; content?: string }>;
  /** Where LinkedIn should send the user back to after connecting. */
  returnTo: string;
  onChange: (draft: Draft) => void;
}

export function ScheduleDialog({ open, onOpenChange, ...props }: ScheduleDialogProps) {
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        {/* Remounts on open so the picker starts from the current schedule each time. */}
        {open ? <ScheduleBody {...props} onClose={() => onOpenChange(false)} onBusyChange={setBusy} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function ScheduleBody({
  title,
  scheduledAt,
  initialDay,
  prepare,
  returnTo,
  onChange,
  onClose,
  onBusyChange,
}: Omit<ScheduleDialogProps, "open" | "onOpenChange"> & { onClose: () => void; onBusyChange: (busy: boolean) => void }) {
  const { config, linkedin, refreshLinkedIn, store } = useApp();
  const { connect, connecting } = useConnectLinkedIn();

  const initial = useMemo(
    () => (scheduledAt ? new Date(scheduledAt) : defaultScheduleTime(initialDay ?? new Date())),
    [scheduledAt, initialDay],
  );
  const [day, setDay] = useState<Date>(startOfDay(initial));
  const [time, setTime] = useState(format(initial, "HH:mm"));
  const [pending, setPending] = useState<"schedule" | "cancel" | null>(null);
  const [error, setError] = useState<{ message: string; code: string } | null>(null);

  useEffect(() => {
    void refreshLinkedIn();
  }, [refreshLinkedIn]);

  const setBusy = (next: "schedule" | "cancel" | null) => {
    setPending(next);
    onBusyChange(next !== null);
  };

  const when = atLocalTime(day, time);
  const timeProblem = time ? scheduleTimeProblem(when) : "Pick a time.";
  const today = startOfDay(new Date());

  const unavailable =
    store.mode === "local"
      ? "Scheduling needs Supabase. In local mode your drafts live in this browser, where the server can't publish them while you're away."
      : !config.scheduling.configured
        ? `Scheduled publishing isn't set up on the server. Missing: ${config.scheduling.missing.join(", ")}.`
        : linkedin && !linkedin.configured
          ? `LinkedIn publishing isn't configured. Missing: ${linkedin.missing.join(", ")}.`
          : null;
  const tokenRejected = error?.code === "LINKEDIN_TOKEN_EXPIRED" || error?.code === "LINKEDIN_NOT_CONNECTED";
  const needsConnection = !unavailable && linkedin !== null && (!linkedin.connected || tokenRejected);

  const schedule = async () => {
    setBusy("schedule");
    setError(null);
    try {
      const { draftId, content } = await prepare();
      const draft = await store.scheduleDraft(draftId, { scheduledAt: when.toISOString(), content });
      onChange(draft);
      toast.success(`Scheduled for ${format(when, "EEE d MMM 'at' HH:mm")}`);
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === "LINKEDIN_TOKEN_EXPIRED" || err.code === "LINKEDIN_NOT_CONNECTED") void refreshLinkedIn();
        setError({ message: err.message, code: err.code });
      } else {
        setError({ message: errorMessage(err), code: "INTERNAL" });
      }
    } finally {
      setBusy(null);
    }
  };

  const cancelSchedule = async () => {
    setBusy("cancel");
    setError(null);
    try {
      const { draftId } = await prepare();
      onChange(await store.unscheduleDraft(draftId));
      toast.success("Schedule cancelled. The post is a draft again.");
      onClose();
    } catch (err) {
      setError({ message: errorMessage(err), code: err instanceof ApiError ? err.code : "INTERNAL" });
    } finally {
      setBusy(null);
    }
  };

  const startConnect = async () => {
    try {
      await prepare().catch(() => undefined);
      await connect(returnTo);
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't start connecting LinkedIn. Please try again."));
    }
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>{scheduledAt ? "Reschedule post" : "Schedule post"}</DialogTitle>
        <DialogDescription>
          <span className="font-medium text-foreground">{title}</span> will be published to LinkedIn automatically at the time you
          pick, even if this app is closed.
        </DialogDescription>
      </DialogHeader>

      {unavailable ? (
        <div className="flex items-start gap-2 rounded-lg border border-dashed px-3 py-2.5 text-sm text-muted-foreground">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <p className="min-w-0 break-words">{unavailable}</p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex justify-center rounded-lg border">
            <Calendar
              mode="single"
              required
              selected={day}
              defaultMonth={day}
              onSelect={(next) => next && setDay(startOfDay(next))}
              disabled={[{ before: today }, { after: addDays(today, MAX_SCHEDULE_AHEAD_DAYS) }]}
              weekStartsOn={1}
            />
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="schedule-time" className="text-[13px]">
                Time
              </Label>
              <Input
                id="schedule-time"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="h-9 w-32"
                required
              />
            </div>
            <p className="min-w-0 flex-1 pb-2 text-xs text-muted-foreground">{timezoneLabel()}</p>
          </div>

          <p
            className={
              timeProblem
                ? "flex items-center gap-2 text-sm text-destructive"
                : "flex items-center gap-2 rounded-lg bg-muted/60 px-3 py-2 text-sm"
            }
            aria-live="polite"
          >
            {timeProblem ? (
              timeProblem
            ) : (
              <>
                <CalendarClock className="size-4 shrink-0 text-muted-foreground" />
                Publishes {format(when, "EEEE d MMMM 'at' HH:mm")}
              </>
            )}
          </p>

          {needsConnection ? (
            <div className="rounded-lg border px-3 py-3 text-sm">
              <p className="font-medium">{linkedin?.needsReconnect || tokenRejected ? "LinkedIn needs permission to post" : "Connect LinkedIn to schedule"}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">The post goes out from your LinkedIn account, so it needs permission first.</p>
            </div>
          ) : null}

          {error && !needsConnection ? (
            <div role="alert" className="flex items-start gap-2 rounded-lg bg-destructive/10 px-3 py-2.5 text-sm text-destructive">
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <span className="min-w-0 break-words">{error.message}</span>
            </div>
          ) : null}
        </div>
      )}

      <DialogFooter>
        {scheduledAt ? (
          <Button variant="ghost" className="sm:mr-auto" onClick={cancelSchedule} disabled={pending !== null}>
            {pending === "cancel" ? <Loader2 className="animate-spin" /> : null}
            Cancel schedule
          </Button>
        ) : null}
        <Button variant="outline" onClick={onClose} disabled={pending !== null}>
          Close
        </Button>
        {unavailable ? null : needsConnection ? (
          <Button onClick={startConnect} disabled={connecting}>
            {connecting ? <Loader2 className="animate-spin" /> : <Link2 />}
            {linkedin?.needsReconnect || tokenRejected ? "Reconnect LinkedIn" : "Connect LinkedIn"}
          </Button>
        ) : (
          <Button onClick={schedule} disabled={pending !== null || Boolean(timeProblem) || linkedin === null}>
            {pending === "schedule" ? <Loader2 className="animate-spin" /> : <CalendarClock />}
            {scheduledAt ? "Reschedule" : "Schedule"}
          </Button>
        )}
      </DialogFooter>
    </>
  );
}
