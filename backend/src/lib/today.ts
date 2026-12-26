/**
 * Today's calendar day in the server's time zone (standard TZ variable), at midnight UTC like
 * every stored date. Taken in UTC, a French household's day would only start at 1 or 2 a.m.
 */
export function today(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}
