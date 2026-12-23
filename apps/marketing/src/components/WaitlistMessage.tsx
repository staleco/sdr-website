import { Button, SplitTileAction } from "@staleco/sdr-components";
import { Link } from "@tanstack/react-router";
import { useLayoutEffect, useRef } from "react";
import styles from "./WaitlistMessage.module.css";

export interface Message {
  label: string;
  title: [string, string];
  detail: string;
  action: "confirm" | "leave" | "home" | "request" | "retry" | "verifying" | "leaving";
  icon: "verify" | "leave" | "pending" | "spinner" | "check" | "invalid" | "error";
  support?: boolean;
}

export const failure = {
  detail: "Please try again. If the problem continues, contact",
  support: true,
  action: "retry",
  icon: "error",
} as const;

const support = "support@sdr.staleco.com";

function Actions({ action, confirm }: { action: Message["action"]; confirm: () => void }) {
  if (action === "home" || action === "request") {
    const request = action === "request";
    return (
      <SplitTileAction
        treatment="split"
        className={styles.primary}
        label={request ? "Request a new link" : "Return to SDR"}
        icon="↗"
        renderLink={(props) => <Link {...props} to="/" hash={request ? "waitlist" : ""} />}
      />
    );
  }
  if (action === "verifying" || action === "leaving") {
    return (
      <Button variant="outline" className={styles.pending} disabled>
        {action === "verifying" ? "Verifying…" : "Unsubscribing…"}
      </Button>
    );
  }
  return (
    <>
      {action === "leave" ? (
        <Button variant="destructive" className={styles.leave} onClick={confirm}>
          Unsubscribe
        </Button>
      ) : (
        <SplitTileAction
          label={action === "retry" ? "Try again" : "Confirm my email"}
          className={styles.primary}
          treatment="split"
          onClick={confirm}
        />
      )}
      <Link className={styles.cancel} to="/">
        Cancel
      </Link>
    </>
  );
}

export function WaitlistMessage({ message, confirm }: { message: Message; confirm: () => void }) {
  const { label, title, detail, action, icon } = message;
  const heading = useRef<HTMLHeadingElement>(null);
  const previous = useRef(action);
  useLayoutEffect(() => {
    if (previous.current === "verifying" || previous.current === "leaving") {
      heading.current?.focus({ preventScroll: true });
    }
    previous.current = action;
  }, [action]);

  return (
    <section className={styles.page} aria-labelledby="waitlist-heading">
      <div className={styles.content}>
        <div className={styles.message}>
          <div className={styles.heading}>
            <output className={styles.status} data-icon={icon}>
              <span aria-hidden="true" />
              {label}
            </output>
            <h1 id="waitlist-heading" ref={heading} tabIndex={-1}>
              {title[0]} <br />
              {title[1]}
            </h1>
          </div>
          <div className={styles.rings} aria-hidden="true" />
          <p className={styles.detail} role={action === "retry" ? "alert" : undefined}>
            {detail}
            {message.support && (
              <>
                {" "}
                <a href={`mailto:${support}`}>{support}</a>.
              </>
            )}
          </p>
        </div>
        <div className={styles.actions}>
          <Actions action={action} confirm={confirm} />
        </div>
      </div>
    </section>
  );
}
