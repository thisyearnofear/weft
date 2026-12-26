import { appendFile, mkdir } from "fs/promises";
import path from "path";
import { campaignSource } from "@/lib/track";

/**
 * First-party event sink. Appends allowlisted funnel events as JSONL.
 * Do not include request headers or free text in challenge events.
 *
 * Default file lives one level above the app dir (/opt/weft/data on the VPS)
 * so `deploy-frontend.sh`'s rsync --delete of frontend/ never wipes it.
 * Analyze with e.g.:  jq -s 'group_by(.event) | map({(.[0].event): length}) | add' data/weft-events.jsonl
 */
const ALLOWED_EVENTS = new Set([
  "heroproof_loop",
  "proofline_click",
  "heroproof_proof_click",
  "create_started",
  "share_click",
  "proof_start",
  "proof_answer",
  "proof_point_added",
  "proof_lens",
  "proof_case",
  "proof_complete",
  "proof_copy_link",
  "proof_feedback_copy",
]);

const EVENTS_FILE =
  process.env.WEFT_EVENTS_FILE || path.resolve(process.cwd(), "../data/weft-events.jsonl");

export async function POST(req: Request) {
  try {
    const raw = await req.text();
    if (raw.length > 512) return new Response(null, { status: 204 });

    const { event, props, path: pagePath } = JSON.parse(raw);
    if (typeof event !== "string" || !ALLOWED_EVENTS.has(event)) {
      return new Response(null, { status: 204 });
    }

    const challenge = event.startsWith("proof_");
    const fields = challenge ? challengeFields(event, props) : sanitizeProps(props);
    if (challenge && !fields) return new Response(null, { status: 204 });
    const line = JSON.stringify({
      event,
      props: fields,
      path: challenge ? "/proof" : typeof pagePath === "string" ? pagePath.slice(0, 120) : undefined,
      ts: Date.now(),
    });

    // Runtime logs have limited retention. JSONL is for self-hosted deployments.
    console.log(`weft-event ${line}`);
    if (process.env.VERCEL) return new Response(null, { status: 204 });
    try {
      await mkdir(path.dirname(EVENTS_FILE), { recursive: true });
      await appendFile(EVENTS_FILE, line + "\n");
    } catch {
      // Read-only/ephemeral filesystem — the stdout line above is the record.
    }
  } catch {
    // Never surface tracking failures to the client.
  }
  return new Response(null, { status: 204 });
}

// A v1 completion meant viewing the receipts. Never pool it with an answer
// to the new case, or accept arbitrary notes, URLs or participant identifiers.
function challengeFields(event: string, props: unknown) {
  if (!props || typeof props !== "object") return;
  const { version, src, guess, view, verdict } = props as Record<string, unknown>;
  if (version !== 2) return;
  const base = { version, src: campaignSource(src) ?? "unattributed" };
  switch (event) {
    case "proof_answer":
      if (guess === "A only" || guess === "B only" || guess === "Both" || guess === "Neither") return { ...base, guess };
      return;
    case "proof_lens":
      if (view === "Public" || view === "Sponsor" || view === "Recipient") return { ...base, view };
      return;
    case "proof_complete":
      if (verdict === "pay" || verdict === "refund") return { ...base, verdict };
      return;
    default:
      return base;
  }
}

function sanitizeProps(props: unknown): Record<string, string | number | boolean> | undefined {
  if (typeof props !== "object" || props === null) return undefined;
  const out: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(props).slice(0, 5)) {
    if (typeof value === "string") out[key.slice(0, 40)] = value.slice(0, 80);
    else if (typeof value === "number" || typeof value === "boolean") out[key.slice(0, 40)] = value;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}
