import { getEnv } from "@/lib/env";
import { formatSlot } from "@/lib/format";

export interface EmailContent {
  subject: string;
  html: string;
  text: string;
}

function appUrl(): string {
  return getEnv().APP_URL.replace(/\/$/, "");
}

/** Cloudflare registration page for the chapter domain. */
export const RENEWAL_URL =
  "https://dash.cloudflare.com/fe4e8ca3c07a7eeee80feff9bff4e5c7/domains/registrations/wpsmusicdep.com";
/** Shared Google account used to sign into Cloudflare ("Sign in with Google"). */
export const SIGN_IN_EMAIL = "Winchestertri.m@gmail.com";

/** Standard subject prefix for every email: "Tri-M Hours - <specific>". */
function subject(specific: string): string {
  return `Tri-M Hours - ${specific}`;
}

function layout(heading: string, bodyHtml: string, cta?: { label: string; url: string }) {
  const button = cta
    ? `<a href="${cta.url}" style="display:inline-block;background:#3949ab;color:#fff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:600;font-size:14px;margin:18px 0;">${cta.label}</a>`
    : "";
  return `<!doctype html><html><body style="margin:0;background:#f5f7f9;font-family:'Segoe UI',system-ui,sans-serif;">
  <div style="max-width:520px;margin:0 auto;padding:24px;">
    <div style="background:linear-gradient(135deg,#1a237e,#5c6bc0);border-radius:14px 14px 0 0;padding:22px 28px;">
      <span style="color:#fff;font-weight:800;letter-spacing:1px;font-size:14px;">♪ ABERJONA TRI-M HOURS</span>
    </div>
    <div style="background:#fff;border-radius:0 0 14px 14px;padding:28px;">
      <h1 style="font-size:19px;color:#1a237e;margin:0 0 12px;">${heading}</h1>
      <div style="font-size:14px;color:#374151;line-height:1.6;">${bodyHtml}</div>
      ${button}
    </div>
    <p style="text-align:center;color:#9ca3af;font-size:12px;margin-top:16px;">Aberjona Chapter — Tri-M Music Honor Society</p>
  </div></body></html>`;
}

export function verificationEmail(
  name: string,
  token: string,
  baseUrl: string = appUrl(),
): EmailContent {
  const url = `${baseUrl}/verify-email?token=${token}`;
  return {
    subject: subject("Verify your email"),
    html: layout(
      `Welcome, ${name}!`,
      `<p>Confirm your email address to activate your chapter account. This link expires in 48 hours.</p>`,
      { label: "Verify Email", url },
    ),
    text: `Welcome, ${name}!\n\nVerify your email to activate your account (expires in 48 hours):\n${url}`,
  };
}

export function emailChangeEmail(
  name: string,
  token: string,
  baseUrl: string = appUrl(),
): EmailContent {
  const url = `${baseUrl}/verify-email-change?token=${token}`;
  return {
    subject: subject("Confirm your new email"),
    html: layout(
      `Confirm your new email`,
      `<p>Hi ${name}, confirm this address to make it the new sign-in email for your account. This link expires in 48 hours. If you didn't request this, you can ignore it — your current email stays in place.</p>`,
      { label: "Confirm New Email", url },
    ),
    text: `Hi ${name}, confirm this address to make it your new sign-in email (expires in 48 hours):\n${url}\n\nIf you didn't request this, ignore this email.`,
  };
}

export function passwordResetEmail(
  name: string,
  token: string,
  baseUrl: string = appUrl(),
): EmailContent {
  const url = `${baseUrl}/reset-password?token=${token}`;
  return {
    subject: subject("Reset your password"),
    html: layout(
      `Password reset`,
      `<p>Hi ${name}, we received a request to reset your password. This link expires in 1 hour. If you didn't request this, you can ignore this email.</p>`,
      { label: "Reset Password", url },
    ),
    text: `Hi ${name},\n\nReset your password (expires in 1 hour):\n${url}\n\nIf you didn't request this, ignore this email.`,
  };
}

export function inviteEmail(
  link: string,
  expiresAt: Date,
  inviterName: string,
  chapterName: string,
): EmailContent {
  return {
    subject: subject(`You're invited to ${chapterName}`),
    html: layout(
      `You've been invited`,
      `<p><strong>${inviterName}</strong> invited you to create an account for <strong>${chapterName}</strong>. Use the link below to get started. The invite expires on ${expiresAt.toLocaleDateString()}.</p>`,
      { label: "Create Your Account", url: link },
    ),
    text: `${inviterName} invited you to create an account for ${chapterName}.\n\nCreate your account (expires ${expiresAt.toLocaleDateString()}):\n${link}`,
  };
}

