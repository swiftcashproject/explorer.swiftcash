export function formatAmount(value: string): string {
  const n = Number(value);
  if (Number.isNaN(n)) return value;
  return n.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: Math.min(8, (value.split('.')[1] ?? '').length || 0) || 2,
  });
}

export function prettyAddress(address: string): string {
  return address.length > 35
    ? address.substring(0, 16) + "..." + address.slice(-16)
    : address;
}