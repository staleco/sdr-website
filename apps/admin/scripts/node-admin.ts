import { fileURLToPath } from "node:url";
import worker from "../src/worker/index";
import type { AdminBffEnv } from "../src/worker/types";
import { localReview } from "./local-review";

const socket = fileURLToPath(new URL("../../waitlist/.local/admin/review.sock", import.meta.url));

export default {
  fetch(request: Request, env: AdminBffEnv) {
    return worker.fetch(request, { ...env, WAITLIST_ADMIN: localReview(socket) });
  },
};
