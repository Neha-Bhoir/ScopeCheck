export function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
}

export function accountHeaders(): Record<string, string> {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (isStandalone()) headers["x-scopecheck-app"] = "standalone";
  return headers;
}
