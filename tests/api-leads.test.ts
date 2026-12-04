import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/leads", async () => {
  const actual = await vi.importActual<typeof import("@/lib/leads")>("@/lib/leads");
  return {
    ...actual,
    createLead: vi.fn(),
    listLeads: vi.fn(),
    getLeadById: vi.fn(),
    patchLead: vi.fn(),
  };
});

import { GET as listLeadsRoute, POST as createLeadRoute } from "@/app/api/leads/route";
import {
  GET as getLeadRoute,
  PATCH as patchLeadRoute,
} from "@/app/api/leads/[id]/route";
import {
  createLead as createLeadMock,
  DuplicateLeadError,
  getLeadById as getLeadByIdMock,
  InvalidTransitionError,
  listLeads as listLeadsMock,
  NotFoundError,
  patchLead as patchLeadMock,
} from "@/lib/leads";
import { NotesLimitError } from "@/lib/notes";
import type { Lead } from "@/lib/types";

const API_KEY = "test-api-key";
const VALID_ID = "11111111-1111-4111-8111-111111111111";

const lead: Lead = {
  id: VALID_ID,
  name: "Jane Doe",
  phone: "+14165550123",
  email: "jane@example.com",
  source: "website",
  budget: 850000,
  looking_for: "3-bed detached in Brampton",
  status: "new",
  notes: null,
  created_at: "2026-12-01T12:00:00.000Z",
  updated_at: "2026-12-01T12:00:00.000Z",
};

function makeRequest(
  path: string,
  init: { method?: string; body?: string; apiKey?: string | null; contentType?: string } = {},
) {
  const headers: Record<string, string> = {};
  if (init.contentType !== undefined) headers["content-type"] = init.contentType;
  if (init.body !== undefined) headers["content-type"] = init.contentType ?? "application/json";
  if (init.apiKey !== null) headers["x-api-key"] = init.apiKey ?? API_KEY;
  return new NextRequest(`http://localhost${path}`, {
    method: init.method ?? "GET",
    headers,
    body: init.body,
  });
}

function context(id = VALID_ID) {
  return { params: Promise.resolve({ id }) };
}

beforeEach(() => {
  process.env.LEADS_API_KEY = API_KEY;
  vi.clearAllMocks();
});

describe("authentication", () => {
  it("rejects a request with no API key", async () => {
    const response = await listLeadsRoute(makeRequest("/api/leads", { apiKey: null }));
    expect(response.status).toBe(401);
    const body = await response.json();
    expect(body.error.code).toBe("UNAUTHORIZED");
  });

  it("rejects a request with the wrong API key", async () => {
    const response = await listLeadsRoute(makeRequest("/api/leads", { apiKey: "wrong" }));
    expect(response.status).toBe(401);
  });

  it("returns 401 when the server key is not configured", async () => {
    delete process.env.LEADS_API_KEY;
    const response = await listLeadsRoute(makeRequest("/api/leads"));
    expect(response.status).toBe(401);
    const body = await response.json();
    expect(body.error.message).toMatch(/not configured/i);
  });
});

describe("POST /api/leads", () => {
  it("creates a lead and returns 201", async () => {
    vi.mocked(createLeadMock).mockResolvedValue(lead);
    const response = await createLeadRoute(
      makeRequest("/api/leads", {
        method: "POST",
        body: JSON.stringify({
          name: "Jane Doe",
          phone: "(416) 555-0123",
          email: "jane@example.com",
          source: "website",
        }),
      }),
    );

    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body.data.id).toBe(VALID_ID);
    expect(createLeadMock).toHaveBeenCalledWith(
      expect.objectContaining({ phone: "+14165550123" }),
    );
  });

  it("returns 400 for invalid JSON", async () => {
    const response = await createLeadRoute(
      makeRequest("/api/leads", { method: "POST", body: "{not-json" }),
    );
    expect(response.status).toBe(400);
  });

  it("returns 400 with field details for invalid input", async () => {
    const response = await createLeadRoute(
      makeRequest("/api/leads", {
        method: "POST",
        body: JSON.stringify({ name: "", phone: "123", source: "tiktok" }),
      }),
    );
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error.code).toBe("BAD_REQUEST");
    expect(body.error.details.fieldErrors).toBeTruthy();
  });

  it("returns 409 for duplicate phone numbers", async () => {
    vi.mocked(createLeadMock).mockRejectedValue(new DuplicateLeadError(VALID_ID));
    const response = await createLeadRoute(
      makeRequest("/api/leads", {
        method: "POST",
        body: JSON.stringify({
          name: "Jane Doe",
          phone: "(416) 555-0123",
          source: "website",
        }),
      }),
    );
    expect(response.status).toBe(409);
    const body = await response.json();
    expect(body.error.details.existingLeadId).toBe(VALID_ID);
  });
});

