import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { truncateAll } from "../helpers/db";
import { hashPassword } from "@/lib/services/auth-service";
import {
  approveRequest,
  cancelEvent,
  createEvent,
  requestEvent,
} from "@/lib/services/event-service";
import { runEventDigestIfDue } from "@/lib/event-digest";
import { sendMailBatch } from "@/lib/email/mailer";

vi.mock("@/lib/email/mailer", () => ({ sendMailBatch: vi.fn() }));

// 2027-03-10 is EST (UTC-5): 19:30Z = 2:30 PM ET, 20:30Z = 3:30 PM ET.
const BEFORE_3PM = new Date("2027-03-10T19:30:00Z");
const AFTER_3PM = new Date("2027-03-10T20:30:00Z");
const LATER_SAME_DAY = new Date("2027-03-11T02:00:00Z"); // 9 PM ET, Mar 10
const NEXT_DAY = new Date("2027-03-11T20:30:00Z");

async function makeUser(email: string, role: "member" | "officer") {
  return db.user.create({
    data: {
      firstName: "U",
      lastName: email,
      email,
      passwordHash: await hashPassword("password123"),
      role,
      emailVerifiedAt: new Date(),
    },
  });
}

function slot(label?: string) {
  return {
    label,
    date: new Date("2027-04-01T00:00:00Z"),
    startTime: "09:00",
    endTime: "11:00",
    hoursValue: 2,
    quota: 5,
  };
}

const sendMock = vi.mocked(sendMailBatch);

describe("daily new-event digest", () => {
  let officerId: number;

  beforeEach(async () => {
    await truncateAll(db);
    sendMock.mockReset();
    sendMock.mockResolvedValue({ unconfigured: false, sent: 1, failed: [] });
    officerId = (await makeUser("o@test.local", "officer")).id;
    await makeUser("m1@test.local", "member");
    await makeUser("m2@test.local", "member");
  });

  it("does nothing before 3 PM Eastern", async () => {
    await createEvent({ title: "Concert", slots: [slot()] }, officerId);
    await runEventDigestIfDue(BEFORE_3PM);
    expect(sendMock).not.toHaveBeenCalled();
    const s = await db.chapterSettings.findUnique({ where: { id: 1 } });
    expect(s?.eventDigestSentOn ?? null).toBeNull();
  });

  it("sends one email with every new event after 3 PM, then marks them announced", async () => {
    const a = await createEvent({ title: "Concert", slots: [slot("Setup"), slot("Ushering")] }, officerId);
    const b = await createEvent({ title: "Car Wash", slots: [slot()] }, officerId);

    await runEventDigestIfDue(AFTER_3PM);

    expect(sendMock).toHaveBeenCalledTimes(1);
    const [recipients, content] = sendMock.mock.calls[0];
    expect([...recipients].sort()).toEqual(["m1@test.local", "m2@test.local"]);
    expect(content.subject).toContain("2 new events");
    expect(content.text).toContain("Concert");
    expect(content.text).toContain("Car Wash");
    expect(content.text).toContain("Setup · ");
    expect(content.text).toContain("Ushering · ");

    for (const id of [a.id, b.id]) {
      const e = await db.event.findUniqueOrThrow({ where: { id } });
      expect(e.announcedAt).not.toBeNull();
    }
  });

  it("runs at most once per Eastern day, and later events wait for the next day", async () => {
    await createEvent({ title: "First", slots: [slot()] }, officerId);
    await runEventDigestIfDue(AFTER_3PM);
    await createEvent({ title: "Second", slots: [slot()] }, officerId);
    await runEventDigestIfDue(LATER_SAME_DAY);
    expect(sendMock).toHaveBeenCalledTimes(1);

    await runEventDigestIfDue(NEXT_DAY);
    expect(sendMock).toHaveBeenCalledTimes(2);
    expect(sendMock.mock.calls[1][1].subject).toContain("New event: Second");
  });

  it("concurrent runs send only once", async () => {
    await createEvent({ title: "Concert", slots: [slot()] }, officerId);
    await Promise.all([runEventDigestIfDue(AFTER_3PM), runEventDigestIfDue(AFTER_3PM)]);
    expect(sendMock).toHaveBeenCalledTimes(1);
  });

  it("skips cancelled events and pending requests; includes approved ones", async () => {
    const member = await db.user.findUniqueOrThrow({ where: { email: "m1@test.local" } });
    const cancelled = await createEvent({ title: "Cancelled", slots: [slot()] }, officerId);
    await cancelEvent(cancelled.id);
    await requestEvent({ title: "Pending", slots: [slot()] }, member.id);
    const approved = await requestEvent({ title: "Approved", slots: [slot()] }, member.id);
    await approveRequest(approved.id, officerId);

    await runEventDigestIfDue(AFTER_3PM);

    expect(sendMock).toHaveBeenCalledTimes(1);
    const text = sendMock.mock.calls[0][1].text;
    expect(text).toContain("Approved");
    expect(text).not.toContain("Cancelled");
    expect(text).not.toContain("Pending");
  });

  it("sends nothing on a day with no new events", async () => {
    await runEventDigestIfDue(AFTER_3PM);
    expect(sendMock).not.toHaveBeenCalled();
  });
});
