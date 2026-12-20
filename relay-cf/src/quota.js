// Cloudflare resets the free daily counters at 00:00 UTC: 1:00 in Italy in
// winter, 2:00 with daylight saving time. The same function is copied into
// build_apk/assets/coop-relay.js (contract docs/V2_0.md §1.6-1.7).
export function nextReset(now) {
  return Math.floor(now / 86400000) * 86400000 + 86400000;
}

export function quotaText(now) {
  const reset = nextReset(now);
  let h = 1;
  try {
    h = Number(new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', hour: 'numeric', hourCycle: 'h23' }).format(reset));
  } catch (_) {}
  return 'Server gratuito: limite giornaliero raggiunto, riprova dopo ' + (h === 2 ? 'le 2:00' : "l'1:00");
}

// Only the free plan's own wording is a daily quota («… in Durable Objects free tier»,
// «… limit exceeded for the day», «daily request limit»). Transient Durable Object
// failures also say «exceeded» or «limit» (storage timeout, memory, CPU): those are
// «Server occupato» with retry:true, so a resume in progress tries again.
const QUOTA_PATTERN = /free tier|daily (?:request )?limit|for the day|quota/i;
const TRANSIENT_PATTERN = /\breset\b|timeout|timed out|memory|\bCPU\b|overloaded/i;
export function isQuotaFailure(message) {
  const text = String(message || '');
  return QUOTA_PATTERN.test(text) && !TRANSIENT_PATTERN.test(text);
}
