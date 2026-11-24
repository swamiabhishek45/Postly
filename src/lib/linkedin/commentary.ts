/**
 * LinkedIn's Posts API reads `commentary` as "little text" format, where these
 * characters are reserved and must be backslash-escaped, otherwise the post can
 * be truncated or rejected: \ | { } @ [ ] ( ) < > # * _ ~
 *
 * Hashtags are converted to the hashtag template so they stay clickable:
 *   #AI  ->  {hashtag|\#|AI}
 */

const RESERVED = /[\\|{}@[\]()<>#*_~]/g;
const HASHTAG = /(^|[^\p{L}\p{M}\p{N}_&])#([\p{L}\p{M}\p{N}_]*[\p{L}][\p{L}\p{M}\p{N}_]*)/gu;

export function escapeLittleText(text: string): string {
  return text.replace(RESERVED, (char) => `\\${char}`);
}

export function toLinkedInCommentary(text: string): string {
  let result = "";
  let lastIndex = 0;
  for (const match of text.matchAll(HASHTAG)) {
    const [full, prefix, tag] = match;
    const start = match.index!;
    result += escapeLittleText(text.slice(lastIndex, start) + prefix);
    result += `{hashtag|\\#|${escapeLittleText(tag!)}}`;
    lastIndex = start + full.length;
  }
  result += escapeLittleText(text.slice(lastIndex));
  return result;
}
