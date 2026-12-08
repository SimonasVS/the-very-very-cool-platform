/** Read and write nested values by dot path ("pricing.unitCost"). */
export function getPath(o: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>((v, k) => (v && typeof v === "object" ? (v as Record<string, unknown>)[k] : undefined), o);
}

export function setPath<T>(o: T, path: string, value: unknown): T {
  const keys = path.split(".");
  const copy = structuredClone(o) as Record<string, unknown>;
  let cur = copy;
  keys.slice(0, -1).forEach((k) => {
    if (!cur[k] || typeof cur[k] !== "object") cur[k] = {};
    cur = cur[k] as Record<string, unknown>;
  });
  cur[keys[keys.length - 1]] = value;
  return copy as T;
}
