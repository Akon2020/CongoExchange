/** Négatif si `a` est plus ancienne que `b`, nul si elles sont égales. Attend des versions comme « 1.10.0 ». */
export function comparerVersions(a: string, b: string): number {
  const [x, y] = [a, b].map((version) => version.split('.').map(Number));
  for (let i = 0; i < 3; i++) {
    const ecart = (x?.[i] ?? 0) - (y?.[i] ?? 0);
    if (ecart !== 0) return ecart;
  }
  return 0;
}
