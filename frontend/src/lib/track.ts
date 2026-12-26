/**
 * Minimal first-party event tracking — answers "where does the aha happen?"
 * without a third-party service, cookies, or PII. Events land as JSONL via
 * /api/track. Swap the transport here if we ever move to Plausible/Umami.
 *
 * Funnel events (allowlisted server-side in /api/track):
 *   heroproof_loop        — the hero animation played through at least once
 *   proofline_click       — hero proof line ("Latest release ...") clicked
 *   heroproof_proof_click — "See this exact proof onchain" clicked
 *   create_started        — milestone form advanced to preview
 *   share_click           — proof share card used (props.kind: x|link|badge)
 *   proof_answer          — challenge prediction made (props.guess: A only|B only|Both|Neither)
 *   proof_point_added     — the +1 point experiment was run
 *   proof_complete        — the final challenge scene was reached
 *   proof_copy_link       — challenge share link copied
 *   proof_feedback_copy   — feedback note copied for pasting back into the channel
 *
 * Channel attribution: links we post carry ?src=<channel>. The value is kept
 * in sessionStorage (this tab only, never a cookie) and attached to events as
 * props.src — aggregate counts per channel, no cross-session identity.
 */
const SRC_KEY = "weft.src";

/** Call once on mount where attribution matters — first touch wins. */
export function captureSource() {
  if (typeof window === "undefined") return;
  try {
    if (window.sessionStorage.getItem(SRC_KEY)) return;
    const raw = new URLSearchParams(window.location.search).get("src");
    if (!raw) return;
    const clean = raw.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 24);
    if (clean) window.sessionStorage.setItem(SRC_KEY, clean);
  } catch {
    // sessionStorage can be unavailable in hardened browsers — fine.
  }
}

function currentSource(): string | undefined {
  try {
    return window.sessionStorage.getItem(SRC_KEY) ?? undefined;
  } catch {
    return undefined;
  }
}

export function track(event: string, props?: Record<string, string | number | boolean>) {
  if (typeof window === "undefined") return;
  try {
    const src = currentSource();
    const merged = src ? { ...props, src } : props;
    const body = JSON.stringify({ event, props: merged, path: window.location.pathname });
    // sendBeacon survives navigation (the proof-line click navigates away)
    if (navigator.sendBeacon) {
      navigator.sendBeacon("/api/track", new Blob([body], { type: "application/json" }));
    } else {
      fetch("/api/track", { method: "POST", body, keepalive: true }).catch(() => {});
    }
  } catch {
    // Analytics must never break the UI.
  }
}
