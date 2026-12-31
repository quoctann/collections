import { useEffect } from 'react';

export const SITE_NAME = 'Quốc Tấn';

/** The tab title while a page is open, back to the site name after it. */
export function usePageTitle(title: string | undefined) {
  useEffect(() => {
    document.title = title ? `${title} · ${SITE_NAME}` : SITE_NAME;

    return () => {
      document.title = SITE_NAME;
    };
  }, [title]);
}
