"use client";

import { useEffect, useMemo, useState } from "react";
import { addDays, format, startOfDay } from "date-fns";
import { AlertCircle, CalendarDays, ChevronDown, Clock, Link2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ActionButton } from "@/components/ui/action-button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useApp } from "@/components/providers/app-provider";
import { useConnectLinkedIn } from "@/hooks/use-connect-linkedin";
import { errorMessage } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import { atLocalTime, defaultScheduleTime, formatTimeOption, gmtOffsetLabel, relativeDayLabel, timeOptions, timezoneLabel } from "@/lib/calendar";
import { cn } from "@/lib/utils";
import { MAX_SCHEDULE_AHEAD_DAYS, scheduleTimeProblem } from "@/lib/scheduler/validate";
import type { Draft } from "@/types";

export interface ScheduleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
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

const PICKER_TRIGGER =
  "flex h-11 w-full items-center gap-2.5 rounded-xl border border-input bg-background px-3.5 text-[15px] transition-colors outline-none hover:bg-muted/40 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 data-[state=open]:border-ring dark:bg-input/30 [&>svg:last-child]:opacity-100";

export function ScheduleDialog({ open, onOpenChange, ...props }: ScheduleDialogProps) {
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <DialogContent className="gap-5 rounded-2xl p-5 sm:max-w-[480px] sm:p-6">
        {/* Remounts on open so the picker starts from the current schedule each time. */}
        {open ? <ScheduleBody {...props} onClose={() => onOpenChange(false)} onBusyChange={setBusy} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function ScheduleBody({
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

  const initial = useMemo(() => {
    // Moving a scheduled post to another day (dragged on the calendar) keeps its time of day.
    if (scheduledAt && initialDay) return atLocalTime(initialDay, format(new Date(scheduledAt), "HH:mm"));
    return scheduledAt ? new Date(scheduledAt) : defaultScheduleTime(initialDay ?? new Date());
  }, [scheduledAt, initialDay]);
  const [day, setDay] = useState<Date>(startOfDay(initial));
  const [time, setTime] = useState(format(initial, "HH:mm"));
  const [dayOpen, setDayOpen] = useState(false);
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
  // Every 15 minutes, plus the current value if it's off-grid (an existing schedule at 14:07).
  const times = useMemo(() => {
    const options = timeOptions(15);
    return options.includes(time) ? options : [...options, time].sort();
  }, [time]);

  /** Choosing today after the picked time has passed moves the time to the next free slot. */
  const pickDay = (next: Date) => {
    setDay(next);
    if (scheduleTimeProblem(atLocalTime(next, time))) {
      const free = timeOptions(15).find((option) => !scheduleTimeProblem(atLocalTime(next, option)));
      if (free) setTime(free);
    }
  };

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
          Time zone: {timezoneLabel()} {gmtOffsetLabel(when)}
        </DialogDescription>
      </DialogHeader>

      {unavailable ? (
        <div className="flex items-start gap-2 rounded-lg border border-dashed px-3 py-2.5 text-sm text-muted-foreground">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <p className="min-w-0 break-words">{unavailable}</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
            <Popover open={dayOpen} onOpenChange={setDayOpen}>
              <PopoverTrigger asChild>
                <button type="button" className={PICKER_TRIGGER} aria-label={`Date: ${format(day, "EEEE d MMMM yyyy")}`}>
                  <CalendarDays className="size-[18px] shrink-0 text-muted-foreground" />
                  <span className="min-w-0 flex-1 truncate text-left">{relativeDayLabel(day)}</span>
                  <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
                </button>
              </PopoverTrigger>
              <PopoverContent
                align="start"
                sideOffset={8}
                className="w-auto rounded-2xl p-3 shadow-xl"
                // The calendar focuses the selected day itself (autoFocus below).
                onOpenAutoFocus={(event) => event.preventDefault()}
              >
                <Calendar
                  mode="single"
                  required
                  autoFocus
                  selected={day}
                  defaultMonth={day}
                  onSelect={(next) => {
                    if (!next) return;
                    pickDay(startOfDay(next));
                    setDayOpen(false);
                  }}
                  disabled={[{ before: today }, { after: addDays(today, MAX_SCHEDULE_AHEAD_DAYS) }]}
                  showOutsideDays={false}
                  formatters={{ formatWeekdayName: (date) => format(date, "EEEEEE") }}
                  className="p-1 [--cell-radius:0.75rem] [--cell-size:--spacing(10)]"
                  classNames={{
                    caption_label: "text-[15px] font-medium select-none",
                    weekday: "flex-1 text-[13px] font-normal text-muted-foreground select-none",
                    today: "font-semibold text-foreground",
                    day: "group/day relative aspect-square h-full w-full p-0 text-center text-[15px] select-none",
                  }}
                />
              </PopoverContent>
            </Popover>

            <Select value={time} onValueChange={setTime}>
              <SelectTrigger className={cn(PICKER_TRIGGER, "w-full data-[size=default]:h-11")} aria-label="Time">
                <Clock className="size-[18px] shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1 truncate text-left">{formatTimeOption(time)}</span>
              </SelectTrigger>
              <SelectContent position="popper" sideOffset={8} className="max-h-72 rounded-2xl">
                {times.map((option) => (
                  <SelectItem key={option} value={option} disabled={Boolean(scheduleTimeProblem(atLocalTime(day, option)))} className="py-2 text-sm">
                    {formatTimeOption(option)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {timeProblem ? (
            <p className="text-sm text-destructive" aria-live="polite">
              {timeProblem}
            </p>
          ) : null}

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

      <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
        {scheduledAt ? (
          <ActionButton
            variant="ghost"
            className="sm:mr-auto"
            onClick={cancelSchedule}
            busy={pending === "cancel"}
            busyLabel="Unscheduling…"
            disabled={pending === "schedule"}
          >
            Unschedule
          </ActionButton>
        ) : null}
        <Button variant="secondary" size="lg" className="h-11 rounded-xl px-5 text-[15px]" onClick={onClose} disabled={pending !== null}>
          Cancel
        </Button>
        {unavailable ? null : needsConnection ? (
          <ActionButton
            size="lg"
            className="h-11 rounded-xl px-5 text-[15px]"
            onClick={startConnect}
            icon={Link2}
            busy={connecting}
            busyLabel="Opening LinkedIn…"
          >
            {linkedin?.needsReconnect || tokenRejected ? "Reconnect LinkedIn" : "Connect LinkedIn"}
          </ActionButton>
        ) : (
          <ActionButton
            size="lg"
            className="h-11 rounded-xl px-5 text-[15px]"
            onClick={schedule}
            busy={pending === "schedule"}
            busyLabel="Scheduling…"
            disabled={pending === "cancel" || (pending === null && (Boolean(timeProblem) || linkedin === null))}
          >
            {scheduledAt ? "Reschedule" : "Schedule post"}
          </ActionButton>
        )}
      </div>
    </>
  );
}
