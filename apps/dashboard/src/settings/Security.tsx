import { useReverification } from "@clerk/clerk-react";
import {
  Badge,
  Button,
  DataRow,
  InlineAlert,
  SessionRows,
  sessionName,
} from "@staleco/sdr-components";
import { useQuery } from "@tanstack/react-query";
import { useLayoutEffect, useRef, useState } from "react";
import type { AccountView } from "../lib/accounts-url";
import { accountKeys } from "../lib/query-keys";
import type { User } from "./Settings";
import styles from "./Settings.module.css";

type Session = Awaited<ReturnType<User["getSessions"]>>[number];

function RevokeDialog({
  device,
  close,
  refresh,
}: { device: Session; close: () => void; refresh: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const revoke = useReverification(async () => {
    if (!ref.current || device.status !== "active") throw new Error("Session unavailable");
    await device.revoke();
  });
  const [state, setState] = useState<"idle" | "pending" | "failed">("idle");
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  async function confirm() {
    setState("pending");
    ref.current?.close();
    try {
      await revoke();
      if (!ref.current) return;
      refresh();
      close();
    } catch {
      setState("failed");
      ref.current?.showModal();
    }
  }
  return (
    <dialog ref={ref} className={styles.dialog} aria-labelledby="revoke-title" onCancel={close}>
      <h2 id="revoke-title">Revoke session?</h2>
      <p>This signs out {sessionName(device)}. Your current browser will stay signed in.</p>
      {state === "failed" && (
        <InlineAlert tone="error">Could not revoke this session. Try again.</InlineAlert>
      )}
      <Button variant="outline" onClick={close}>
        Cancel
      </Button>
      <Button disabled={state === "pending"} variant="destructive" onClick={confirm}>
        Revoke session
      </Button>
    </dialog>
  );
}

interface Props {
  user: User;
  currentId: string;
  href: (view: AccountView) => string | undefined;
}

export function Security({ user, currentId, href }: Props) {
  const [selected, setSelected] = useState<Session>();
  const heading = useRef<HTMLHeadingElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (selected || !returnFocus.current) return;
    returnFocus.current.focus();
    returnFocus.current = null;
  }, [selected]);
  const devices = useQuery({
    queryKey: accountKeys.sessions(currentId),
    queryFn: async () => (await user.getSessions()).filter((s) => s.status === "active"),
    retry: false,
    gcTime: 0,
  });
  const active = devices.isError ? undefined : devices.data;
  return (
    <section className={styles.security}>
      <header>
        <h2 ref={heading} tabIndex={-1}>
          Security &amp; Sessions
        </h2>
        <a href={href("security")} aria-label="Manage security">
          {active ? `${active.length} active` : "Security"}
        </a>
      </header>
      <DataRow
        layout="preference"
        label="Multi-Factor Authentication"
        description={
          user.totpEnabled
            ? "TOTP Authenticator app enabled for portal sign-in."
            : "Protect your sign-in with an authenticator app."
        }
      >
        {user.totpEnabled && <Badge size="small">Enabled</Badge>}
        <a className={styles.control} href={href("mfa")}>
          Manage
        </a>
      </DataRow>
      {devices.isPending && <output>Loading sessions…</output>}
      {devices.isError && (
        <InlineAlert tone="error">
          Sessions are unavailable.{" "}
          <button type="button" onClick={() => devices.refetch()}>
            Try again
          </button>
        </InlineAlert>
      )}
      {active?.length === 0 && <p>No active sessions reported.</p>}
      {active && (
        <SessionRows
          sessions={active}
          currentId={currentId}
          onRevoke={(device) => {
            returnFocus.current =
              document.activeElement instanceof HTMLButtonElement
                ? document.activeElement
                : heading.current;
            setSelected(device);
          }}
          disabled={!!selected}
        />
      )}
      {selected && selected.id !== currentId && (
        <RevokeDialog
          device={selected}
          close={() => setSelected(undefined)}
          refresh={() => {
            returnFocus.current = heading.current;
            devices.refetch();
          }}
        />
      )}
    </section>
  );
}
