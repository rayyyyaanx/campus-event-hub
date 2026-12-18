import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Dialog } from '@astryxdesign/core/Dialog';

/**
 * Photo grid with a lightbox. Used on event pages and community pages.
 * Each photo: { key, path, caption, eventId?, eventTitle? }
 */
export default function Gallery({ photos, title = 'Photos', subtitle, headingId = 'event-photos', hideHeading = false }) {
  const [index, setIndex] = useState(null);
  const isOpen = index !== null;
  const current = isOpen ? photos[index] : null;

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (event) => {
      if (event.key === 'ArrowRight') setIndex((value) => (value + 1) % photos.length);
      if (event.key === 'ArrowLeft') setIndex((value) => (value - 1 + photos.length) % photos.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, photos.length]);

  if (!photos?.length) return null;

  return (
    <section aria-label={hideHeading ? title || 'Photos' : undefined} aria-labelledby={hideHeading ? undefined : headingId}>
      {!hideHeading && (
        <div className="section__head" style={{ marginBottom: 'var(--space-3)' }}>
          <h2 id={headingId} style={{ fontSize: 'var(--text-xl)' }}>{title}</h2>
          {subtitle && <span className="muted small">{subtitle}</span>}
        </div>
      )}
      <div className="gallery-grid">
        {photos.map((photo, position) => (
          <button
            key={photo.key ?? photo.id}
            type="button"
            className="gallery-grid__item"
            onClick={() => setIndex(position)}
            aria-label={`Open larger photo: ${photo.caption || photo.eventTitle || title}`}
          >
            <img src={photo.path} alt={photo.caption || `Photo from ${photo.eventTitle || title}`} loading="lazy" />
            {(photo.caption || photo.eventTitle) && (
              <span className="gallery-grid__caption">{photo.caption || photo.eventTitle}</span>
            )}
          </button>
        ))}
      </div>

      <Dialog isOpen={isOpen} onOpenChange={(open) => !open && setIndex(null)} width={980} purpose="info">
        {current && (
          <div className="lightbox">
            <img src={current.path} alt={current.caption || `Photo from ${current.eventTitle || title}`} />
            <div className="lightbox__bar">
              <button type="button" className="btn btn--secondary btn--sm" onClick={() => setIndex((index - 1 + photos.length) % photos.length)}>
                Previous
              </button>
              <span className="xs muted" style={{ textAlign: 'center' }}>
                {current.caption ? `${current.caption} · ` : ''}{current.eventTitle ? `${current.eventTitle} · ` : ''}{index + 1} of {photos.length}
                {current.eventId && (
                  <>
                    {' · '}
                    <Link to={`/events/${current.eventId}`} onClick={() => setIndex(null)}>Open event</Link>
                  </>
                )}
              </span>
              <button type="button" className="btn btn--secondary btn--sm" onClick={() => setIndex((index + 1) % photos.length)}>
                Next
              </button>
            </div>
          </div>
        )}
      </Dialog>
    </section>
  );
}
