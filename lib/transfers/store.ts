import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

import { hashManage, manageMatches } from "@/lib/transfers/crypto";
import type { PublicTransfer, Transfer, TransferFile } from "@/lib/transfers/types";

export type TransferRecord = {
  manageTokenHash: string;
  transfer: Transfer;
};

export type TransferStore = {
  kind: "postgres" | "file" | "memory";
  create(record: TransferRecord): Promise<void>;
  put(record: TransferRecord): Promise<void>;
  getByToken(token: string): Promise<TransferRecord | null>;
  getByManageToken(manageToken: string): Promise<TransferRecord | null>;
  list(limit: number): Promise<TransferRecord[]>;
};

const globalStore = globalThis as unknown as {
  __ladeRecords?: Map<string, TransferRecord>;
  __ladeStore?: TransferStore;
};

function memoryStore(): TransferStore {
  const records = (globalStore.__ladeRecords ??= new Map());
  return {
    kind: "memory",
    async create(record) {
      records.set(record.transfer.token, record);
    },
    async put(record) {
      records.set(record.transfer.token, record);
    },
    async getByToken(token) {
      return records.get(token) ?? null;
    },
    async getByManageToken(manageToken) {
      for (const record of records.values()) {
        if (manageMatches(manageToken, record.manageTokenHash)) return record;
      }
      return null;
    },
    async list(limit) {
      return [...records.values()]
        .sort((a, b) => b.transfer.updatedAt.localeCompare(a.transfer.updatedAt))
        .slice(0, limit);
    },
  };
}

export function dataDir() {
  if (process.env.LADE_DATA_DIR) return process.env.LADE_DATA_DIR;
  if (process.env.VERCEL) return path.join("/tmp", "lade");
  return path.join(process.cwd(), ".data");
}

