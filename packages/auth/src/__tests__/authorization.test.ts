import { describe, expect, it } from "vitest";
import { canPerformWorkspaceAction } from "../index";

describe("workspace authorization", () => {
  it("allows owners to manage workspace settings", () => {
    expect(canPerformWorkspaceAction("OWNER", "workspace.manage")).toBe(true);
  });

  it("does not allow viewers to update sites", () => {
    expect(canPerformWorkspaceAction("VIEWER", "site.update")).toBe(false);
  });

  it("reserves site administration for admins and owners", () => {
    expect(canPerformWorkspaceAction("EDITOR", "site.update")).toBe(false);
    expect(canPerformWorkspaceAction("ADMIN", "site.update")).toBe(true);
  });
});
