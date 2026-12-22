import { BrandMark, Button, Card } from "@staleco/sdr-components";
import { Link, createFileRoute, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { removeFromWaitlist } from "../lib/waitlist";
import styles from "./unsubscribe.module.css";

export const Route = createFileRoute("/unsubscribe")({
  component: UnsubscribePage,
});

type Status = "invalid" | "ready" | "pending" | "error" | "done";

function useUnsubscribe() {
  const hash = useRouterState({ select: (state) => state.location.hash });
  const navigate = Route.useNavigate();
  const token = useRef("");
  const request = useRef<AbortController | null>(null);
  const [status, setStatus] = useState<Status>("invalid");

  useEffect(() => {
    if (!hash) return;
    request.current?.abort();
    request.current = null;
    token.current = /^[a-f0-9]{64}$/.test(hash) ? hash : "";
    setStatus(token.current ? "ready" : "invalid");
    void navigate({ to: "/unsubscribe", replace: true, hash: "" });
  }, [hash, navigate]);
  useEffect(() => () => request.current?.abort(), []);

  async function confirm() {
    if (!token.current || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setStatus("pending");
    const accepted = await removeFromWaitlist(token.current, controller.signal);
    if (controller.signal.aborted) return;
    request.current = null;
    if (accepted) token.current = "";
    setStatus(accepted ? "done" : "error");
  }
  return { status, confirm };
}

function UnsubscribePage() {
  const { status, confirm } = useUnsubscribe();
  const actionable = status !== "invalid" && status !== "done";
  return (
    <main className={styles.page}>
      <Card className={styles.panel} bevel="mint">
        <Link to="/" aria-label="SDR home">
          <BrandMark tag="WAITLIST" />
        </Link>
        <h1>Leave the SDR waitlist</h1>
        {status === "invalid" && (
          <p>Open the full unsubscribe link in your waitlist email, or reply to request removal.</p>
        )}
        <output>
          {status === "done" && "Any waitlist entry linked to this email has been removed."}
          {actionable && "Unsubscribing stops waitlist updates and invitations to this address."}
        </output>
        {status === "error" && (
          <p role="alert">We couldn’t confirm removal. Please try again or reply to your email.</p>
        )}
        <div className={styles.actions}>
          {actionable && (
            <Button onClick={confirm} disabled={status === "pending"}>
              {status === "pending" ? "Unsubscribing…" : "Unsubscribe"}
            </Button>
          )}
          <Link to="/">{actionable ? "Cancel" : "Return to SDR"}</Link>
        </div>
      </Card>
    </main>
  );
}
