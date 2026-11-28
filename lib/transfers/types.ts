export const EXPIRY_OPTIONS = [
  { id: "1d", label: "1 day", days: 1 },
  { id: "3d", label: "3 days", days: 3 },
  { id: "7d", label: "7 days", days: 7 },
  { id: "14d", label: "14 days", days: 14 },
  { id: "30d", label: "30 days", days: 30 },
] as const;

export type ExpiryId = (typeof EXPIRY_OPTIONS)[number]["id"];

export const REGIONS = [
  { id: "eu-fra", label: "EU · Frankfurt", short: "EU-FRA" },
] as const;

export type RegionId = (typeof REGIONS)[number]["id"];

export type DeliveryMode = "email" | "link";
export type NotifyMode = "off" | "first" | "each";

export type TransferStatus =
  | "uploading"
  | "ready"
  | "failed"
  | "expired"
  | "cancelled";

export type ServerFileStatus =
  | "queued"
  | "uploading"
  | "paused"
  | "ready"
  | "error";

export type TransferFile = {
  id: string;
  name: string;
  size: number;
  mime: string;
  extension: string;
  relativePath: string;
  status: ServerFileStatus;
  bytesUploaded: number;
  storageKey: string | null;
  error: string | null;
};

export type Transfer = {
  token: string;
  title: string;
  message: string;
  senderName: string;
  senderEmail: string;
  recipients: string[];
  delivery: DeliveryMode;
  expiresAt: string;
  passwordHash: string | null;
  passwordEnabled: boolean;
  downloadLimit: number | null;
  downloadCount: number;
  notify: NotifyMode;
  e2ee: boolean;
  region: RegionId;
  status: TransferStatus;
  files: TransferFile[];
  createdAt: string;
  updatedAt: string;
};

export type PublicFile = Omit<TransferFile, "storageKey">;

export type PublicTransfer = Omit<Transfer, "passwordHash" | "files"> & {
  passwordRequired: boolean;
  files: PublicFile[];
};

export type TransferView =
  | { state: "ready"; transfer: PublicTransfer }
  | { state: "expired"; title: string; expiresAt: string }
  | { state: "uploading"; title: string }
  | { state: "failed"; title: string }
  | { state: "cancelled"; title: string }
  | { state: "not-found" };

export type UploadMode = "blob" | "local";

export type UploadPlan = {
  mode: UploadMode;
  maxFileBytes: number;
};
