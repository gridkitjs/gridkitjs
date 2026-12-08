/** `a × b`, exact, for decimal strings such as "12.50" and "3". */
export function multiplyDecimals(a: string, b: string): string {
  const [aWhole = "", aFraction = ""] = a.split(".");
  const [bWhole = "", bFraction = ""] = b.split(".");
  const digits = aFraction.length + bFraction.length;
  const product = BigInt(aWhole + aFraction) * BigInt(bWhole + bFraction);
  const sign = product < 0n ? "-" : "";
  const text = (product < 0n ? -product : product)
    .toString()
    .padStart(digits + 1, "0");
  return digits === 0
    ? sign + text
    : `${sign}${text.slice(0, -digits)}.${text.slice(-digits)}`;
}
