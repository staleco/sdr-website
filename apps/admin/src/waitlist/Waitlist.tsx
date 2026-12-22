import { ApiError } from "@staleco/sdr-api-client";
import type { WaitlistChange, WaitlistSearch } from "@staleco/sdr-api-client/waitlist";
import { Button, InlineAlert, MetricCard } from "@staleco/sdr-components";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { adminApiClient } from "../lib/api";
import { adminBffKeys } from "../lib/query-keys";
import { AddAddress, Filters } from "./Controls";
import { Entries } from "./Entries";
import styles from "./Waitlist.module.css";

const initial: WaitlistSearch = { status: "all", invitation: "all", after: 0, search: "" };

function denied(error: unknown) {
  return error instanceof ApiError && (error.status === 401 || error.status === 403);
}

function changeError(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 400) return "Check the email address and try again.";
    if (error.status === 409)
      return "The address already exists or the entry changed. Check the refreshed list.";
    if (error.status === 429)
      return "Limit reached. Wait at least a minute. Each address allows five resends in 24 hours.";
  }
  return "We couldn't confirm the change. Refresh the list before trying again.";
}

function useWaitlist() {
  const client = useQueryClient();
  const [filter, setFilter] = useState(initial);
  const [previous, setPrevious] = useState<number[]>([]);
  const result = useQuery({
    queryKey: adminBffKeys.page(filter),
    queryFn: ({ signal }) => adminApiClient.searchWaitlist(filter, signal),
    gcTime: 0,
  });
  const mutation = useMutation({
    mutationFn: adminApiClient.changeWaitlist,
    onSettled: async (_, error) => {
      if (!denied(error)) await client.invalidateQueries({ queryKey: adminBffKeys.waitlist() });
    },
  });
  const change = (input: WaitlistChange, onSuccess?: () => void) => {
    if (!mutation.isPending) mutation.mutate(input, { onSuccess });
  };
  function navigate(next: WaitlistSearch, history: number[] = []) {
    mutation.reset();
    setPrevious(history);
    setFilter(next);
  }
  const after = result.data?.entries.at(-1)?.id;
  return {
    filter,
    result,
    mutation,
    change,
    navigate,
    page: previous.length + 1,
    back: () => navigate({ ...filter, after: previous.at(-1) ?? 0 }, previous.slice(0, -1)),
    next: () => after && navigate({ ...filter, after }, [...previous, filter.after]),
  };
}

function Summary({
  result,
  busy,
}: Pick<ReturnType<typeof useWaitlist>, "result"> & { busy: boolean }) {
  const data = result.isError ? undefined : result.data;
  return (
    <>
      <div className={styles.header}>
        <h1>Waitlist</h1>
        <Button
          variant="outline"
          disabled={busy || result.isFetching}
          onClick={() => result.refetch()}
        >
          Refresh
        </Button>
      </div>
      {data && (
        <div className={styles.totals}>
          <MetricCard label="Confirmed members" value={data.totals.confirmed} />
          <MetricCard label="Pending confirmation" value={data.totals.pending} />
        </div>
      )}
    </>
  );
}

export function Waitlist() {
  const { result, filter, mutation, change, navigate, page, back, next } = useWaitlist();
  if (denied(result.error) || denied(mutation.error)) {
    return (
      <InlineAlert tone="error">Admin access required. Sign in again to continue.</InlineAlert>
    );
  }
  const busy = mutation.isPending;
  const data = result.isError ? undefined : result.data;
  return (
    <>
      <Summary result={result} busy={busy} />
      <AddAddress busy={busy} change={change} />
      {mutation.isError && <InlineAlert tone="error">{changeError(mutation.error)}</InlineAlert>}
      {mutation.isSuccess && (
        <InlineAlert tone="success">
          {mutation.variables.action === "remove"
            ? "Address removed."
            : "Email queued for delivery."}
        </InlineAlert>
      )}
      <Filters filter={filter} apply={navigate} busy={busy} />
      {result.isPending && <output>Loading waitlist…</output>}
      {result.isError && (
        <InlineAlert tone="error">
          {result.error instanceof ApiError && result.error.status === 400
            ? "Check the email search for spaces or unsupported characters."
            : "Waitlist unavailable. Refresh to try again."}
        </InlineAlert>
      )}
      {data && <Entries entries={data.entries} busy={busy} change={change} />}
      <div className={styles.actions}>
        <Button variant="outline" disabled={busy || page === 1} onClick={back}>
          Previous
        </Button>
        <span>Page {page}</span>
        <Button variant="outline" disabled={busy || !data?.hasMore} onClick={next}>
          Next
        </Button>
      </div>
    </>
  );
}
