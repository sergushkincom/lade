export function json(data: unknown, status = 200) {
  return Response.json(data, { status });
}

export function fail(message: string, status: number, code?: string) {
  return Response.json({ message, code }, { status });
}

export function contentDisposition(name: string, inline: boolean) {
  const fallback = name.replace(/[^\w.\-]+/g, "_") || "download";
  const encoded = encodeURIComponent(name);
  const kind = inline ? "inline" : "attachment";
  return `${kind}; filename="${fallback}"; filename*=UTF-8''${encoded}`;
}
