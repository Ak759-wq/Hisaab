// Best effort per warm function instance, shared by visitors on that instance.
// No credentials, network calls or persistent identifiers are needed.
const maximum = 3;
const local = new Map();
export function protection() {
  return "instance";
}
export async function admit(mode) {
  const now = Date.now();
  const entry = local.get(mode);
  const bucket =
    entry && entry.expires > now
      ? entry
      : { count: 0, expires: now + 3600000, next: 0 };
  if (bucket.next > now || bucket.count >= maximum) return "limited";
  bucket.next = now + 10000;
  bucket.count++;
  local.set(mode, bucket);
  return "allowed";
}
