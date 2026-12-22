import { CodePanel, SecretReveal, useMediaQuery } from "@staleco/sdr-components";
import { useEffect, useRef } from "react";
import styles from "./CreateKey.module.css";
import { ScopeBadges } from "./KeyCells";
import type { CreatedKey, KeySnapshot } from "./model";

function ConnectionExamples({ connect }: Pick<KeySnapshot, "connect">) {
  const mobile = useMediaQuery("(max-width: 47.99rem)");
  return (
    <div className={styles.examples}>
      Connect immediately
      <CodePanel label="SDR CLI" code={connect.command} highlight="${SDR_API_KEY}" />
      <CodePanel
        label="Remote MCP"
        format="configuration"
        highlight="${SDR_API_KEY}"
        code={mobile ? connect.compactConfiguration : connect.configuration}
      />
    </div>
  );
}

interface ResultProps {
  result: CreatedKey | null;
  connect?: KeySnapshot["connect"];
  onDismiss: () => void;
  dismissed: boolean;
}

export function KeyResult({ result, connect, onDismiss, dismissed }: ResultProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (result) heading.current?.focus();
  }, [result]);
  return (
    <section className={styles.result}>
      <div className={styles.title}>
        <h2 ref={heading} tabIndex={-1}>
          {result ? "Key Created" : "API Secret"}
        </h2>
        <span>Shown once</span>
      </div>
      {result ? (
        <>
          <div className={styles.meta}>
            <div>
              {result.key.name}
              <small>{result.key.expires}</small>
            </div>
            <ScopeBadges scopes={result.key.scopes} />
          </div>
          <SecretReveal
            secret={result.secret}
            onDismiss={onDismiss}
            dismissHint="Clears secret from view"
            warning={`Only the masked key (${result.key.masked}) will be visible in your inventory. If you lose this secret, revoke the key and mint a replacement.`}
          >
            {connect && <ConnectionExamples connect={connect} />}
          </SecretReveal>
        </>
      ) : (
        <p>
          {dismissed
            ? "Secret cleared from view."
            : "After creation, copy and save your key before leaving this page."}
        </p>
      )}
    </section>
  );
}