export function strikeIssuedEmail(
  name: string,
  count: number,
  max: number,
  reason: string,
  removed: boolean,
  baseUrl: string = appUrl(),
): EmailContent {
  const url = removed ? `${baseUrl}/login` : `${baseUrl}/member/dashboard`;
  return removed
    ? {
        subject: subject(`Removed from the chapter after ${max} strikes`),
        html: layout(
          `Membership ended`,
          `<p>Hi ${name}, you have received strike <strong>${count} of ${max}</strong>: <em>${reason}</em>.</p><p>Reaching ${max} strikes removes you from the chapter, so your account has been deactivated. Contact an officer if you have questions.</p>`,
        ),
        text: `Hi ${name}, you have received strike ${count} of ${max}: ${reason}.\n\nReaching ${max} strikes removes you from the chapter, so your account has been deactivated. Contact an officer if you have questions.`,
      }
    : {
        subject: subject(`Disciplinary strike issued (${count} of ${max})`),
        html: layout(
          `Strike ${count} of ${max}`,
          `<p>Hi ${name}, an officer has issued you a disciplinary strike: <em>${reason}</em>.</p><p>You now have <strong>${count} of ${max}</strong> strikes. Reaching ${max} results in removal from the chapter.</p>`,
          { label: "View Dashboard", url },
        ),
        text: `Hi ${name}, an officer has issued you a disciplinary strike: ${reason}.\n\nYou now have ${count} of ${max} strikes. Reaching ${max} results in removal from the chapter.\n${url}`,
      };
}

export interface DigestEvent {
  title: string;
  location: string | null;
  slots: { label?: string | null; date: Date; startTime: string; endTime: string }[];
}

/** One daily email listing every event posted since the last digest. */
export function eventDigestEmail(
  events: DigestEvent[],
  baseUrl: string = appUrl(),
): EmailContent {
  const url = `${baseUrl}/member/events`;
  const subj =
    events.length === 1
      ? `New event: ${events[0].title}`
      : `${events.length} new events posted today`;
  const blocks = events.map((e) => {
    const where = e.location
      ? `<div style="color:#6b7280;">${escapeHtml(e.location)}</div>`
      : "";
    const slots = e.slots.map((s) => `<li>${escapeHtml(formatSlot(s))}</li>`).join("");
    return `<div style="margin:0 0 16px;"><strong>${escapeHtml(e.title)}</strong>${where}<ul style="margin:6px 0 0;padding-left:18px;">${slots}</ul></div>`;
  });
  const textBlocks = events.map((e) =>
    [e.title, e.location ?? "", ...e.slots.map((s) => `  - ${formatSlot(s)}`)]
      .filter(Boolean)
      .join("\n"),
  );
  return {
    subject: subject(subj),
    html: layout(
      events.length === 1 ? "New event posted" : "New events posted",
      `<p>These events are now open for sign-ups:</p>${blocks.join("")}`,
      { label: "View &amp; Sign Up", url },
    ),
    text: `New events open for sign-ups:\n\n${textBlocks.join("\n\n")}\n\nSign up: ${url}`,
  };
}

export function requestDecisionEmail(
  eventTitle: string,
  approved: boolean,
  baseUrl: string = appUrl(),
): EmailContent {
  const url = `${baseUrl}/member/dashboard`;
  return approved
    ? {
        subject: subject(`Event request approved: ${eventTitle}`),
        html: layout(
          `Request approved`,
          `<p>Your requested event <strong>${eventTitle}</strong> has been approved and is now active for sign-ups.</p>`,
          { label: "View Dashboard", url },
        ),
        text: `Your event request "${eventTitle}" was approved and is now active.\n${url}`,
      }
    : {
        subject: subject(`Event request update: ${eventTitle}`),
        html: layout(
          `Request not approved`,
          `<p>Your requested event <strong>${eventTitle}</strong> was not approved. Reach out to an officer if you have questions.</p>`,
          { label: "View Dashboard", url },
        ),
        text: `Your event request "${eventTitle}" was not approved.\n${url}`,
      };
}

export function hoursCreditedEmail(
  name: string,
  hours: number,
  eventTitle: string,
  baseUrl: string = appUrl(),
): EmailContent {
  const url = `${baseUrl}/member/dashboard`;
  return {
    subject: subject(`${hours} service hours credited`),
    html: layout(
      `Hours credited`,
      `<p>Hi ${name}, you've been credited <strong>${hours} hour${hours === 1 ? "" : "s"}</strong> for attending <strong>${eventTitle}</strong>.</p>`,
      { label: "View Your Progress", url },
    ),
    text: `Hi ${name}, you've been credited ${hours} hour(s) for attending ${eventTitle}.\n${url}`,
  };
}

export function hoursSummaryEmail(
  name: string,
  earned: number,
  remaining: number,
  goal: number,
  deadlineLabel: string,
  baseUrl: string = appUrl(),
): EmailContent {
  const url = `${baseUrl}/member/events`;
  if (remaining <= 0) {
    return {
      subject: subject("You've completed your service hours 🎉"),
      html: layout(
        `You're all set, ${name}!`,
        `<p>You've earned <strong>${earned} of ${goal}</strong> service hours this year — goal met. Thank you for your service!</p>`,
        { label: "View Your Hours", url: `${baseUrl}/member/dashboard` },
      ),
      text: `You're all set, ${name}! You've earned ${earned} of ${goal} hours — goal met. Thank you!`,
    };
  }
  return {
    subject: subject(`Service hours reminder — ${remaining} to go`),
    html: layout(
      `Hours reminder for ${name}`,
      `<p>You've earned <strong>${earned} of ${goal}</strong> service hours so far. You still need <strong>${remaining} more</strong> before <strong>${deadlineLabel}</strong>.</p><p>Browse upcoming events to sign up and finish your hours.</p>`,
      { label: "Find Events", url },
    ),
    text: `Hi ${name}, you've earned ${earned} of ${goal} hours. You need ${remaining} more before ${deadlineLabel}.\nFind events: ${url}`,
  };
}

