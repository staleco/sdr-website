import { Badge } from "@staleco/sdr-components";
import styles from "./KeyCells.module.css";
import type { KeyRow } from "./model";

export function KeyIdentity({ row }: { row: KeyRow }) {
  return (
    <div className={styles.identity} data-warning={row.expiring}>
      {row.name}
      <small>{row.masked}</small>
    </div>
  );
}

export function ScopeBadges({ scopes, muted }: { scopes: string[]; muted?: boolean }) {
  return (
    <div className={styles.scopes}>
      {scopes.map((scope) => (
        <Badge key={scope} treatment={muted ? "muted" : "filled"}>
          {scope}
        </Badge>
      ))}
    </div>
  );
}
