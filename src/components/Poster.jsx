import { useEffect, useState } from 'react';

/**
 * Event poster with a designed fallback: if there is no file, or the file fails
 * to load, the event still gets a deliberate burgundy tile instead of a broken
 * image. Nothing about it depends on randomness, so it is identical on every load.
 */
export default function Poster({ src, title, domain, className = '' }) {
  const [failed, setFailed] = useState(!src);
  // src can arrive after the first render (while the event list loads)
  useEffect(() => { setFailed(!src); }, [src]);
  if (failed) {
    return (
      <div className={`poster-fallback ${className}`} role="img" aria-label={`Placeholder poster for ${title}`}>
        <span className="poster-fallback__domain">{domain}</span>
        <span className="poster-fallback__monogram serif" aria-hidden="true">
          {title.split(' ').filter((word) => /^[A-Za-z]/.test(word)).slice(0, 2).map((word) => word[0]).join('')}
        </span>
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={`Poster for ${title}`}
      className={className}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}
