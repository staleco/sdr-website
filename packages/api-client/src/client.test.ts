import { describe, expect, it, vi } from "vitest";
import { ApiError, createApiClient } from "./client";

describe("createApiClient", () => {
  it("unwraps data envelopes from same-origin BFF responses", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ data: { status: "ok", service: "sdr-accounts-bff" } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const client = createApiClient({ fetchImpl: fetchMock });
    const result = await client.getHealth();

    expect(result).toEqual({ status: "ok", service: "sdr-accounts-bff" });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/health",
      expect.objectContaining({ credentials: "same-origin" }),
    );
  });

  it("throws a typed ApiError on non-2xx BFF error envelopes", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          error: { code: "unauthorized", message: "Authentication required" },
        }),
        { status: 401, headers: { "Content-Type": "application/json" } },
      ),
    );

    const client = createApiClient({ fetchImpl: fetchMock });

    await expect(client.getMe()).rejects.toEqual(
      expect.objectContaining({
        name: "ApiError",
        status: 401,
        code: "unauthorized",
        message: "Authentication required",
      }),
    );
    await expect(client.getMe()).rejects.toBeInstanceOf(ApiError);
  });
});
