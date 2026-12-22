import type { SdrTheme } from "@staleco/sdr-style";

export interface WidgetOptions {
  sitekey: string;
  action: "waitlist_signup";
  size: "compact" | "flexible";
  theme: SdrTheme;
  retry: "never";
  "response-field": false;
  callback: (token: string) => void;
  "expired-callback": () => void;
  "timeout-callback": () => void;
  "error-callback": () => boolean;
}

interface Turnstile {
  render: (element: HTMLElement, options: WidgetOptions) => string | undefined;
  reset: (id: string) => void;
  remove: (id: string) => void;
}

declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

export function waitlistSiteKey() {
  if (import.meta.env.VITE_WAITLIST_INTAKE !== "true") return;
  if (location.hostname !== "localhost" && location.hostname !== "127.0.0.1") return;
  const key: unknown = import.meta.env.VITE_TURNSTILE_SITE_KEY;
  if (import.meta.env.DEV && !key) return "1x00000000000000000000AA";
  if (typeof key !== "string" || !/^[a-zA-Z0-9_-]{3,100}$/.test(key)) return;
  const testKey = /^[123]x0+(?:AA|AB|BB|FF)$/.test(key);
  if (import.meta.env.DEV) return testKey ? key : undefined;
  return testKey ? undefined : key;
}

let loading: Promise<Turnstile> | undefined;

export function loadTurnstile(): Promise<Turnstile> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (loading) return loading;
  loading = new Promise<Turnstile>((resolve, reject) => {
    const script = document.createElement("script");
    const timeout = window.setTimeout(fail, 10_000);
    function fail() {
      window.clearTimeout(timeout);
      script.onload = null;
      script.onerror = null;
      script.remove();
      loading = undefined;
      reject(new Error("Verification could not load"));
    }
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.referrerPolicy = "no-referrer";
    script.onerror = fail;
    script.onload = () => {
      window.clearTimeout(timeout);
      if (window.turnstile) resolve(window.turnstile);
      else fail();
    };
    document.head.append(script);
  });
  return loading;
}
