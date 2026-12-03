import { describe, expect, it } from "vitest";
import { eventDigestEmail } from "@/lib/email/templates";
import { formatSlot } from "@/lib/format";
import { timeslotSchema } from "@/lib/validation";

const date = new Date("2027-05-01T00:00:00Z");

describe("eventDigestEmail", () => {
  it("uses the single-event subject for one event", () => {
    const c = eventDigestEmail(
      [{ title: "Concert", location: null, slots: [{ date, startTime: "09:00", endTime: "11:00" }] }],
      "https://x.test",
    );
    expect(c.subject).toBe("Tri-M Hours - New event: Concert");
    expect(c.text).toContain("https://x.test/member/events");
  });

  it("counts events in the subject and escapes HTML", () => {
    const c = eventDigestEmail(
      [
        { title: "<b>A</b>", location: "Gym", slots: [{ label: "Setup", date, startTime: "09:00", endTime: "11:00" }] },
        { title: "B", location: null, slots: [{ date, startTime: "12:00", endTime: "13:00" }] },
      ],
      "https://x.test",
    );
    expect(c.subject).toBe("Tri-M Hours - 2 new events posted today");
    expect(c.html).toContain("&lt;b&gt;A&lt;/b&gt;");
    expect(c.html).toContain("Setup · ");
    expect(c.html).toContain("Gym");
  });
});

describe("timeslot labels", () => {
  it("formatSlot prefixes the label when set", () => {
    expect(formatSlot({ label: "Ushering", date, startTime: "18:00", endTime: "20:00" })).toBe(
      "Ushering · Sat, May 1, 2027 · 18:00–20:00",
    );
    expect(formatSlot({ label: null, date, startTime: "18:00", endTime: "20:00" })).toBe(
      "Sat, May 1, 2027 · 18:00–20:00",
    );
  });

  it("validation trims labels, treats blank as none, and caps length", () => {
    const base = { date: "2027-05-01", startTime: "09:00", endTime: "10:00", hoursValue: "1", quota: "2" };
    expect(timeslotSchema.parse({ ...base, label: "  Setup " }).label).toBe("Setup");
    expect(timeslotSchema.parse({ ...base, label: "   " }).label).toBeUndefined();
    expect(timeslotSchema.parse(base).label).toBeUndefined();
    expect(timeslotSchema.safeParse({ ...base, label: "x".repeat(61) }).success).toBe(false);
  });
});
