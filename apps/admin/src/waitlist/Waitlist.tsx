import { ApiError } from "@staleco/sdr-api-client";
import type { WaitlistChange, WaitlistSearch } from "@staleco/sdr-api-client/waitlist";
import { Button, InlineAlert, MetricCard } from "@staleco/sdr-components";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { buildAdminSignInUrl } from "../lib/accounts-url";
import { adminApiClient } from "../lib/api";
import { adminBffKeys } from "../lib/query-keys";
import layout from "../routes/index.module.css";
import { AddAddress, Filters } from "./Controls";
import { Entries } from "./Entries";
import styles from "./Waitlist.module.css";

const initial: WaitlistSearch = { status: "all", invitation: "all", after: 0, search: "" };

function denied(error: unknown) {
  return error instanceof ApiError && (error.status === 401 || error.status === 403);
}

function changeError(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 400 || error.status === 415)
      return "Check the email address and try again.";
    if (error.status === 409) return "Address already listed or changed. Check the refreshed list.";
    if (error.status === 429)
      return "Wait at least a minute. Limit: five resends per address in 24 hours.";
  }
  return "Change unconfirmed. Refresh the list before trying again.";
}

function useWaitlist() {
  const client = useQueryClient();
  const [filter, setFilter] = useState(initial);
  const [previous, setPrevious] = useState<number[]>([]);
  const mutation = useMutation({
    mutationFn: adminApiClient.changeWaitlist,
    retry: false,
    onSettled: async (_, error) => {
      if (!denied(error)) await client.invalidateQueries({ queryKey: adminBffKeys.waitlist() });
    },
  });
  const result = useQuery({
    queryKey: adminBffKeys.page(filter),
    queryFn: ({ signal }) => adminApiClient.searchWaitlist(filter, signal),
    enabled: (query) => !denied(mutation.error) && !denied(query.state.error),
    gcTime: 0,
  });
  const change = (input: WaitlistChange, onSuccess?: () => void) => {
    if (!mutation.isPending) mutation.mutate(input, { onSuccess });
  };
  function navigate(next: WaitlistSearch, history: number[] = []) {
    mutation.reset();
    setPrevious(history);
    setFilter(next);
  }
  const data = result.isSuccess ? result.data : undefined;
  const after = data?.hasMore ? data.entries.at(-1)?.id : undefined;
  return {
    filter,
    result,
    data,
    mutation,
    change,
    navigate,
    page: previous.length + 1,
    back: () => navigate({ ...filter, after: previous.at(-1) ?? 0 }, previous.slice(0, -1)),
    next: () => after && navigate({ ...filter, after }, [...previous, filter.after]),
  };
}

type Directory = ReturnType<typeof useWaitlist>;

function Summary({ result, data, mutation }: Directory) {
  return (
    <>
      <div className={styles.header}>
        <div className={layout.heading}>
          <span className={layout.eyebrow}>Admin &nbsp;/&nbsp; 02</span>
          <h1 className={layout.title}>Waitlist</h1>
        </div>
        <Button
          className={layout.button}
          variant="outline"
          disabled={mutation.isPending || result.isFetching}
          onClick={() => {
            mutation.reset();
            result.refetch();
          }}
        >
          {result.isFetching ? "Refreshing…" : "Refresh"}
        </Button>
      </div>
      {data && (
        <div className={styles.totals}>
          <MetricCard
            treatment="ledger"
            label="Confirmed"
            value={data.totals.confirmed}
            detail={<span className={styles.confirmed}>Members</span>}
          />
          <MetricCard
            treatment="ledger"
            label="Pending"
            value={data.totals.pending}
            detail={<span className={styles.pending}>Open requests</span>}
            end
          />
        </div>
      )}
    </>
  );
}

function ChangeFeedback({ mutation }: Pick<Directory, "mutation">) {
  const feedback = useRef<HTMLDivElement>(null);
  const settled = mutation.isSuccess || mutation.isError;
  const action = settled ? mutation.variables.action : undefined;
  useEffect(() => {
    if (action === "remove" || action === "resend") feedback.current?.focus();
  }, [action]);
  if (!settled) return null;
  return (
    <div ref={feedback} tabIndex={-1}>
      {mutation.isError ? (
        <InlineAlert tone="error">{changeError(mutation.error)}</InlineAlert>
      ) : (
        <InlineAlert tone="success">
          {action === "remove" ? "Address removed." : "Email queued for delivery."}
        </InlineAlert>
      )}
    </div>
  );
}

function Results({ result, data, mutation, change }: Directory) {
  if (result.isPending) return <InlineAlert>Loading waitlist…</InlineAlert>;
  if (result.isError) {
    return (
      <InlineAlert tone="error">
        {result.error instanceof ApiError && result.error.status === 400
          ? "Check the email search for spaces or unsupported characters."
          : "Waitlist unavailable. Refresh to try again."}
      </InlineAlert>
    );
  }
  if (!data?.entries.length) return <InlineAlert>No addresses match these filters.</InlineAlert>;
  return <Entries entries={data.entries} busy={mutation.isPending} change={change} />;
}

function Pagination({ page, back, next, mutation, data }: Directory) {
  return (
    <nav className={styles.pagination} aria-label="Waitlist pages">
      <Button variant="outline" disabled={mutation.isPending || page === 1} onClick={back}>
        Previous
      </Button>
      <span aria-live="polite">Page {page}</span>
      <Button variant="outline" disabled={mutation.isPending || !data?.hasMore} onClick={next}>
        Next
      </Button>
    </nav>
  );
}

export function Waitlist() {
  const directory = useWaitlist();
  const { result, filter, mutation, change, navigate } = directory;
  if (denied(result.error) || denied(mutation.error)) {
    return (
      <InlineAlert tone="error">
        Admin access required. <a href={buildAdminSignInUrl("/waitlist")}>Sign in again</a>.
      </InlineAlert>
    );
  }
  const action = mutation.isPending ? mutation.variables.action : undefined;
  return (
    <>
      <Summary {...directory} />
      <AddAddress pending={action} change={change} />
      <ChangeFeedback mutation={mutation} />
      <section className={styles.directory} aria-label="Waitlist addresses">
        <Filters filter={filter} apply={navigate} busy={mutation.isPending} />
        <Results {...directory} />
        <Pagination {...directory} />
      </section>
    </>
  );
}
