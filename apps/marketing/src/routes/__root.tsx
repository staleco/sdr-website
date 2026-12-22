import { SiteFooter, type SiteFooterProps, SiteHeader } from "@staleco/sdr-components/marketing";
import { Outlet, createRootRoute, useRouter, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { MarketingAnalytics, useMarketingInteraction } from "../components/MarketingAnalytics";
import { MarketingLink } from "../components/MarketingLink";
import { type Challenge, WaitlistTurnstile } from "../components/WaitlistTurnstile";
import { buildAccountsHref } from "../lib/accounts-url";
import { registrationFailure } from "../lib/analytics/events";
import { waitlistSiteKey } from "../lib/turnstile";
import { requestVerification } from "../lib/waitlist";
import styles from "./__root.module.css";

export const Route = createRootRoute({
  component: RootLayout,
});

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function useWaitlist() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<SiteFooterProps["status"]>("idle");
  const [challenge, setChallenge] = useState<Challenge>();
  const pending = useRef<AbortController | null>(null);
  const track = useMarketingInteraction();
  const router = useRouter();
  useEffect(() => () => pending.current?.abort(), []);

  async function submit() {
    if (pending.current || status === "submitted") return;
    const address = email.trim();
    const valid = address.length <= 254 && EMAIL_PATTERN.test(address);
    const sitekey = waitlistSiteKey();
    if (!valid || !sitekey) {
      const result = valid ? "unavailable" : "error";
      setStatus(result);
      track?.(registrationFailure(result));
      return;
    }
    const location = router.state.location;
    const request = new AbortController();
    pending.current = request;
    setStatus("verifying");
    const token = await new Promise<string | undefined>((finish) =>
      setChallenge({ sitekey, finish }),
    );
    if (request.signal.aborted) return;
    if (token) setStatus("submitting");
    const result = token
      ? await requestVerification(address, token, request.signal)
      : "verificationFailed";
    pending.current = null;
    if (request.signal.aborted) return;
    setChallenge(undefined);
    setStatus(result);
    if (result === "submitted") setEmail("");
    else if (router.state.location === location) track?.(registrationFailure(result));
  }

  return { email, status, setEmail, setStatus, submit, challenge };
}

function WaitlistFooter({ signInHref }: Pick<SiteFooterProps, "signInHref">) {
  const { email, status, setEmail, setStatus, submit, challenge } = useWaitlist();
  return (
    <SiteFooter
      Link={MarketingLink}
      signInHref={signInHref}
      email={email}
      status={status}
      verification={challenge && <WaitlistTurnstile challenge={challenge} />}
      onEmailChange={(value) => {
        setEmail(value);
        setStatus("idle");
      }}
      onSubmit={submit}
    />
  );
}

export function RootLayout() {
  const path = useRouterState({
    select: (state) => state.location.pathname.replace(/\/$/, ""),
  });
  const privateLink = path === "/unsubscribe" || path === "/verify";
  const signInHref = buildAccountsHref("/sign-in");
  const page = (
    <div className={styles.layout}>
      <SiteHeader Link={MarketingLink} signInHref={signInHref} />
      <main className={styles.main}>
        <Outlet />
      </main>
      {privateLink ? (
        <SiteFooter Link={MarketingLink} signInHref={signInHref} hideSignup />
      ) : (
        <WaitlistFooter signInHref={signInHref} />
      )}
    </div>
  );
  return path === "/unsubscribe" ? page : <MarketingAnalytics>{page}</MarketingAnalytics>;
}
