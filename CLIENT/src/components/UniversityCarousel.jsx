import { useEffect, useState, useCallback } from 'react';
import { FiChevronLeft, FiChevronRight, FiImage } from 'react-icons/fi';
import useFetch from '../hooks/useFetch';

// Images added to src/assets/university-images/ are picked up automatically.
const localImages = Object.entries(import.meta.glob('../assets/university-images/*.{jpg,jpeg,png,webp}', { eager: true, import: 'default' }))
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([path, url]) => ({ imageUrl: url, caption: path.split('/').pop().replace(/\.[^.]+$/, '').replace(/[-_]/g, ' ') }));

const placeholders = [1, 2, 3].map((n) => ({ placeholder: true, caption: `Image slot ${n}` }));

export default function UniversityCarousel() {
  const { data, loading } = useFetch('/gallery');
  const slides = data?.length ? data : localImages.length ? localImages : placeholders;
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [loaded, setLoaded] = useState({});
  const n = slides.length;

  const go = useCallback((d) => setI((c) => (c + d + n) % n), [n]);
  useEffect(() => setI(0), [n]);
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (paused || n < 2 || reduce) return undefined;
    const t = setInterval(() => go(1), 5000);
    return () => clearInterval(t);
  }, [paused, n, go]);

  return (
    <section className="carousel" aria-roledescription="carousel" aria-label="Campus gallery"
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <div className="carousel__track" style={{ transform: `translateX(-${i * 100}%)` }}>
        {slides.map((s, k) => (
          <figure className="carousel__slide" key={s._id || s.imageUrl || k} aria-hidden={k !== i}>
            {s.placeholder ? (
              <div className="carousel__empty">
                <FiImage size={42} />
                <p>{loading ? 'Loading gallery…' : 'No campus images yet'}</p>
                <small>Add images to <code>CLIENT/src/assets/university-images</code> or upload them from the admin gallery.</small>
              </div>
            ) : (
              <>
                {!loaded[k] && <div className="carousel__skeleton" />}
                <img src={s.imageUrl} alt={s.altText || s.caption || 'ITM campus'} onLoad={() => setLoaded((l) => ({ ...l, [k]: true }))} />
              </>
            )}
            {s.caption && !s.placeholder && <figcaption>{s.caption}</figcaption>}
          </figure>
        ))}
      </div>
      {n > 1 && (
        <>
          <button className="carousel__btn carousel__btn--prev" onClick={() => go(-1)} aria-label="Previous image"><FiChevronLeft /></button>
          <button className="carousel__btn carousel__btn--next" onClick={() => go(1)} aria-label="Next image"><FiChevronRight /></button>
          <div className="carousel__dots">
            {slides.map((_, k) => (
              <button key={k} className={k === i ? 'is-active' : ''} onClick={() => setI(k)} aria-label={`Go to image ${k + 1}`} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
