/** Makes a file name safe to use as part of a Supabase Storage key. */
export function safeStorageName(name: string): string {
  // Keep only the last path segment so "../x/y.pdf" can never leak folders.
  const leaf = name.split(/[\\/]/).pop() ?? name;
  const dot = leaf.lastIndexOf(".");
  const base = dot > 0 ? leaf.slice(0, dot) : leaf;
  const ext = dot > 0 ? leaf.slice(dot + 1) : "";
  const cleanBase =
    base
      .normalize("NFKD")
      .replace(/\p{M}+/gu, "")
      .replace(/[^\w\-]+/g, "_")
      .replace(/_+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 80) || "file";
  const cleanExt = ext.replace(/[^\w]+/g, "").slice(0, 10).toLowerCase();
  return cleanExt ? `${cleanBase}.${cleanExt}` : cleanBase;
}

export function randomId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

/** Opens a private file through a short-lived signed URL. */
export async function openStoredFile(
  bucket: string,
  path: string,
  name: string,
  download: boolean
): Promise<string | null> {
  const params = new URLSearchParams({ bucket, path, name });
  if (download) params.set("download", "1");
  const res = await fetch(`/api/files/download?${params.toString()}`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.url) {
    return (data && data.error) || "Could not open the file.";
  }
  if (download) {
    window.location.href = data.url;
  } else {
    window.open(data.url, "_blank", "noopener,noreferrer");
  }
  return null;
}
