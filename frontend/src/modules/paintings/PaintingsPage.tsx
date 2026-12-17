import { useMemo, useEffect, useState } from 'react';
import { Frame, LayoutGrid, Music, Pause, ZoomIn } from 'lucide-react';
import { publicApi, PublicPainting } from '../../shared/api';
import { MeanderDivider } from '../../shared/MeanderDivider';
import { useAudioLayer } from '../audio-layer/AudioContext';
import { PaintingLightbox } from './PaintingLightbox';
import './paintings.css';

type ViewMode = 'hall' | 'catalog';
type Orientation = 'landscape' | 'portrait' | 'square';

interface IndexedPainting {
  painting: PublicPainting;
  index: number;
  orientation: Orientation;
}

type HallBlock =
  | { kind: 'panorama'; item: IndexedPainting }
  | { kind: 'solo'; item: IndexedPainting; reversed: boolean }
  | { kind: 'pair'; items: [IndexedPainting, IndexedPainting] };

function extractSeriesLabel(yearOrSeries: string): string {
  const trimmed = yearOrSeries.trim();
  if (!trimmed) return '';
  const parts = trimmed.split('·');
  if (parts.length > 1) {
    return parts.slice(1).join('·').trim();
  }
  return trimmed;
}

function resolveOrientation(
  painting: PublicPainting,
  measured?: { w: number; h: number }
): Orientation {
  const w = measured?.w || painting.width;
  const h = measured?.h || painting.height;
  if (w && h) {
    if (w > h * 1.12) return 'landscape';
    if (h > w * 1.12) return 'portrait';
    return 'square';
  }
  return painting.orientation || 'landscape';
}

function formatExhibitNum(idx: number): string {
  return String(idx + 1).padStart(2, '0');
}

function buildHallBlocks(items: IndexedPainting[]): HallBlock[] {
  const blocks: HallBlock[] = [];
  let soloCount = 0;
  let i = 0;

  while (i < items.length) {
    const curr = items[i];
    if (curr.orientation === 'landscape') {
      blocks.push({ kind: 'panorama', item: curr });
      i += 1;
      continue;
    }

    // Keep the opening vertical/square piece as a prominent solo exhibition wall,
    // and pair subsequent consecutive portrait/square pieces when available.
    const next = items[i + 1];
    if (i > 0 && next && next.orientation !== 'landscape') {
      blocks.push({ kind: 'pair', items: [curr, next] });
      i += 2;
      continue;
    }

    blocks.push({ kind: 'solo', item: curr, reversed: soloCount % 2 === 1 });
    soloCount += 1;
    i += 1;
  }

  return blocks;
}

