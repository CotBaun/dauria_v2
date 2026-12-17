import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Music, Pause } from 'lucide-react';
import { publicApi, PublicCycle, PublicPoemsData } from '../../shared/api';
import { MeanderDivider } from '../../shared/MeanderDivider';
import { useAudioLayer } from '../audio-layer/AudioContext';
import './poems.css';

function poemLabel(title: string, body: string): string {
  if (title.trim()) return title.trim();
  const first = body.split('\n').find((l) => l.trim());
  return first ? `${first.trim().slice(0, 38)}…` : 'Без названия';
}

export function PoemsPage() {
  const [data, setData] = useState<PublicPoemsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeCycleKey, setActiveCycleKey] = useState<string>('');
  const [activePoemIndex, setActivePoemIndex] = useState(0);

  const { currentTrack, isPlaying, playTrack } = useAudioLayer();

  useEffect(() => {
    let active = true;
    publicApi
      .getPoems()
      .then((res) => {
        if (!active) return;
        setData(res);
        if (res.cycles.length > 0) {
          setActiveCycleKey(String(res.cycles[0].id));
        } else if (res.uncategorized.length > 0) {
          setActiveCycleKey('uncategorized');
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Не удалось загрузить стихи.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const groups = useMemo(() => {
    if (!data) return [] as Array<{ key: string; cycle: PublicCycle }>;
    const list = data.cycles.map((c) => ({ key: String(c.id), cycle: c }));
    if (data.uncategorized.length > 0) {
      list.push({
        key: 'uncategorized',
        cycle: {
          id: 0,
          title: 'Вне циклов',
          description: '',
          linkedTrack: null,
          poems: data.uncategorized,
        },
      });
    }
    return list;
  }, [data]);

  const activeGroup = groups.find((g) => g.key === activeCycleKey) || groups[0] || null;
  const poems = activeGroup?.cycle.poems || [];
  const activePoem = poems[activePoemIndex] || poems[0] || null;

  const linkedTrack = activeGroup?.cycle.linkedTrack || null;
  const isCycleTrackPlaying =
    Boolean(linkedTrack) && currentTrack?.id === linkedTrack?.id && isPlaying;

  function selectCycle(key: string) {
    setActiveCycleKey(key);
    setActivePoemIndex(0);
  }

  return (
    <section className="poems-page page-enter">
      <div className="container">
        <header className="poems-head">
          <p className="poems-head__eyebrow">Поэзия</p>
          <h1 className="poems-head__title">Стихи</h1>
        </header>

        {loading && <p style={{ color: 'var(--ink-secondary)' }}>Загрузка…</p>}
        {error && <p style={{ color: 'var(--ink-secondary)' }}>{error}</p>}

        {!loading && !error && groups.length === 0 && (
          <p style={{ color: 'var(--ink-secondary)' }}>Стихи ещё не опубликованы.</p>
        )}

        {activeGroup && (
          <>
            {groups.length > 1 && (
              <div className="poems-cycles" role="tablist" aria-label="Циклы стихов">
                {groups.map((g) => (
                  <button
                    key={g.key}
                    type="button"
                    role="tab"
                    aria-selected={g.key === activeGroup.key}
                    className={`poems-cycle-tab ${
                      g.key === activeGroup.key ? 'poems-cycle-tab--active' : ''
                    }`}
                    onClick={() => selectCycle(g.key)}
                  >
                    {g.cycle.title}
                  </button>
                ))}
              </div>
            )}

            <div className="poems-layout">
              <aside className="poems-sidebar">
                {activeGroup.cycle.description && (
                  <p className="poems-cycle-desc">{activeGroup.cycle.description}</p>
                )}

                {linkedTrack && (
                  <button
                    type="button"
                    className="poems-sound-btn"
                    onClick={() => playTrack(linkedTrack)}
                  >
                    {isCycleTrackPlaying ? <Pause size={14} /> : <Music size={14} />}
                    <span>
                      {isCycleTrackPlaying
                        ? `Пауза · ${linkedTrack.title}`
                        : `Звук к циклу · ${linkedTrack.title}`}
                    </span>
                  </button>
                )}

                {poems.length > 0 && (
                  <ul className="poems-index">
                    {poems.map((poem, idx) => (
                      <li key={poem.id}>
                        <button
                          type="button"
                          className={`poems-index__btn ${
                            idx === activePoemIndex ? 'poems-index__btn--active' : ''
                          }`}
                          onClick={() => setActivePoemIndex(idx)}
                        >
                          {poemLabel(poem.title, poem.body)}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </aside>

              <div className="poems-stage">
                {activePoem ? (
                  <article key={activePoem.id} className="poems-article">
                    {activePoem.title && (
                      <h2 className="poems-article__title">{activePoem.title}</h2>
                    )}
                    <div className="poems-article__body">{activePoem.body}</div>
                    {activePoem.writtenYear && (
                      <div className="poems-article__year">{activePoem.writtenYear}</div>
                    )}

                    <div style={{ marginTop: 44 }}>
                      <MeanderDivider maxWidth={260} />
                    </div>

                    {poems.length > 1 && (
                      <div className="poems-pager">
                        <button
                          type="button"
                          className="poems-pager__btn"
                          disabled={activePoemIndex <= 0}
                          onClick={() => setActivePoemIndex((i) => Math.max(0, i - 1))}
                        >
                          <ChevronLeft size={15} /> Предыдущее
                        </button>
                        <button
                          type="button"
                          className="poems-pager__btn"
                          disabled={activePoemIndex >= poems.length - 1}
                          onClick={() =>
                            setActivePoemIndex((i) => Math.min(poems.length - 1, i + 1))
                          }
                        >
                          Следующее <ChevronRight size={15} />
                        </button>
                      </div>
                    )}
                  </article>
                ) : (
                  <p style={{ color: 'var(--ink-secondary)' }}>В этом цикле пока нет стихов.</p>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
