import { describe, it, expect } from "vitest";
import { extractCommentsFromPayload } from "../parse-comment";

describe("extractCommentsFromPayload", () => {
  it("extracts comments correctly from a valid Meta payload", () => {
    const payload = {
      object: "instagram",
      entry: [
        {
          id: "IG_BUSINESS_ID",
          time: 1710000000,
          changes: [
            {
              field: "comments",
              value: {
                id: "COMMENT_ID_123",
                text: "Please send the LINK thanks",
                from: { id: "COMMENTER_SCOPED_ID", username: "fan1" },
                media: { id: "MEDIA_ID_456", media_product_type: "FEED" }
              }
            }
          ]
        }
      ]
    };

    const comments = extractCommentsFromPayload(payload);
    expect(comments).toHaveLength(1);
    expect(comments[0]).toEqual({
      comment_id: "COMMENT_ID_123",
      media_id: "MEDIA_ID_456",
      commenter_ig_scoped_id: "COMMENTER_SCOPED_ID",
      commenter_username: "fan1",
      text: "Please send the LINK thanks"
    });
  });

  it("returns empty array for invalid object type", () => {
    const payload = {
      object: "page", // Not instagram
      entry: []
    };
    expect(extractCommentsFromPayload(payload)).toHaveLength(0);
  });

  it("returns empty array if entry is missing or not array", () => {
    expect(extractCommentsFromPayload({ object: "instagram" })).toHaveLength(0);
    expect(extractCommentsFromPayload({ object: "instagram", entry: "not_array" })).toHaveLength(0);
  });

  it("ignores changes that are not comments", () => {
    const payload = {
      object: "instagram",
      entry: [
        {
          id: "IG_BUSINESS_ID",
          time: 1710000000,
          changes: [
            {
              field: "messages", // Not comments
              value: {
                id: "MSG_123"
              }
            }
          ]
        }
      ]
    };
    expect(extractCommentsFromPayload(payload)).toHaveLength(0);
  });
});
