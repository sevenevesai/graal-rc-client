/** A Material icon. `size` is a Tailwind text size and also sets the size of the box. */
export function Icon({ name, className = 'text-base' }: { name: string; className?: string }) {
  return <span className={`material-icons-round ${className}`}>{name}</span>;
}
