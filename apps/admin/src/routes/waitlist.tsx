import { createFileRoute } from "@tanstack/react-router";
import { Waitlist } from "../waitlist/Waitlist";

export const Route = createFileRoute("/waitlist")({ component: Waitlist });
