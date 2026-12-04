# Task 1 video walkthrough — recording plan

Target length: **7–9 minutes**, camera on for the whole video. The brief asks for 5–10 minutes.

## Before you hit record

- [ ] Camera and microphone tested.
- [ ] The live API is open or ready in a terminal: `https://whitegold-task1-leads-api.vercel.app`
- [ ] The API key from the submission email is copied into a terminal variable (do **not** show the key on screen).
- [ ] The GitHub repo is open in a browser: `https://github.com/214G1A05C2/whitegold-Task1`
- [ ] The Supabase table editor is open on the `leads` table.
- [ ] The Vercel project/deployment page is open.
- [ ] A second terminal or Postman tab is ready for the failure cases.

PowerShell setup (replace the key locally, do not commit it):

```powershell
$env:BASE_URL = "https://whitegold-task1-leads-api.vercel.app"
$env:API_KEY = "the-key-from-the-submission-email"
```

Bash setup:

```bash
export BASE_URL="https://whitegold-task1-leads-api.vercel.app"
export API_KEY="the-key-from-the-submission-email"
```

If you prefer a guided run, the repo includes a smoke script that exercises every endpoint:

```powershell
$env:BASE_URL="https://whitegold-task1-leads-api.vercel.app"; $env:LEADS_API_KEY=$env:API_KEY; npm run smoke
```

Do not rely on the script for the whole video — the reviewer wants to see you explain the API, not watch a script.

---

## 0:00–0:40 — Introduce yourself

- Your name, your background, and what you are studying/working on.
- One sentence on what the project is: a REST API for a GTA real estate team to capture leads from the
  website, Instagram, Facebook, phone calls and referrals in one place.
- Mention the stack: Next.js 16 App Router, TypeScript, Supabase Postgres, Zod, Vitest, deployed on Vercel.

## 0:40–3:30 — Show it working

Start with the failure cases first; they are quick and make the success cases easier to explain.

### 1. Missing API key (401)

```powershell
curl.exe -i "$env:BASE_URL/api/leads"
```

Say: every request must include `x-api-key`; auth is checked before the body is parsed or Supabase is touched.

### 2. Bad phone number (400)

```powershell
curl.exe -i -X POST "$env:BASE_URL/api/leads" `
  -H "x-api-key: $env:API_KEY" -H "content-type: application/json" `
  -d '{"name":"Bad Phone","phone":"123","source":"website"}'
```

Say: the error body has `error.code`, `error.message` and field-level details.

### 3. Create a lead (201)

```powershell
curl.exe -i -X POST "$env:BASE_URL/api/leads" `
  -H "x-api-key: $env:API_KEY" -H "content-type: application/json" `
  -d '{"name":"Jane Doe","phone":"(416) 555-0123","email":"jane@example.com","source":"website","budget":850000,"looking_for":"3-bed detached in Brampton"}'
```

Point out that `phone` is stored normalized as `+14165550123` and `status` starts at `new`. Copy the `id`.

### 4. Duplicate phone (409)

Run the same create request again.

Say: the same person can arrive from several sources; the phone number is the identity key after
normalization. The response includes `existingLeadId` so a caller can patch the existing lead instead of
creating a second one.

### 5. List with filters and pagination (200)

```powershell
curl.exe -i "$env:BASE_URL/api/leads?status=new&source=website&page=1&limit=20" `
  -H "x-api-key: $env:API_KEY"
```

Point out the `pagination` block.

### 6. Get one lead (200)

```powershell
curl.exe -i "$env:BASE_URL/api/leads/<id>" -H "x-api-key: $env:API_KEY"
```

### 7. Patch status and add a note (200)

```powershell
curl.exe -i -X PATCH "$env:BASE_URL/api/leads/<id>" `
  -H "x-api-key: $env:API_KEY" -H "content-type: application/json" `
  -d '{"status":"contacted","note":"Left a voicemail, will try again tomorrow."}'
