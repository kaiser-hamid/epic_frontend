/** Only same-origin relative paths are allowed as a post-login redirect (no open redirects). */
export function safeNextPath(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//")) {
    return "/"
  }
  if (next.startsWith("/login") || next.startsWith("/change-password")) {
    return "/"
  }
  return next
}

/** Where a logged-in user goes from the login page: `next`, after a pending forced password change. */
export function postLoginPath(
  me: { must_change_password: boolean },
  next: string | null | undefined
): string {
  const path = safeNextPath(next)
  return me.must_change_password
    ? `/change-password?next=${encodeURIComponent(path)}`
    : path
}
