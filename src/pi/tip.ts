/**
 * The one thing players can pay for. Shared by the app and the Pi site's
 * Worker (`server/pi`), which refuses to approve anything else.
 */
export const TIP = {
  amount: 1,
  memo: 'Support Bloktris',
  metadata: { product: 'tip' },
} as const;