```

Show that the note is stored as a timestamped line, so history is preserved.

### 8. Invalid status transition (422)

First move the lead to `closed_won`, then try to move it back to `contacted`:

```powershell
curl.exe -i -X PATCH "$env:BASE_URL/api/leads/<id>" `
  -H "x-api-key: $env:API_KEY" -H "content-type: application/json" `
  -d '{"status":"closed_won"}'

curl.exe -i -X PATCH "$env:BASE_URL/api/leads/<id>" `
  -H "x-api-key: $env:API_KEY" -H "content-type: application/json" `
  -d '{"status":"contacted"}'
```

Say: the 422 response lists the allowed next statuses. Won deals should not move backwards.

### 9. Missing lead (404)

```powershell
curl.exe -i "$env:BASE_URL/api/leads/11111111-1111-4111-8111-111111111111" `
  -H "x-api-key: $env:API_KEY"
```

## 3:30–6:00 — Walk through the code

Open the repo and explain the layout:

- `app/api/leads/route.ts` — `POST` and `GET` handlers.
- `app/api/leads/[id]/route.ts` — `GET` and `PATCH` by id.
- `lib/auth.ts` — constant-time `x-api-key` check.
- `lib/validation.ts` — Zod schemas, phone normalization, status transition table.
- `lib/leads.ts` — Supabase queries, duplicate handling, pagination.
- `lib/notes.ts` — append-only notes and the total notes limit.
- `supabase/schema.sql` — table, checks, unique phone index, listing indexes, RLS policies, `updated_at` trigger.
- `tests/` — 37 tests covering the happy path and failure cases.

Then trace one request end to end. Use the `POST /api/leads` example:

1. The route calls `requireApiKey`.
2. Zod validates and normalizes the body.
3. `createLead` checks for an existing normalized phone.
4. Supabase inserts the row with `status = 'new'`.
5. The route returns `201` with `{ data: lead }`.

Mention that a unique index on `phone` makes the duplicate rule race-safe; a concurrent insert that trips
Postgres error `23505` is converted into the same `409` response.

Open the Supabase table editor and show the row and the `leads_phone_unique_idx` index if the UI makes it easy.

## 6:00–7:30 — Explain the decisions

- **Duplicates:** phone is the identity key because email is optional and names are not unique. Reject with
  `409` and return `existingLeadId` rather than silently merging records from different sources.
- **Status changes:** explicit transition table. `new` can go to `contacted`, `qualified` or `closed_lost`;
  `closed_won` is terminal; `closed_lost` can be reopened to `contacted`. Invalid transitions return `422`
  with the allowed next statuses.
- **Errors:** one consistent shape (`error.code`, `error.message`, optional `details`) for 400/401/404/409/422/500.
- **Pagination:** `page` and `limit`, default 20, maximum 100, `created_at desc, id desc`, with indexes on
  `(status, created_at)`, `(source, created_at)` and `(created_at)`. For a much larger dataset the next step
  would be keyset pagination to avoid deep offsets.
- **Security:** service-role key is server-only, `.env.local` is git-ignored, RLS denies anon/authenticated,
  and the API key is not in the repo.

## 7:30–8:30 — Talk about AI

Be specific. Two honest examples from this project:

1. The first phone validator accepted any 10-digit string, including invalid NANP numbers such as
   `123-456-7890`. It needed the `[2-9]` area-code and central-office rule, plus tests.
2. The first PATCH handler allowed any status to move to any other status. It was replaced with the explicit
   transition table and 422 responses, with tests for the invalid cases.
3. A smaller one: duplicating on an application-only check was not race-safe, so a unique database index and a
   `23505` handler were added.

Mention which tools you used (e.g. ChatGPT/Claude/Copilot) and that you reviewed and corrected the output.

## 8:30–9:00 — What you would do next

- Per-agent accounts and ownership.
- Soft deletes and an audit table for status changes.
- Keyset pagination for large datasets.
- Rate limiting and request-size limits.
- Idempotency keys for form retries.
- An OpenAPI/Swagger file generated from the Zod schemas.
- A small admin UI for agents (the brief only asks for the API).

## Closing

Thank the reviewer and say the live URL and working key are in the submission email. Stop recording.
