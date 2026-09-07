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

  it("handles singular field 'comment' and alternative payload key structures", () => {
    const payload = {
      object: "instagram",
      entry: [
        {
          changes: [
            {
              field: "comment", // Singular field
              value: {
                comment_id: "ALT_COMM_789", // Alternate key for id
                message: "Here is my comment with ALT_KW", // Alternate key for text
                user: { id: "ALT_USER_555", username: "alt_fan" }, // Alternate key for from
                post_id: "ALT_POST_333", // Alternate key for media_id
              },
            },
          ],
        },
      ],
    };

    const comments = extractCommentsFromPayload(payload);
    expect(comments).toHaveLength(1);
    expect(comments[0]).toEqual({
      comment_id: "ALT_COMM_789",
      media_id: "ALT_POST_333",
      commenter_ig_scoped_id: "ALT_USER_555",
      commenter_username: "alt_fan",
      text: "Here is my comment with ALT_KW",
    });
  });

  it("safely ignores comments missing required fields (empty text, missing comment_id or media_id)", () => {
    const payload = {
      object: "instagram",
      entry: [
        {
          changes: [
            {
              field: "comments",
              value: {
                id: "INCOMPLETE_1",
                text: "", // Empty text
                media: { id: "MEDIA_1" },
              },
            },
            {
              field: "comments",
              value: {
                id: "INCOMPLETE_2",
                text: "Has text but no media",
                // media is missing
              },
            },
            {
              field: "comments",
              value: {
                // id is missing
                text: "Has text and media but no id",
                media: { id: "MEDIA_3" },
              },
            },
          ],
        },
      ],
    };

    const comments = extractCommentsFromPayload(payload);
    expect(comments).toHaveLength(0);
  });
});

