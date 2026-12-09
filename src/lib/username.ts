// Usernames are exactly 4 capital letters (the first letters of the person's name).
export const USERNAME_RE = /^[A-Z]{4}$/;
export function usernameError(u: string): string | null {
  return USERNAME_RE.test(u) ? null : "Username must be exactly 4 capital letters, e.g. PRAJ.";
}
export function passwordError(p: string): string | null {
  return p.length >= 6 ? null : "Password must be at least 6 characters.";
}
// Accounts have no email; each username maps to a private sign-in address.
export const usernameToEmail = (u: string) => `${u.toLowerCase()}@users.styled.app`;
