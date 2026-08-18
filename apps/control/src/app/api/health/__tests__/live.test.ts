import { describe, expect, it } from "vitest";
import { GET } from "../live/route";

describe("live health route", () => {
  it("returns process liveness without external dependencies", async () => {
    const response = GET();
    const body = (await response.json()) as unknown;

    expect(response.status).toBe(200);
    expect(body).toEqual(expect.objectContaining({ ok: true }));
  });
});
