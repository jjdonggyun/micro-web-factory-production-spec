import { describe, expect, it } from "vitest";
import { canPerformWorkspaceAction } from "../index";

describe("workspace authorization", () => {
  it("allows owners to manage workspace settings", () => {
    expect(canPerformWorkspaceAction("OWNER", "workspace.manage")).toBe(true);
  });

  it("does not allow viewers to update sites", () => {
    expect(canPerformWorkspaceAction("VIEWER", "site.update")).toBe(false);
  });
});