function fileStore(): TransferStore {
  const file = path.join(dataDir(), "transfers.json");
  let chain: Promise<unknown> = Promise.resolve();

  const withLock = <T>(fn: () => Promise<T>) => {
    const run = chain.then(fn, fn);
    chain = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  };

  const readAll = async () => {
    try {
      const raw = await readFile(file, "utf8");
      const parsed = JSON.parse(raw) as { records?: TransferRecord[] };
      return parsed.records ?? [];
    } catch {
      return [];
    }
  };

  const writeAll = async (records: TransferRecord[]) => {
    await mkdir(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    await writeFile(tmp, JSON.stringify({ records }), "utf8");
    await rename(tmp, file);
  };

  return {
    kind: "file",
    create: (record) =>
      withLock(async () => {
        const records = await readAll();
        records.push(record);
        await writeAll(records);
      }),
    put: (record) =>
      withLock(async () => {
        const records = await readAll();
        const index = records.findIndex((item) => item.transfer.token === record.transfer.token);
        if (index === -1) records.push(record);
        else records[index] = record;
        await writeAll(records);
      }),
    getByToken: (token) =>
      withLock(async () => {
        const records = await readAll();
        return records.find((item) => item.transfer.token === token) ?? null;
      }),
    getByManageToken: (manageToken) =>
      withLock(async () => {
        const records = await readAll();
        return records.find((item) => manageMatches(manageToken, item.manageTokenHash)) ?? null;
      }),
    list: (limit) =>
      withLock(async () => {
        const records = await readAll();
        return records
          .sort((a, b) => b.transfer.updatedAt.localeCompare(a.transfer.updatedAt))
          .slice(0, limit);
      }),
  };
}

async function postgresStore(): Promise<TransferStore> {
  const postgres = (await import("postgres")).default;
  const sql = postgres(process.env.DATABASE_URL!, { max: 3, idle_timeout: 20 });
  await sql`
    create table if not exists lade_transfers (
      token text primary key,
      manage_token_hash text not null unique,
      payload jsonb not null,
      updated_at timestamptz not null
    )
  `;

  const toRecord = (payload: TransferRecord) => payload;

  return {
    kind: "postgres",
    async create(record) {
      await sql`
        insert into lade_transfers (token, manage_token_hash, payload, updated_at)
        values (
          ${record.transfer.token},
          ${record.manageTokenHash},
          ${sql.json(record as never)},
          ${record.transfer.updatedAt}
        )
      `;
    },
    async put(record) {
      await sql`
        update lade_transfers
        set payload = ${sql.json(record as never)},
            manage_token_hash = ${record.manageTokenHash},
            updated_at = ${record.transfer.updatedAt}
        where token = ${record.transfer.token}
      `;
    },
    async getByToken(token) {
      const rows = await sql<{ payload: TransferRecord }[]>`
        select payload from lade_transfers where token = ${token}
      `;
      return rows[0] ? toRecord(rows[0].payload) : null;
    },
    async getByManageToken(manageToken) {
      const rows = await sql<{ payload: TransferRecord }[]>`
        select payload from lade_transfers where manage_token_hash = ${hashManage(manageToken)}
      `;
      return rows[0] ? toRecord(rows[0].payload) : null;
    },
    async list(limit) {
      const rows = await sql<{ payload: TransferRecord }[]>`
        select payload from lade_transfers
        order by updated_at desc
        limit ${limit}
      `;
      return rows.map((row) => toRecord(row.payload));
    },
  };
}

export async function getStore(): Promise<TransferStore> {
  if (globalStore.__ladeStore) return globalStore.__ladeStore;
  if (process.env.DATABASE_URL) {
    globalStore.__ladeStore = await postgresStore();
    return globalStore.__ladeStore;
  }
  try {
    await mkdir(dataDir(), { recursive: true });
    globalStore.__ladeStore = fileStore();
  } catch {
    globalStore.__ladeStore = memoryStore();
  }
  return globalStore.__ladeStore;
}

export function toPublic(transfer: Transfer): PublicTransfer {
  return {
    token: transfer.token,
    title: transfer.title,
    message: transfer.message,
    senderName: transfer.senderName,
    senderEmail: transfer.senderEmail,
    recipients: transfer.recipients,
    delivery: transfer.delivery,
    expiresAt: transfer.expiresAt,
    passwordEnabled: transfer.passwordEnabled,
    passwordRequired: transfer.passwordEnabled,
    downloadLimit: transfer.downloadLimit,
    downloadCount: transfer.downloadCount,
    notify: transfer.notify,
    e2ee: transfer.e2ee,
    region: transfer.region,
    status: transfer.status,
    files: transfer.files.map((file) => toPublicFile(file)),
    createdAt: transfer.createdAt,
    updatedAt: transfer.updatedAt,
  };
}

export function toPublicFile(file: TransferFile) {
  return {
    id: file.id,
    name: file.name,
    size: file.size,
    mime: file.mime,
    extension: file.extension,
    relativePath: file.relativePath,
    status: file.status,
    bytesUploaded: file.bytesUploaded,
    error: file.error,
  };
}

export function touch(transfer: Transfer, patch: Partial<Transfer>): Transfer {
  return { ...transfer, ...patch, updatedAt: new Date().toISOString() };
}

export function viewOf(record: TransferRecord | null, now = Date.now()) {
  if (!record) return { state: "not-found" as const };
  const transfer = record.transfer;
  if (transfer.status === "cancelled") {
    return { state: "cancelled" as const, title: transfer.title };
  }
  if (transfer.status === "failed") {
    return { state: "failed" as const, title: transfer.title };
  }
  if (transfer.status !== "ready" && transfer.status !== "expired") {
    return { state: "uploading" as const, title: transfer.title };
  }
  if (transfer.status === "expired" || new Date(transfer.expiresAt).getTime() <= now) {
    return { state: "expired" as const, title: transfer.title, expiresAt: transfer.expiresAt };
  }
  return { state: "ready" as const, transfer: toPublic(transfer) };
}
