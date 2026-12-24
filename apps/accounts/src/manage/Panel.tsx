import { useReverification } from "@clerk/clerk-react";
import {
  Button,
  Icon,
  Avatar as IdentityAvatar,
  InlineAlert,
  InlineArrowButton,
} from "@staleco/sdr-components";
import { type ReactNode, useEffect, useRef, useState } from "react";
import styles from "./Manage.module.css";
import { type User, settingsUrl } from "./account";

export function Avatar({ user }: { user: User }) {
  return (
    <IdentityAvatar
      className={styles.avatar}
      name={user.fullName || user.username || user.primaryEmailAddress?.emailAddress || "Account"}
      src={user.hasImage ? user.imageUrl : undefined}
    />
  );
}

export function Attribution() {
  return (
    <footer className={styles.attribution}>
      <Icon name="lock" size={16} />
      Secured by Clerk
    </footer>
  );
}

export function Detail({
  title,
  detail,
  leading,
  children,
}: { title: string; detail?: ReactNode; leading?: ReactNode; children?: ReactNode }) {
  return (
    <div className={styles.detail}>
      {leading}
      <div>
        <strong>{title}</strong>
        {detail && <small>{detail}</small>}
      </div>
      {children}
    </div>
  );
}

type Action = () => Promise<void>;

export function useAction() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const busy = useRef(false);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  const verified = useReverification(async (action: Action) => {
    if (active.current) await action();
  });
  async function run(
    action: Action,
    message = "Could not save changes. Check your details and try again.",
  ) {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError("");
    try {
      await verified(action);
    } catch {
      if (active.current) setError(message);
    } finally {
      busy.current = false;
      if (active.current) setPending(false);
    }
  }
  return { run, pending, error, setError };
}

interface Props {
  title: string;
  description: string;
  children?: ReactNode;
  submit?: string;
  danger?: boolean;
  disabled?: boolean;
  onSubmit?: () => void;
  back?: string;
  onBack?: () => void;
  action?: ReturnType<typeof useAction>;
}

function Primary({ submit, disabled, danger, onSubmit }: Props) {
  if (!onSubmit)
    return (
      <a href={settingsUrl()} className={styles.primary}>
        Return to Settings <Icon name="arrow-right" size={16} />
      </a>
    );
  if (danger)
    return (
      <Button
        type="submit"
        className={styles.destructive}
        disabled={disabled}
        variant="destructive"
      >
        {submit}
      </Button>
    );
  return (
    <InlineArrowButton disabled={disabled} type="submit">
      {submit}
    </InlineArrowButton>
  );
}

export function Panel(props: Props) {
  const { title, description, children, action, back, onBack, onSubmit } = props;
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (heading.current?.textContent === title) heading.current.focus();
  }, [title]);
  return (
    <form
      className={styles.card}
      onSubmit={(event) => {
        event.preventDefault();
        if (!action?.pending && !props.disabled) onSubmit?.();
      }}
    >
      <header>
        <h1 tabIndex={-1} ref={heading}>
          {title}
        </h1>
        {description}
      </header>
      <fieldset disabled={action?.pending} aria-label={title}>
        {children}
        {action?.error && <InlineAlert tone="error">{action.error}</InlineAlert>}
      </fieldset>
      <Primary
        {...props}
        disabled={props.disabled || action?.pending}
        submit={action?.pending ? "Working…" : props.submit}
      />
      {onBack ? (
        <button type="button" onClick={onBack} disabled={action?.pending}>
          {back ?? "Cancel"}
        </button>
      ) : (
        onSubmit && <a href={settingsUrl()}>Back to Settings</a>
      )}
      <Attribution />
    </form>
  );
}
