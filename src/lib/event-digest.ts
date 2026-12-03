import { db } from "@/lib/db";
import { notifyEventDigest } from "@/lib/email/notify";
import { easternDateKey, easternDateParts } from "@/lib/eastern-time";

/** Eastern hour (24h) at which the daily new-event digest goes out. */
export const DIGEST_HOUR = 17;

/**
 * Sends today's new-event digest if it is past DIGEST_HOUR (Eastern) and it
 * hasn't run yet today. Called on a timer from instrumentation.ts and on
 * officer page loads. The day is claimed atomically first, so concurrent
 * callers can't double-send. Never throws.
 */
export async function runEventDigestIfDue(now: Date = new Date()): Promise<void> {
  try {
    if (easternDateParts(now).hour < DIGEST_HOUR) return;
    const today = easternDateKey(now);

    await db.chapterSettings.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
    const claim = await db.chapterSettings.updateMany({
      where: {
        id: 1,
        OR: [{ eventDigestSentOn: null }, { eventDigestSentOn: { not: today } }],
      },
      data: { eventDigestSentOn: today },
    });
    if (claim.count === 0) return;

    const events = await db.event.findMany({
      where: { status: "active", announcedAt: null },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        title: true,
        location: true,
        timeslots: {
          orderBy: [{ date: "asc" }, { startTime: "asc" }],
          select: { label: true, date: true, startTime: true, endTime: true },
        },
      },
    });
    if (events.length === 0) return;

    await db.event.updateMany({
      where: { id: { in: events.map((e) => e.id) } },
      data: { announcedAt: now },
    });
    await notifyEventDigest(
      events.map((e) => ({ title: e.title, location: e.location, slots: e.timeslots })),
    );
  } catch (err) {
    console.error("[event-digest] run failed:", err);
  }
}
