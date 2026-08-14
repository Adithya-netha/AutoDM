import { describe, it, expect, vi, beforeEach } from "vitest";
import { processMessage } from "../process-message";

// Mock @supabase/supabase-js
const mockSelect = vi.fn();
const mockInsert = vi.fn();
const mockUpdate = vi.fn();
const mockEq = vi.fn();
const mockGte = vi.fn();
const mockSingle = vi.fn();

const mockQueryBuilder = {
  select: mockSelect,
  insert: mockInsert,
  update: mockUpdate,
};

const mockFilterBuilder = {
  eq: mockEq,
  gte: mockGte,
  single: mockSingle,
  maybeSingle: mockSingle,
};

vi.mock("@supabase/supabase-js", () => {
  return {
    createClient: vi.fn(() => ({
      from: vi.fn(() => mockQueryBuilder),
    }))
  };
});

// Mock @AutoDM/shared plans and instagram client
vi.mock("@AutoDM/shared", async (importOriginal) => {
  const actual: any = await importOriginal();
  return {
    ...actual,
    createInstagramClient: vi.fn(() => ({
      sendPrivateReply: vi.fn().mockResolvedValue({ ok: true, id: "msg_123" })
    }))
  };
});

// Mock throttle
vi.mock("../throttle", () => {
  return {
    createThrottles: vi.fn(() => ({
      checkCommenterLimit: vi.fn().mockResolvedValue({ success: true }),
      checkAccountLimit: vi.fn().mockResolvedValue({ success: true })
    }))
  };
});

// We can refine the mock for specific tests by importing the mocked modules, but for now we test the basic structure.
describe("processMessage", () => {
  let mockMessage: any;
  let mockEnv: any;

  beforeEach(() => {
    vi.clearAllMocks();

    mockMessage = {
      body: {
        campaign_id: "camp_1",
        comment_id: "comment_1",
        recipient_ig_scoped_id: "user_1",
        media_id: "media_1",
        comment_text: "LINK",
        enqueued_at: new Date().toISOString()
      },
      ack: vi.fn(),
      retry: vi.fn(),
      attempts: 1
    };

    mockEnv = {
      NEXT_PUBLIC_SUPABASE_URL: "http://mock",
      SUPABASE_SERVICE_ROLE_KEY: "mock",
      UPSTASH_REDIS_REST_URL: "http://mock",
      UPSTASH_REDIS_REST_TOKEN: "mock",
      META_APP_ID: "mock",
      META_APP_SECRET: "mock",
      INSTAGRAM_API_VERSION: "v24.0"
    };

    // Chain setup for idempotency check (not found)
    mockSelect.mockReturnValue(mockFilterBuilder);
    mockEq.mockReturnValue(mockFilterBuilder);
    mockGte.mockReturnValue(mockFilterBuilder);
    mockInsert.mockReturnValue(mockFilterBuilder);
    mockUpdate.mockReturnValue(mockFilterBuilder);
  });

  it("should ack immediately if idempotency check finds existing log", async () => {
    // Make the first single() call (idempotency check) return an existing log
    mockSingle.mockResolvedValueOnce({ data: { id: "log_1" } });

    const mockSupabase = { from: vi.fn(() => mockQueryBuilder) };
    const mockThrottles = {
      checkCommenterLimit: vi.fn().mockResolvedValue({ success: true }),
      checkAccountLimit: vi.fn().mockResolvedValue({ success: true })
    };

    await processMessage(mockMessage, mockEnv, mockSupabase as any, mockThrottles as any);

    expect(mockMessage.ack).toHaveBeenCalled();
    expect(mockSelect).toHaveBeenCalledTimes(1); // Only idempotency check
  });
});
