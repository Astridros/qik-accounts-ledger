function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** Day in the device's time zone as dd/mm/yyyy, the format used in the Dominican Republic. */
export function formatDate(date: Date): string {
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}

/** Local day and time as dd/mm/yyyy HH:mm. */
export function formatDateTime(date: Date): string {
  return `${formatDate(date)} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
