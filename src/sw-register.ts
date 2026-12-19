// The service worker keeps the app's own files (its shell) so the installed
// app opens without the network. It never sees Drive data or the sign-in:
// those go to Google's hosts, which it leaves alone (tools/pwa.ts writes it).

export function registerServiceWorker(nav: Navigator = navigator): void {
  if (!import.meta.env.PROD || __PWA_WITHDRAWN__ || !("serviceWorker" in nav)) return;
  const url = `${import.meta.env.BASE_URL}sw.js`;
  // After the page has loaded, so installing never slows the first paint.
  addEventListener("load", () => {
    nav.serviceWorker.register(url, { scope: import.meta.env.BASE_URL }).catch(() => {
      // No service worker (a private window, a blocked policy): the site still works online.
    });
  });
}
