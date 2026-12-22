import { ApiError } from "@staleco/sdr-api-client";
import { BrandLockup, Button, InlineAlert, LinkButton } from "@staleco/sdr-components";
import { useRouter } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { dashboardSignInUrl } from "../lib/accounts-url";
import styles from "./SessionNotice.module.css";

export function SessionNotice({ children, error }: { children: ReactNode; error?: boolean }) {
  return (
    <main className={styles.notice}>
      <BrandLockup />
      <InlineAlert tone={error ? "error" : "info"}>{children}</InlineAlert>
    </main>
  );
}

export function SessionError({ error }: { error: unknown }) {
  const router = useRouter();
  const status = error instanceof ApiError ? error.status : undefined;
  const { pathname, hash } = router.state.location;
  return (
    <SessionNotice error>
      {status === 401 ? (
        <>
          Your session could not be verified.
          <LinkButton href={dashboardSignInUrl(pathname, hash)}>Sign in again</LinkButton>
        </>
      ) : status === 403 ? (
        "You don’t have access to this workspace."
      ) : (
        <>
          {status === 429 ? "Too many requests. Try again later." : "Dashboard is unavailable."}
          <Button onClick={() => router.invalidate()}>Try again</Button>
        </>
      )}
    </SessionNotice>
  );
}
