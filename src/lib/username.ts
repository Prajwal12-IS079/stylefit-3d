// Username: the first 4 letters of the person's name, in capitals.
export const usernameError = (u: string) =>
  /^[A-Z]{4}$/.test(u) ? null : "Username must be exactly 4 capital letters, e.g. PRAJ.";
// Password: exactly 4 characters — 2 letters and 2 numbers.
export const passwordError = (p: string) =>
  /^[A-Za-z0-9]{4}$/.test(p) && (p.match(/[A-Za-z]/g) ?? []).length === 2
    ? null
    : "Password must be 4 characters: 2 letters and 2 numbers, e.g. ab12.";
export const usernameToEmail = (u: string) => `${u.toLowerCase()}@users.styled.app`;
// The backend needs 6+ characters, so the 4 typed characters are stretched internally.
export const stretchPassword = (p: string) => `${p}::styled`;
