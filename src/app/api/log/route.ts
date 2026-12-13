import { z } from "zod";
import { parseBody, route } from "@/lib/api";

/**
 * Browser error reports (src/components/gp/error-reporter.tsx) → Vercel function logs, so glitches students hit
 * on their own devices show up for us. No account data: message, short stack, page path, browser.
 * Capped per browser by the reporter; capped here per server instance so a loop can't flood the logs.
 */
const Body = z.object({
  kind: z.enum(["error", "rejection", "boundary", "slow"]),
  message: z.string().max(500),
  stack: z.string().max(2000).optional(),
  path: z.string().max(200),
  ua: z.string().max(200).optional(),
});
let windowStart = 0;
let count = 0;

export const POST = route(async (request: Request) => {
  const now = Date.now();
  if (now - windowStart > 60_000) {
    windowStart = now;
    count = 0;
  }
  if (++count > 60) return new Response(null, { status: 204 });
  const b = await parseBody(request, Body);
  console.error(`[client:${b.kind}] ${b.path} · ${b.message}${b.stack ? `\n${b.stack.split("\n").slice(0, 6).join("\n")}` : ""}${b.ua ? `\n  ua: ${b.ua}` : ""}`);
  return new Response(null, { status: 204 });
});
