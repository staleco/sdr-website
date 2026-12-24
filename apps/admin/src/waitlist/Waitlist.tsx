import { ApiError } from "@staleco/sdr-api-client";
import type { WaitlistChange, WaitlistSearch } from "@staleco/sdr-api-client/waitlist";
import { Button, InlineAlert, MetricCard } from "@staleco/sdr-components";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useId, useRef, useState } from "react";
import { buildAdminSignInUrl } from "../lib/accounts-url";
import { adminApiClient } from "../lib/api";
import { adminBffKeys } from "../lib/query-keys";
import layout from "../routes/index.module.css";
import { AddAddress, Filters } from "./Controls";
import { Entries } from "./Entries";
import styles from "./Waitlist.module.css";

const initial: WaitlistSearch = { status: "all", invitation: "all", after: 0, search: "" };
const invalidEmail = "Check the email address and try again.";

function denied(error: unknown) {
  return error instanceof ApiError && (error.status === 401 || error.status === 403);
}

function changeError(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 400 || error.status === 415) return "Check the entry and try again.";
    if (error.status === 409) return "Address already listed or changed. Check the refreshed list.";
    if (error.status === 429)
      return "Wait at least a minute. Limit: five resends per address in 24 hours.";
  }
  return "Change unconfirmed. Refresh the list before trying again.";
}

function useChanges() {
  const client = useQueryClient();
  const [invalid, setInvalid] = useState(false);
  const mutation = useMutation({
    mutationFn: adminApiClient.changeWaitlist,
    retry: false,
    onSettled: async (_, error) => {
      if (!denied(error)) await client.invalidateQueries({ queryKey: adminBffKeys.waitlist() });
    },
  });
  const change = (input: WaitlistChange, onSuccess?: () => void) => {
    if (mutation.isPending) return;
    setInvalid(false);
    mutation.mutate(input, { onSuccess });
  };
  function resetFeedback(invalid = false) {
    mutation.reset();
    setInvalid(invalid);
  }
  return { mutation, invalid, resetFeedback, change };
}

function useWaitlist() {
  const changes = useChanges();
  const [filter, setFilter] = useState(initial);
  const [previous, setPrevious] = useState<number[]>([]);
  const result = useQuery({
    queryKey: adminBffKeys.page(filter),
    queryFn: ({ signal }) => adminApiClient.searchWaitlist(filter, signal),
    enabled: (query) => !denied(changes.mutation.error) && !denied(query.state.error),
    gcTime: 0,
  });
  function navigate(next: WaitlistSearch, history: number[] = []) {
    changes.resetFeedback();
    setPrevious(history);
    setFilter(next);
  }
  const data = result.isSuccess ? result.data : undefined;
  const after = data?.hasMore ? data.entries.at(-1)?.id : undefined;
  return {
    filter,
    result,
    data,
    ...changes,
    navigate,
    page: previous.length + 1,
    back: () => navigate({ ...filter, after: previous.at(-1) ?? 0 }, previous.slice(0, -1)),
    next: () => after && navigate({ ...filter, after }, [...previous, filter.after]),
  };
}

type Directory = ReturnType<typeof useWaitlist>;

function Summary({ result, data, mutation, resetFeedback }: Directory) {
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
            resetFeedback();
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

function Composer({ mutation, invalid, change, resetFeedback }: Directory) {
  const messageId = useId();
  const action = mutation.isPending ? mutation.variables.action : undefined;
  const addressError =
    invalid ||
    (mutation.isError &&
      "email" in mutation.variables &&
      mutation.error instanceof ApiError &&
      (mutation.error.status === 400 || mutation.error.status === 415));
  return (
    <>
      <AddAddress
        pending={action}
        change={change}
        errorId={addressError ? messageId : undefined}
        onValidityChange={resetFeedback}
      />
      {addressError ? (
        <div className={styles.feedback} id={messageId}>
          <InlineAlert tone="error">{invalidEmail}</InlineAlert>
        </div>
      ) : (
        <ChangeFeedback mutation={mutation} />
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
    <div className={styles.feedback} ref={feedback} tabIndex={-1}>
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
          : "Waitlist unavailable. Refresh to retry."}
      </InlineAlert>
    );
  }
  if (!data?.entries.length) return <InlineAlert>No addresses match these filters.</InlineAlert>;
  return <Entries entries={data.entries} busy={mutation.isPending} change={change} />;
}

function AddressDirectory(props: Directory) {
  const { page, back, next, mutation, data, filter, navigate } = props;
  const section = useRef<HTMLElement>(null);
  function move(go: () => void) {
    go();
    section.current?.focus();
    section.current?.scrollIntoView?.({ block: "start" });
  }
  return (
    <section
      className={styles.directory}
      aria-label="Waitlist addresses"
      tabIndex={-1}
      ref={section}
    >
      <Filters filter={filter} apply={navigate} busy={mutation.isPending} />
      <Results {...props} />
      <nav className={styles.pagination} aria-label="Waitlist pages">
        <Button
          variant="outline"
          disabled={mutation.isPending || page === 1}
          onClick={() => move(back)}
        >
          Previous
        </Button>
        <span aria-live="polite">Page {page}</span>
        <Button
          variant="outline"
          disabled={mutation.isPending || !data?.hasMore}
          onClick={() => move(next)}
        >
          Next
        </Button>
      </nav>
    </section>
  );
}

export function Waitlist() {
  const directory = useWaitlist();
  const { result, mutation } = directory;
  if (denied(result.error) || denied(mutation.error)) {
    return (
      <div className={styles.feedback}>
        <InlineAlert tone="error">
          Admin access required. <a href={buildAdminSignInUrl("/waitlist")}>Sign in again</a>.
        </InlineAlert>
      </div>
    );
  }
  return (
    <>
      <Summary {...directory} />
      <Composer {...directory} />
      <AddressDirectory {...directory} />
    </>
  );
}
