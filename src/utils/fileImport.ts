import { markdownToText } from "./markdownImport";

export interface ImportedDocument {
  title: string;
  author?: string;
  content: string;
  format: "txt" | "md" | "html" | "epub";
  headingTitles?: string[];
}

interface ZipEntryMeta {
  name: string;
  compressionMethod: number;
  compressedSize: number;
  localHeaderOffset: number;
}

const MAX_IMPORT_BYTES = 25 * 1024 * 1024; // 25 MB safety limit
const decoder = new TextDecoder("utf-8");

function stripExtension(filename: string): string {
  return filename.replace(/\.(txt|md|markdown|html?|epub)$/i, "").replace(/[_-]+/g, " ").trim();
}

function resolveRelativePath(baseDir: string, href: string): string {
  const cleanHref = decodeURIComponent(href.split("#")[0]);
  const combined = baseDir ? `${baseDir}/${cleanHref}` : cleanHref;
  const parts: string[] = [];
  for (const part of combined.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") parts.pop();
    else parts.push(part);
  }
  return parts.join("/");
}

function findZipEntries(bytes: Uint8Array): Map<string, ZipEntryMeta> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // Search backwards for End of Central Directory (0x06054b50)
  const minOffset = Math.max(0, bytes.length - 65_557);
  let eocdOffset = -1;
  for (let i = bytes.length - 22; i >= minOffset; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) {
    throw new Error("This EPUB file does not look like a valid ZIP archive.");
  }

  const totalEntries = view.getUint16(eocdOffset + 10, true);
  const centralDirOffset = view.getUint32(eocdOffset + 16, true);
  const entries = new Map<string, ZipEntryMeta>();

  let cursor = centralDirOffset;
  for (let i = 0; i < totalEntries && cursor + 46 <= bytes.length; i++) {
    if (view.getUint32(cursor, true) !== 0x02014b50) break;
    const compressionMethod = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const fileNameLen = view.getUint16(cursor + 28, true);
    const extraLen = view.getUint16(cursor + 30, true);
    const commentLen = view.getUint16(cursor + 32, true);
    const localHeaderOffset = view.getUint32(cursor + 42, true);

    const name = decoder.decode(bytes.subarray(cursor + 46, cursor + 46 + fileNameLen));
    entries.set(name, { name, compressionMethod, compressedSize, localHeaderOffset });
    cursor += 46 + fileNameLen + extraLen + commentLen;
  }

  return entries;
}

async function readZipEntryText(
  bytes: Uint8Array,
  entry: ZipEntryMeta,
): Promise<string> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const lh = entry.localHeaderOffset;
  if (lh + 30 > bytes.length || view.getUint32(lh, true) !== 0x04034b50) {
    throw new Error(`Corrupted archive entry: ${entry.name}`);
  }
  const nameLen = view.getUint16(lh + 26, true);
  const extraLen = view.getUint16(lh + 28, true);
  const dataStart = lh + 30 + nameLen + extraLen;
  const compressed = bytes.subarray(dataStart, dataStart + entry.compressedSize);

  if (entry.compressionMethod === 0) {
    return decoder.decode(compressed);
  }

  if (entry.compressionMethod === 8) {
    if (typeof DecompressionStream === "undefined") {
      throw new Error("Your browser does not support native EPUB decompression.");
    }
    const stream = new Blob([compressed.slice().buffer])
      .stream()
      .pipeThrough(new DecompressionStream("deflate-raw"));
    const decompressedBuffer = await new Response(stream).arrayBuffer();
    return decoder.decode(new Uint8Array(decompressedBuffer));
  }

  throw new Error(`Unsupported ZIP compression method (${entry.compressionMethod}).`);
}

/** A table-of-contents entry that points inside a file, at the element with this id. */
interface TocAnchor {
  id: string;
  title: string;
}

/**
 * Makes each table-of-contents anchor start with a heading that carries the full TOC title,
 * so "190" becomes "190 A Four-Leaved Clover" and a section without any heading gets one.
 */
function applyTocAnchors(doc: Document, anchors: TocAnchor[]): void {
  for (const { id, title } of anchors) {
    const target = doc.getElementById(id);
    if (!target) continue;
    const heading = /^H[1-6]$/.test(target.tagName) ? target : target.querySelector("h1, h2, h3, h4, h5, h6");
    const replacement = doc.createElement("h2");
    replacement.textContent = title;
    const headingText = (heading?.textContent ?? "").replace(/\s+/g, " ").trim().toLowerCase();
    const isOwnHeading =
      heading &&
      (heading === target || target.firstElementChild === heading || title.toLowerCase().startsWith(headingText)) &&
      headingText.length > 0;
    if (heading && isOwnHeading) {
      heading.replaceWith(replacement);
    } else {
      target.insertBefore(replacement, target.firstChild);
    }
  }
}

