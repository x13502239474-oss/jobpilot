/** 简历文件文本提取：PDF（pdfjs） / DOCX（mammoth） / 纯文本 */
import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export interface ExtractResult {
  text: string;
  pages?: number;
  warning?: string;
}

export async function extractPdfText(file: File | Blob): Promise<ExtractResult> {
  const buf = await file.arrayBuffer();
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buf) }).promise;
  const chunks: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    let line = '';
    for (const item of content.items) {
      const it = item as { str?: string; hasEOL?: boolean };
      if (typeof it.str !== 'string') continue;
      line += it.str;
      if (it.hasEOL) {
        chunks.push(line);
        line = '';
      }
    }
    if (line) chunks.push(line);
    chunks.push('');
  }
  const text = chunks.join('\n').replace(/[ \t]+\n/g, '\n').trim();
  return {
    text,
    pages: doc.numPages,
    warning:
      text.replace(/\s/g, '').length < 60
        ? 'PDF 中可提取的文字很少，可能是扫描件/图片型 PDF。请改用 DOCX，或手动补充信息。'
        : undefined,
  };
}

export async function extractDocxText(file: File | Blob): Promise<ExtractResult> {
  const mammoth = await import('mammoth/mammoth.browser.js');
  const buf = await file.arrayBuffer();
  const res = await mammoth.extractRawText({ arrayBuffer: buf });
  return { text: (res.value ?? '').trim() };
}

export async function extractAnyText(file: File): Promise<ExtractResult> {
  const name = file.name.toLowerCase();
  if (name.endsWith('.pdf') || file.type === 'application/pdf') return extractPdfText(file);
  if (name.endsWith('.docx') || file.type.includes('officedocument.wordprocessingml')) return extractDocxText(file);
  if (name.endsWith('.doc')) {
    throw new Error('旧版 .doc 无法解析，请在 Word/WPS 中另存为 .docx 后重试');
  }
  if (name.endsWith('.txt') || name.endsWith('.md') || file.type.startsWith('text/')) {
    return { text: (await file.text()).trim() };
  }
  throw new Error('暂不支持该文件类型，请上传 PDF / DOCX / TXT');
}
