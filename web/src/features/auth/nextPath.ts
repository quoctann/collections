const HOME = '/write';

/** Where to go after signing in. Only an address inside this site: `next` can come from any link. */
export function nextPath(next: string | null): string {
  if (!next?.startsWith('/')) {
    return HOME;
  }

  const url = new URL(next, location.origin);

  if (url.origin !== location.origin || url.pathname === '/login') {
    return HOME;
  }

  return url.pathname + url.search + url.hash;
}
