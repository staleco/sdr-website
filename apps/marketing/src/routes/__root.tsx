import { SiteFooter, type SiteFooterProps, SiteHeader } from "@staleco/sdr-components/marketing";
import { Outlet, createRootRoute, useRouter } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { MarketingAnalytics, useMarketingInteraction } from "../components/MarketingAnalytics";
import { MarketingLink } from "../components/MarketingLink";
import { buildAccountsHref } from "../lib/accounts-url";
import { registrationAction } from "../lib/analytics/events";
import { intakeEnabled, registerEmail } from "../lib/waitlist";
import styles from "./__root.module.css";

export const Route = createRootRoute({
  component: RootLayout,
});

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function useWaitlist() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<SiteFooterProps["status"]>("idle");
  const pending = useRef<AbortController | null>(null);
  const track = useMarketingInteraction();
  const router = useRouter();
  useEffect(() => () => pending.current?.abort(), []);

  async function submit() {
    if (pending.current || status === "submitted") return;
    const address = email.trim();
    const valid = address.length <= 254 && EMAIL_PATTERN.test(address);
    if (!valid || !intakeEnabled()) {
      const result = valid ? "unavailable" : "error";
      setStatus(result);
      track?.(registrationAction(result));
      return;
    }
    const location = router.state.location;
    const request = new AbortController();
    pending.current = request;
    setStatus("submitting");
    const result = await registerEmail(address, request.signal);
    pending.current = null;
    if (request.signal.aborted) return;
    setStatus(result);
    if (result === "submitted") setEmail("");
    if (router.state.location === location) {
      track?.(registrationAction(result === "rateLimited" ? "unavailable" : result));
    }
  }

  return { email, status, setEmail, setStatus, submit };
}

function WaitlistFooter({ signInHref }: { signInHref: string }) {
  const { email, status, setEmail, setStatus, submit } = useWaitlist();
  return (
    <SiteFooter
      Link={MarketingLink}
      signInHref={signInHref}
      email={email}
      status={status}
      onEmailChange={(value) => {
        setEmail(value);
        setStatus("idle");
      }}
      onSubmit={submit}
    />
  );
}

export function RootLayout() {
  const signInHref = buildAccountsHref("/sign-in");
  return (
    <div className={styles.layout}>
      <MarketingAnalytics>
        <SiteHeader Link={MarketingLink} signInHref={signInHref} />
        <main className={styles.main}>
          <Outlet />
        </main>
        <WaitlistFooter signInHref={signInHref} />
      </MarketingAnalytics>
    </div>
  );
}
