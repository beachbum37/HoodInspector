// Rebuilds visual rows from OCR line boxes. OCR engines often return a card's labels
// and values as separate blocks; grouping boxes whose vertical centers line up puts
// "Policy Number" and "932145678" back on the same line, left to right.

export type Box = { text: string; top: number; left: number; height: number };

export function rowsFromBoxes(boxes: Box[]): string[] {
  const sorted = [...boxes].filter((b) => b.text.trim()).sort((a, b) => a.top + a.height / 2 - (b.top + b.height / 2));
  const rows: Box[][] = [];
  for (const box of sorted) {
    const center = box.top + box.height / 2;
    const row = rows.find((r) => {
      const ref = r[0];
      const refCenter = ref.top + ref.height / 2;
      return Math.abs(refCenter - center) < Math.max(ref.height, box.height) * 0.55;
    });
    if (row) row.push(box);
    else rows.push([box]);
  }
  // Wide gaps between pieces on a row are kept as double spaces so the parser can tell columns apart.
  return rows.map((r) => r.sort((a, b) => a.left - b.left).map((b) => b.text.trim()).join('  '));
}
