export const RETENTION = {
  '1h': 60 * 60 * 1000,
  '24h': 24 * 60 * 60 * 1000,
  '7d': 7 * 24 * 60 * 60 * 1000,
  '30d': 30 * 24 * 60 * 60 * 1000
} as const;

export type Retention = keyof typeof RETENTION;

export const RETENTION_OPTIONS: { value: Retention; label: string; hint: string }[] = [
  { value: '1h', label: '1 hour', hint: 'quick handoff' },
  { value: '24h', label: '24 hours', hint: 'default' },
  { value: '7d', label: '7 days', hint: 'a working week' },
  { value: '30d', label: '30 days', hint: 'longest' }
];

export function retentionLabel(value: Retention): string {
  return RETENTION_OPTIONS.find((option) => option.value === value)?.label ?? value;
}
