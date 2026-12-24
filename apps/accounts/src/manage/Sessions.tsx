import { InlineAlert, SessionRows, sessionActivity, sessionName } from "@staleco/sdr-components";
import { useCallback, useEffect, useRef, useState } from "react";
import { Detail, Panel, useAction } from "./Panel";
import type { PageProps, User } from "./account";

type Session = Awaited<ReturnType<User["getSessions"]>>[number];

function sessionLabel(device: Session) {
  const browser = device.latestActivity?.browserName?.trim();
  return browser === "SDR CLI" ? "CLI" : browser || "session";
}

function sessionSummary(devices: Session[] | undefined, currentId: string, revoked?: string) {
  const description = "Review where you’re signed in. Revoke any session you don’t recognize.";
  if (!revoked) return { title: "Active sessions", description };
  if (devices?.length === 1 && devices[0]?.id === currentId)
    return { title: "Session revoked", description: "You’re now signed in only on this device." };
  return {
    title: revoked === "session" ? "Session revoked" : `${revoked} session revoked`,
    description: devices?.length
      ? `${devices.length === 2 ? "Two" : devices.length} ${devices.length === 1 ? "session is" : "sessions are"} still active.`
      : description,
  };
}

export function useSessions(user: User) {
  const [devices, setDevices] = useState<Session[]>();
  const [failed, setFailed] = useState(false);
  const latest = useRef(0);
  const reload = useCallback(async () => {
    const request = ++latest.current;
    setFailed(false);
    setDevices(undefined);
    try {
      const sessions = await user.getSessions();
      if (latest.current === request) setDevices(sessions.filter((s) => s.status === "active"));
    } catch {
      if (latest.current === request) setFailed(true);
    }
  }, [user]);
  useEffect(() => {
    reload();
    return () => {
      latest.current++;
    };
  }, [reload]);
  return { devices, failed, reload };
}

export function Sessions({ user, go, currentId }: PageProps & { currentId: string }) {
  const { devices, failed, reload } = useSessions(user);
  const [selected, select] = useState<Session>();
  const [revoked, setRevoked] = useState<string>();
  const action = useAction();
  function confirm() {
    if (!selected || selected.id === currentId || selected.status !== "active") return;
    action.run(async () => {
      await selected.revoke();
      select(undefined);
      setRevoked(sessionLabel(selected));
      reload();
    }, "Could not revoke this session. Review your sessions and try again.");
  }
  if (selected && selected.id !== currentId) {
    const label = sessionLabel(selected);
    const subject = label === "CLI" ? "the CLI" : label === "session" ? "the session" : label;
    return (
      <Panel
        title={label === "session" ? "Revoke session?" : `Revoke ${label} session?`}
        description={`This signs ${subject} out on that device. Your current browser will stay signed in.`}
        action={action}
        danger
        submit="Revoke session"
        onSubmit={confirm}
        onBack={() => {
          select(undefined);
          action.setError("");
        }}
      >
        <Detail title={sessionName(selected)} detail={sessionActivity(selected)} />
      </Panel>
    );
  }
  return (
    <Panel
      {...sessionSummary(devices, currentId, revoked)}
      back="Back to security"
      onBack={() => go("security")}
    >
      {failed ? (
        <InlineAlert tone="error">
          Sessions unavailable.{" "}
          <button type="button" onClick={reload}>
            Try again
          </button>
        </InlineAlert>
      ) : !devices ? (
        <output>Loading sessions…</output>
      ) : devices.length === 0 ? (
        "No active sessions reported."
      ) : (
        <SessionRows sessions={devices} currentId={currentId} onRevoke={select} concise />
      )}
    </Panel>
  );
}