export function newRequestEmail(
  eventTitle: string,
  requesterName: string,
  baseUrl: string = appUrl(),
): EmailContent {
  const url = `${baseUrl}/officer/requests`;
  return {
    subject: subject(`New event request: ${eventTitle}`),
    html: layout(
      `New event request`,
      `<p><strong>${requesterName}</strong> submitted a new event request: <strong>${eventTitle}</strong>. Review it to approve or deny.</p>`,
      { label: "Review Requests", url },
    ),
    text: `${requesterName} requested a new event: ${eventTitle}\nReview: ${url}`,
  };
}

export function eventCancelledEmail(
  eventTitle: string,
  baseUrl: string = appUrl(),
): EmailContent {
  const url = `${baseUrl}/member/events`;
  return {
    subject: subject(`Event cancelled: ${eventTitle}`),
    html: layout(
      `Event cancelled`,
      `<p>Unfortunately <strong>${eventTitle}</strong> has been cancelled. You no longer need to attend. Check the events page for other ways to earn hours.</p>`,
      { label: "View Events", url },
    ),
    text: `${eventTitle} has been cancelled.\nOther events: ${url}`,
  };
}

export function waitlistPromotedEmail(
  name: string,
  eventTitle: string,
  slotLabel: string,
  baseUrl: string = appUrl(),
): EmailContent {
  const url = `${baseUrl}/member/events`;
  return {
    subject: subject(`A spot opened up: ${eventTitle}`),
    html: layout(
      `You're off the waitlist`,
      `<p>Hi ${name}, a spot opened up and you're now <strong>confirmed</strong> for <strong>${eventTitle}</strong> (${slotLabel}).</p>`,
      { label: "View Event", url },
    ),
    text: `Hi ${name}, you're now confirmed for ${eventTitle} (${slotLabel}).\n${url}`,
  };
}

export function hourReportDecisionEmail(
  name: string,
  description: string,
  hours: number,
  approved: boolean,
  baseUrl: string = appUrl(),
): EmailContent {
  const url = `${baseUrl}/member/report-hours`;
  return approved
    ? {
        subject: subject(`Hour report approved (${hours} hrs)`),
        html: layout(
          `Hours approved`,
          `<p>Hi ${name}, your reported hours for <strong>${description}</strong> were approved and <strong>${hours} hour${hours === 1 ? "" : "s"}</strong> added to your total.</p>`,
          { label: "View Your Reports", url },
        ),
        text: `Hi ${name}, your report "${description}" was approved (${hours} hrs).\n${url}`,
      }
    : {
        subject: subject("Hour report update"),
        html: layout(
          `Hours not approved`,
          `<p>Hi ${name}, your reported hours for <strong>${description}</strong> were not approved. Reach out to an officer with questions.</p>`,
          { label: "View Your Reports", url },
        ),
        text: `Hi ${name}, your report "${description}" was not approved.\n${url}`,
      };
}

export function domainRenewalEmail(
  renewalUrl: string = RENEWAL_URL,
  signInEmail: string = SIGN_IN_EMAIL,
): EmailContent {
  const body =
    `<p>The chapter's website domain <strong>wpsmusicdep.com</strong> is due for its yearly renewal. ` +
    `Please renew it through Cloudflare so the site stays online.</p>` +
    `<p>Sign in to Cloudflare with <strong>${signInEmail}</strong> using <strong>"Sign in with Google"</strong>, ` +
    `then complete the renewal on the registration page.</p>`;
  return {
    subject: subject("Renew the chapter domain"),
    html: layout("Domain renewal reminder", body, { label: "Renew domain", url: renewalUrl }),
    text:
      `The chapter domain wpsmusicdep.com is due for renewal.\n\n` +
      `Sign in to Cloudflare with ${signInEmail} using "Sign in with Google", then renew it here:\n${renewalUrl}`,
  };
}

/** Escape officer-typed text before it goes into the HTML layout. */
function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Officer-composed message to chosen event signups. Body is plain text. */
export function eventSignupEmail(
  subjectLine: string,
  body: string,
  officerName: string,
): EmailContent {
  const bodyHtml = escapeHtml(body).replace(/\r?\n/g, "<br>");
  return {
    subject: subject(subjectLine),
    html: layout(
      escapeHtml(subjectLine),
      `<p>${bodyHtml}</p><p style="color:#6b7280;font-size:12px;margin-top:18px;">Sent by ${escapeHtml(officerName)}</p>`,
    ),
    text: `${body}\n\n— Sent by ${officerName}`,
  };
}
