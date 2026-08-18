import { describe, expect, it } from "vitest";
import { maskSensitive } from "../index";

describe("maskSensitive", () => {
  it("redacts known secret fields recursively", () => {
    expect(
      maskSensitive({
        authorization: "Bearer token",
        nested: { refreshToken: "secret", value: "safe" },
      }),
    ).toEqual({
      authorization: "[REDACTED]",
      nested: { refreshToken: "[REDACTED]", value: "safe" },
    });
  });
});
