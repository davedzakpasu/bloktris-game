/**
 * Who is asking, for the limits on new rooms and on joining. An IPv6 connection has a whole
 * /64 of addresses to itself: they count as one.
 */
export function addressOf(ip: string) {
  if (!ip.includes(':') || ip.includes('.')) return ip;
  const [head, tail] = ip.split('::');
  const groups = head ? head.split(':') : [];
  if (tail !== undefined) {
    const after = tail ? tail.split(':').length : 0;
    while (groups.length + after < 8) groups.push('0');
    if (tail) groups.push(...tail.split(':'));
  }
  return groups
    .slice(0, 4)
    .map((g) => parseInt(g, 16).toString(16))
    .join(':');
}
