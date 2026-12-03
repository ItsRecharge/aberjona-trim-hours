import { runEventDigestIfDue } from "@/lib/event-digest";

// Daily new-event digest: check every 10 minutes; it sends at most once per
// Eastern day, after DIGEST_HOUR.
setInterval(() => void runEventDigestIfDue(), 10 * 60 * 1000);
void runEventDigestIfDue();
