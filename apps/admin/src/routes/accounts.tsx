import { createFileRoute } from "@tanstack/react-router";
import { Accounts } from "../accounts/Accounts";

export const Route = createFileRoute("/accounts")({ component: Accounts });
