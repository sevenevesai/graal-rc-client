const MAX_SHOWN = 99;

export function UnreadBadge({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <span className="min-w-[16px] h-[16px] inline-flex items-center justify-center bg-danger text-white text-[9px] font-bold rounded-full px-1 animate-pulse shrink-0">
      {count > MAX_SHOWN ? `${MAX_SHOWN}+` : count}
    </span>
  );
}
