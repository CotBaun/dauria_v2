import { ArrowRight } from 'lucide-react';
import { PublicPainting, PublicPoem } from '../../shared/api';
import { MeanderDivider } from '../../shared/MeanderDivider';
import { useReveal } from '../../shared/useReveal';
import './home-preview.css';

interface HomeDiptychProps {
  featuredPaintings: PublicPainting[];
  featuredPoem: PublicPoem | null;
  onNavigate: (path: string) => void;
}

export function HomeDiptych({
  featuredPaintings,
  featuredPoem,
  onNavigate,
}: HomeDiptychProps) {
  const introReveal = useReveal();
  const visualReveal = useReveal();
  const poemReveal = useReveal();

  return (
    <section id="mood-diptych" className="diptych">
      <div className="container">
        <div
          ref={introReveal.ref}
          className={`diptych__intro reveal ${introReveal.visible ? 'reveal--visible' : ''}`}
        >
          <p className="diptych__eyebrow">Два окна входа</p>
          <h2 className="diptych__heading">Линия горизонта и строка на бумаге</h2>
        </div>

        <div className="diptych__grid">
          <div
            ref={visualReveal.ref}
            className={`reveal ${visualReveal.visible ? 'reveal--visible' : ''}`}
          >
            <p className="diptych__window-label">Живопись</p>
            {featuredPaintings.length > 0 ? (
              <div className="diptych__paintings">
                {featuredPaintings.map((painting) => (
                  <figure
                    key={painting.id}
                    className="diptych__painting-figure"
                  >
                    <a
                      href="/paintings"
                      className="diptych__painting-frame"
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate(`/paintings?work=${painting.id}`);
                      }}
                    >
                      <img
                        src={painting.imageUrl}
                        alt={painting.title}
                        className="diptych__painting-img"
                        loading="lazy"
                      />
                    </a>
                    <figcaption className="diptych__painting-caption">
                      <span className="diptych__painting-title">{painting.title}</span>
                      {painting.yearOrSeries && (
                        <span className="diptych__painting-series">
                          {painting.yearOrSeries}
                        </span>
                      )}
                    </figcaption>
                  </figure>
                ))}
              </div>
            ) : (
              <p className="diptych__empty">Работы скоро появятся в галерее.</p>
            )}

            <div className="diptych__cta">
              <a
                href="/paintings"
                className="quiet-link"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/paintings');
                }}
              >
                <span>Все картины</span>
                <ArrowRight size={15} />
              </a>
            </div>
          </div>

          <div
            ref={poemReveal.ref}
            className={`reveal ${poemReveal.visible ? 'reveal--visible' : ''}`}
          >
            <p className="diptych__window-label">Поэзия</p>
            {featuredPoem ? (
              <article className="diptych__poem-card">
                {featuredPoem.title && (
                  <h3 className="diptych__poem-title">{featuredPoem.title}</h3>
                )}
                <div className="diptych__poem-body">{featuredPoem.body}</div>
                {featuredPoem.writtenYear && (
                  <div className="diptych__poem-year">{featuredPoem.writtenYear}</div>
                )}
              </article>
            ) : (
              <p className="diptych__empty">Стихи готовятся к публикации.</p>
            )}

            <div className="diptych__cta">
              <a
                href="/poems"
                className="quiet-link"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/poems');
                }}
              >
                <span>Читать стихи</span>
                <ArrowRight size={15} />
              </a>
            </div>
          </div>
        </div>

        <div style={{ marginTop: 'clamp(56px, 8vw, 96px)' }}>
          <MeanderDivider />
        </div>
      </div>
    </section>
  );
}
