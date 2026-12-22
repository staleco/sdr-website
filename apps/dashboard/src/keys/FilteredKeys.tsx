import {
  Badge,
  FilterBar,
  FilterTabs,
  Icon,
  TextField,
  useMediaQuery,
} from "@staleco/sdr-components";
import { useState } from "react";
import type { InventoryProps } from "./KeyInventory";
import styles from "./KeyInventory.module.css";
import { KeyTable } from "./KeyTable";
import { type InventoryRow, type KeySnapshot, summarize } from "./model";

const statusFilters = {
  all: () => true,
  active: (row: InventoryRow) => !row.ended,
  expiring: (row: InventoryRow) => !row.ended && !!row.expiring,
  history: (row: InventoryRow) => !!row.ended,
};
type Status = keyof typeof statusFilters;

function statusOptions(snapshot: KeySnapshot, compact: boolean) {
  const counts = summarize(snapshot);
  return [
    { label: "All", count: snapshot.rows.length, value: "all" },
    { label: "Active", count: counts.active, value: "active" },
    { label: "Expiring", count: counts.expiring.length, value: "expiring" },
    { label: compact ? "History" : "Revoked / Expired", count: counts.ended, value: "history" },
  ] as const;
}

function matches(row: InventoryRow, search: string, scopes: string[]) {
  const fields = [row.name, row.masked, ...row.scopes];
  return (
    scopes.every((scope) => row.scopes.includes(scope)) &&
    fields.some((field) => field.toLowerCase().includes(search))
  );
}

type FilterProps = Pick<InventoryProps, "onRevoke"> & { snapshot: KeySnapshot };

function Search({
  value,
  onChange,
  compact,
  options,
  scopes,
  toggle,
}: {
  value: string;
  onChange: (value: string) => void;
  compact: boolean;
  options: KeySnapshot["scopes"];
  scopes: string[];
  toggle: (scope: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className={styles.search}>
      {compact && (
        <button
          className={styles.toggle}
          type="button"
          aria-expanded={open}
          aria-label={`Scope filters, ${scopes.length} selected`}
          onClick={() => setOpen(!open)}
        >
          <Icon name="filter" size={16} />
          {scopes.length || null}
        </button>
      )}
      {(!compact || open) &&
        options.map(({ value }) => (
          <button
            key={value}
            type="button"
            aria-pressed={scopes.includes(value)}
            onClick={() => toggle(value)}
          >
            <Badge treatment={scopes.includes(value) ? "filled" : "filter"}>{value}</Badge>
          </button>
        ))}
      <TextField
        compact
        type="search"
        label="Filter by name, prefix or scope"
        placeholder={compact ? "Filter keys…" : "Filter by name or prefix…"}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

export function FilteredKeys({ snapshot, onRevoke }: FilterProps) {
  const [status, setStatus] = useState<Status>("all");
  const [search, setSearch] = useState("");
  const [scopes, setScopes] = useState<string[]>([]);
  const compact = useMediaQuery("(max-width: 74.99rem)");
  const term = search.trim().toLowerCase();
  const rows = snapshot.rows.filter(
    (row) => statusFilters[status](row) && matches(row, term, scopes),
  );
  function toggle(scope: string) {
    setScopes((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope],
    );
  }
  return (
    <>
      <div className={styles.filters}>
        <FilterBar>
          <FilterTabs
            label="Key status"
            options={statusOptions(snapshot, compact)}
            value={status}
            onChange={setStatus}
          />
          <Search
            value={search}
            onChange={setSearch}
            compact={compact}
            options={snapshot.scopes}
            scopes={scopes}
            toggle={toggle}
          />
        </FilterBar>
      </div>
      <KeyTable rows={rows} empty={snapshot.rows.length === 0} onRevoke={onRevoke} />
    </>
  );
}
