import { describe, expect, it } from "vitest";
import { passwordError, usernameError, usernameToEmail } from "@/lib/username";

describe("username rule", () => {
  it("accepts exactly 4 capital letters", () => expect(usernameError("PRAJ")).toBeNull());
  it("rejects lowercase", () => expect(usernameError("praj")).not.toBeNull());
  it("rejects 3 or 5 letters", () => {
    expect(usernameError("PRA")).not.toBeNull();
    expect(usernameError("PRAJW")).not.toBeNull();
  });
  it("rejects digits", () => expect(usernameError("PR4J")).not.toBeNull());
  it("maps to one sign-in address", () => expect(usernameToEmail("PRAJ")).toBe("praj@users.styled.app"));
  it("needs a 6+ character password", () => {
    expect(passwordError("12345")).not.toBeNull();
    expect(passwordError("123456")).toBeNull();
  });
});
