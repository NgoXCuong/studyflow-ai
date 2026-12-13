import assert from "node:assert/strict";
import test from "node:test";
import { formatTextBlocks } from "../src/lib/format-text.ts";

test("preserves paragraphs and intentional line breaks", () => {
  assert.deepEqual(formatTextBlocks("Overview\r\nFirst line\r\n\r\nConclusion"), [
    { kind: "paragraph", text: "Overview\nFirst line" }, { kind: "paragraph", text: "Conclusion" },
  ]);
});

test("separates flattened PDF bullets and numbered lists", () => {
  const blocks = formatTextBlocks("Summary • First item • Second item\n\n1. First step\n2. Second step");
  assert.equal(blocks[0].text, "Summary");
  assert.deepEqual(blocks[1].items.map(item => item.text), ["First item", "Second item"]);
  assert.equal(blocks[1].ordered, false);
  assert.equal(blocks[2].ordered, true);
  assert.deepEqual(blocks[2].items.map(item => item.marker), ["1.", "2."]);
});

test("keeps decimal values, URLs and literal HTML unchanged", () => {
  const text = 'Value 3.14, version 2.0, https://example.com/v1.2. <script>alert(1)</script>';
  assert.deepEqual(formatTextBlocks(text), [{ kind: "paragraph", text }]);
});

test("preserves code indentation and punctuation without formatting its contents", () => {
  const blocks = formatTextBlocks('Before\n\n```python\nif value == 3.14:\n    print("• item 1. First")\n```\n\nAfter');
  assert.equal(blocks[1].kind, "code");
  assert.equal(blocks[1].language, "python");
  assert.equal(blocks[1].text, 'if value == 3.14:\n    print("• item 1. First")');
  assert.equal(blocks[2].text, "After");
});

test("breaks long prose into readable paragraphs without dropping sentences", () => {
  const text = Array.from({ length: 20 }, (_, i) => `Sentence ${i} contains supporting information for a technical document.`).join(" ");
  const blocks = formatTextBlocks(text);
  assert.ok(blocks.length > 1);
  assert.equal(blocks.map(block => block.text).join(" "), text);
});

test("supports empty text and step headings in more than one language", () => {
  assert.deepEqual(formatTextBlocks("  "), []);
  assert.equal(formatTextBlocks("Intro Bước 1: Nhập thông tin Bước 2: Kiểm tra").length, 3);
  assert.equal(formatTextBlocks("Intro Step 1: Configure Step 2: Verify").length, 3);
});
