import fs from 'node:fs/promises';

// Verifies content, not the client-supplied name or MIME type: PDF header at byte 0 and an EOF marker near the end.
export async function looksLikePdf(filePath) {
  const handle = await fs.open(filePath, 'r');
  try {
    const { size } = await handle.stat();
    if (size < 64) return false;
    const head = Buffer.alloc(16);
    await handle.read(head, 0, 16, 0);
    if (!/^%PDF-[12]\.\d/.test(head.toString('latin1'))) return false;
    const tailLen = Math.min(2048, size);
    const tail = Buffer.alloc(tailLen);
    await handle.read(tail, 0, tailLen, size - tailLen);
    return tail.toString('latin1').includes('%%EOF');
  } finally {
    await handle.close();
  }
}
