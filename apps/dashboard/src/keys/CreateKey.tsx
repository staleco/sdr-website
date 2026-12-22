import { InlineAlert, useMediaQuery } from "@staleco/sdr-components";
import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { PageHeader } from "../components/PageHeader";
import styles from "./CreateKey.module.css";
import { KeyForm } from "./KeyForm";
import { KeyResult } from "./KeyResult";
import { type CreatedKey, type KeyDraft, type KeySnapshot, summarize } from "./model";

interface CreateProps {
  snapshot: KeySnapshot | null;
  onMint?: (draft: KeyDraft, signal: AbortSignal) => Promise<CreatedKey>;
}

type MintState = "idle" | "pending" | "failed" | "cleared" | CreatedKey;

function useMint(onMint: CreateProps["onMint"]) {
  const [state, setState] = useState<MintState>("idle");
  const request = useRef<AbortController | null>(null);
  useEffect(() => {
    // A document restored from the browser's back/forward cache must not reveal a key.
    function hide() {
      request.current?.abort();
      flushSync(() => setState((current) => (current === "idle" ? current : "cleared")));
    }
    window.addEventListener("pagehide", hide);
    return () => {
      request.current?.abort();
      window.removeEventListener("pagehide", hide);
    };
  }, []);
  async function mint(draft: KeyDraft) {
    if (!onMint || request.current || (state !== "idle" && state !== "failed")) return;
    const controller = new AbortController();
    request.current = controller;
    setState("pending");
    try {
      const created = await onMint(draft, controller.signal);
      if (!controller.signal.aborted) setState(created);
    } catch {
      if (!controller.signal.aborted) setState("failed");
    } finally {
      request.current = null;
    }
  }
  return { state, mint, clear: () => setState("cleared") };
}

function BackToKeys({ snapshot }: Pick<CreateProps, "snapshot">) {
  const compact = useMediaQuery("(max-width: 74.99rem)");
  return (
    <>
      {!compact && snapshot && `${summarize(snapshot).active} / ${snapshot.limit} keys in use`}
      <Link className={styles.back} to="/keys">
        {compact ? "← API Keys" : "← Back to API Keys"}
      </Link>
    </>
  );
}

export function CreateKey({ snapshot, onMint }: CreateProps) {
  const navigate = useNavigate();
  const { state, mint, clear } = useMint(onMint);
  const result = typeof state === "object" ? state : null;
  function dismiss() {
    clear();
    void navigate({ to: "/keys", replace: true });
  }
  return (
    <div className={styles.page}>
      <PageHeader
        compact
        title="Mint API Key"
        description="Configure scopes and expiration, then copy your secret once."
        actions={<BackToKeys snapshot={snapshot} />}
      />
      <div className={styles.columns}>
        <section className={styles.configure}>
          <div className={styles.title}>
            <h2>Key Configuration</h2>
            New credential
          </div>
          {snapshot && onMint ? (
            <KeyForm
              snapshot={snapshot}
              onSubmit={mint}
              pending={state === "pending"}
              locked={!!result || state === "cleared"}
              failed={state === "failed"}
            />
          ) : (
            <InlineAlert>
              Key creation is unavailable. <Link to="/keys">Return to API Keys</Link>
            </InlineAlert>
          )}
        </section>
        <KeyResult
          result={result}
          connect={snapshot?.connect}
          dismissed={state === "cleared"}
          onDismiss={dismiss}
        />
      </div>
    </div>
  );
}