describe("GET /api/leads", () => {
  it("returns paginated data", async () => {
    vi.mocked(listLeadsMock).mockResolvedValue({
      data: [lead],
      pagination: {
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    });

    const response = await listLeadsRoute(makeRequest("/api/leads?status=new&source=website"));
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.data).toHaveLength(1);
    expect(body.pagination.total).toBe(1);
    expect(listLeadsMock).toHaveBeenCalledWith(
      expect.objectContaining({ status: "new", source: "website", page: 1, limit: 20 }),
    );
  });

  it("returns 400 for an invalid status filter", async () => {
    const response = await listLeadsRoute(makeRequest("/api/leads?status=pending"));
    expect(response.status).toBe(400);
  });

  it("returns 400 when limit exceeds 100", async () => {
    const response = await listLeadsRoute(makeRequest("/api/leads?limit=101"));
    expect(response.status).toBe(400);
  });
});

describe("GET /api/leads/:id", () => {
  it("returns a single lead", async () => {
    vi.mocked(getLeadByIdMock).mockResolvedValue(lead);
    const response = await getLeadRoute(makeRequest(`/api/leads/${VALID_ID}`), context());
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.data.id).toBe(VALID_ID);
  });

  it("returns 400 for a non-UUID id", async () => {
    const response = await getLeadRoute(makeRequest("/api/leads/abc"), context("abc"));
    expect(response.status).toBe(400);
  });

  it("returns 404 when the lead does not exist", async () => {
    vi.mocked(getLeadByIdMock).mockRejectedValue(new NotFoundError());
    const response = await getLeadRoute(
      makeRequest(`/api/leads/${VALID_ID}`),
      context(),
    );
    expect(response.status).toBe(404);
  });
});

describe("PATCH /api/leads/:id", () => {
  it("updates status and returns the lead", async () => {
    vi.mocked(patchLeadMock).mockResolvedValue({ ...lead, status: "contacted" });
    const response = await patchLeadRoute(
      makeRequest(`/api/leads/${VALID_ID}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "contacted" }),
      }),
      context(),
    );
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.data.status).toBe("contacted");
  });

  it("returns 422 for an invalid status transition", async () => {
    vi.mocked(patchLeadMock).mockRejectedValue(new InvalidTransitionError("closed_won", "contacted"));
    const response = await patchLeadRoute(
      makeRequest(`/api/leads/${VALID_ID}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "contacted" }),
      }),
      context(),
    );
    expect(response.status).toBe(422);
    const body = await response.json();
    expect(body.error.code).toBe("UNPROCESSABLE_ENTITY");
  });

  it("returns 422 when the notes limit is reached", async () => {
    vi.mocked(patchLeadMock).mockRejectedValue(new NotesLimitError(20000));
    const response = await patchLeadRoute(
      makeRequest(`/api/leads/${VALID_ID}`, {
        method: "PATCH",
        body: JSON.stringify({ note: "One more note" }),
      }),
      context(),
    );
    expect(response.status).toBe(422);
    const body = await response.json();
    expect(body.error.code).toBe("UNPROCESSABLE_ENTITY");
    expect(body.error.details.limit).toBe(20000);
  });

  it("returns 400 when no update fields are supplied", async () => {
    const response = await patchLeadRoute(
      makeRequest(`/api/leads/${VALID_ID}`, { method: "PATCH", body: "{}" }),
      context(),
    );
    expect(response.status).toBe(400);
  });

  it("returns 404 when patching a missing lead", async () => {
    vi.mocked(patchLeadMock).mockRejectedValue(new NotFoundError());
    const response = await patchLeadRoute(
      makeRequest(`/api/leads/${VALID_ID}`, {
        method: "PATCH",
        body: JSON.stringify({ note: "Call back" }),
      }),
      context(),
    );
    expect(response.status).toBe(404);
  });
});
