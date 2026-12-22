import { useClerk } from "@clerk/clerk-react";
import { InlineAlert, type Provider } from "@staleco/sdr-components";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { AccountsShell } from "../components/AccountsShell";
import { resolveDashboardUrl } from "../lib/redirect";
import { Emails } from "./Emails";
import styles from "./Manage.module.css";
import { Attribution, Avatar } from "./Panel";
import { Profile } from "./Profile";
import { Providers } from "./Providers";
import { Authenticator, Password, Security } from "./Security";
import { Sessions } from "./Sessions";
import type { PageProps, User, View } from "./account";

function AccountMenu({ user, go }: PageProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { signOut } = useClerk();
  const [failure, setFailure] = useState(false);
  const close = () => dialog.current?.close();
  async function exit() {
    try {
      await signOut({ redirectUrl: "/" });
    } catch {
      setFailure(true);
    }
  }
  function navigate(next: View) {
    close();
    go(next);
  }
  return (
    <>
      <MenuTrigger user={user} open={() => dialog.current?.showModal()} />
      <dialog
        ref={dialog}
        className={styles.menu}
        aria-label="Account menu"
        onClick={(event) => {
          if (event.target === dialog.current) close();
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") close();
        }}
      >
        <div>
          <Avatar user={user} />
          <strong>{user.fullName || user.username || "Your account"}</strong>
          {user.primaryEmailAddress?.emailAddress}
          <button type="button" onClick={() => navigate("profile")}>
            Edit profile
          </button>
          <button type="button" onClick={() => navigate("security")}>
            Security
          </button>
          <button type="button" onClick={exit}>
            Sign out
          </button>
          {failure && <InlineAlert tone="error">Could not sign out. Try again.</InlineAlert>}
          <button type="button" onClick={close}>
            Close menu
          </button>
          <Attribution />
        </div>
      </dialog>
    </>
  );
}

function MenuTrigger({ user, open }: { user: User; open: () => void }) {
  return (
    <>
      <a className={styles.dashboard} href={resolveDashboardUrl()}>
        Dashboard
      </a>
      <button
        className={styles.trigger}
        type="button"
        aria-label="Account menu"
        aria-haspopup="dialog"
        onClick={open}
      >
        <Avatar user={user} />
      </button>
    </>
  );
}

interface Props {
  user: User;
  currentId: string;
  initial: View;
  linked?: Provider;
}

function Screen({
  view,
  currentId,
  linked,
  ...props
}: PageProps & { view: View; currentId: string; linked?: Provider }) {
  switch (view) {
    case "profile":
      return <Profile {...props} />;
    case "emails":
      return <Emails {...props} />;
    case "security":
      return <Security {...props} />;
    case "password":
      return <Password {...props} />;
    case "mfa":
      return <Authenticator {...props} />;
    case "sessions":
      return <Sessions {...props} currentId={currentId} />;
    case "providers":
      return <Providers {...props} linked={linked} />;
    case "github":
    case "google":
      return <Providers {...props} selected={view} />;
  }
}

export function Manage({ user, currentId, initial, linked }: Props) {
  const [view, go] = useState(initial);
  const [generation, reset] = useState(0);
  useEffect(() => {
    function clear() {
      // Clear sensitive fields before the browser can freeze this document in the back cache.
      flushSync(() => {
        reset((value) => value + 1);
        go("profile");
      });
    }
    window.addEventListener("pagehide", clear);
    return () => window.removeEventListener("pagehide", clear);
  }, []);
  return (
    <AccountsShell
      accountMenu={
        <AccountMenu
          user={user}
          go={(next) => {
            reset((value) => value + 1);
            go(next);
          }}
        />
      }
    >
      <div className={styles.stage} data-sdr-artwork="">
        <Screen
          key={`${generation}:${view}`}
          view={view}
          currentId={currentId}
          linked={view === initial ? linked : undefined}
          user={user}
          go={go}
        />
      </div>
    </AccountsShell>
  );
}
