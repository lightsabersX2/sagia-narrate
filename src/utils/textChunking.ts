export interface TextChunk {
  text: string;
  startPos: number;
  endPos: number;
}

/**
 * Extracts the next natural chunk of text starting at `startPos`,
 * preserving exact character offsets for follow-along highlighting and bookmarks.
 */
export function getNextTextChunk(
  content: string,
  startPos: number,
  isFirstChunk: boolean,
  maxChars?: number,
): TextChunk | null {
  if (startPos >= content.length) return null;

  const remaining = content.substring(startPos);
  if (!remaining.trim()) return null;

  const leadingWhitespaceMatch = remaining.match(/^\s+/);
  const leadingLength = leadingWhitespaceMatch ? leadingWhitespaceMatch[0].length : 0;
  const contentRemaining = remaining.substring(leadingLength);
  if (!contentRemaining) return null;

  // Keep the first chunk compact for quick startup, then use larger chunks to conserve API quota.
  const defaultLimit = isFirstChunk ? 260 : 700;
  const limit = Number.isFinite(maxChars) && maxChars! > 0 ? Math.min(defaultLimit, Math.floor(maxChars!)) : defaultLimit;

  if (contentRemaining.length <= limit) {
    return {
      text: remaining,
      startPos,
      endPos: content.length,
    };
  }

  const windowText = contentRemaining.substring(0, limit);

  // Prefer the last paragraph break inside the window
  const paragraphBreak = windowText.lastIndexOf("\n\n");
  if (paragraphBreak > limit * 0.3) {
    const endOffset = leadingLength + paragraphBreak + 2;
    return { text: remaining.substring(0, endOffset), startPos, endPos: startPos + endOffset };
  }

  // Next prefer the last sentence ending inside the window
  let lastSentenceEnd = -1;
  const sentenceRegex = /[.!?]["”’']?(?=\s|$)/g;
  let match: RegExpExecArray | null;
  while ((match = sentenceRegex.exec(windowText)) !== null) {
    lastSentenceEnd = match.index + match[0].length;
  }
  if (lastSentenceEnd > limit * 0.25) {
    const endOffset = leadingLength + lastSentenceEnd;
    return { text: remaining.substring(0, endOffset), startPos, endPos: startPos + endOffset };
  }

  // Next prefer a single line break or word boundary
  const lineBreak = windowText.lastIndexOf("\n");
  if (lineBreak > limit * 0.4) {
    const endOffset = leadingLength + lineBreak + 1;
    return { text: remaining.substring(0, endOffset), startPos, endPos: startPos + endOffset };
  }

  const spaceIdx = windowText.lastIndexOf(" ");
  const splitIndex = spaceIdx > limit * 0.4 ? spaceIdx + 1 : limit;
  const endOffset = leadingLength + splitIndex;
  return {
    text: remaining.substring(0, endOffset),
    startPos,
    endPos: startPos + endOffset,
  };
}
