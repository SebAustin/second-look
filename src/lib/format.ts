const USD = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const LONG_DATE = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });

export const formatCents = (cents: number): string => USD.format(cents / 100);

export const formatDate = (isoDate: string): string => LONG_DATE.format(new Date(`${isoDate}T00:00:00Z`));
