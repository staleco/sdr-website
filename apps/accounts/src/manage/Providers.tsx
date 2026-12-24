import { InlineAlert, type Provider, ProviderMark } from "@staleco/sdr-components";
import { useState } from "react";
import styles from "./Manage.module.css";
import { Detail, Panel, useAction } from "./Panel";
import type { PageProps, User } from "./account";

const names = { github: "GitHub", google: "Google" };
const providers = ["github", "google"] as const;

function connected(user: User, provider: Provider) {
  return user.externalAccounts.find(
    (a) => a.provider === provider && a.verification?.status === "verified",
  );
}

function remainingMethods(user: User, removed: Provider) {
  const methods = providers
    .filter((provider) => provider !== removed && connected(user, provider))
    .map((provider) => names[provider]);
  if (user.passwordEnabled && user.primaryEmailAddress?.verification.status === "verified")
    methods.push("your verified email");
  return methods;
}

function disconnectMessage(user: User, removed: Provider) {
  const methods = remainingMethods(user, removed);
  return methods.length
    ? `You can still sign in with ${methods.join(" or ")}.`
    : "Review the remaining sign-in methods on your account.";
}

async function connect(user: User, provider: Provider) {
  const redirect = new URL("/manage", window.location.origin);
  redirect.searchParams.set("view", "providers");
  redirect.searchParams.set("linked", provider);
  const previous = user.externalAccounts.find((a) => a.provider === provider);
  const account = previous
    ? await previous.reauthorize({ redirectUrl: redirect.href })
    : await user.createExternalAccount({
        strategy: `oauth_${provider}`,
        redirectUrl: redirect.href,
      });
  const url = account.verification?.externalVerificationRedirectURL;
  if (!url || url.protocol !== "https:" || url.username || url.password)
    throw new Error("Authorization unavailable");
  window.location.assign(url.href);
}

interface ProviderAction {
  provider: Provider;
  disconnect: boolean;
}

function Confirmation({
  user,
  selection,
  close,
}: { user: User; selection: ProviderAction; close: (removed?: Provider) => void }) {
  const action = useAction();
  const { provider, disconnect } = selection;
  const name = names[provider];
  const account = connected(user, provider);
  const blocked = disconnect && !remainingMethods(user, provider).length;
  function confirm() {
    action.run(
      async () => {
        if (!disconnect) return connect(user, provider);
        if (!account || !remainingMethods(user, provider).length) throw new Error("Unavailable");
        await account.destroy();
        close(provider);
      },
      `Could not ${disconnect ? "disconnect" : "connect"} ${name}. Please try again.`,
    );
  }
  return (
    <Panel
      title={disconnect ? `Disconnect ${name}?` : `Connect ${name}`}
      description={
        blocked
          ? "Keep at least one verified sign-in method available."
          : disconnect
            ? `You won’t be able to sign in with ${name}. Your other sign-in methods will still work.`
            : `Continue to ${name} to authorize this account for sign-in.`
      }
      action={action}
      disabled={blocked || disconnect !== !!account}
      danger={disconnect}
      onBack={() => close()}
      submit={disconnect ? `Disconnect ${name}` : `Continue with ${name}`}
      onSubmit={confirm}
    >
      <Detail
        title={name}
        detail={account?.accountIdentifier() ?? "Authorize access"}
        leading={<ProviderMark provider={provider} />}
      />
      {blocked && (
        <InlineAlert>
          Set a password with a verified email or connect another sign-in method first.
        </InlineAlert>
      )}
    </Panel>
  );
}

export function Providers({
  user,
  go,
  selected,
  linked,
}: PageProps & { selected?: Provider; linked?: Provider }) {
  const [selection, select] = useState<ProviderAction | undefined>(() =>
    selected && connected(user, selected) ? { provider: selected, disconnect: true } : undefined,
  );
  const [removed, setRemoved] = useState<Provider>();
  const [callback, setCallback] = useState(linked);
  function close(provider?: Provider) {
    select(undefined);
    setCallback(undefined);
    setRemoved(provider);
  }
  if (selection) return <Confirmation user={user} selection={selection} close={close} />;
  const linkedAccount = callback && connected(user, callback);
  if (linkedAccount)
    return (
      <Panel
        title="Account connected"
        description={
          providers.every((provider) => connected(user, provider))
            ? "You can use either connected account to sign in."
            : `You can use ${linkedAccount.providerTitle()} to sign in.`
        }
        back="Edit profile"
        onBack={() => go("profile")}
      >
        <InlineAlert tone="success">{linkedAccount.providerTitle()} is connected.</InlineAlert>
      </Panel>
    );
  const title = removed ? `${names[removed]} disconnected` : "Connected accounts";
  return (
    <Panel
      title={title}
      description={
        removed
          ? disconnectMessage(user, removed)
          : "Manage the accounts you use to sign in to SDR."
      }
      back="Edit profile"
      onBack={() => go("profile")}
    >
      {callback && (
        <InlineAlert tone="error">
          Authorization was not completed. Try connecting again.
        </InlineAlert>
      )}
      {providers.map((provider) => {
        const account = connected(user, provider);
        const label = account ? "Disconnect" : "Connect";
        return (
          <Detail
            key={provider}
            title={names[provider]}
            detail={account?.accountIdentifier() || "Not connected"}
            leading={<ProviderMark provider={provider} />}
          >
            <button
              className={account ? styles.danger : undefined}
              type="button"
              aria-label={`${label} ${names[provider]}`}
              onClick={() => select({ provider, disconnect: !!account })}
            >
              {label}
            </button>
          </Detail>
        );
      })}
    </Panel>
  );
}
