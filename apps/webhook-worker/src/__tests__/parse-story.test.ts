import { describe, it, expect } from "vitest";
import { extractStoryInteractionsFromPayload } from "../parse-comment";

describe("extractStoryInteractionsFromPayload", () => {
  it("extracts story reply with text keyword correctly", () => {
    const payload = {
      object: "instagram",
      entry: [
        {
          id: "IG_BUSINESS_ID",
          time: 1718000000,
          messaging: [
            {
              sender: { id: "FOLLOWER_ID_123" },
              recipient: { id: "IG_BUSINESS_ID" },
              timestamp: 1718000001000,
              message: {
                mid: "m_story_reply_1",
                text: "VIP",
                reply_to: {
                  story: {
                    id: "STORY_ID_789",
                    url: "https://cdn.instagram.com/story_sample.jpg",
                  },
                },
              },
            },
          ],
        },
      ],
    };

    const result = extractStoryInteractionsFromPayload(payload);
    expect(result).toHaveLength(1);
    expect(result[0]).toEqual({
      sender_ig_scoped_id: "FOLLOWER_ID_123",
      recipient_ig_business_id: "IG_BUSINESS_ID",
      story_id: "STORY_ID_789",
      story_url: "https://cdn.instagram.com/story_sample.jpg",
      text: "VIP",
      is_story_mention: false,
      message_id: "m_story_reply_1",
      timestamp: 1718000001000,
    });
  });

  it("extracts story reply with quick emoji reaction (🔥)", () => {
    const payload = {
      object: "instagram",
      entry: [
        {
          id: "IG_BUSINESS_ID",
          time: 1718000000,
          messaging: [
            {
              sender: { id: "FOLLOWER_ID_456" },
              recipient: { id: "IG_BUSINESS_ID" },
              timestamp: 1718000002000,
              message: {
                mid: "m_story_reaction_1",
                text: "🔥",
                reply_to: {
                  story: {
                    id: "STORY_ID_999",
                    url: "https://cdn.instagram.com/story2.jpg",
                  },
                },
              },
            },
          ],
        },
      ],
    };

    const result = extractStoryInteractionsFromPayload(payload);
    expect(result).toHaveLength(1);
    expect(result[0].text).toBe("🔥");
    expect(result[0].story_id).toBe("STORY_ID_999");
    expect(result[0].is_story_mention).toBe(false);
  });

  it("extracts story mention when user tags creator in their story", () => {
    const payload = {
      object: "instagram",
      entry: [
        {
          id: "IG_BUSINESS_ID",
          time: 1718000000,
          messaging: [
            {
              sender: { id: "FOLLOWER_ID_789" },
              recipient: { id: "IG_BUSINESS_ID" },
              timestamp: 1718000003000,
              message: {
                mid: "m_mention_1",
                attachments: [
                  {
                    type: "story_mention",
                    payload: {
                      url: "https://cdn.instagram.com/user_story.jpg",
                    },
                  },
                ],
              },
            },
          ],
        },
      ],
    };

    const result = extractStoryInteractionsFromPayload(payload);
    expect(result).toHaveLength(1);
    expect(result[0].is_story_mention).toBe(true);
    expect(result[0].sender_ig_scoped_id).toBe("FOLLOWER_ID_789");
  });

  it("skips echo messages sent by the business account itself", () => {
    const payload = {
      object: "instagram",
      entry: [
        {
          id: "IG_BUSINESS_ID",
          time: 1718000000,
          messaging: [
            {
              sender: { id: "IG_BUSINESS_ID" },
              recipient: { id: "FOLLOWER_ID" },
              timestamp: 1718000004000,
              message: {
                mid: "m_echo_1",
                is_echo: true,
                text: "Thanks for replying!",
                reply_to: { story: { id: "STORY_ID" } },
              },
            },
          ],
        },
      ],
    };

    const result = extractStoryInteractionsFromPayload(payload);
    expect(result).toHaveLength(0);
  });
});
