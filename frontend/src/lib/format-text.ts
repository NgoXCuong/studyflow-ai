export type TextBlock =
  | { kind: "paragraph"; text: string }
  | { kind: "code"; text: string; language: string }
  | { kind: "list"; ordered: boolean; items: { marker: string; text: string }[] };

export function formatTextBlocks(content: string): TextBlock[] {
  const blocks: TextBlock[] = [];
  const normalized = content.replace(/\r\n?/g, "\n").replace(/\u0000/g, "");
  for (const segment of normalized.split(/(```[\s\S]*?(?:```|$))/g)) {
    if (!segment.trim()) continue;
    if (segment.startsWith("```")) {
      const newline = segment.indexOf("\n");
      const body = segment.slice(3).replace(/```$/, "");
      blocks.push({ kind: "code", language: newline < 0 ? "" : segment.slice(3, newline).trim(), text: newline < 0 ? body : body.slice(body.indexOf("\n") + 1).replace(/\n$/, "") });
      continue;
    }
    const text = segment
      .replace(/[ \t]+(?=[•●▪◦]\s+)/gu, "\n")
      .replace(/[ \t]+(?=(?:Bước|Chương|Phần|Mục|Step|Chapter|Section)[ \t]+\d+[:.)]?[ \t])/giu, "\n")
      .replace(/[ \t]+(?=\d{1,2}[.)]\s+\p{Lu})/gu, "\n");
    let paragraph: string[] = [];
    function flush() {
      if (!paragraph.length) return;
      const value = paragraph.join("\n").trim();
      // Split long prose only at sentence boundaries; retain decimals, URLs and line breaks.
      if (!value.includes("\n") && value.length > 420) {
        let group = "";
        for (const sentence of value.split(/(?<=[.!?…])\s+(?=[\p{Lu}“"«])/u)) {
          if (group && group.length + sentence.length > 420) { blocks.push({ kind: "paragraph", text: group }); group = ""; }
          group += (group ? " " : "") + sentence;
        }
        if (group) blocks.push({ kind: "paragraph", text: group });
      } else if (value) blocks.push({ kind: "paragraph", text: value });
      paragraph = [];
    }
    for (const line of text.split("\n")) {
      if (!line.trim()) { flush(); continue; }
      const item = line.match(/^\s*([•●▪◦*-]|\d{1,2}[.)])\s+(.+)$/u);
      if (item) {
        flush();
        const ordered = /^\d/.test(item[1]);
        const previous = blocks.at(-1);
        if (previous?.kind === "list" && previous.ordered === ordered) previous.items.push({ marker: item[1], text: item[2] });
        else blocks.push({ kind: "list", ordered, items: [{ marker: item[1], text: item[2] }] });
      } else {
        if (/^(?:Bước|Chương|Phần|Mục|Step|Chapter|Section)[ \t]+\d+/iu.test(line)) flush();
        paragraph.push(line);
      }
    }
    flush();
  }
  return blocks;
}
