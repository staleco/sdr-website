import { InlineAlert, PasswordField, TextField, VerificationCode } from "@staleco/sdr-components";
import { useState } from "react";
import styles from "./Manage.module.css";
import { Detail, Panel, useAction } from "./Panel";
import { useSessions } from "./Sessions";
import type { PageProps } from "./account";

export function Security({ user, go }: PageProps) {
  const sessions = useSessions(user);
  return (
    <Panel
      title="Security"
      description="Manage your password, sign-in protection and active sessions."
      back="Edit profile"
      onBack={() => go("profile")}
    >
      <Detail title="Password" detail={user.passwordEnabled ? "Password set" : "No password set"}>
        <button type="button" onClick={() => go("password")}>
          {user.passwordEnabled ? "Change" : "Set password"}
        </button>
      </Detail>
      <Detail
        title="Two-step verification"
        detail={user.totpEnabled ? "Authenticator app" : "Authenticator not configured"}
      >
        <button type="button" onClick={() => go("mfa")}>
          Manage
        </button>
      </Detail>
      <Detail
        title="Active sessions"
        detail={
          sessions.devices
            ? `${sessions.devices.length} active`
            : sessions.failed
              ? "Unavailable"
              : "Loading…"
        }
      >
        <button type="button" onClick={() => go("sessions")}>
          Review
        </button>
      </Detail>
    </Panel>
  );
}

export function Password({ user, go }: PageProps) {
  const action = useAction();
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [done, setDone] = useState(false);
  function save() {
    if (password !== confirmation) return action.setError("Passwords do not match.");
    action.run(async () => {
      await user.updatePassword({
        currentPassword: user.passwordEnabled ? current : undefined,
        newPassword: password,
      });
      setPassword("");
      setConfirmation("");
      setCurrent("");
      setDone(true);
    }, "Check your current password and choose a strong new password that hasn’t been compromised.");
  }
  if (done)
    return (
      <Panel
        title="Password changed"
        description="Use your new password the next time you sign in."
        back="Back to security"
        onBack={() => go("security")}
      >
        <InlineAlert tone="success">New password saved.</InlineAlert>
      </Panel>
    );
  return (
    <Panel
      title={user.passwordEnabled ? "Change password" : "Set password"}
      description="Use a unique password you don’t use on other sites."
      action={action}
      submit="Save password"
      onSubmit={save}
      onBack={() => go("security")}
    >
      {user.passwordEnabled && (
        <PasswordField
          label="Current password"
          required
          autoComplete="current-password"
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
        />
      )}
      <PasswordField
        label="New password"
        autoComplete="new-password"
        required
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      <PasswordField
        label="Confirm new password"
        autoComplete="new-password"
        required
        value={confirmation}
        onChange={(e) => setConfirmation(e.target.value)}
      />
    </Panel>
  );
}

type Enrollment = { secret: string } | { backup: string[] };

function Setup({
  user,
  secret,
  change,
}: {
  user: PageProps["user"];
  secret: string;
  change: (enrollment?: Enrollment) => void;
}) {
  const action = useAction();
  const [code, setCode] = useState("");
  function enable() {
    action.run(async () => {
      const result = await user.verifyTOTP({ code });
      if (!result.verified) throw new Error("Not verified");
      change({ backup: result.backupCodes ?? [] });
    }, "Could not verify that code. Enter the latest code from your app.");
  }
  return (
    <Panel
      title="Set up authenticator"
      description="Add an account in your authenticator app. Enter the setup key below, then enter the code from the app."
      submit="Verify and enable"
      disabled={code.length !== 6}
      action={action}
      onSubmit={enable}
      onBack={() => change()}
    >
      <TextField
        label="Setup key"
        readOnly
        value={secret}
        autoComplete="off"
        onFocus={(e) => e.target.select()}
      />
      <VerificationCode value={code} onChange={setCode} />
    </Panel>
  );
}

function Recovery({ backup, go }: { backup: string[]; go: PageProps["go"] }) {
  return (
    <Panel
      title="Verification is on"
      description="Use a code from your authenticator app each time you sign in."
      back="Back to security"
      onBack={() => go("security")}
    >
      <Detail title="Authenticator app" detail="Time-based codes">
        <span className={styles.status}>Enabled</span>
      </Detail>
      {backup.length > 0 && (
        <InlineAlert heading="Save your backup codes">
          Store these somewhere safe. They won’t be shown again.<pre>{backup.join("\n")}</pre>
        </InlineAlert>
      )}
    </Panel>
  );
}

export function Authenticator({ user, go }: PageProps) {
  const action = useAction();
  const [enrollment, change] = useState<Enrollment>();
  const [confirm, setConfirm] = useState(false);
  function start() {
    action.run(async () => {
      const result = await user.createTOTP();
      if (!result.secret) throw new Error("No key");
      change({ secret: result.secret });
    }, "Authenticator setup is unavailable. Check your account requirements and try again.");
  }
  if (enrollment)
    return "secret" in enrollment ? (
      <Setup user={user} secret={enrollment.secret} change={change} />
    ) : (
      <Recovery backup={enrollment.backup} go={go} />
    );
  if (!user.totpEnabled)
    return (
      <Panel
        title={user.twoFactorEnabled ? "Authenticator is off" : "Verification is off"}
        description="Add a second step to protect your account if someone learns your password."
        submit="Set up authenticator"
        action={action}
        onSubmit={start}
        onBack={() => go("security")}
        back="Manage security"
      >
        <Detail title="Authenticator app" detail="Not configured" />
      </Panel>
    );
  if (confirm) return <DisableAuthenticator user={user} close={() => setConfirm(false)} />;
  return (
    <Panel
      title="Two-step verification"
      description="After your password, enter a code from your authenticator app to sign in."
      submit="Manage security"
      onSubmit={() => go("security")}
    >
      <Detail title="Authenticator app" detail="Enabled">
        <button className={styles.danger} type="button" onClick={() => setConfirm(true)}>
          Turn off
        </button>
      </Detail>
    </Panel>
  );
}

function DisableAuthenticator({ user, close }: { user: PageProps["user"]; close: () => void }) {
  const action = useAction();
  return (
    <Panel
      title="Turn off two-step verification?"
      description="Your authenticator will no longer be required at sign-in. This makes your account less secure."
      submit="Turn off verification"
      action={action}
      danger
      onBack={close}
      onSubmit={() =>
        action.run(async () => {
          await user.disableTOTP();
          close();
        }, "Could not turn off your authenticator. Try again.")
      }
    >
      <Detail title="Authenticator app" detail="Time-based codes">
        <span className={styles.status}>Enabled</span>
      </Detail>
    </Panel>
  );
}
