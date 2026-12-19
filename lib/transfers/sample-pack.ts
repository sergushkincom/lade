const MARK_NAME = "northline-mark.png";
const SPEC_NAME = "northline-print-spec.pdf";
const HANDOFF_NAME = "northline-handoff.json";

const PAPER = [250, 250, 249, 255] as const;
const GRAPHITE = [13, 14, 17, 255] as const;
const ORANGE = [255, 77, 0, 255] as const;

export function createSamplePack(): File[] {
  return [
    new File([brandMarkPng()], MARK_NAME, { type: "image/png" }),
    new File([printSpecPdf()], SPEC_NAME, { type: "application/pdf" }),
    new File([handoffJson()], HANDOFF_NAME, { type: "application/json" }),
  ];
}

function brandMarkPng() {
  const size = 96;
  const rgba = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const i = (y * size + x) * 4;
      const inMark = x >= 18 && x < 78 && y >= 18 && y < 78;
      const inBar = x >= 18 && x < 78 && y >= 66 && y < 78;
      const color = inBar ? ORANGE : inMark ? GRAPHITE : PAPER;
      rgba[i] = color[0];
      rgba[i + 1] = color[1];
      rgba[i + 2] = color[2];
      rgba[i + 3] = color[3];
    }
  }
  return pngFromRgba(size, size, rgba);
}

function printSpecPdf() {
  const lines = [
    "Northline print specification",
    "Job: Spring lookbook",
    "Stock: 170 gsm uncoated",
    "Mark: northline-mark.png, 8 mm clear space",
    "Proof with the handoff JSON before press.",
  ];
  return encodePdf(lines);
}

function handoffJson() {
  return `${JSON.stringify(
    {
      client: "Northline",
      job: "Spring lookbook",
      files: [
        { name: MARK_NAME, role: "Brand mark" },
        { name: SPEC_NAME, role: "Print specification" },
      ],
      notes: "Use the mark on uncoated stock. Keep 8 mm clear space.",
    },
    null,
    2,
  )}\n`;
}

function encodePdf(lines: string[]) {
  const content = [
    "BT",
    "/F1 16 Tf",
    "72 720 Td",
    `(${escapePdf(lines[0] ?? "")}) Tj`,
    ...lines.slice(1).flatMap((line) => ["0 -28 Td", `(${escapePdf(line)}) Tj`]),
    "ET",
  ].join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];

  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [encoder.encode("%PDF-1.4\n")];
  let offset = chunks[0].byteLength;
  const offsets = [0];

  objects.forEach((body, index) => {
    offsets.push(offset);
    const object = encoder.encode(`${index + 1} 0 obj\n${body}\nendobj\n`);
    chunks.push(object);
    offset += object.byteLength;
  });

  const xrefStart = offset;
  const xref = [
    "xref",
    `0 ${objects.length + 1}`,
    "0000000000 65535 f ",
    ...offsets.slice(1).map((value) => `${String(value).padStart(10, "0")} 00000 n `),
    "trailer",
    `<< /Size ${objects.length + 1} /Root 1 0 R >>`,
    "startxref",
    String(xrefStart),
    "%%EOF",
    "",
  ].join("\n");
  chunks.push(encoder.encode(xref));
  return concat(chunks);
}

function escapePdf(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function pngFromRgba(width: number, height: number, rgba: Uint8Array) {
  const stride = width * 4;
  const raw = new Uint8Array((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const dest = y * (stride + 1);
    raw[dest] = 0;
    raw.set(rgba.subarray(y * stride, y * stride + stride), dest + 1);
  }

  const ihdr = new Uint8Array(13);
  writeU32(ihdr, 0, width);
  writeU32(ihdr, 4, height);
  ihdr[8] = 8;
  ihdr[9] = 6;

  return concat([
    Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", zlibStore(raw)),
    pngChunk("IEND", new Uint8Array()),
  ]);
}

function pngChunk(type: string, data: Uint8Array) {
  const typeBytes = new TextEncoder().encode(type);
  const chunk = new Uint8Array(12 + data.byteLength);
  writeU32(chunk, 0, data.byteLength);
  chunk.set(typeBytes, 4);
  chunk.set(data, 8);
  writeU32(chunk, 8 + data.byteLength, crc32(concat([typeBytes, data])));
  return chunk;
}

function zlibStore(data: Uint8Array) {
  const blocks: Uint8Array[] = [Uint8Array.of(0x78, 0x01)];
  for (let offset = 0; offset < data.byteLength; offset += 65535) {
    const slice = data.subarray(offset, Math.min(data.byteLength, offset + 65535));
    const last = offset + slice.byteLength >= data.byteLength;
    const header = new Uint8Array(5);
    header[0] = last ? 0x01 : 0x00;
    header[1] = slice.byteLength & 0xff;
    header[2] = (slice.byteLength >> 8) & 0xff;
    header[3] = ~slice.byteLength & 0xff;
    header[4] = (~slice.byteLength >> 8) & 0xff;
    blocks.push(header, slice);
  }
  const checksum = new Uint8Array(4);
  writeU32(checksum, 0, adler32(data));
  blocks.push(checksum);
  return concat(blocks);
}

function crc32(bytes: Uint8Array) {
  let crc = 0xffffffff;
  for (const value of bytes) {
    crc ^= value;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function adler32(bytes: Uint8Array) {
  let a = 1;
  let b = 0;
  for (const value of bytes) {
    a = (a + value) % 65521;
    b = (b + a) % 65521;
  }
  return ((b << 16) | a) >>> 0;
}

function writeU32(target: Uint8Array, offset: number, value: number) {
  target[offset] = (value >>> 24) & 0xff;
  target[offset + 1] = (value >>> 16) & 0xff;
  target[offset + 2] = (value >>> 8) & 0xff;
  target[offset + 3] = value & 0xff;
}

function concat(parts: Uint8Array[]) {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.byteLength, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.byteLength;
  }
  return out;
}
