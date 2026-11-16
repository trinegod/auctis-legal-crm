export function formatDate(value: string, long = false): string {
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: long ? 'long' : 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${value}T12:00:00Z`));
}