function extractReadableTextFromHtml(html: string, anchors: TocAnchor[] = []): string {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, "text/html");
  if (anchors.length > 0) applyTocAnchors(doc, anchors);
  doc.querySelectorAll("script, style, nav, noscript, svg").forEach((el) => el.remove());

  const blocks: string[] = [];
  const blockEls = doc.body?.querySelectorAll("h1, h2, h3, h4, p, li, blockquote") ?? [];

  if (blockEls.length > 0) {
    blockEls.forEach((el) => {
      const text = (el.textContent ?? "").replace(/\s+/g, " ").trim();
      if (!text) return;
      const tag = el.tagName.toLowerCase();
      if (tag === "h1" || tag === "h2") {
        blocks.push(`# ${text}`);
      } else if (tag === "h3") {
        blocks.push(`## ${text}`);
      } else {
        blocks.push(text);
      }
    });
  } else {
    const fallback = (doc.body?.textContent ?? "").replace(/\n{3,}/g, "\n\n").trim();
    if (fallback) blocks.push(fallback);
  }

  return blocks.join("\n\n").trim();
}


/**
 * Adds an EPUB table-of-contents title as a "# " heading when a spine section does not
 * already start with a heading of its own, so chapter navigation finds it.
 */
export function withTocHeading(sectionText: string, tocTitle: string | undefined): string {
  const title = (tocTitle ?? "").replace(/\s+/g, " ").trim();
  if (!title || /^#{1,3}\s/.test(sectionText)) return sectionText;
  const firstLine = sectionText.split("\n", 1)[0].trim();
  if (firstLine.toLowerCase() === title.toLowerCase()) {
    return `# ${firstLine}${sectionText.slice(sectionText.indexOf(firstLine) + firstLine.length)}`;
  }
  return `# ${title}\n\n${sectionText}`;
}

/** Reads chapter titles from an EPUB 3 nav document or an EPUB 2 NCX file, keyed by full zip path. */
async function readEpubToc(
  bytes: Uint8Array,
  entries: Map<string, ZipEntryMeta>,
  opfDoc: Document,
  opfDir: string,
): Promise<{ titles: Map<string, string>; anchors: Map<string, TocAnchor[]> }> {
  const titles = new Map<string, string>();
  const anchors = new Map<string, TocAnchor[]>();
  const parser = new DOMParser();
  const add = (baseDir: string, href: string | null, label: string | null | undefined) => {
    const text = (label ?? "").replace(/\s+/g, " ").trim();
    if (!href || !text) return;
    const path = resolveRelativePath(baseDir, href);
    const fragment = href.includes("#") ? decodeURIComponent(href.slice(href.indexOf("#") + 1)) : "";
    if (fragment) {
      const list = anchors.get(path) ?? [];
      list.push({ id: fragment, title: text });
      anchors.set(path, list);
    } else if (!titles.has(path)) {
      titles.set(path, text);
    }
  };
  const dirOf = (path: string) => (path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "");

  try {
    const navItem = Array.from(opfDoc.querySelectorAll("manifest > item")).find((item) =>
      (item.getAttribute("properties") ?? "").split(/\s+/).includes("nav"),
    );
    if (navItem?.getAttribute("href")) {
      const navPath = resolveRelativePath(opfDir, navItem.getAttribute("href")!);
      const navEntry = entries.get(navPath);
      if (navEntry) {
        const navDoc = parser.parseFromString(await readZipEntryText(bytes, navEntry), "application/xhtml+xml");
        const navs = Array.from(navDoc.getElementsByTagName("nav"));
        const toc =
          navs.find((nav) => (nav.getAttribute("epub:type") ?? nav.getAttributeNS("*", "type") ?? "").includes("toc")) ??
          navs[0];
        toc?.querySelectorAll("a[href]").forEach((a) => add(dirOf(navPath), a.getAttribute("href"), a.textContent));
      }
    }

    if (titles.size === 0) {
      const ncxItem = Array.from(opfDoc.querySelectorAll("manifest > item")).find(
        (item) => item.getAttribute("media-type") === "application/x-dtbncx+xml",
      );
      if (ncxItem?.getAttribute("href")) {
        const ncxPath = resolveRelativePath(opfDir, ncxItem.getAttribute("href")!);
        const ncxEntry = entries.get(ncxPath);
        if (ncxEntry) {
          const ncxDoc = parser.parseFromString(await readZipEntryText(bytes, ncxEntry), "application/xml");
          Array.from(ncxDoc.getElementsByTagNameNS("*", "navPoint")).forEach((point) => {
            const label = point.getElementsByTagNameNS("*", "text")[0]?.textContent;
            const src = point.getElementsByTagNameNS("*", "content")[0]?.getAttribute("src") ?? null;
            add(dirOf(ncxPath), src, label);
          });
        }
      }
    }
  } catch {
    // A broken table of contents should never stop the book from importing.
  }
  return { titles, anchors };
}

async function importEpub(file: File): Promise<ImportedDocument> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const entries = findZipEntries(bytes);

  if (entries.has("META-INF/rights.xml") || entries.has("META-INF/encryption.xml")) {
    const encEntry = entries.get("META-INF/encryption.xml");
    if (encEntry) {
      const encXml = await readZipEntryText(bytes, encEntry);
      if (encXml.includes("EncryptedData") && !encXml.includes("font")) {
        throw new Error("This EPUB appears to be DRM-protected. Only DRM-free EPUB files can be imported.");
      }
    }
  }

  const containerEntry = entries.get("META-INF/container.xml");
  if (!containerEntry) {
    throw new Error("Invalid EPUB: missing META-INF/container.xml.");
  }

  const parser = new DOMParser();
  const containerXml = await readZipEntryText(bytes, containerEntry);
  const containerDoc = parser.parseFromString(containerXml, "application/xml");
  const rootfile = containerDoc.querySelector("rootfile")?.getAttribute("full-path");
  if (!rootfile) {
    throw new Error("Invalid EPUB: could not locate package OPF file.");
  }

  const opfEntry = entries.get(rootfile);
  if (!opfEntry) {
    throw new Error("Invalid EPUB: package OPF entry not found.");
  }

  const opfDir = rootfile.includes("/") ? rootfile.slice(0, rootfile.lastIndexOf("/")) : "";
  const opfXml = await readZipEntryText(bytes, opfEntry);
  const opfDoc = parser.parseFromString(opfXml, "application/xml");

  const titleEl =
    opfDoc.getElementsByTagNameNS("*", "title")[0] ?? opfDoc.querySelector("title");
  const authorEl =
    opfDoc.getElementsByTagNameNS("*", "creator")[0] ?? opfDoc.querySelector("creator");

  const title = titleEl?.textContent?.trim() || stripExtension(file.name);
  const author = authorEl?.textContent?.trim() || undefined;

  const manifestMap = new Map<string, { href: string; mediaType: string }>();
  opfDoc.querySelectorAll("manifest > item").forEach((item) => {
    const id = item.getAttribute("id");
    const href = item.getAttribute("href");
    const mediaType = item.getAttribute("media-type") ?? "";
    if (id && href) manifestMap.set(id, { href, mediaType });
  });

  const spineIds: string[] = [];
  opfDoc.querySelectorAll("spine > itemref").forEach((ref) => {
    const idref = ref.getAttribute("idref");
    if (idref) spineIds.push(idref);
  });

  const toc = await readEpubToc(bytes, entries, opfDoc, opfDir);

  const sections: string[] = [];
  for (const id of spineIds) {
    const item = manifestMap.get(id);
    if (!item) continue;
    const isHtml =
      item.mediaType.includes("html") || /\.(x?html?|htm)$/i.test(item.href);
    if (!isHtml) continue;

    const fullPath = resolveRelativePath(opfDir, item.href);
    const entry = entries.get(fullPath);
    if (!entry) continue;

    const xhtml = await readZipEntryText(bytes, entry);
    const sectionText = extractReadableTextFromHtml(xhtml, toc.anchors.get(fullPath));
    if (sectionText.length > 0) {
      sections.push(withTocHeading(sectionText, toc.titles.get(fullPath)));
    }
  }

  const content = sections.join("\n\n").trim();
  if (!content) {
    throw new Error("No readable text chapters were found inside this EPUB.");
  }

  return { title, author, content, format: "epub" };
}

