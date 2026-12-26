import { useCallback, useEffect, useRef } from 'react';
import { captureSource, track } from '@/lib/track';
import type { View } from './PrivacyLens';

type Milestone =
  | ['proof_start' | 'proof_point_added' | 'proof_case' | 'proof_copy_link' | 'proof_feedback_copy']
  | ['proof_answer', 'A only' | 'B only' | 'Both' | 'Neither']
  | ['proof_lens', View]
  | ['proof_complete', 'pay' | 'refund'];

// Keep first attempts comparable: Back, retries and Restart are practice.
// Reloading starts a new observation; this does not count unique people.
export function useChallengeEvents() {
  const seen = useRef(new Set<string>());
  const record = useCallback((...[event, answer]: Milestone) => {
    if (seen.current.has(event)) return;
    seen.current.add(event);
    const props: Record<string, string | number> = { version: 2 };
    if (event === 'proof_answer') props.guess = answer;
    if (event === 'proof_lens') props.view = answer;
    if (event === 'proof_complete') props.verdict = answer;
    track(event, props);
  }, []);

  useEffect(() => {
    captureSource();
    record('proof_start');
  }, [record]);

  return record;
}
