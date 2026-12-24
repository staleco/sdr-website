import { TextField, VerificationCode } from "@staleco/sdr-components";
import { useEffect, useState } from "react";
import styles from "./Manage.module.css";
import { Detail, Panel, useAction } from "./Panel";
import type { PageProps, User } from "./account";

type Email = User["emailAddresses"][number];
type Step =
  | { type: "list" | "add" }
  | { type: "verify" | "primary" | "remove" | "verified"; email: Email }
  | { type: "changed"; primary: Email; previous?: Email }
  | { type: "removed"; address: string };
type Navigate = (step: Step) => void;
type Props = { user: User; next: Navigate };

function canRemove(user: User, email: Email) {
  const primary = user.primaryEmailAddress;
  return (
    primary?.verification.status === "verified" && primary.id !== email.id && !email.linkedTo.length
  );
}

function PrimaryAddress({ email }: { email?: Email | null }) {
  if (!email) return null;
  return (
    <Detail
      title={email.emailAddress}
      detail={email.verification.status === "verified" ? "Verified" : "Unverified"}
    >
      <span className={styles.status}>Primary</span>
    </Detail>
  );
}

function EmailList({ user, next, back }: Props & { back: () => void }) {
  const action = useAction();
  function send(email: Email) {
    action.run(async () => {
      await email.prepareVerification({ strategy: "email_code" });
      next({ type: "verify", email });
    }, "Could not send the verification code. Try again.");
  }
  return (
    <Panel
      title="Email addresses"
      description="Use a verified address to sign in. Your primary address receives account emails."
      action={action}
      submit="Add email address"
      onSubmit={() => next({ type: "add" })}
      onBack={back}
    >
      {user.emailAddresses.map((email) => {
        const verified = email.verification.status === "verified";
        return (
          <Detail
            key={email.id}
            title={email.emailAddress}
            detail={verified ? "Verified" : "Unverified"}
          >
            {user.primaryEmailAddressId === email.id ? (
              <span className={styles.status}>Primary</span>
            ) : (
              <div className={styles.options}>
                {verified ? (
                  <button type="button" onClick={() => next({ type: "primary", email })}>
                    Make primary
                  </button>
                ) : (
                  <button type="button" onClick={() => send(email)}>
                    Verify
                  </button>
                )}
                {canRemove(user, email) && (
                  <button
                    className={styles.danger}
                    type="button"
                    onClick={() => next({ type: "remove", email })}
                  >
                    Remove
                  </button>
                )}
              </div>
            )}
          </Detail>
        );
      })}
    </Panel>
  );
}

function AddEmail({ user, next }: Props) {
  const [address, setAddress] = useState("");
  const action = useAction();
  function send() {
    action.run(async () => {
      const email =
        user.emailAddresses.find(
          (e) => e.emailAddress.toLowerCase() === address.trim().toLowerCase(),
        ) ?? (await user.createEmailAddress({ email: address.trim() }));
      if (email.verification.status === "verified")
        return action.setError("This address is already verified.");
      await email.prepareVerification({ strategy: "email_code" });
      next({ type: "verify", email });
    }, "Could not add this email address. Check the address and try again.");
  }
  return (
    <Panel
      title="Add email address"
      description="We’ll send a verification code to this address."
      action={action}
      submit="Send code"
      onSubmit={send}
      onBack={() => next({ type: "list" })}
    >
      <TextField
        type="email"
        required
        label="New email address"
        value={address}
        onChange={(e) => setAddress(e.target.value)}
      />
    </Panel>
  );
}

function Verify({ email, next }: { email: Email; next: Navigate }) {
  const [code, setCode] = useState("");
  const [delivery, setDelivery] = useState<"initial" | "resent" | "retry">("initial");
  useEffect(() => {
    if (delivery !== "resent") return;
    const timer = window.setTimeout(() => setDelivery("retry"), 30_000);
    return () => window.clearTimeout(timer);
  }, [delivery]);
  const action = useAction();
  function resend() {
    action.run(async () => {
      await email.prepareVerification({ strategy: "email_code" });
      setCode("");
      setDelivery("resent");
    }, "Could not resend the code. Try again later.");
  }
  function verify() {
    if (delivery === "resent") setDelivery("retry");
    action.run(async () => {
      const result = await email.attemptVerification({ code });
      if (result.verification.status !== "verified") throw new Error("Not verified");
      next({ type: "verified", email: result });
    }, "This code is invalid or has expired. Try the latest code or request a new one.");
  }
  return (
    <Panel
      title={delivery === "initial" ? "Verify your email" : "New code sent"}
      description={
        delivery === "initial"
          ? `Enter the six-digit code sent to ${email.emailAddress}.`
          : `Use the latest code sent to ${email.emailAddress}.`
      }
      action={action}
      submit="Verify email"
      onSubmit={verify}
      disabled={code.length !== 6}
      onBack={() => next({ type: "list" })}
    >
      <VerificationCode value={code} onChange={setCode} />
      {delivery !== "resent" && (
        <button type="button" onClick={resend}>
          Resend code
        </button>
      )}
    </Panel>
  );
}

