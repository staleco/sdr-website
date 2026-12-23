import { useNavigate, useRouterState } from "@tanstack/react-router";
import { createContext, useContext, useLayoutEffect, useRef, useState } from "react";

type LinkState = "invalid" | "ready" | "pending" | "error";
type LinkPath = "/verify" | "/unsubscribe";

// Strip a direct email link before the router starts loading route chunks. Hand off
// the fragment once, without putting it in the DOM, router state or browser storage.
export function captureWaitlistLink() {
  const path = location.pathname.replace(/\/$/, "");
  if ((path !== "/verify" && path !== "/unsubscribe") || !location.hash) return;
  let fragment = location.hash.slice(1);
  history.replaceState(history.state, "", path);
  return (destination: LinkPath) => {
    const value = destination === path ? fragment : "";
    fragment = "";
    return value;
  };
}

export const InitialWaitlistLink = createContext<ReturnType<typeof captureWaitlistLink>>(undefined);

function pendingDelay(ms: number, signal: AbortSignal) {
  if (!ms) return;
  return new Promise<void>((resolve) => {
    const finish = () => {
      clearTimeout(timer);
      signal.removeEventListener("abort", finish);
      resolve();
    };
    const timer = setTimeout(finish, ms);
    signal.addEventListener("abort", finish);
  });
}

export function useWaitlistLink<Result extends string>(
  path: LinkPath,
  submit: (token: string, signal: AbortSignal) => Promise<Result | "error">,
  minimumPendingMs = 0,
) {
  const hash = useRouterState({
    select: ({ location }) => location.pathname.replace(/\/$/, "") === path && location.hash,
  });
  const navigate = useNavigate();
  const takeInitial = useContext(InitialWaitlistLink);
  const token = useRef("");
  const request = useRef<AbortController | null>(null);
  const [status, setStatus] = useState<LinkState | Result>("invalid");

  useLayoutEffect(() => {
    const initial = takeInitial?.(path);
    const fragment = hash || initial;
    if (!fragment) return;
    request.current?.abort();
    request.current = null;
    token.current = /^[a-f0-9]{64}$/.test(fragment) ? fragment : "";
    setStatus(token.current ? "ready" : "invalid");
    if (hash) void navigate({ to: path, replace: true, hash: "" });
  }, [hash, navigate, path, takeInitial]);
  useLayoutEffect(() => () => request.current?.abort(), []);

  async function confirm() {
    if (!token.current || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setStatus("pending");
    const [result] = await Promise.all([
      submit(token.current, controller.signal),
      pendingDelay(minimumPendingMs, controller.signal),
    ]);
    if (controller.signal.aborted) return;
    request.current = null;
    if (result !== "error") token.current = "";
    setStatus(result);
    return result;
  }

  return { status, confirm };
}
