// Runs before hydration, including when an older installation still opens the
// dashboard or its signed-out redirect. Only handle fresh, external launches.
export const appBootstrap = `(() => {
  const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  if (standalone && ["/", "/dashboard", "/login"].includes(location.pathname)
    && !location.search && !location.hash && !document.referrer.startsWith(location.origin + "/")
    && performance.getEntriesByType("navigation")[0]?.type === "navigate") {
    location.replace("/launch");
    return;
  }
  window.scopeCheckCapture = event => {
    event.preventDefault();
    window.scopeCheckPrompt = event;
  };
  addEventListener("beforeinstallprompt", window.scopeCheckCapture);
})();`;
