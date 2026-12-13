/**
 * Returns `true` when an event has ended.
 * Exhibitions (`sergi` / `muze_sergi`) without an explicit `endsAt`
 * remain active for 45 days after opening.
 */
export function isEventExpired(event: {
  startsAt: string | null;
  endsAt: string | null;
  eventType?: string | null;
}): boolean {
  const now = new Date();
  if (event.endsAt) {
    return new Date(event.endsAt).getTime() < now.getTime();
  }
  if (event.startsAt) {
    const start = new Date(event.startsAt);
    const isExhibition =
      event.eventType === "sergi" || event.eventType === "muze_sergi";
    if (isExhibition) {
      const exhibitionEnd = new Date(start);
      exhibitionEnd.setDate(exhibitionEnd.getDate() + 45);
      exhibitionEnd.setHours(23, 59, 59, 999);
      return exhibitionEnd.getTime() < now.getTime();
    }
    const endOfDay = new Date(start);
    endOfDay.setHours(23, 59, 59, 999);
    return endOfDay.getTime() < now.getTime();
  }
  return false;
}
