/** `?page=2&pageSize=25` with safe bounds. The server does the slicing so the browser never downloads everything. */
export function pageParams(query: (key: string) => string | undefined, defaultSize: number, maxSize: number) {
  const int = (v: string | undefined) => Math.floor(Number(v)) || 0;
  const pageSize = Math.min(Math.max(int(query("pageSize")) || defaultSize, 1), maxSize);
  const page = Math.max(int(query("page")) || 1, 1);
  return { page, pageSize, skip: (page - 1) * pageSize };
}
