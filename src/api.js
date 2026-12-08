export async function api(url, options = {}) {
  const headers = new Headers(options.headers);
  if (!(options.body instanceof FormData) && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const res = await fetch("/api" + url, { ...options, headers });
  const result = await res.json();
  if (!res.ok) throw Error(result.error || "Permintaan gagal");
  return result;
}
