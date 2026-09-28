import { describe, it, expect, vi, beforeEach } from "vitest";
import { matchAndEnqueueComments } from "../match-campaigns";
import type { ParsedComment } from "../parse-comment";

// Mock Supabase
let mockSupabaseCampaigns: any[] = [];
let mockSupabaseError: any = null;

vi.mock("@supabase/supabase-js", () => ({
  createClient: vi.fn(() => ({
    from: vi.fn((table: string) => {
      if (table === "campaigns") {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockImplementation(() =>
                  Promise.resolve({
                    data: mockSupabaseCampaigns,
                    error: mockSupabaseError,
                  })
                ),
              }),
            }),
          }),
        };
      }
      return {};
    }),
  })),
}));

describe("matchAndEnqueueComments - Ingestion Matching & Deduplication Engine", () => {
  let mockRedis: any;
  let mockSendQueue: any;
  let mockEnv: any;

  beforeEach(() => {
    vi.clearAllMocks();
    mockSupabaseCampaigns = [];
    mockSupabaseError = null;

    mockEnv = {
      SUPABASE_URL: "https://mock.supabase.co",
      SUPABASE_SERVICE_ROLE_KEY: "mock_service_key",
    };

    mockSendQueue = {
      add: vi.fn().mockResolvedValue({ id: "job_1" }),
    };

    // Mock Redis pipeline & basic methods
    mockRedis = {
      pipeline: vi.fn(() => {
        const operations: Array<() => any> = [];
        return {
          set: vi.fn((_key: string, _val: string, _ex: string, _ttl: number, _nx: string) => {
            operations.push(() => [null, "OK"]);
          }),
          exec: vi.fn(async () => operations.map((op) => op())),
        };
      }),
      get: vi.fn().mockResolvedValue(null),
      set: vi.fn().mockResolvedValue("OK"),
      del: vi.fn().mockResolvedValue(1),
    };
  });

  it("successfully matches trigger keyword and enqueues job to sendQueue", async () => {
    const comments: ParsedComment[] = [
      {
        comment_id: "comm_101",
        media_id: "media_202",
        commenter_ig_scoped_id: "user_303",
        commenter_username: "fan_one",
        text: "Please send the LINK thanks!",
      },
    ];

    mockSupabaseCampaigns = [
      {
        id: "camp_555",
        trigger_post_id: "media_202",
        trigger_keyword: "link",
        reply_message: "Here is your link!",
        status: "active",
        instagram_accounts: { connection_status: "connected" },
      },
    ];

    await matchAndEnqueueComments(comments, mockSendQueue, mockRedis, mockEnv);

    expect(mockSendQueue.add).toHaveBeenCalledTimes(1);
    expect(mockSendQueue.add).toHaveBeenCalledWith(
      "send-reply",
      expect.objectContaining({
        campaign_id: "camp_555",
        comment_id: "comm_101",
        recipient_ig_scoped_id: "user_303",
        commenter_username: "fan_one",
        media_id: "media_202",
        comment_text: "Please send the LINK thanks!",
      }),
      expect.objectContaining({
        jobId: "comment-comm_101",
      })
    );

    // Assert cache was populated with 300s TTL
    expect(mockRedis.set).toHaveBeenCalledWith(
      "cache:campaigns:media_202",
      expect.any(String),
      "EX",
      300
    );
  });

  it("enforces single reply per comment: breaks loop after first matching campaign", async () => {
    const comments: ParsedComment[] = [
      {
        comment_id: "comm_multi_match",
        media_id: "media_202",
        commenter_ig_scoped_id: "user_303",
        text: "send link now",
      },
    ];

    // Two campaigns that both match the word "link"
    mockSupabaseCampaigns = [
      {
        id: "camp_first",
        trigger_post_id: "media_202",
        trigger_keyword: "link",
        status: "active",
        instagram_accounts: { connection_status: "connected" },
      },
      {
        id: "camp_second",
        trigger_post_id: "media_202",
        trigger_keyword: "send",
        status: "active",
        instagram_accounts: { connection_status: "connected" },
      },
    ];

    await matchAndEnqueueComments(comments, mockSendQueue, mockRedis, mockEnv);

    // MUST only add 1 job, breaking immediately after the first match
    expect(mockSendQueue.add).toHaveBeenCalledTimes(1);
    expect(mockSendQueue.add).toHaveBeenCalledWith(
      "send-reply",
      expect.objectContaining({ campaign_id: "camp_first" }),
      expect.any(Object)
    );
  });

  it("skips comments that have already been seen in Redis deduplication", async () => {
    const comments: ParsedComment[] = [
      {
        comment_id: "comm_already_seen",
        media_id: "media_202",
        commenter_ig_scoped_id: "user_303",
        text: "link please",
      },
    ];

    // Pipeline returns null for SET NX (meaning key already existed in Redis)
    mockRedis.pipeline = vi.fn(() => ({
      set: vi.fn(),
      exec: vi.fn().mockResolvedValue([[null, null]]), // null -> already seen
    }));

    await matchAndEnqueueComments(comments, mockSendQueue, mockRedis, mockEnv);

    expect(mockSendQueue.add).not.toHaveBeenCalled();
  });

  it("reads campaigns directly from Redis cache on cache hit (eliminating DB queries)", async () => {
    const comments: ParsedComment[] = [
      {
        comment_id: "comm_cached",
        media_id: "media_cached_1",
        commenter_ig_scoped_id: "user_999",
        text: "give me INFO",
      },
    ];

    // Redis get returns cached campaigns
    const cachedData = [
      {
        id: "camp_cached_77",
        trigger_keyword: "info",
        status: "active",
        instagram_accounts: { connection_status: "connected" },
      },
    ];
    mockRedis.get.mockImplementation((key: string) => {
      if (key === "cache:campaigns:media_cached_1") {
        return Promise.resolve(JSON.stringify(cachedData));
      }
      return Promise.resolve(null);
    });

    await matchAndEnqueueComments(comments, mockSendQueue, mockRedis, mockEnv);

    expect(mockSendQueue.add).toHaveBeenCalledTimes(1);
    expect(mockSendQueue.add).toHaveBeenCalledWith(
      "send-reply",
      expect.objectContaining({ campaign_id: "camp_cached_77" }),
      expect.any(Object)
    );
  });

  it("rolls back Redis deduplication key when enqueueing fails so Meta can redeliver", async () => {
    const comments: ParsedComment[] = [
      {
        comment_id: "comm_err_rollback",
        media_id: "media_err",
        commenter_ig_scoped_id: "user_303",
        text: "link please",
      },
    ];

    mockSupabaseCampaigns = [
      {
        id: "camp_err",
        trigger_keyword: "link",
        status: "active",
        instagram_accounts: { connection_status: "connected" },
      },
    ];

    // Queue add throws an error (e.g. BullMQ connection error)
    mockSendQueue.add.mockRejectedValue(new Error("Redis connection dropped"));

    await matchAndEnqueueComments(comments, mockSendQueue, mockRedis, mockEnv);

    // Dedup key MUST be rolled back
    expect(mockRedis.del).toHaveBeenCalledWith("seen:comment:comm_err_rollback");
  });

  it("rolls back Redis deduplication key when mutex lock contention times out", async () => {
    const comments: ParsedComment[] = [
      {
        comment_id: "comm_lock_contention",
        media_id: "media_contended",
        commenter_ig_scoped_id: "user_303",
        text: "link please",
      },
    ];

    // Redis cache miss and mutex lock cannot be acquired (SET NX returns null)
    mockRedis.get.mockResolvedValue(null);
    mockRedis.set.mockResolvedValue(null); // Lock not acquired

    await matchAndEnqueueComments(comments, mockSendQueue, mockRedis, mockEnv);

    // Dedup key MUST be deleted so this comment isn't dropped permanently
    expect(mockRedis.del).toHaveBeenCalledWith("seen:comment:comm_lock_contention");
    expect(mockSendQueue.add).not.toHaveBeenCalled();
  });

  it("matches any comment when match_all_comments is true even without keyword match", async () => {
    const comments: ParsedComment[] = [
      {
        comment_id: "comm_any_1",
        media_id: "media_any_post",
        commenter_ig_scoped_id: "user_777",
        text: "This is completely random text with no keyword!",
      },
    ];

    mockSupabaseCampaigns = [
      {
        id: "camp_catchall",
        trigger_post_id: "media_any_post",
        trigger_keyword: "ALL",
        match_all_comments: true,
        reply_message: "Thanks for commenting!",
        status: "active",
        instagram_accounts: { connection_status: "connected" },
      },
    ];

    await matchAndEnqueueComments(comments, mockSendQueue, mockRedis, mockEnv);

    expect(mockSendQueue.add).toHaveBeenCalledTimes(1);
    expect(mockSendQueue.add).toHaveBeenCalledWith(
      "send-reply",
      expect.objectContaining({
        campaign_id: "camp_catchall",
        comment_id: "comm_any_1",
      }),
      expect.any(Object)
    );
  });

  it("prioritizes keyword-specific campaign over match_all_comments campaign on the same media", async () => {
    const comments: ParsedComment[] = [
      {
        comment_id: "comm_vip_1",
        media_id: "media_multi",
        commenter_ig_scoped_id: "user_888",
        text: "I want the VIP guide please!",
      },
    ];

    // Array has catch-all first, but sorting should evaluate specific keyword campaign first
    mockSupabaseCampaigns = [
      {
        id: "camp_catchall",
        trigger_post_id: "media_multi",
        trigger_keyword: "ALL",
        match_all_comments: true,
        reply_message: "Generic reply",
        status: "active",
        instagram_accounts: { connection_status: "connected" },
      },
      {
        id: "camp_vip",
        trigger_post_id: "media_multi",
        trigger_keyword: "VIP",
        match_all_comments: false,
        reply_message: "Exclusive VIP reply",
        status: "active",
        instagram_accounts: { connection_status: "connected" },
      },
    ];

    await matchAndEnqueueComments(comments, mockSendQueue, mockRedis, mockEnv);

    expect(mockSendQueue.add).toHaveBeenCalledTimes(1);
    expect(mockSendQueue.add).toHaveBeenCalledWith(
      "send-reply",
      expect.objectContaining({
        campaign_id: "camp_vip",
        comment_id: "comm_vip_1",
      }),
      expect.any(Object)
    );
  });
});
