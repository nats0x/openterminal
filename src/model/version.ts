// Is `other` a later version than `own`? Anything that is not 1.2.3 is ignored.
export function newer(other: unknown, own: string): boolean {
  if (typeof other !== "string" || !/^\d{1,4}(\.\d{1,4}){2}$/.test(other)) return false;
  const [a, b] = [other, own].map((v) => v.split(".").map(Number));
  const k = a.findIndex((n, i) => n !== b[i]);
  return k >= 0 && a[k] > b[k];
}