function Confirm({ user, step, next }: Props & { step: Extract<Step, { email: Email }> }) {
  const action = useAction();
  const remove = step.type === "remove";
  const { email } = step;
  function confirm() {
    action.run(async () => {
      const address = user.emailAddresses.find((a) => a.id === email.id);
      if (!address || address.id === user.primaryEmailAddressId) throw new Error("Invalid address");
      if (remove) {
        if (!canRemove(user, address)) throw new Error("Address unavailable");
        await address.destroy();
        return next({ type: "removed", address: address.emailAddress });
      }
      if (address.verification.status !== "verified") throw new Error("Address unavailable");
      const previous = user.primaryEmailAddress ?? undefined;
      await user.update({ primaryEmailAddressId: address.id });
      next({ type: "changed", primary: address, previous });
    }, "Could not update this address. Review your email addresses and try again.");
  }
  return (
    <Panel
      title={remove ? "Remove email?" : "Change primary email?"}
      description={
        remove
          ? `You won’t be able to sign in with ${email.emailAddress} anymore.`
          : `Account emails will go to ${email.emailAddress}. You can still sign in with either address.`
      }
      danger={remove}
      action={action}
      submit={remove ? "Remove email" : "Confirm change"}
      onSubmit={confirm}
      onBack={() => next({ type: "list" })}
    >
      {!remove && (
        <Detail title="Current primary" detail={user.primaryEmailAddress?.emailAddress} />
      )}
      {remove ? (
        <Detail title={email.emailAddress} detail="Secondary address" />
      ) : (
        <Detail title="New primary" detail={email.emailAddress}>
          {email.verification.status === "verified" && (
            <span className={styles.status}>Verified</span>
          )}
        </Detail>
      )}
    </Panel>
  );
}

export function Emails({ user, go }: PageProps) {
  const [step, next] = useState<Step>({ type: "list" });
  switch (step.type) {
    case "list":
      return <EmailList user={user} next={next} back={() => go("profile")} />;
    case "add":
      return <AddEmail user={user} next={next} />;
    case "verify":
      return <Verify email={step.email} next={next} />;
    case "remove":
    case "primary":
      return <Confirm user={user} step={step} next={next} />;
    case "verified":
      return (
        <Panel
          title="Email verified"
          description="You can now sign in with either address."
          submit="Make primary"
          onSubmit={() => next({ type: "primary", email: step.email })}
          onBack={() => next({ type: "list" })}
        >
          <PrimaryAddress email={user.primaryEmailAddress} />
          <Detail title={step.email.emailAddress} detail="Verified">
            {canRemove(user, step.email) && (
              <button
                type="button"
                className={styles.danger}
                onClick={() => next({ type: "remove", email: step.email })}
              >
                Remove
              </button>
            )}
          </Detail>
        </Panel>
      );
    case "changed":
    case "removed":
      return (
        <Panel
          title={step.type === "changed" ? "Primary email changed" : "Email removed"}
          description={
            step.type === "changed"
              ? `Future account emails will go to ${step.primary.emailAddress}.`
              : user.primaryEmailAddress
                ? `Your primary address is still ${user.primaryEmailAddress.emailAddress}.`
                : `${step.address} was removed.`
          }
          back="Manage email addresses"
          onBack={() => next({ type: "list" })}
        >
          <PrimaryAddress
            email={step.type === "changed" ? step.primary : user.primaryEmailAddress}
          />
          {step.type === "changed" && step.previous && (
            <Detail
              title={step.previous.emailAddress}
              detail={step.previous.verification.status === "verified" ? "Verified" : "Unverified"}
            />
          )}
        </Panel>
      );
  }
}
