// Mirrors auth.minimum_password_length in supabase/config.jsonc (F-9), which the Auth server
// enforces; the forms ask for the same minimum so a short password is caught before it is sent.
export const MIN_PASSWORD_LENGTH = 15;

export const PASSWORD_HINT = `At least ${MIN_PASSWORD_LENGTH} characters. A few random words work well.`;
