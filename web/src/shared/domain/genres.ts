export const TOPICS = { literature: 'Văn', tech: 'Kỹ', art: 'Nghệ' } as const;
export type Topic = keyof typeof TOPICS;
export const TOPIC_IDS = Object.keys(TOPICS) as Topic[];

export const GENRES = {
  essay: { topic: 'literature', name: 'Tản văn' },
  memoir: { topic: 'literature', name: 'Tự truyện' },
  critique: { topic: 'literature', name: 'Luận' },
  reportage: { topic: 'literature', name: 'Ký' },
  'dev-blog': { topic: 'tech', name: 'Blog dev' },
  science: { topic: 'tech', name: 'Khoa học' },
  photography: { topic: 'art', name: 'Nhiếp ảnh' },
  video: { topic: 'art', name: 'Video' },
  graphics: { topic: 'art', name: 'Đồ hoạ' },
  infographic: { topic: 'art', name: 'Infographic' },
} as const;
export type Genre = keyof typeof GENRES;
export const GENRE_IDS = Object.keys(GENRES) as Genre[];

export const topicOf = ({ genre }: { genre: Genre }): Topic => GENRES[genre].topic;
export const genreName = ({ genre }: { genre: Genre }) => GENRES[genre].name;

/** Drop cap at the start of the article and of each chapter. Unset: literature has it, the rest does not. */
export const hasDropCap = (article: { genre: Genre; dropCap?: boolean }) =>
  article.dropCap ?? topicOf(article) === 'literature';
