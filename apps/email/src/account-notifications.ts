// Future private RPC contract for the provisioning backend. No binding or handler yet.
export interface AccountNotifications {
  /** Reuse the event ID on retries of the same committed account creation. */
  accountCreated(event: {
    readonly eventId: string;
    readonly verifiedEmail: string;
  }): Promise<"queued" | "duplicate">;
}
