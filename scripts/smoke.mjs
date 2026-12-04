/**
 * End-to-end smoke test against a running API.
 *
 *   BASE_URL=http://localhost:3001 LEADS_API_KEY=... npm run smoke
 *
 * It creates one lead with a random phone number, exercises the success and
 * failure paths, and exits non-zero on the first unexpected result. This is a
 * convenience for manual verification; the Vitest suite is the real test suite.
 */
import assert from "node:assert/strict";

const base = (process.env.BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const apiKey = process.env.LEADS_API_KEY;

if (!apiKey) {
  console.error("LEADS_API_KEY is required.");
  process.exit(1);
}

const randomNational = () => {
  const central = Math.floor(Math.random() * 8) + 2; // NANP central office starts 2-9
  const rest = String(Math.floor(Math.random() * 1000)).padStart(3, "0");
  return `(416) 555-${central}${rest}`;
};

async function call(method, path, { body, key = apiKey } = {}) {
  const headers = {};
  if (key !== null) headers["x-api-key"] = key;
  if (body !== undefined) headers["content-type"] = "application/json";

  const response = await fetch(`${base}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });

  let json = null;
  try {
    json = await response.json();
  } catch {
    // Some error responses may not be JSON; the status is what matters.
  }

  return { status: response.status, json };
}

function check(label, actual, expected) {
  assert.equal(actual, expected, `${label}: expected ${expected}, got ${actual}`);
  console.log(`ok  ${label} -> ${actual}`);
}

const phone = randomNational();

const unauthorised = await call("GET", "/api/leads", { key: null });
check("missing API key", unauthorised.status, 401);

const badJson = await call("POST", "/api/leads", { body: "{not-json" });
check("malformed JSON", badJson.status, 400);

const badPhone = await call("POST", "/api/leads", {
  body: { name: "Bad Phone", phone: "123", source: "website" },
});
check("invalid phone", badPhone.status, 400);

const created = await call("POST", "/api/leads", {
  body: {
    name: "Smoke Test Lead",
    phone,
    email: "smoke.test@example.com",
    source: "website",
    budget: "850000",
    looking_for: "3-bed detached in Brampton",
  },
});
check("create lead", created.status, 201);
assert.ok(created.json?.data?.id, "create response should include an id");
assert.equal(created.json.data.phone, `+1${phone.replace(/\D/g, "")}`);
console.log(`    id=${created.json.data.id} phone=${created.json.data.phone}`);

const duplicate = await call("POST", "/api/leads", {
  body: { name: "Same Person", phone, source: "instagram" },
});
check("duplicate phone", duplicate.status, 409);
assert.equal(duplicate.json?.error?.details?.existingLeadId, created.json.data.id);

const listed = await call("GET", "/api/leads?status=new&source=website&page=1&limit=5");
check("list with filters", listed.status, 200);
assert.ok(Array.isArray(listed.json?.data), "list response should include data");
assert.ok(listed.json.data.some((lead) => lead.id === created.json.data.id));

const fetched = await call("GET", `/api/leads/${created.json.data.id}`);
check("get by id", fetched.status, 200);
assert.equal(fetched.json.data.id, created.json.data.id);

const contacted = await call("PATCH", `/api/leads/${created.json.data.id}`, {
  body: { status: "contacted", note: "Left a voicemail." },
});
check("patch status and note", contacted.status, 200);
assert.equal(contacted.json.data.status, "contacted");
assert.match(contacted.json.data.notes, /Left a voicemail\.$/);

const won = await call("PATCH", `/api/leads/${created.json.data.id}`, {
  body: { status: "closed_won" },
});
check("close as won", won.status, 200);

const invalidTransition = await call("PATCH", `/api/leads/${created.json.data.id}`, {
  body: { status: "contacted" },
});
check("invalid transition", invalidTransition.status, 422);
assert.ok(Array.isArray(invalidTransition.json?.error?.details?.allowed));

const missing = await call("GET", "/api/leads/11111111-1111-4111-8111-111111111111");
check("missing lead", missing.status, 404);

const badLimit = await call("GET", "/api/leads?limit=101");
check("limit over 100", badLimit.status, 400);

console.log("\nSmoke test passed.");
