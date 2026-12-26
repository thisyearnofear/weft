/**
 * Minimal first-party event tracking — answers "where does the aha happen?"
 * using /api/track. Challenge events count interactions, not unique people.
 *
 * Funnel events (allowlisted server-side in /api/track):
 *   heroproof_loop        — the hero animation played through at least once
 *   proofline_click       — hero proof line ("Latest release ...") clicked
 *   heroproof_proof_click — "See this exact proof onchain" clicked
 *   create_started        — milestone form advanced to preview
 *   share_click           — proof share card used (props.kind: x|link|badge)
 *   proof_start           — challenge mounted
 *   proof_answer          — first prediction (props.guess)
 *   proof_point_added     — score reached or crossed the payment threshold
 *   proof_lens            — first viewer tried (props.view)
 *   proof_case            — reached the fresh, unscored case
 *   proof_complete        — first decision on that case (props.verdict), right or wrong
 *   proof_copy_link / proof_feedback_copy — copy attempts, never the text
 *
 * Channel attribution: links we post carry ?src=<channel>. The value is kept
 * in sessionStorage (this tab only, never a cookie) and attached to events as
 * props.src — aggregate counts per channel, no cross-session identity.
 */
const SRC_KEY = "weft.src";

// A tagged link identifies a channel, never an arbitrary string from a URL.
const CHANNELS = new Set([
  "zama", "discord", "bnb", "hackquest", "reddit", "sideproject", "ethdev",
  "alphabeta", "x", "hn", "cryptotechnology", "internetisbeautiful",
]);

export function campaignSource(value: unknown): string | undefined {
  if (typeof value !== "string") return;
  const channel = value.toLowerCase();
  return CHANNELS.has(channel) ? channel : undefined;
}

/** Call once on mount where attribution matters — first touch wins. */
export function captureSource() {
  if (typeof window === "undefined") return;
  try {
    if (currentSource()) return;
    const channel = campaignSource(new URLSearchParams(window.location.search).get("src"));
    if (channel) window.sessionStorage.setItem(SRC_KEY, channel);
  } catch {
    // sessionStorage can be unavailable in hardened browsers — fine.
  }
}

function currentSource(): string | undefined {
  try {
    return campaignSource(window.sessionStorage.getItem(SRC_KEY));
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
    if (!navigator.sendBeacon?.("/api/track", new Blob([body], { type: "application/json" }))) {
      fetch("/api/track", { method: "POST", body, keepalive: true }).catch(() => {});
    }
  } catch {
    // Analytics must never break the UI.
  }
}
