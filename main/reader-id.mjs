// 与旧年鉴精选和书签使用的十进制编号保持一致，资料库内仍使用原始编号。
export function readerId(key) {
  let n = 1469598103934665603n;
  for (const ch of key) n = BigInt.asUintN(60, (n ^ BigInt(ch.charCodeAt(0))) * 1099511628211n);
  return String(n || 1n);
}
