import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import { get } from "@vercel/blob";

import { dataDir } from "@/lib/transfers/store";

const memory = globalThis as unknown as {
  __ladeChunks?: Map<string, Map<number, Buffer>>;
  __ladeObjects?: Map<string, Buffer>;
};

function chunks() {
  return (memory.__ladeChunks ??= new Map());
}

function objects() {
  return (memory.__ladeObjects ??= new Map());
}

function safeId(fileId: string) {
  if (!/^[a-f0-9]{8,32}$/.test(fileId)) {
    throw new Error("Invalid file id.");
  }
  return fileId;
}

function partsDir(fileId: string) {
  return path.join(dataDir(), "parts", safeId(fileId));
}

function objectPath(fileId: string) {
  return path.join(dataDir(), "objects", safeId(fileId));
}

async function diskAvailable() {
  try {
    await mkdir(dataDir(), { recursive: true });
    return true;
  } catch {
    return false;
  }
}

export async function writeChunk(fileId: string, index: number, body: Buffer) {
  const id = safeId(fileId);
  if (await diskAvailable()) {
    const dir = partsDir(id);
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, String(index)), body);
    return;
  }
  const bucket = chunks().get(id) ?? new Map<number, Buffer>();
  bucket.set(index, body);
  chunks().set(id, bucket);
}

export async function receivedChunks(fileId: string) {
  const id = safeId(fileId);
  if (await diskAvailable()) {
    try {
      const names = await readdir(partsDir(id));
      return names
        .map((name) => Number(name))
        .filter((value) => Number.isInteger(value))
        .sort((a, b) => a - b);
    } catch {
      return [];
    }
  }
  return [...(chunks().get(id)?.keys() ?? [])].sort((a, b) => a - b);
}

export async function finalizeLocal(fileId: string, count: number) {
  const id = safeId(fileId);
  const have = await receivedChunks(id);
  if (have.length !== count || have.some((value, index) => value !== index)) {
    throw new Error("Upload is still missing a piece.");
  }
  const buffers: Buffer[] = [];
  if (await diskAvailable()) {
    for (let index = 0; index < count; index += 1) {
      buffers.push(await readFile(path.join(partsDir(id), String(index))));
    }
    const body = Buffer.concat(buffers);
    await mkdir(path.dirname(objectPath(id)), { recursive: true });
    await writeFile(objectPath(id), body);
    await rm(partsDir(id), { recursive: true, force: true });
    return body.length;
  }
  const bucket = chunks().get(id);
  if (!bucket) throw new Error("Upload is still missing a piece.");
  for (let index = 0; index < count; index += 1) {
    const part = bucket.get(index);
    if (!part) throw new Error("Upload is still missing a piece.");
    buffers.push(part);
  }
  const body = Buffer.concat(buffers);
  objects().set(id, body);
  chunks().delete(id);
  return body.length;
}

export async function readObject(storageKey: string): Promise<{
  stream: ReadableStream<Uint8Array>;
  size: number;
} | null> {
  if (storageKey.startsWith("blob:")) {
    const url = storageKey.slice("blob:".length);
    const result = await get(url, { access: "private", useCache: false });
    if (!result || result.statusCode !== 200 || !result.stream) return null;
    return { stream: result.stream, size: result.blob.size };
  }
  if (!storageKey.startsWith("local:")) return null;
  const id = safeId(storageKey.slice("local:".length));
  if (await diskAvailable()) {
    try {
      const body = await readFile(objectPath(id));
      return { stream: bufferStream(body), size: body.length };
    } catch {
      return null;
    }
  }
  const body = objects().get(id);
  if (!body) return null;
  return { stream: bufferStream(body), size: body.length };
}

export async function storedBytes() {
  if (!(await diskAvailable())) {
    let total = 0;
    for (const body of objects().values()) total += body.length;
    return total;
  }
  const dir = path.join(dataDir(), "objects");
  try {
    const names = await readdir(dir);
    let total = 0;
    for (const name of names) {
      const body = await readFile(path.join(dir, name));
      total += body.length;
    }
    return total;
  } catch {
    return 0;
  }
}

function bufferStream(body: Buffer): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(body));
      controller.close();
    },
  });
}
