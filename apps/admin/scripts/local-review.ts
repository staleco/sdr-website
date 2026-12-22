import { request } from "node:http";
import type { ReviewService } from "../src/worker/types";

// Dev-only transport. The actual Worker still authenticates and validates every operation.
export function localReview(socketPath: string): ReviewService {
  return {
    review(command) {
      return new Promise((resolve, reject) => {
        const options = { socketPath, method: "POST", signal: AbortSignal.timeout(5000) };
        const fail = () => reject(new Error("Waitlist review unavailable"));
        const req = request(options, (res) => {
          let data = "";
          res.setEncoding("utf8");
          res.on("error", fail);
          res.on("data", (chunk) => {
            data += chunk;
            if (data.length > 32768) res.destroy(new Error("Invalid response"));
          });
          res.on("end", () => {
            if (res.statusCode !== 200) return fail();
            try {
              resolve(JSON.parse(data));
            } catch {
              fail();
            }
          });
        });
        req.on("error", fail);
        req.end(JSON.stringify(command));
      });
    },
  };
}
