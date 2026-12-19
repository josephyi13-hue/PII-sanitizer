export interface PdfTextPlacement {
  text: string;
  x: number;
  y: number;
  fontSize?: number;
}

function escapePdfText(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function buildPageContent(placements: PdfTextPlacement[]): string {
  if (placements.length === 0) {
    return "";
  }

  return placements
    .map((placement) => {
      const fontSize = placement.fontSize ?? 12;
      return `BT /F1 ${fontSize} Tf ${placement.x} ${placement.y} Td (${escapePdfText(placement.text)}) Tj ET`;
    })
    .join("\n");
}

/**
 * Build a minimal multi-page PDF with Helvetica text placements.
 * An empty placements list produces a page with no extractable text.
 */
export function buildSyntheticPdf(pages: PdfTextPlacement[][]): ArrayBuffer {
  const pageCount = Math.max(pages.length, 1);
  const normalizedPages = pages.length === 0 ? [[]] : pages;

  const objects: string[] = [];
  const pageObjectNumbers: number[] = [];
  let nextObjectNumber = 3;

  const pageContents: Array<{ pageObj: number; contentObj: number; content: string }> = [];

  for (let index = 0; index < pageCount; index += 1) {
    const pageObj = nextObjectNumber;
    nextObjectNumber += 1;
    const contentObj = nextObjectNumber;
    nextObjectNumber += 1;
    pageObjectNumbers.push(pageObj);
    pageContents.push({
      pageObj,
      contentObj,
      content: buildPageContent(normalizedPages[index] ?? []),
    });
  }

  const fontObj = nextObjectNumber;

  objects[1] = "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n";
  objects[2] =
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjectNumbers.map((n) => `${n} 0 R`).join(" ")}] /Count ${pageCount} >>\nendobj\n`;

  for (const page of pageContents) {
    objects[page.pageObj] =
      `${page.pageObj} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents ${page.contentObj} 0 R /Resources << /Font << /F1 ${fontObj} 0 R >> >> >>\nendobj\n`;
    objects[page.contentObj] =
      `${page.contentObj} 0 obj\n<< /Length ${page.content.length} >>\nstream\n${page.content}\nendstream\nendobj\n`;
  }

  objects[fontObj] =
    `${fontObj} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n`;

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (let objectNumber = 1; objectNumber <= fontObj; objectNumber += 1) {
    offsets[objectNumber] = Buffer.byteLength(pdf, "utf8");
    pdf += objects[objectNumber] ?? "";
  }

  const xrefOffset = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${fontObj + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let objectNumber = 1; objectNumber <= fontObj; objectNumber += 1) {
    pdf += `${String(offsets[objectNumber] ?? 0).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${fontObj + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  const bytes = Buffer.from(pdf, "utf8");
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
}
