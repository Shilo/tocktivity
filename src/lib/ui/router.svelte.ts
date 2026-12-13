/** A hash router: `#/history`, `#/invoices/<id>`. Hash routing keeps the app a static file set. */
export const route = $state({ path: '/', parts: [] as string[] });

function read(): void {
  const raw = location.hash.replace(/^#/, '') || '/';
  const path = raw.startsWith('/') ? raw : `/${raw}`;
  route.path = path;
  route.parts = path.split('/').filter(Boolean);
}

if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', read);
  read();
}

export function go(path: string): void {
  location.hash = path;
}
