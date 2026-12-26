export function sessionHref(id: string): string {
  return `/calendar/session?id=${encodeURIComponent(id)}`;
}
