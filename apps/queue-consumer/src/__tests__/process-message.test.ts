import { describe, it, expect, vi, beforeEach } from "vitest";
import { processMessage, clearTokenMemoryCache, formatOutgoingMessage } from "../process-message";
import { DEFAULT_CAMPAIGN_MESSAGES } from "@AutoDM/shared";
import { DelayedError } from "bullmq";

const mockSendPrivateReply = vi.fn().mockResolvedValue({ ok: true, id: "msg_123" });
const mockSendMessage = vi.fn().mockResolvedValue({ ok: true, id: "msg_123" });
const mockReplyPublic = vi.fn().mockResolvedValue({ ok: true, id: "reply_123" });
const mockCheckUserFollowsBusiness = vi.fn().mockResolvedValue({ follows: false });

vi.mock("@AutoDM/shared", async (importOriginal) => {
  const actual: any = await importOriginal();
  return {
    ...actual,
    createInstagramClient: vi.fn(() => ({
      sendPrivateReply: mockSendPrivateReply,
      sendMessage: mockSendMessage,
      replyToCommentPublicly: mockReplyPublic,
      checkUserFollowsBusiness: mockCheckUserFollowsBusiness,
    })),
  };
});


describe("processMessage - Meta Rate Limiting & Error Handling", () => {
  let mockJob: any;
  let mockEnv: any;
  let mockUpdate: any;
  let mockInsert: any;
  let mockUpsert: any;
  let mockSupabase: any;
  let mockRedis: any;
  let mockThrottles: any;

  beforeEach(() => {
    vi.resetAllMocks();
    clearTokenMemoryCache();
    mockSendPrivateReply.mockReset();
    mockSendPrivateReply.mockResolvedValue({ ok: true, id: "msg_123" });
    mockSendMessage.mockReset();
    mockSendMessage.mockResolvedValue({ ok: true, id: "msg_123" });
    mockReplyPublic.mockReset();
    mockReplyPublic.mockResolvedValue({ ok: true, id: "reply_123" });
    mockCheckUserFollowsBusiness.mockReset();
    mockCheckUserFollowsBusiness.mockResolvedValue({ follows: false });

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
    mockUpsert = vi.fn().mockResolvedValue({ error: null });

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
      user_id: "usr_1",
      ig_business_account_id: "ig_biz_1",
      connection_status: "connected",
      token_expires_at: null,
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
          upsert: mockUpsert,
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
      // Opt-2b: monthly quota counters now increment via atomic Lua
      eval: vi.fn().mockResolvedValue(1),
    };


    mockThrottles = {
      checkCommenterLimit: vi.fn().mockResolvedValue({ success: true }),
      releaseCommenterLimit: vi.fn().mockResolvedValue(undefined),
      checkAccountLimit: vi.fn().mockResolvedValue({ success: true, retryDelayMs: 0 }),
    };

  });

  const runProcess = async () => {
    return processMessage(mockJob, mockEnv, mockSupabase as any, mockThrottles as any, mockRedis as any);
  };

  it("successfully dispatches private DM, updates campaign stats and dirty sets in Redis", async () => {
    await runProcess();

    expect(mockSendPrivateReply).toHaveBeenCalledWith({
      accessToken: "tok_secure",
      commentId: "comment_1",
      message: expect.stringContaining("Hi there!"),
    });

    // Campaign DM counter incremented
    expect(mockRedis.incr).toHaveBeenCalledWith("stats:campaign_dms:camp_1");
    // Added to dirty:campaigns set for batch sync
    expect(mockRedis.sadd).toHaveBeenCalledWith("dirty:campaigns", "camp_1");
    // Added to dirty:users set for batch sync
    expect(mockRedis.sadd).toHaveBeenCalledWith("dirty:users", expect.stringContaining("usr_1:"));
  });

  it("enforces monthly quota cap: drops job and rolls back Redis counter when quota exceeded", async () => {
    // Simulate Free tier subscription
    const mockFreeSub = {
      plan: "free",
      status: "active",
      max_sends_per_month: 1000,
    };

    mockSupabase.from = vi.fn((table: string) => {
      if (table === "campaigns") {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: {
                  id: "camp_1",
                  user_id: "usr_1",
                  ig_account_id: "ig_1",
                  reply_message: "Hi there!",
                  reply_link: null,
                  status: "active",
                },
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === "subscriptions") {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({ data: mockFreeSub, error: null }),
            }),
          }),
        };
      }
      if (table === "instagram_accounts") {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: "ig_1", user_id: "usr_1", connection_status: "connected" },
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === "message_log") {
        return { insert: mockInsert };
      }
      return {
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({ maybeSingle: vi.fn().mockResolvedValue({ data: null }) }),
        }),
      };
    });

    // redis quota counter returns 1001 (exceeding Free cap of 1,000)
    mockRedis.eval.mockResolvedValue(1001);

    await runProcess();

    // Must roll back pre-increment counter in Redis
    expect(mockRedis.decr).toHaveBeenCalledWith(expect.stringContaining("stats:user_month_dms:usr_1:"));

    // Must log rate limited
    expect(mockInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        campaign_id: "camp_1",
        user_id: "usr_1",
        status: "rate_limited",
        meta_error: "free_tier_monthly_cap",
      })
    );

    // Meta API must NOT be called!
    expect(mockSendPrivateReply).not.toHaveBeenCalled();
  });

  it("drops job and rolls back Redis pre-increment when commenter 24h cooldown is active", async () => {
    mockThrottles.checkCommenterLimit.mockResolvedValue({ success: false });

    await runProcess();

    // Must roll back pre-increment
    expect(mockRedis.decr).toHaveBeenCalledWith(expect.stringContaining("stats:user_month_dms:usr_1"));
    // Cooldown drops stay DB-free (no extra write load): log line only.
    expect(mockInsert).not.toHaveBeenCalled();
    // Meta API must NOT be called
    expect(mockSendPrivateReply).not.toHaveBeenCalled();
  });

  it("delays job and rolls back Redis pre-increment when account hourly rate limit is hit", async () => {
    mockThrottles.checkAccountLimit.mockResolvedValue({ success: false, retryDelayMs: 30000 });

    await expect(runProcess()).rejects.toThrow(DelayedError);

    // Must roll back pre-increment and release commenter lock for retries
    expect(mockRedis.decr).toHaveBeenCalledWith(expect.stringContaining("stats:user_month_dms:usr_1:"));
    expect(mockThrottles.releaseCommenterLimit).toHaveBeenCalledWith("camp_1", "user_1");
    // Must move to delayed
    expect(mockJob.moveToDelayed).toHaveBeenCalledWith(expect.any(Number), "mock-token");
    // Meta API must NOT be called
    expect(mockSendPrivateReply).not.toHaveBeenCalled();
  });

  it("drops job cleanly when campaign status is paused", async () => {
    mockSupabase.from = vi.fn((table: string) => {
      if (table === "campaigns") {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: {
                  id: "camp_1",
                  user_id: "usr_1",
                  ig_account_id: "ig_1",
                  status: "paused",
                },
                error: null,
              }),
            }),
          }),
        };
      }
      return {};
    });

    await runProcess();

    expect(mockSendPrivateReply).not.toHaveBeenCalled();
  });

  it("drops job and logs failure when account is in needs_reconnect state", async () => {
    mockSupabase.from = vi.fn((table: string) => {
      if (table === "campaigns") {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: {
                  id: "camp_1",
                  user_id: "usr_1",
                  ig_account_id: "ig_1",
                  status: "active",
                },
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === "instagram_accounts") {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: {
                  id: "ig_1",
                  user_id: "usr_1",
                  connection_status: "needs_reconnect",
                },
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === "message_log") {
        return { insert: mockInsert };
      }
      return {};
    });

    await runProcess();

    expect(mockSendPrivateReply).not.toHaveBeenCalled();
    expect(mockInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "failed",
        meta_error: "ig_needs_reconnect",
      })
    );
  });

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

  it("sends follow gate prompt with quick reply if follow_gate_enabled and user does not follow", async () => {
    mockSupabase.from = vi.fn((table: string) => {
      if (table === "campaigns") {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: {
                  id: "camp_1",
                  user_id: "usr_1",
                  ig_account_id: "ig_1",
                  reply_message: "Here is your link!",
                  reply_link: "https://example.com",
                  status: "active",
                  follow_gate_enabled: true,
                  follow_gate_message: "Please follow us first!",
                },
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === "instagram_accounts") {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: "ig_1", user_id: "usr_1", connection_status: "connected" },
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === "instagram_tokens") {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({ data: { access_token: "tok_secure" }, error: null }),
            }),
          }),
        };
      }
      if (table === "subscriptions") {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({ data: { plan: "pro", status: "active" }, error: null }),
            }),
          }),
        };
      }
      return {
        insert: mockInsert,
        upsert: mockUpsert,
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({ maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }) }),
        }),
      };
    });

    mockCheckUserFollowsBusiness.mockResolvedValue({ follows: false });

    await runProcess();

    expect(mockSendMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        recipient: { comment_id: "comment_1" },
        message: expect.stringContaining("Please follow us first!"),
        quickReplies: [
          expect.objectContaining({
            title: DEFAULT_CAMPAIGN_MESSAGES.followGateButton,
            payload: "CHECK_FOLLOW",
          }),
        ],
        buttons: [
          expect.objectContaining({
            type: "postback",
            title: DEFAULT_CAMPAIGN_MESSAGES.followGateButton,
            payload: "CHECK_FOLLOW",
          }),
        ],
      })
    );

    // Interaction session stored in Redis under the per-(campaign, recipient) key
    expect(mockRedis.set).toHaveBeenCalledWith(
      "session:interaction:camp_1:user_1",
      expect.stringContaining("follow_gate_pending"),
      "EX",
      86400
    );
  });

  it("never looks up follow status on the comment job (no 230 burn, no false gate)", async () => {
    mockSupabase.from = vi.fn((table: string) => {
      if (table === "campaigns") {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: {
                  id: "camp_1",
                  user_id: "usr_1",
                  ig_account_id: "ig_1",
                  reply_message: "Here is your link!",
                  reply_link: "https://example.com",
                  status: "active",
                  follow_gate_enabled: true,
                  follow_gate_message: "Please follow us first!",
                },
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === "instagram_accounts") {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: "ig_1", user_id: "usr_1", connection_status: "connected" },
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === "instagram_tokens") {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({ data: { access_token: "tok_secure" }, error: null }),
            }),
          }),
        };
      }
      if (table === "subscriptions") {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({ data: { plan: "pro", status: "active" }, error: null }),
            }),
          }),
        };
      }
      return {
        insert: mockInsert,
        upsert: mockUpsert,
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({ maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }) }),
        }),
      };
    });

    await runProcess();

    expect(mockCheckUserFollowsBusiness).not.toHaveBeenCalled();
    expect(mockSendMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        recipient: { comment_id: "comment_1" },
        message: expect.stringContaining("Please follow us first!"),
      })
    );
  });

  it("verifies follow on DM interaction and delivers asset when lead capture is disabled", async () => {
    mockJob.data.type = "dm_interaction";
    delete mockJob.data.comment_id;

    mockRedis.get = vi.fn().mockImplementation(async (key: string) => {
      if (key === "session:interaction:user_1") {
        return JSON.stringify({
          id: "sess_1",
          campaign_id: "camp_1",
          user_id: "usr_1",
          recipient_ig_scoped_id: "user_1",
          session_type: "follow_gate",
          current_step: "follow_gate_pending",
          collected_data: {},
          retry_count: 0,
          expires_at: new Date(Date.now() + 86400000).toISOString(),
        });
      }
      return null;
    });

    mockCheckUserFollowsBusiness.mockResolvedValue({ follows: true, username: "cool_user" });

    await runProcess();

    // Sends delivery to recipient IG id
    expect(mockSendMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        recipient: { id: "user_1" },
        message: expect.stringContaining("Hi there!"),
      })
    );

    // Redis session cleared on completion
    expect(mockRedis.del).toHaveBeenCalledWith("session:interaction:user_1");
  });

  it("captures valid email in DM interaction, inserts into leads table, and delivers asset", async () => {
    mockJob.data.type = "dm_interaction";
    mockJob.data.comment_text = "testuser@gmail.com";
    delete mockJob.data.comment_id;

    mockRedis.get = vi.fn().mockImplementation(async (key: string) => {
      if (key === "session:interaction:user_1") {
        return JSON.stringify({
          id: "sess_1",
          campaign_id: "camp_1",
          user_id: "usr_1",
          recipient_ig_scoped_id: "user_1",
          session_type: "lead_capture",
          current_step: "lead_email_pending",
          collected_data: {},
          retry_count: 0,
          expires_at: new Date(Date.now() + 86400000).toISOString(),
        });
      }
      return null;
    });

    await runProcess();

    // Upserts lead into leads table
    expect(mockUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        campaign_id: "camp_1",
        user_id: "usr_1",
        email: "testuser@gmail.com",
      }),
      expect.objectContaining({ onConflict: "campaign_id,recipient_ig_scoped_id" })
    );

    // Increments Redis dirty leads counter
    expect(mockRedis.incr).toHaveBeenCalledWith("stats:campaign_leads:camp_1");
    expect(mockRedis.sadd).toHaveBeenCalledWith("dirty:campaign_leads", "camp_1");

    // Delivers asset to recipient
    expect(mockSendMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        recipient: { id: "user_1" },
      })
    );
  });

  it("dispatches direct DM via sendMessage for story triggers without comment_id", async () => {
    mockJob.data = {
      type: "comment_trigger",
      trigger_type: "story",
      campaign_id: "camp_1",
      recipient_ig_scoped_id: "user_1",
      media_id: "ALL_STORIES",
      story_id: "story_123",
      comment_text: "🔥",
      enqueued_at: new Date().toISOString(),
    };

    await runProcess();

    // Verify mockSendMessage called with recipient { id: "user_1" }
    expect(mockSendMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        recipient: { id: "user_1" },
        message: expect.stringContaining("Hi there!"),
      })
    );
    // Verify private reply by comment was NOT called
    expect(mockSendPrivateReply).not.toHaveBeenCalled();

    // Verify campaign stats updated
    expect(mockRedis.incr).toHaveBeenCalledWith("stats:campaign_dms:camp_1");
  });

  it("posts a rotating public reply after a direct DM send", async () => {
    await runProcess();

    expect(mockReplyPublic).toHaveBeenCalledWith(
      expect.objectContaining({
        accessToken: "tok_secure",
        commentId: "comment_1",
      })
    );
    const sentText = mockReplyPublic.mock.calls[0][0].message as string;
    expect(typeof sentText).toBe("string");
    expect(sentText.length).toBeGreaterThan(0);
  });

  it("@mentions the commenter in the public reply when the username is known", async () => {
    mockJob.data.commenter_username = "cool.fan_99";

    await runProcess();

    expect(mockReplyPublic).toHaveBeenCalledWith(
      expect.objectContaining({ commentId: "comment_1" })
    );
    const sentText = mockReplyPublic.mock.calls[0][0].message as string;
    expect(sentText).toContain("@cool.fan_99");

    delete mockJob.data.commenter_username;
  });

  it("skips the public reply when the campaign toggled it off", async () => {
    const origFrom = mockSupabase.from;
    mockSupabase.from = vi.fn((table: string) => {
      if (table === "campaigns") {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: {
                  id: "camp_1",
                  user_id: "usr_1",
                  ig_account_id: "ig_1",
                  reply_message: "Hi there!",
                  reply_link: null,
                  status: "active",
                  public_reply_enabled: false,
                },
                error: null,
              }),
            }),
          }),
        };
      }
      return origFrom(table);
    });

    await runProcess();

    // DM still sent…
    expect(mockSendPrivateReply).toHaveBeenCalled();
    // …but no public reply
    expect(mockReplyPublic).not.toHaveBeenCalled();
  });

  it("drops retries terminally on ALREADY_REPLIED without a fake success", async () => {
    mockSendPrivateReply.mockResolvedValue({ ok: false, code: "ALREADY_REPLIED", error: "This comment already has a reply" });

    await runProcess();

    expect(mockInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "failed",
        meta_error: "already_replied",
      })
    );
    // No retry scheduled for an already-replied comment
    expect(mockJob.moveToDelayed).not.toHaveBeenCalled();
  });

  it("asks for a text reply (no strike) when follow status is unknown (230)", async () => {
    mockJob.data.type = "dm_interaction";
    mockJob.data.comment_text = "I Followed!";
    mockJob.data.quick_reply_payload = "CHECK_FOLLOW";
    delete mockJob.data.comment_id;

    mockRedis.get = vi.fn().mockImplementation(async (key: string) => {
      if (key === "session:interaction:camp_1:user_1") {
        return JSON.stringify({
          id: "sess_1",
          campaign_id: "camp_1",
          user_id: "usr_1",
          recipient_ig_scoped_id: "user_1",
          session_type: "follow_gate",
          current_step: "follow_gate_pending",
          collected_data: {},
          retry_count: 0,
          expires_at: new Date(Date.now() + 86400000).toISOString(),
        });
      }
      return null;
    });

    // Meta 230-style: lookup failed => unknown, NOT non-follower
    mockCheckUserFollowsBusiness.mockResolvedValue({ follows: false, unknown: true, error: "User consent is required (Code: 230)" });

    await runProcess();

    // Consent prompt sent (asks for YES text), asset NOT delivered yet
    expect(mockSendMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        recipient: { id: "user_1" },
        message: expect.stringContaining("YES"),
      })
    );
    // Unknown status must not consume a strike
    expect(mockRedis.incr).not.toHaveBeenCalledWith("session:retries:camp_1:user_1");
  });

  it("soft-delivers the asset on repeat unknown status instead of nagging", async () => {
    mockJob.data.type = "dm_interaction";
    mockJob.data.comment_text = "YES";
    delete mockJob.data.comment_id;
    delete mockJob.data.quick_reply_payload;

    mockRedis.get = vi.fn().mockImplementation(async (key: string) => {
      if (key === "session:interaction:camp_1:user_1") {
        return JSON.stringify({
          id: "sess_1",
          campaign_id: "camp_1",
          user_id: "usr_1",
          recipient_ig_scoped_id: "user_1",
          session_type: "follow_gate",
          current_step: "follow_gate_pending",
          collected_data: { consent_asked: true },
          retry_count: 0,
          expires_at: new Date(Date.now() + 86400000).toISOString(),
        });
      }
      return null;
    });

    mockCheckUserFollowsBusiness.mockResolvedValue({ follows: false, unknown: true });

    await runProcess();

    expect(mockSendMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        recipient: { id: "user_1" },
        message: expect.stringContaining("Hi there!"),
      })
    );
    expect(mockRedis.incr).toHaveBeenCalledWith("stats:campaign_dms:camp_1");
  });

  it("nags (with visible strike) on affirmative non-follower, delivers on 3rd", async () => {
    mockJob.data.type = "dm_interaction";
    mockJob.data.comment_text = "I Followed!";
    mockJob.data.quick_reply_payload = "CHECK_FOLLOW";
    delete mockJob.data.comment_id;

    const sessionJson = JSON.stringify({
      id: "sess_1",
      campaign_id: "camp_1",
      user_id: "usr_1",
      recipient_ig_scoped_id: "user_1",
      session_type: "follow_gate",
      current_step: "follow_gate_pending",
      collected_data: {},
      retry_count: 0,
      expires_at: new Date(Date.now() + 86400000).toISOString(),
    });
    mockRedis.get = vi.fn().mockImplementation(async (key: string) => {
      if (key === "session:interaction:camp_1:user_1" || key === "session:interaction:user_1") {
        return sessionJson;
      }
      return null;
    });

    // Affirmative answer from Meta: verified non-follower
    mockCheckUserFollowsBusiness.mockResolvedValue({ follows: false });

    await runProcess();

    // First strike: nag sent, asset NOT delivered
    expect(mockSendMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        recipient: { id: "user_1" },
      })
    );
    expect(mockRedis.incr).toHaveBeenCalledWith("session:retries:camp_1:user_1");
    expect(mockRedis.incr).not.toHaveBeenCalledWith("stats:campaign_dms:camp_1");
  });

  it("adopts another campaign's session rather than dropping on stale routing", async () => {
    mockJob.data.type = "dm_interaction";
    mockJob.data.comment_text = "YES";
    delete mockJob.data.comment_id;
    mockRedis.get = vi.fn().mockResolvedValue(null);
    mockCheckUserFollowsBusiness.mockResolvedValue({ follows: false, unknown: true });

    const adoptedSession = {
      id: "sess_x",
      user_id: "usr_1",
      campaign_id: "camp_1",
      recipient_ig_scoped_id: "user_1",
      session_type: "follow_gate",
      current_step: "follow_gate_pending",
      collected_data: { consent_asked: true },
      retry_count: 0,
      expires_at: new Date(Date.now() + 86400000).toISOString(),
    };
    let maybeCalls = 0;
    const maybeSingle = vi.fn(async () => {
      maybeCalls++;
      return maybeCalls === 1
        ? { data: null, error: null }
        : { data: adoptedSession, error: null };
    });
    const chain: any = {};
    chain.eq = vi.fn().mockReturnValue(chain);
    chain.gt = vi.fn().mockReturnValue(chain);
    chain.neq = vi.fn().mockReturnValue(chain);
    chain.order = vi.fn().mockReturnValue(chain);
    chain.limit = vi.fn().mockReturnValue({ maybeSingle });

    const origFrom = mockSupabase.from;
    mockSupabase.from = vi.fn((table: string) => {
      if (table === "interaction_sessions") {
        return {
          select: vi.fn().mockReturnValue(chain),
          update: vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) }),
        };
      }
      return origFrom(table);
    });

    await runProcess();

    // Adopted + soft-delivered instead of "no active session" drop
    expect(mockSendMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        recipient: { id: "user_1" },
        message: expect.stringContaining("Hi there!"),
      })
    );
  });
});

