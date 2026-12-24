import { InlineAlert, TextField } from "@staleco/sdr-components";
import { useEffect, useRef, useState } from "react";
import styles from "./Manage.module.css";
import { Avatar, Detail, Panel, useAction } from "./Panel";
import type { PageProps, User } from "./account";

function Picture({ user, back, done }: { user: User; back: () => void; done: () => void }) {
  const action = useAction();
  const input = useRef<HTMLInputElement>(null);
  const [image, setImage] = useState<{ file: File; url: string }>();
  useEffect(
    () => () => {
      if (image) URL.revokeObjectURL(image.url);
    },
    [image],
  );
  function select(file?: File) {
    if (!file) return;
    action.setError("");
    if (
      !["image/png", "image/jpeg"].includes(file.type) ||
      file.size > 10 * 1024 * 1024 ||
      !file.size
    ) {
      action.setError("Choose a JPG or PNG up to 10 MB.");
      return;
    }
    setImage({ file, url: URL.createObjectURL(file) });
  }
  function submit() {
    if (!image) return input.current?.click();
    action.run(async () => {
      await user.setProfileImage({ file: image.file });
      done();
    }, "Could not upload this image. Choose a different JPG or PNG and try again.");
  }
  return (
    <Panel
      title={image ? "Preview picture" : "Profile picture"}
      description={
        image
          ? "Check how your picture will look before saving."
          : "Choose a JPG or PNG. Your picture will appear in a circle."
      }
      action={action}
      submit={image ? "Save picture" : "Choose image"}
      onSubmit={submit}
      onBack={back}
    >
      <input
        hidden
        ref={input}
        type="file"
        accept="image/jpeg,image/png"
        aria-label="Profile picture file"
        onChange={(e) => {
          select(e.currentTarget.files?.[0]);
          e.currentTarget.value = "";
        }}
      />
      {image ? (
        <>
          <img
            className={styles.preview}
            src={image.url}
            alt="New profile preview"
            onError={() => {
              setImage(undefined);
              action.setError("This image could not be opened.");
            }}
          />
          <button type="button" onClick={() => input.current?.click()}>
            Choose another image
          </button>
        </>
      ) : (
        <div className={styles.picture}>
          <Avatar user={user} />
        </div>
      )}
    </Panel>
  );
}

export function Profile({ user, go }: PageProps) {
  const [first, setFirst] = useState(user.firstName ?? "");
  const [last, setLast] = useState(user.lastName ?? "");
  const [step, setStep] = useState<"edit" | "picture" | "saved" | "uploaded">("edit");
  const edited = first !== (user.firstName ?? "") || last !== (user.lastName ?? "");
  const action = useAction();
  const providers = user.externalAccounts
    .filter((a) => a.verification?.status === "verified")
    .map((a) => a.providerTitle());
  function save() {
    if (!first.trim() && !last.trim()) return action.setError("Enter a first or last name.");
    action.run(async () => {
      await user.update({ firstName: first.trim(), lastName: last.trim() });
      setStep("saved");
    });
  }
  if (step === "picture")
    return <Picture user={user} back={() => setStep("edit")} done={() => setStep("uploaded")} />;
  if (step === "saved" || step === "uploaded")
    return (
      <Panel
        title="Profile updated"
        description={
          step === "uploaded"
            ? "Your picture has been saved. Save name changes separately."
            : "Your changes have been saved to your account."
        }
        back="Edit profile"
        onBack={() => setStep("edit")}
      >
        <InlineAlert tone="success">Profile changes saved.</InlineAlert>
      </Panel>
    );
  return (
    <Panel
      title="Edit profile"
      description={
        edited
          ? "Save your changes to update your display name."
          : "Choose how your name and picture appear in SDR."
      }
      action={action}
      submit="Save changes"
      onSubmit={save}
    >
      <Detail
        title="Profile picture"
        detail={user.hasImage ? "Current picture" : "Using initials"}
        leading={<Avatar user={user} />}
      >
        <button type="button" onClick={() => setStep("picture")}>
          Change
        </button>
      </Detail>
      <TextField
        label="First name"
        autoComplete="given-name"
        value={first}
        onChange={(e) => setFirst(e.target.value)}
      />
      <TextField
        label="Last name"
        autoComplete="family-name"
        value={last}
        onChange={(e) => setLast(e.target.value)}
      />
      <Detail
        title="Email addresses"
        detail={user.primaryEmailAddress?.emailAddress ?? "No primary email"}
      >
        <button type="button" aria-label="Manage email addresses" onClick={() => go("emails")}>
          Manage
        </button>
      </Detail>
      <Detail title="Connected accounts" detail={providers.join(" and ") || "None connected"}>
        <button
          type="button"
          aria-label="Manage connected accounts"
          onClick={() => go("providers")}
        >
          Manage
        </button>
      </Detail>
    </Panel>
  );
}