export async function importStoryFile(file: File): Promise<ImportedDocument> {
  if (file.size > MAX_IMPORT_BYTES) {
    throw new Error("File is too large (max 25 MB).");
  }

  const lowerName = file.name.toLowerCase();

  if (lowerName.endsWith(".pdf")) {
    throw new Error(
      "PDF files aren't parsed directly yet. Convert to EPUB/TXT or copy-paste the text into the editor.",
    );
  }

  if (lowerName.endsWith(".epub")) {
    return importEpub(file);
  }

  if (lowerName.endsWith(".html") || lowerName.endsWith(".htm")) {
    const html = await file.text();
    const doc = new DOMParser().parseFromString(html, "text/html");
    const title = doc.querySelector("title")?.textContent?.trim() || stripExtension(file.name);
    const author =
      doc.querySelector('meta[name="author"]')?.getAttribute("content")?.trim() || undefined;
    const content = extractReadableTextFromHtml(html);
    if (!content) throw new Error("No readable text found in this HTML file.");
    return { title, author, content, format: "html" };
  }

  if (lowerName.endsWith(".md") || lowerName.endsWith(".markdown")) {
    const raw = (await file.text()).trim();
    const parsed = markdownToText(raw);
    if (!parsed.content) throw new Error("The selected Markdown file is empty.");
    const title = parsed.documentTitle || stripExtension(file.name);
    return { title, content: parsed.content, headingTitles: parsed.headingTitles, format: "md" };
  }

  // Default: plain text (.txt)
  const content = await file.text();
  if (!content.trim()) throw new Error("The selected text file is empty.");
  return { title: stripExtension(file.name), content, format: "txt" };
}
