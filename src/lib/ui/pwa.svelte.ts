/**
 * Offline support. The service worker is registered only in the built app. When a new version has
 * been downloaded it waits; every open tab shows the prompt, and the worker takes over when one agrees.
 */
export const pwa = $state({ updateReady: false });

let apply: ((reload?: boolean) => Promise<void>) | undefined;

export async function registerOffline(onOfflineReady: () => void): Promise<void> {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  try {
    const { registerSW } = await import('virtual:pwa-register');
    apply = registerSW({
      onNeedRefresh: () => (pwa.updateReady = true),
      onOfflineReady,
    });
  } catch {
    /* Without a service worker the app still works; it just needs the network to load. */
  }
}

export function applyUpdate(): void {
  if (apply) void apply(true);
  else location.reload();
}