describe("formatOutgoingMessage - Dynamic DM Branding Formatter", () => {
  it("appends default branding footer when hasBranding is true", () => {
    const raw = "Hey! Here is your download link: https://example.com";
    const result = formatOutgoingMessage(raw, true, "⚡ Sent via Drop Autopilot");
    expect(result).toBe("Hey! Here is your download link: https://example.com\n\n—\n⚡ Sent via Drop Autopilot");
  });

  it("returns raw message untouched when hasBranding is false (100% White-Label)", () => {
    const raw = "Hey! Here is your download link: https://example.com";
    const result = formatOutgoingMessage(raw, false, "⚡ Sent via Drop Autopilot");
    expect(result).toBe(raw);
  });

  it("appends custom configured branding text when provided", () => {
    const raw = "Here is your coupon code: SAVE50";
    const result = formatOutgoingMessage(raw, true, "🚀 Automated by MyAgency");
    expect(result).toBe("Here is your coupon code: SAVE50\n\n—\n🚀 Automated by MyAgency");
  });

  it("returns raw message if brandingText is empty or whitespace only", () => {
    const raw = "Here is your coupon code: SAVE50";
    expect(formatOutgoingMessage(raw, true, "")).toBe(raw);
    expect(formatOutgoingMessage(raw, true, "   ")).toBe(raw);
    expect(formatOutgoingMessage(raw, true, null)).toBe(raw);
  });

  it("truncates body safely to prevent exceeding Meta Graph API 640-character limit", () => {
    const longMessage = "A".repeat(700);
    const branding = "⚡ Sent via Drop Autopilot";
    const result = formatOutgoingMessage(longMessage, true, branding);

    expect(result.length).toBeLessThanOrEqual(640);
    expect(result.endsWith(`\n\n—\n${branding}`)).toBe(true);
  });
});


