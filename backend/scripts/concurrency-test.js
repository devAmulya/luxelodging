// Fires N simultaneous booking requests for the same property + dates.
// Usage: node scripts/concurrency-test.js <baseUrl> <email> <password> <propertyId> <checkIn> <checkOut> [parallel=5]
const [baseUrl, email, password, propertyId, checkIn, checkOut, parallelArg] = process.argv.slice(2);
const PARALLEL = Number(parallelArg) || 5;

if (!baseUrl || !email || !password || !propertyId || !checkIn || !checkOut) {
  console.error('Usage: node scripts/concurrency-test.js <baseUrl> <email> <password> <propertyId> <checkIn> <checkOut> [parallel]');
  process.exit(1);
}

const api = (path, options = {}) =>
  fetch(`${baseUrl}/api${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
  });

(async () => {
  const loginRes = await api('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
  const loginJson = await loginRes.json();
  if (!loginRes.ok) {
    console.error('Login failed:', loginJson.message);
    process.exit(1);
  }
  const auth = { Authorization: `Bearer ${loginJson.data.token}` };

  console.log(`Firing ${PARALLEL} simultaneous requests: property ${propertyId}, ${checkIn} -> ${checkOut}\n`);

  const body = JSON.stringify({ propertyId: Number(propertyId), checkIn, checkOut, numberOfGuests: 1 });

  const results = await Promise.all(
    Array.from({ length: PARALLEL }, async (_, i) => {
      const started = Date.now();
      const res = await api('/bookings', { method: 'POST', headers: auth, body });
      const json = await res.json().catch(() => ({}));
      return { request: i + 1, status: res.status, message: json.message, bookingId: json.data?.id, ms: Date.now() - started };
    })
  );

  results.forEach((r) => console.log(`#${r.request}  ${r.status}  ${String(r.ms).padStart(5)}ms  ${r.message}`));

  const winners = results.filter((r) => r.status === 201);
  const serverErrors = results.filter((r) => r.status >= 500);

  console.log(`\nSuccessful bookings: ${winners.length} (expected exactly 1)`);
  console.log(`Server errors: ${serverErrors.length} (expected 0)`);
  console.log(winners.length === 1 && serverErrors.length === 0 ? 'RESULT: PASS' : 'RESULT: FAIL');

  // Cancel the pending test bookings so the dates are free again
  for (const w of winners) {
    await api(`/bookings/${w.bookingId}/cancel`, { method: 'PATCH', headers: auth });
  }
  console.log('Cleaned up test bookings.');
})();