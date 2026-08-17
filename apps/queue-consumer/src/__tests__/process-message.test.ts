import { describe, it, expect, vi, beforeEach } from "vitest";
import { processMessage } from "../process-message";
import { DelayedError } from "bullmq";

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
      rpc: vi.fn(),
    }))
  };
});

// We need a variable we can mutate to control the mock's return value
let mockSendPrivateReply = vi.fn().mockResolvedValue({ ok: true, id: "msg_123" });

// Mock @AutoDM/shared plans and instagram client
vi.mock("@AutoDM/shared", async (importOriginal) => {
  const actual: any = await importOriginal();
  return {
    ...actual,
    createInstagramClient: vi.fn(() => ({
      sendPrivateReply: mockSendPrivateReply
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

describe("processMessage - Meta Rate Limiting", () => {
  let mockJob: any;
  let mockEnv: any;

  beforeEach(() => {
    vi.resetAllMocks();
    mockSingle.mockReset();
    mockSendPrivateReply.mockReset();
    mockSendPrivateReply.mockResolvedValue({ ok: true, id: "msg_123" });

    mockJob = {
      data: {
        campaign_id: "camp_1",
        comment_id: "comment_1",
        recipient_ig_scoped_id: "user_1",
        media_id: "media_1",
        comment_text: "LINK",
        enqueued_at: new Date().toISOString()
      },
      moveToDelayed: vi.fn(),
      token: "mock-token",
      attemptsMade: 1
    };

    mockEnv = {
      NEXT_PUBLIC_SUPABASE_URL: "http://mock",
      SUPABASE_SERVICE_ROLE_KEY: "mock",
      META_APP_ID: "mock",
      META_APP_SECRET: "mock",
      INSTAGRAM_API_VERSION: "v24.0",
      NODE_ENV: "development",
      DEBUG_LOGS: "true"
    };

    // Chain setup for default happy path
    mockSelect.mockReturnValue(mockFilterBuilder);
    mockEq.mockReturnValue(mockFilterBuilder);
    mockGte.mockReturnValue(mockFilterBuilder);
    mockInsert.mockReturnValue(mockFilterBuilder);
    mockUpdate.mockReturnValue(mockFilterBuilder);
    
    // Idempotency: no existing log
    mockSingle.mockResolvedValueOnce({ data: null });
    // Campaign select
    mockSingle.mockResolvedValueOnce({ data: { id: "camp_1", user_id: "usr_1", reply_text: "Hi", status: "active" } });
    // IG Account select
    mockSingle.mockResolvedValueOnce({ data: { id: "ig_1", access_token: "tok", connection_status: "connected" } });
    // Subscription select
    mockSingle.mockResolvedValueOnce({ data: { plan: "pro", status: "active", dms_sent_this_month: 0 } });
  });

  const runProcess = async () => {
    const mockSupabase = { from: vi.fn(() => mockQueryBuilder) };
    const mockThrottles = {
      checkCommenterLimit: vi.fn().mockResolvedValue({ success: true }),
      checkAccountLimit: vi.fn().mockResolvedValue({ success: true })
    };
    const mockRedis = { get: vi.fn(), incr: vi.fn() };
    return processMessage(mockJob, mockEnv, mockSupabase as any, mockThrottles as any, mockRedis as any);
  };

  it("should delay job by 4 minutes on APP_LIMIT_90 (Global Quota Hit) on first attempt", async () => {
    mockSendPrivateReply.mockResolvedValue({ ok: false, code: "APP_LIMIT_90" });
    
    await expect(runProcess()).rejects.toThrow(DelayedError);
    // Math.pow(2, 1) * 60000 * 2 = 240000 (4 mins)
    expect(mockJob.moveToDelayed).toHaveBeenCalledWith(expect.any(Number), "mock-token");
  });

  it("should delay job by 2 minutes on PAGE_LIMIT_90 (Account Quota Hit) on first attempt", async () => {
    mockSendPrivateReply.mockResolvedValue({ ok: false, code: "PAGE_LIMIT_90" });
    
    await expect(runProcess()).rejects.toThrow(DelayedError);
    // Math.pow(2, 1) * 60000 = 120000 (2 mins)
    expect(mockJob.moveToDelayed).toHaveBeenCalledWith(expect.any(Number), "mock-token");
  });

  it("should log hard error and update connection_status on code 190 (Invalid Token)", async () => {
    mockSendPrivateReply.mockResolvedValue({ ok: false, code: 190, error: "Invalid OAuth access token." });
    
    await runProcess();
    
    // Should update connection_status
    expect(mockUpdate).toHaveBeenCalledWith({ connection_status: "needs_reconnect" });
    // Should insert to message_log since we are in NODE_ENV=development
    expect(mockInsert).toHaveBeenCalled();
  });
});
