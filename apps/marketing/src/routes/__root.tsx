import { SiteFooter, type SiteFooterProps, SiteHeader } from "@staleco/sdr-components/marketing";
import { Outlet, createRootRoute } from "@tanstack/react-router";
import { useState } from "react";
import { MarketingLink } from "../components/MarketingLink";
import { buildAccountsHref } from "../lib/accounts-url";
import styles from "./__root.module.css";

export const Route = createRootRoute({
  component: RootLayout,
});

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function WaitlistFooter({ signInHref }: { signInHref: string }) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<SiteFooterProps["status"]>("idle");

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
      onSubmit={() => setStatus(EMAIL_PATTERN.test(email.trim()) ? "unavailable" : "error")}
    />
  );
}

export function RootLayout() {
  const signInHref = buildAccountsHref("/sign-in");
  return (
    <div className={styles.layout}>
      <SiteHeader Link={MarketingLink} signInHref={signInHref} />
      <main className={styles.main}>
        <Outlet />
      </main>
      <WaitlistFooter signInHref={signInHref} />
    </div>
  );
}
