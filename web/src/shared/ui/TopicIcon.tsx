import type { Topic } from '@/shared/domain/genres';

/** The mark of each topic: Văn ˘, Kỹ ~, Nghệ •. Takes the surrounding text colour. */
export function TopicIcon({ topic, className = '' }: { topic: Topic; className?: string }) {
  return (
    <svg viewBox="0 0 24 18" aria-hidden className={`h-[17px] w-[22px] flex-none ${className}`}>
      {topic === 'art' ? (
        <circle cx="12" cy="9" r="5" fill="currentColor" />
      ) : (
        <path
          d={topic === 'literature' ? 'M3 5C5 13 19 13 21 5' : 'M2 12C5 4 9 5 12 8.5S19 13 22 5'}
          fill="none"
          stroke="currentColor"
          strokeWidth="4.6"
        />
      )}
    </svg>
  );
}