export function PaintingsPage() {
  const [paintings, setPaintings] = useState<PublicPainting[]>([]);
  const [measuredSizes, setMeasuredSizes] = useState<Record<number, { w: number; h: number }>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('hall');
  const [selectedSeries, setSelectedSeries] = useState<string>('all');

  const { currentTrack, isPlaying, playTrack } = useAudioLayer();

  useEffect(() => {
    let active = true;
    publicApi
      .getPaintings()
      .then((list) => {
        if (!active) return;
        setPaintings(list);

        const params = new URLSearchParams(window.location.search);
        const workId = Number(params.get('work'));
        if (workId) {
          const idx = list.findIndex((p) => p.id === workId);
          if (idx >= 0) setActiveIndex(idx);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Не удалось загрузить работы.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const seriesList = useMemo(() => {
    const seen = new Set<string>();
    for (const p of paintings) {
      const label = extractSeriesLabel(p.yearOrSeries);
      if (label) seen.add(label);
    }
    return Array.from(seen);
  }, [paintings]);

  const filteredPaintings = useMemo(() => {
    if (selectedSeries === 'all') return paintings;
    return paintings.filter((p) => extractSeriesLabel(p.yearOrSeries) === selectedSeries);
  }, [paintings, selectedSeries]);

  const indexedItems = useMemo<IndexedPainting[]>(
    () =>
      filteredPaintings.map((painting, index) => ({
        painting,
        index,
        orientation: resolveOrientation(painting, measuredSizes[painting.id]),
      })),
    [filteredPaintings, measuredSizes]
  );

  const hallBlocks = useMemo(() => buildHallBlocks(indexedItems), [indexedItems]);

  function handleImageLoad(id: number, naturalWidth: number, naturalHeight: number) {
    if (!naturalWidth || !naturalHeight) return;
    setMeasuredSizes((prev) => {
      const existing = prev[id];
      if (existing && existing.w === naturalWidth && existing.h === naturalHeight) {
        return prev;
      }
      return { ...prev, [id]: { w: naturalWidth, h: naturalHeight } };
    });
  }

  function handleSeriesSelect(series: string) {
    setSelectedSeries(series);
    setActiveIndex(null);
  }

  return (
    <section className="paintings-page page-enter">
      <div className="container">
        <header className="paintings-head">
          <p className="paintings-head__eyebrow">Живопись и акварель</p>
          <h1 className="paintings-head__title">Картины</h1>
          <p className="paintings-head__lead">
            Спокойный фон выставочной стены сохраняет живые оттенки краски и естественные пропорции каждого полотна.
          </p>
        </header>

        {!loading && !error && paintings.length > 0 && (
          <div className="paintings-toolbar">
            {seriesList.length > 1 && (
              <div className="paintings-filters" role="group" aria-label="Фильтр по сериям">
                <button
                  type="button"
                  className={`paintings-filter-btn ${
                    selectedSeries === 'all' ? 'paintings-filter-btn--active' : ''
                  }`}
                  onClick={() => handleSeriesSelect('all')}
                >
                  Все работы ({paintings.length})
                </button>
                {seriesList.map((series) => (
                  <button
                    key={series}
                    type="button"
                    className={`paintings-filter-btn ${
                      selectedSeries === series ? 'paintings-filter-btn--active' : ''
                    }`}
                    onClick={() => handleSeriesSelect(series)}
                  >
                    {series}
                  </button>
                ))}
              </div>
            )}

            <div className="paintings-view-switch" role="group" aria-label="Режим показа">
              <button
                type="button"
                className={`paintings-view-btn ${
                  viewMode === 'hall' ? 'paintings-view-btn--active' : ''
                }`}
                onClick={() => setViewMode('hall')}
              >
                <Frame size={14} /> Зал
              </button>
              <button
                type="button"
                className={`paintings-view-btn ${
                  viewMode === 'catalog' ? 'paintings-view-btn--active' : ''
                }`}
                onClick={() => setViewMode('catalog')}
              >
                <LayoutGrid size={14} /> Каталог
              </button>
            </div>
          </div>
        )}

        {loading && <p style={{ color: 'var(--ink-secondary)' }}>Загрузка…</p>}
        {error && <p style={{ color: 'var(--ink-secondary)' }}>{error}</p>}

        {!loading && !error && paintings.length === 0 && (
          <p style={{ color: 'var(--ink-secondary)' }}>Работы ещё не опубликованы.</p>
        )}

        {filteredPaintings.length > 0 && viewMode === 'hall' && (
          <div className="hall-flow">
            {hallBlocks.map((block) => {
              if (block.kind === 'panorama') {
                const { painting, index } = block.item;
                return (
                  <figure key={painting.id} className="hall-panorama">
                    <button
                      type="button"
                      className="painting-work__trigger"
                      onClick={() => setActiveIndex(index)}
                    >
                      <img
                        src={painting.imageUrl}
                        alt={painting.title}
                        className="painting-work__img"
                        loading={index < 2 ? 'eager' : 'lazy'}
                        onLoad={(e) =>
                          handleImageLoad(
                            painting.id,
                            e.currentTarget.naturalWidth,
                            e.currentTarget.naturalHeight
                          )
                        }
                      />
                    </button>
                    <figcaption className="hall-panorama__caption">
                      <div className="hall-panorama__title-wrap">
                        <span className="hall-panorama__num">{formatExhibitNum(index)}</span>
                        <span className="hall-panorama__title">{painting.title}</span>
                      </div>
                      {painting.yearOrSeries && (
                        <span className="hall-panorama__series">{painting.yearOrSeries}</span>
                      )}
                    </figcaption>
                    {painting.note && <p className="hall-panorama__note">{painting.note}</p>}
                  </figure>
                );
              }

              if (block.kind === 'pair') {
                return (
                  <div
                    key={`pair-${block.items[0].painting.id}-${block.items[1].painting.id}`}
                    className="hall-pair"
                  >
                    {block.items.map(({ painting, index }) => (
                      <figure key={painting.id} className="hall-pair__item">
                        <button
                          type="button"
                          className="painting-work__trigger"
                          onClick={() => setActiveIndex(index)}
                        >
                          <img
                            src={painting.imageUrl}
                            alt={painting.title}
                            className="painting-work__img"
                            loading={index < 2 ? 'eager' : 'lazy'}
                            onLoad={(e) =>
                              handleImageLoad(
                                painting.id,
                                e.currentTarget.naturalWidth,
                                e.currentTarget.naturalHeight
                              )
                            }
                          />
                        </button>
                        <figcaption className="work-caption-stack">
                          <div className="work-caption-stack__head">
                            <span className="work-caption-stack__num">
                              {formatExhibitNum(index)}
                            </span>
                            <span className="work-caption-stack__title">{painting.title}</span>
                          </div>
                          {painting.yearOrSeries && (
                            <span className="work-caption-stack__series">
                              {painting.yearOrSeries}
                            </span>
                          )}
                        </figcaption>
                      </figure>
                    ))}
                  </div>
                );
              }

              const { painting, index } = block.item;
              const linkedTrack = painting.linkedTrack || null;
              const isLinkedPlaying =
                Boolean(linkedTrack) && currentTrack?.id === linkedTrack?.id && isPlaying;

              return (
                <article
                  key={painting.id}
                  className={`hall-solo ${block.reversed ? 'hall-solo--reversed' : ''}`}
                >
                  <figure className="hall-solo__canvas">
                    <button
                      type="button"
                      className="painting-work__trigger"
                      onClick={() => setActiveIndex(index)}
                    >
                      <img
                        src={painting.imageUrl}
                        alt={painting.title}
                        className="painting-work__img"
                        loading={index < 2 ? 'eager' : 'lazy'}
                        onLoad={(e) =>
                          handleImageLoad(
                            painting.id,
                            e.currentTarget.naturalWidth,
                            e.currentTarget.naturalHeight
                          )
                        }
                      />
                    </button>
                  </figure>

                  <div className="hall-placard">
                    <span className="hall-placard__num">{formatExhibitNum(index)}</span>
                    <h2 className="hall-placard__title">{painting.title}</h2>
                    {painting.yearOrSeries && (
                      <p className="hall-placard__series">{painting.yearOrSeries}</p>
                    )}
                    {painting.note && <p className="hall-placard__note">{painting.note}</p>}

                    <div className="hall-placard__actions">
                      <button
                        type="button"
                        className="hall-action-link"
                        onClick={() => setActiveIndex(index)}
                      >
                        <ZoomIn size={14} /> Рассмотреть вблизи
                      </button>

                      {linkedTrack && (
                        <button
                          type="button"
                          className="hall-action-link"
                          onClick={() => playTrack(linkedTrack)}
                        >
                          {isLinkedPlaying ? <Pause size={14} /> : <Music size={14} />}
                          <span>
                            {isLinkedPlaying ? 'Пауза' : linkedTrack.title}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {filteredPaintings.length > 0 && viewMode === 'catalog' && (
          <div className="catalog-grid">
            {indexedItems.map(({ painting, index }) => (
              <figure key={painting.id} className="catalog-item">
                <button
                  type="button"
                  className="painting-work__trigger"
                  onClick={() => setActiveIndex(index)}
                >
                  <img
                    src={painting.imageUrl}
                    alt={painting.title}
                    className="painting-work__img"
                    loading="lazy"
                    onLoad={(e) =>
                      handleImageLoad(
                        painting.id,
                        e.currentTarget.naturalWidth,
                        e.currentTarget.naturalHeight
                      )
                    }
                  />
                </button>
                <figcaption className="work-caption-stack">
                  <div className="work-caption-stack__head">
                    <span className="work-caption-stack__num">{formatExhibitNum(index)}</span>
                    <span className="work-caption-stack__title">{painting.title}</span>
                  </div>
                  {painting.yearOrSeries && (
                    <span className="work-caption-stack__series">{painting.yearOrSeries}</span>
                  )}
                </figcaption>
              </figure>
            ))}
          </div>
        )}

        <div style={{ marginTop: 'clamp(56px, 8vw, 96px)' }}>
          <MeanderDivider />
        </div>
      </div>

      {activeIndex !== null && (
        <PaintingLightbox
          paintings={filteredPaintings}
          activeIndex={activeIndex}
          onClose={() => setActiveIndex(null)}
          onChangeIndex={setActiveIndex}
        />
      )}
    </section>
  );
}
