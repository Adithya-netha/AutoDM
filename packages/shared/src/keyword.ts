// packages/shared/src/keyword.ts
// Keyword matching utility for comment trigger evaluation.
// Spec reference: §5.5
//
// v1 rules:
//   - Case-insensitive substring match (not whole-word boundary).
//   - Both sides whitespace-trimmed before comparison.
//   - Empty keyword never matches.
//
// If whole-word matching is needed in future, change ONLY this function + tests.

/**
 * Returns true if commentText contains triggerKeyword as a
 * case-insensitive substring. Both values are trimmed first.
 *
 * @example
 * commentMatchesKeyword("Send me the LINK please", "link") // true
 * commentMatchesKeyword("mylink", "link")                  // true (substring, v1)
 * commentMatchesKeyword("nothing here", "link")            // false
 * commentMatchesKeyword("hello", "")                       // false (empty kw)
 */
export function commentMatchesKeyword(
  commentText: string,
  triggerKeyword: string,
): boolean {
  const text = commentText.trim().toLowerCase();
  const kw = triggerKeyword.trim().toLowerCase();
  if (!kw) return false;
  return text.includes(kw);
}
