import { describe, it, expect, vi, beforeEach } from "vitest";
import { processMessage, clearTokenMemoryCache } from "../process-message";
import { DelayedError } from "bullmq";

const mockSendPrivateReply = vi.fn().mockResolvedValue({ ok: true, id: "msg_123" });

vi.mock("@AutoDM/shared", async (importOriginal) => {
  const actual: any = await importOriginal();
  return {
    ...actual,
    createInstagramClient: vi.fn(() => ({
      sendPrivateReply: mockSendPrivateReply,
    })),
  };
});

describe("processMessage - Meta Rate Limiting & Error Handling", () => {
  let mockJob: any;
  let mockEnv: any;
  let mockUpdate: any;
  let mockInsert: any;
  let mockSupabase: any;
  let mockRedis: any;
  let mockThrottles: any;

  beforeEach(() => {
    vi.resetAllMocks();
    clearTokenMemoryCache();
    mockSendPrivateReply.mockReset();
    mockSendPrivateReply.mockResolvedValue({ ok: true, id: "msg_123" });

    mockJob = {
      data: {
        campaign_id: "camp_1",
        comment_id: "comment_1",
        recipient_ig_scoped_id: "user_1",
        media_id: "media_1",
        comment_text: "LINK",
        enqueued_at: new Date().toISOString(),
      },
      moveToDelayed: vi.fn().mockResolvedValue(undefined),
      token: "mock-token",
      attemptsMade: 1,
    };

    mockEnv = {
      NEXT_PUBLIC_SUPABASE_URL: "http://mock",
      SUPABASE_SERVICE_ROLE_KEY: "mock",
      META_APP_ID: "mock",
      META_APP_SECRET: "mock",
      INSTAGRAM_API_VERSION: "v26.0",
      NODE_ENV: "development",
      DEBUG_LOGS: "true",
    };

    mockUpdate = vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) });
    mockInsert = vi.fn().mockResolvedValue({ error: null });

    const mockCampaign = {
      id: "camp_1",
      user_id: "usr_1",
      ig_account_id: "ig_1",
      reply_message: "Hi there!",
      reply_link: null,
      status: "active",
    };

    const mockAccount = {
      id: "ig_1",
      access_token: "tok_fallback",
      connection_status: "connected",
    };

    const mockToken = {
      access_token: "tok_secure",
    };

    const mockSub = {
      plan: "pro",
      status: "active",
    };

    mockSupabase = {
      from: vi.fn((table: string) => {
        if (table === "campaigns") {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({ data: mockCampaign, error: null }),
              }),
            }),
          };
        }
        if (table === "instagram_accounts") {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({ data: mockAccount, error: null }),
              }),
            }),
            update: mockUpdate,
          };
        }
        if (table === "instagram_tokens") {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({ data: mockToken, error: null }),
              }),
            }),
          };
        }
        if (table === "subscriptions") {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({ data: mockSub, error: null }),
              }),
            }),
          };
        }
        if (table === "message_log") {
          return {
            insert: mockInsert,
          };
        }
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
            }),
          }),
          insert: mockInsert,
          update: mockUpdate,
        };
      }),
    };

    mockRedis = {
      get: vi.fn().mockResolvedValue(null),
      set: vi.fn().mockResolvedValue("OK"),
      del: vi.fn().mockResolvedValue(1),
      sadd: vi.fn().mockResolvedValue(1),
      incr: vi.fn().mockResolvedValue(1),
      decr: vi.fn().mockResolvedValue(0),
      expire: vi.fn().mockResolvedValue(1),
    };


    mockThrottles = {
      checkCommenterLimit: vi.fn().mockResolvedValue({ success: true }),
      checkAccountLimit: vi.fn().mockResolvedValue({ success: true, retryDelayMs: 0 }),
    };

  });

  const runProcess = async () => {
    return processMessage(mockJob, mockEnv, mockSupabase as any, mockThrottles as any, mockRedis as any);
  };

  it("should delay job on APP_LIMIT_90 (Global Quota Hit)", async () => {
    mockSendPrivateReply.mockResolvedValue({ ok: false, code: "APP_LIMIT_90", error: "Rate limit exceeded" });

    await expect(runProcess()).rejects.toThrow(DelayedError);
    expect(mockJob.moveToDelayed).toHaveBeenCalledWith(expect.any(Number), "mock-token");
  });

  it("should delay job on PAGE_LIMIT_90 (Account Quota Hit)", async () => {
    mockSendPrivateReply.mockResolvedValue({ ok: false, code: "PAGE_LIMIT_90", error: "Page rate limit exceeded" });

    await expect(runProcess()).rejects.toThrow(DelayedError);
    expect(mockJob.moveToDelayed).toHaveBeenCalledWith(expect.any(Number), "mock-token");
  });

  it("should update connection_status to needs_reconnect on code 190 (Invalid Token)", async () => {
    mockSendPrivateReply.mockResolvedValue({ ok: false, code: 190, error: "Invalid OAuth access token." });

    await runProcess();

    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ connection_status: "needs_reconnect" })
    );
    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ updated_at: expect.any(String) })
    );
    expect(mockInsert).toHaveBeenCalled();
  });

  it("should NOT mark needs_reconnect on generic soft errors containing the word permission", async () => {
    mockSendPrivateReply.mockResolvedValue({ ok: false, code: 500, error: "Transient error evaluating permissions." });

    await expect(runProcess()).rejects.toThrow(DelayedError);

    // Should NOT update account connection_status
    expect(mockUpdate).not.toHaveBeenCalledWith(
      expect.objectContaining({ connection_status: "needs_reconnect" })
    );
    expect(mockJob.moveToDelayed).toHaveBeenCalledWith(expect.any(Number), "mock-token");
  });

  it("should write to dead_letters when campaign is missing (no userId)", async () => {
    // Return null for campaign
    mockSupabase.from = vi.fn((table: string) => {
      if (table === "campaigns") {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
            }),
          }),
        };
      }
      if (table === "dead_letters") {
        return {
          insert: mockInsert,
        };
      }
      return {
        insert: mockInsert,
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
          }),
        }),
      };
    });

    await runProcess();

    expect(mockInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        queue_name: "SEND_QUEUE",
        error: expect.stringContaining("campaign_missing"),
      })
    );
  });
});

