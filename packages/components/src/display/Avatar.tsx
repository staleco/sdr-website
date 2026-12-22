interface AvatarProps {
  name: string;
  src?: string;
  className?: string;
}

/** Decorative identity mark; the adjacent name or button supplies the accessible label. */
export function Avatar({ name, src, className }: AvatarProps) {
  if (src) return <img src={src} alt="" className={className} />;
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => Array.from(part)[0])
    .join("")
    .toUpperCase();
  return (
    <span className={className} aria-hidden="true">
      {initials}
    </span>
  );
}
