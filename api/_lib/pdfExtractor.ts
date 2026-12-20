import { PDFParse } from 'pdf-parse';

export const MAX_CV_BYTES = 5 * 1024 * 1024; // 5 MB

export class PdfExtractionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PdfExtractionError';
  }
}

function normalizeExtractedText(raw: string): string {
  return raw
    .replace(/\u0000/g, ' ')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function looksLikePdf(bytes: Uint8Array, fileName?: string, mimeType?: string): boolean {
  const lowerName = (fileName || '').toLowerCase();
  const lowerMime = (mimeType || '').toLowerCase();
  if (lowerMime.includes('pdf') || lowerName.endsWith('.pdf')) return true;
  // Check PDF magic header "%PDF-"
  return (
    bytes.length >= 5 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  );
}

export async function extractTextFromCv(
  data: Uint8Array | ArrayBuffer,
  options?: { fileName?: string; mimeType?: string },
): Promise<string> {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);

  if (bytes.byteLength === 0) {
    throw new PdfExtractionError('File CV kosong dan tidak memiliki konten.');
  }
  if (bytes.byteLength > MAX_CV_BYTES) {
    throw new PdfExtractionError('Ukuran file CV melebihi batas maksimal 5 MB.');
  }

  const lowerName = (options?.fileName || '').toLowerCase();
  const lowerMime = (options?.mimeType || '').toLowerCase();

  if (lowerName.endsWith('.txt') || lowerMime.startsWith('text/plain')) {
    const decoded = normalizeExtractedText(new TextDecoder('utf-8').decode(bytes));
    if (!decoded) {
      throw new PdfExtractionError('File teks CV tidak memiliki isi yang dapat dibaca.');
    }
    return decoded;
  }

  if (!looksLikePdf(bytes, options?.fileName, options?.mimeType)) {
    throw new PdfExtractionError('Format file CV tidak didukung. Gunakan PDF (.pdf) atau teks (.txt).');
  }

  const parser = new PDFParse({ data: bytes });
  try {
    const parsed = await parser.getText();
    const cleaned = normalizeExtractedText(parsed.text || '');
    if (!cleaned) {
      throw new PdfExtractionError(
        'File CV PDF tidak mengandung teks yang dapat diekstrak (kemungkinan berupa scan gambar).',
      );
    }
    return cleaned;
  } catch (err) {
    if (err instanceof PdfExtractionError) throw err;
    throw new PdfExtractionError('File CV PDF rusak atau tidak dapat dibaca.');
  } finally {
    await parser.destroy().catch(() => {});
  }
}
