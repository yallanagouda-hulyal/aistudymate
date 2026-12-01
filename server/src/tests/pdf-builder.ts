/**
 * Helper to generate syntactically exact PDFs for integration testing
 */
export function buildValidPdf(pageCount = 1, customText?: string): Buffer {
  const parts: string[] = ['%PDF-1.3\n'];

  // 1 0 obj: Catalog
  const catalog = '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n';
  parts.push(catalog);

  // 2 0 obj: Pages
  const kids: string[] = [];
  for (let i = 0; i < pageCount; i++) {
    kids.push(`${3 + i * 2} 0 R`);
  }
  const pagesObj = `2 0 obj << /Type /Pages /Kids [${kids.join(' ')}] /Count ${pageCount} >> endobj\n`;
  parts.push(pagesObj);

  const fontObjNum = 3 + pageCount * 2;

  for (let i = 0; i < pageCount; i++) {
    const pageNum = i + 1;
    const pageText =
      customText ||
      `Indian Constitution and Polity for SSC and Railway Examinations. ` +
      `Chapter on Fundamental Rights, Articles 14 to 32. Important for all competitive exam aspirants in India. Page ${pageNum}.`;

    const stream = `BT /F1 12 Tf 50 700 Td (${pageText}) Tj ET`;
    const streamLen = Buffer.byteLength(stream);

    const pageObj = `${3 + i * 2} 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents ${4 + i * 2} 0 R /Resources << /Font << /F1 ${fontObjNum} 0 R >> >> >> endobj\n`;
    const contentObj = `${4 + i * 2} 0 obj << /Length ${streamLen} >> stream\n${stream}\nendstream\nendobj\n`;

    parts.push(pageObj);
    parts.push(contentObj);
  }

  // Font obj
  const fontObj = `${fontObjNum} 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n`;
  parts.push(fontObj);

  let fullBody = '';
  for (const part of parts) {
    fullBody += part;
  }

  const offsets: number[] = [0];
  let pos = Buffer.byteLength(parts[0]);
  for (let i = 1; i < parts.length; i++) {
    offsets.push(pos);
    pos += Buffer.byteLength(parts[i]);
  }

  const startXref = pos;
  let xref = `xref\n0 ${fontObjNum + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= fontObjNum; i++) {
    const off = String(offsets[i]).padStart(10, '0');
    xref += `${off} 00000 n \n`;
  }

  const trailer = `trailer << /Size ${fontObjNum + 1} /Root 1 0 R >>\nstartxref\n${startXref}\n%%EOF`;
  return Buffer.from(fullBody + xref + trailer, 'utf-8');
}

/**
 * PDF with no/insufficient selectable text (< 50 chars) to simulate scanned image
 */
export function buildScannedPdf(): Buffer {
  return buildValidPdf(1, 'Blank');
}

/**
 * Corrupted PDF file: starts with %PDF- but contains damaged structure
 */
export function buildCorruptedPdf(): Buffer {
  return Buffer.from('%PDF-1.4\nINVALID_CORRUPTED_STREAM_HEADER_CRASH_TEST_GARBAGE\n%%EOF', 'utf-8');
}

/**
 * Password protected / encrypted PDF simulation
 */
export function buildEncryptedPdf(): Buffer {
  const base = buildValidPdf(1);
  const str = base.toString('utf-8');
  const modified = str.replace(
    'trailer << /Size',
    'trailer << /Encrypt << /Filter /Standard /V 1 /R 2 /O (test) /U (test) /P -44 >> /Size'
  );
  return Buffer.from(modified, 'utf-8');
}

/**
 * Build a valid text-selectable PDF padded to an exact target byte length
 * while keeping the PDF xref table and %%EOF trailer at the end of the file.
 */
export function buildPdfOfExactSize(targetBytes: number, pageCount = 1, customText?: string): Buffer {
  const parts: string[] = ['%PDF-1.3\n'];

  const catalog = '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n';
  parts.push(catalog);

  const kids: string[] = [];
  for (let i = 0; i < pageCount; i++) {
    kids.push(`${3 + i * 2} 0 R`);
  }
  const pagesObj = `2 0 obj << /Type /Pages /Kids [${kids.join(' ')}] /Count ${pageCount} >> endobj\n`;
  parts.push(pagesObj);

  const fontObjNum = 3 + pageCount * 2;

  for (let i = 0; i < pageCount; i++) {
    const pageNum = i + 1;
    const pageText =
      customText ||
      `Indian Constitution and Polity for SSC and Railway Examinations. ` +
        `Chapter on Fundamental Rights, Articles 14 to 32. Important for all competitive exam aspirants in India. Page ${pageNum}.`;

    const stream = `BT /F1 12 Tf 50 700 Td (${pageText}) Tj ET`;
    const streamLen = Buffer.byteLength(stream);

    const pageObj = `${3 + i * 2} 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents ${4 + i * 2} 0 R /Resources << /Font << /F1 ${fontObjNum} 0 R >> >> >> endobj\n`;
    const contentObj = `${4 + i * 2} 0 obj << /Length ${streamLen} >> stream\n${stream}\nendstream\nendobj\n`;

    parts.push(pageObj);
    parts.push(contentObj);
  }

  const fontObj = `${fontObjNum} 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n`;
  parts.push(fontObj);

  const bodyBuf = Buffer.from(parts.join(''), 'utf-8');

  const offsets: number[] = [0];
  let pos = Buffer.byteLength(parts[0]);
  for (let i = 1; i < parts.length; i++) {
    offsets.push(pos);
    pos += Buffer.byteLength(parts[i]);
  }

  let xref = `xref\n0 ${fontObjNum + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= fontObjNum; i++) {
    const off = String(offsets[i]).padStart(10, '0');
    xref += `${off} 00000 n \n`;
  }

  // Use a fixed 10-digit startxref so trailer byte length is constant regardless of file size
  const buildTrailer = (xrefOffset: number) =>
    `trailer << /Size ${fontObjNum + 1} /Root 1 0 R >>\nstartxref\n${String(xrefOffset).padStart(10, '0')}\n%%EOF`;

  const suffixSample = Buffer.from(xref + buildTrailer(pos), 'utf-8');
  const minSize = bodyBuf.length + suffixSample.length;

  if (targetBytes <= minSize) {
    return Buffer.concat([bodyBuf, suffixSample]);
  }

  const padLen = targetBytes - minSize;
  const padBuf = Buffer.alloc(padLen, 0x20);
  padBuf[0] = 0x25; // '%' PDF comment prefix
  padBuf[padLen - 1] = 0x0a; // '\n'

  const finalStartXref = pos + padLen;
  const finalSuffix = Buffer.from(xref + buildTrailer(finalStartXref), 'utf-8');

  return Buffer.concat([bodyBuf, padBuf, finalSuffix], targetBytes);
}

/**
 * Oversized PDF (> 20 MB)
 */
export function buildOversizedPdf(): Buffer {
  const targetSize = 20 * 1024 * 1024 + 4096; // 20 MB + 4 KB
  return buildPdfOfExactSize(targetSize, 1);
}
