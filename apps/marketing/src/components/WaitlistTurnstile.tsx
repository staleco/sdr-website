import { readInitialTheme } from "@staleco/sdr-style";
import { useLayoutEffect, useRef } from "react";
import { loadTurnstile } from "../lib/turnstile";

export interface Challenge {
  sitekey: string;
  finish: (token?: string) => void;
}

async function renderChallenge(element: HTMLElement, challenge: Challenge, signal: AbortSignal) {
  const api = await loadTurnstile();
  if (signal.aborted) return;
  const fail = () => {
    if (!signal.aborted) challenge.finish();
    return true;
  };
  const id = api.render(element, {
    sitekey: challenge.sitekey,
    action: "waitlist_signup",
    size: element.clientWidth < 300 ? "compact" : "flexible",
    theme: readInitialTheme(),
    retry: "never",
    "response-field": false,
    callback: (token) => {
      if (!signal.aborted) challenge.finish(token);
    },
    "expired-callback": fail,
    "timeout-callback": fail,
    "error-callback": fail,
  });
  if (!id) return fail();
  signal.addEventListener("abort", () => {
    try {
      api.reset(id);
    } finally {
      api.remove(id);
    }
  });
}

export function WaitlistTurnstile({ challenge }: { challenge: Challenge }) {
  const container = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = container.current;
    if (!element) return;
    const controller = new AbortController();
    const fail = () => {
      if (!controller.signal.aborted) challenge.finish();
    };
    const timeout = window.setTimeout(fail, 120_000);
    void renderChallenge(element, challenge, controller.signal).catch(fail);
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [challenge]);

  return <div ref={container} />;
}
