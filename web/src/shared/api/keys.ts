/** Everything readers see: the index and each open article. */
export const ARTICLES_KEY = ['articles'] as const;

/** Everything only the writer may see. Signing out forgets all of it. */
export const ADMIN_KEY = ['admin'] as const;
