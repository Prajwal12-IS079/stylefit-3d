import { describe, expect, it } from "vitest";
import { passwordError, usernameError } from "@/lib/username";
describe("sign-up rules", () => {
  it("username is 4 capital letters", () => {
    expect(usernameError("PRAJ")).toBeNull();
    expect(usernameError("Praj")).not.toBeNull();
    expect(usernameError("PRA")).not.toBeNull();
  });
  it("password is 2 letters and 2 numbers", () => {
    expect(passwordError("ab12")).toBeNull();
    expect(passwordError("1a2b")).toBeNull();
    expect(passwordError("abc1")).not.toBeNull();
    expect(passwordError("ab123")).not.toBeNull();
  });
});
