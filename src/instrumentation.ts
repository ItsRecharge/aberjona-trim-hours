/**
 * Runs once when the Next.js server starts. The Node-only part lives in a
 * separate module so the edge bundle never pulls in Prisma/nodemailer.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./instrumentation-node");
  }
}
