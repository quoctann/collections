import { Link as TiptapLink } from '@tiptap/extension-link';
import { safeLink } from '@/shared/article/types';

const HAS_SCHEME = /^[a-z][a-z0-9+.-]*:/i;

/** Typed text such as "a.vn" gets its https:// or mailto: later. */
const canBecomeLink = (text: string) =>
  !!safeLink(HAS_SCHEME.test(text) ? text : `https://${text}`);

/** Only makes links the server accepts: a single other one would stop the whole draft from saving. */
export const Link = TiptapLink.extend({
  addOptions() {
    const defaults = this.parent!();

    return {
      ...defaults,
      openOnClick: false,
      isAllowedUri: canBecomeLink,
      shouldAutoLink: (url: string) => canBecomeLink(url) && defaults.shouldAutoLink(url),
    };
  },
  // Pasted pages also carry relative addresses, which mean nothing here
  parseHTML: () => [
    { tag: 'a[href]', getAttrs: (el) => (safeLink(el.getAttribute('href')) ? null : false) },
  ],
});
