import { DataRow } from "./Display";
import styles from "./SessionRows.module.css";

export interface DeviceSession {
  id: string;
  status: string;
  lastActiveAt: Date;
  latestActivity?: {
    deviceType?: string;
    browserName?: string;
    browserVersion?: string;
    city?: string;
    country?: string;
  } | null;
}

export function sessionName(session: DeviceSession) {
  const activity = session.latestActivity;
  const browser = [activity?.browserName, activity?.browserVersion?.split(".")[0]]
    .filter(Boolean)
    .join(" ");
  return [activity?.deviceType, browser].filter(Boolean).join(" · ") || "Unknown device";
}

export function sessionActivity(session: DeviceSession, current = false, concise = false) {
  const { city, country } = session.latestActivity ?? {};
  const location = [city, country].filter(Boolean).join(", ");
  const minutes = Math.max(0, Math.floor((Date.now() - session.lastActiveAt.getTime()) / 60000));
  const elapsed =
    minutes >= 1440
      ? `${Math.floor(minutes / 1440)}d`
      : minutes >= 60
        ? `${Math.floor(minutes / 60)}h`
        : `${minutes}m`;
  const label = minutes ? `Active ${elapsed} ago` : "Active now";
  if (concise) return current ? location || "Current session" : label;
  return [location, current ? "Current session" : label].filter(Boolean).join(" · ");
}

export function SessionRows<T extends DeviceSession>({
  sessions,
  currentId,
  onRevoke,
  concise = false,
  disabled = false,
}: {
  sessions: readonly T[];
  currentId: string;
  onRevoke: (session: T) => void;
  concise?: boolean;
  disabled?: boolean;
}) {
  return sessions.map((session) => {
    const current = session.id === currentId;
    const name = sessionName(session);
    return (
      <DataRow
        key={session.id}
        layout="session"
        label={name}
        description={sessionActivity(session, current, concise)}
      >
        {current ? (
          <span className={styles.current}>This device</span>
        ) : (
          <button
            type="button"
            disabled={disabled}
            className={styles.revoke}
            aria-label={`Revoke ${name}`}
            onClick={() => onRevoke(session)}
          >
            Revoke
          </button>
        )}
      </DataRow>
    );
  });
}
