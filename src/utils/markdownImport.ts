import { marked, type Token } from "marked";

/** Convert Markdown to plain text without fetching or executing document content. */
export function markdownToText(source: string): { content: string; headingTitles: string[]; documentTitle?: string } {
  const headingTitles: string[] = [];
  let documentTitle: string | undefined;
  const inline = (tokens: Token[]): string => tokens.map((token) => {
    if (token.type === "br") return "\n";
    if (token.type === "link" || token.type === "image") {
      const label = Array.isArray(token.tokens) ? inline(token.tokens) : token.text || "";
      return token.href && token.href !== label ? `${label ? `${label} ` : ""}(${token.href})` : label;
    }
    if (token.type === "codespan" || token.type === "escape") return token.text || "";
    if ("tokens" in token && Array.isArray(token.tokens)) return inline(token.tokens);
    return "text" in token && typeof token.text === "string" ? token.text : token.raw || "";
  }).join("");
  const blocks = (tokens: Token[]): string[] => {
    const out: string[] = [];
    for (const token of tokens) {
      if (token.type === "space" || token.type === "hr" || token.type === "def") continue;
      if (token.type === "heading") {
        const title = inline(token.tokens ?? []).trim();
        if (title) {
          if (token.depth === 1 && !documentTitle) documentTitle = title;
          headingTitles.push(title);
          out.push(title);
        }
      } else if (token.type === "list") {
        out.push(token.items.map((item, index) => {
          const text = blocks(item.tokens).join("\n");
          return token.ordered ? `${Number(token.start) + index}. ${text}` : text;
        }).join("\n"));
      } else if (token.type === "blockquote") {
        out.push(blocks(token.tokens ?? []).join("\n\n"));
      } else if (token.type === "table") {
        const row = (cells: { tokens: Token[] }[]) => cells.map((cell) => inline(cell.tokens)).join(" | ");
        out.push([row(token.header), ...token.rows.map(row)].join("\n"));
      } else if ("tokens" in token && Array.isArray(token.tokens)) {
        out.push(inline(token.tokens));
      } else if ("text" in token && typeof token.text === "string") {
        out.push(token.text);
      } else if (token.raw) {
        out.push(token.raw);
      }
    }
    return out.filter((part) => part.trim());
  };
  const content = blocks(marked.lexer(source)).join("\n\n").trim();
  return { content, headingTitles, documentTitle };
}
