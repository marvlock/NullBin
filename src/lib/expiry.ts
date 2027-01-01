const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

export const expiryOptions: { value: string; label: string; ms: number | null }[] = [
  { value: '1m', label: '1 minute', ms: MINUTE },
  { value: '5m', label: '5 minutes', ms: 5 * MINUTE },
  { value: '10m', label: '10 minutes', ms: 10 * MINUTE },
  { value: '15m', label: '15 minutes', ms: 15 * MINUTE },
  { value: '30m', label: '30 minutes', ms: 30 * MINUTE },
  { value: '45m', label: '45 minutes', ms: 45 * MINUTE },
  { value: '1h', label: '1 hour', ms: HOUR },
  { value: '3h', label: '3 hours', ms: 3 * HOUR },
  { value: '6h', label: '6 hours', ms: 6 * HOUR },
  { value: '12h', label: '12 hours', ms: 12 * HOUR },
  { value: '1d', label: '1 day', ms: DAY },
  { value: '3d', label: '3 days', ms: 3 * DAY },
  { value: '7d', label: '7 days', ms: 7 * DAY },
  { value: '30d', label: '30 days', ms: 30 * DAY },
  { value: 'never', label: 'Never', ms: null },
]
