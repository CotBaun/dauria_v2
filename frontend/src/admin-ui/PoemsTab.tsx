import { FormEvent, useState } from 'react';
import { ArrowDown, ArrowUp, Pencil, Trash2 } from 'lucide-react';
import { adminApi, AdminCycle, AdminPoem } from './adminApi';

interface PoemsTabProps {
  cycles: AdminCycle[];
  poems: AdminPoem[];
  onRefresh: () => Promise<void>;
}

export function PoemsTab({ cycles, poems, onRefresh }: PoemsTabProps) {
  // Cycle form
  const [cycleEditId, setCycleEditId] = useState<number | null>(null);
  const [cycleTitle, setCycleTitle] = useState('');
  const [cycleDesc, setCycleDesc] = useState('');
  const [cyclePub, setCyclePub] = useState(true);

  // Poem form
  const [poemEditId, setPoemEditId] = useState<number | null>(null);
  const [poemCycleId, setPoemCycleId] = useState<string>('');
  const [poemTitle, setPoemTitle] = useState('');
  const [poemBody, setPoemBody] = useState('');
  const [poemYear, setPoemYear] = useState('');
  const [poemPrologue, setPoemPrologue] = useState(false);
  const [poemFeatured, setPoemFeatured] = useState(false);
  const [poemPub, setPoemPub] = useState(true);

  const [filterCycle, setFilterCycle] = useState<string>('all');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  function resetCycleForm() {
    setCycleEditId(null);
    setCycleTitle('');
    setCycleDesc('');
    setCyclePub(true);
  }

  function resetPoemForm() {
    setPoemEditId(null);
    setPoemCycleId('');
    setPoemTitle('');
    setPoemBody('');
    setPoemYear('');
    setPoemPrologue(false);
    setPoemFeatured(false);
    setPoemPub(true);
  }

  async function saveCycle(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = {
        title: cycleTitle.trim(),
        description: cycleDesc,
        is_published: cyclePub,
      };
      if (cycleEditId !== null) {
        await adminApi.updateCycle(cycleEditId, payload);
      } else {
        await adminApi.createCycle(payload);
      }
      resetCycleForm();
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка сохранения цикла.');
    } finally {
      setSaving(false);
    }
  }

  async function savePoem(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = {
        cycle_id: poemCycleId ? Number(poemCycleId) : null,
        title: poemTitle,
        body: poemBody,
        written_year: poemYear,
        is_cover_prologue: poemPrologue,
        is_featured: poemFeatured,
        is_published: poemPub,
      };
      if (poemEditId !== null) {
        await adminApi.updatePoem(poemEditId, payload);
      } else {
        await adminApi.createPoem(payload);
      }
      resetPoemForm();
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка сохранения стихотворения.');
    } finally {
      setSaving(false);
    }
  }

  async function moveCycle(idx: number, delta: -1 | 1) {
    const target = idx + delta;
    if (target < 0 || target >= cycles.length) return;
    const ids = cycles.map((c) => c.id);
    const [item] = ids.splice(idx, 1);
    ids.splice(target, 0, item);
    await adminApi.reorderCycles(ids);
    await onRefresh();
  }

  async function movePoem(idx: number, delta: -1 | 1) {
    const target = idx + delta;
    if (target < 0 || target >= poems.length) return;
    const ids = poems.map((p) => p.id);
    const [item] = ids.splice(idx, 1);
    ids.splice(target, 0, item);
    await adminApi.reorderPoems(ids);
    await onRefresh();
  }

  const cycleMap = new Map(cycles.map((c) => [c.id, c.title]));
  const visiblePoems = poems.filter((p) => {
    if (filterCycle === 'all') return true;
    if (filterCycle === 'none') return p.cycle_id === null;
    return String(p.cycle_id) === filterCycle;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {error && <div className="adm-alert adm-alert--error">{error}</div>}

      <div className="adm-grid-2">
        <form className="adm-panel" onSubmit={saveCycle}>
          <h2>{cycleEditId ? 'Редактировать цикл' : 'Новый цикл / подборка'}</h2>
          <div className="adm-field">
            <label htmlFor="c-title">Название цикла</label>
            <input
              id="c-title"
              className="adm-input"
              value={cycleTitle}
              onChange={(e) => setCycleTitle(e.target.value)}
              required
            />
          </div>
          <div className="adm-field">
            <label htmlFor="c-desc">Короткое вступление к циклу</label>
            <textarea
              id="c-desc"
              className="adm-textarea"
              style={{ minHeight: 74 }}
              value={cycleDesc}
              onChange={(e) => setCycleDesc(e.target.value)}
            />
          </div>
          <label className="adm-check">
            <input
              type="checkbox"
              checked={cyclePub}
              onChange={(e) => setCyclePub(e.target.checked)}
            />
            Опубликован
          </label>
          <div className="adm-row">
            <button type="submit" className="adm-btn adm-btn--primary" disabled={saving}>
              {cycleEditId ? 'Сохранить цикл' : 'Создать цикл'}
            </button>
            {cycleEditId && (
              <button type="button" className="adm-btn" onClick={resetCycleForm}>
                Отмена
              </button>
            )}
          </div>
        </form>

        <div className="adm-panel">
          <h2>Циклы ({cycles.length})</h2>
          {cycles.length === 0 ? (
            <p className="adm-subtitle">Циклы ещё не созданы.</p>
          ) : (
            <div className="adm-list">
              {cycles.map((c, idx) => (
                <div key={c.id} className="adm-item">
                  <div className="adm-item-body">
                    <div className="adm-item-title">{c.title}</div>
                    {c.description && (
                      <div style={{ fontSize: '0.85rem', color: 'var(--adm-muted)' }}>
                        {c.description}
                      </div>
                    )}
                    <div className="adm-badges">
                      <span className={`adm-badge ${c.is_published ? 'adm-badge--pub' : ''}`}>
                        {c.is_published ? 'Опубликован' : 'Черновик'}
                      </span>
                    </div>
                  </div>
                  <div className="adm-row">
                    <button
                      type="button"
                      className="adm-btn adm-btn--sm"
                      disabled={idx === 0}
                      onClick={() => void moveCycle(idx, -1)}
                    >
                      <ArrowUp size={14} />
                    </button>
                    <button
                      type="button"
                      className="adm-btn adm-btn--sm"
                      disabled={idx === cycles.length - 1}
                      onClick={() => void moveCycle(idx, 1)}
                    >
                      <ArrowDown size={14} />
                    </button>
                    <button
                      type="button"
                      className="adm-btn adm-btn--sm"
                      onClick={() => {
                        setCycleEditId(c.id);
                        setCycleTitle(c.title);
                        setCycleDesc(c.description);
                        setCyclePub(c.is_published);
                      }}
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      className="adm-btn adm-btn--sm adm-btn--danger"
                      onClick={async () => {
                        if (window.confirm(`Удалить цикл «${c.title}»? Стихи останутся без цикла.`)) {
                          await adminApi.deleteCycle(c.id);
                          await onRefresh();
                        }
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="adm-grid-2">
        <form className="adm-panel" onSubmit={savePoem}>
          <h2>{poemEditId ? 'Редактировать стихотворение' : 'Новое стихотворение'}</h2>
          <div className="adm-field">
            <label htmlFor="pm-cycle">Цикл</label>
            <select
              id="pm-cycle"
              className="adm-select"
              value={poemCycleId}
              onChange={(e) => setPoemCycleId(e.target.value)}
            >
              <option value="">Без цикла</option>
              {cycles.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>

          <div className="adm-field">
            <label htmlFor="pm-title">Название (необязательно)</label>
            <input
              id="pm-title"
              className="adm-input"
              placeholder="Можно оставить пустым — для безымянных стихов"
              value={poemTitle}
              onChange={(e) => setPoemTitle(e.target.value)}
            />
          </div>

          <div className="adm-field">
            <label htmlFor="pm-body">Текст стихотворения (переносы и пробелы сохраняются точно)</label>
            <textarea
              id="pm-body"
              className="adm-textarea adm-textarea--poetry"
              value={poemBody}
              onChange={(e) => setPoemBody(e.target.value)}
              required
            />
          </div>

          <div className="adm-field">
            <label htmlFor="pm-year">Год / пометка</label>
            <input
              id="pm-year"
              className="adm-input"
              placeholder="2024"
              value={poemYear}
              onChange={(e) => setPoemYear(e.target.value)}
            />
          </div>

          <label className="adm-check">
            <input
              type="checkbox"
              checked={poemPrologue}
              onChange={(e) => setPoemPrologue(e.target.checked)}
            />
            Стих-приглашение на обложке
          </label>

          <label className="adm-check">
            <input
              type="checkbox"
              checked={poemFeatured}
              onChange={(e) => setPoemFeatured(e.target.checked)}
            />
            Показывать в «Диптихе настроения» на Главной
          </label>

          <label className="adm-check">
            <input
              type="checkbox"
              checked={poemPub}
              onChange={(e) => setPoemPub(e.target.checked)}
            />
            Опубликовано
          </label>

          <div className="adm-row" style={{ marginTop: 12 }}>
            <button type="submit" className="adm-btn adm-btn--primary" disabled={saving}>
              {poemEditId ? 'Сохранить стих' : 'Добавить стих'}
            </button>
            {poemEditId && (
              <button type="button" className="adm-btn" onClick={resetPoemForm}>
                Отмена
              </button>
            )}
          </div>
        </form>

        <div className="adm-panel">
          <div className="adm-row" style={{ justifyContent: 'space-between', marginBottom: 14 }}>
            <h2 style={{ margin: 0 }}>Стихи ({visiblePoems.length})</h2>
            <select
              className="adm-select"
              style={{ width: 'auto', minWidth: 180 }}
              value={filterCycle}
              onChange={(e) => setFilterCycle(e.target.value)}
            >
              <option value="all">Все циклы</option>
              <option value="none">Без цикла</option>
              {cycles.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>

          {visiblePoems.length === 0 ? (
            <p className="adm-subtitle">Нет стихотворений в выбранном фильтре.</p>
          ) : (
            <div className="adm-list">
              {visiblePoems.map((pm) => {
                const fullIndex = poems.findIndex((x) => x.id === pm.id);
                const firstLine = pm.body.split('\n').find((l) => l.trim()) || 'Без названия';
                return (
                  <div key={pm.id} className="adm-item">
                    <div className="adm-item-body">
                      <div className="adm-item-title">{pm.title || `${firstLine}…`}</div>
                      <div style={{ fontSize: '0.84rem', color: 'var(--adm-muted)' }}>
                        {pm.cycle_id ? cycleMap.get(pm.cycle_id) || 'Цикл' : 'Вне циклов'}
                        {pm.written_year ? ` · ${pm.written_year}` : ''}
                      </div>
                      <div className="adm-badges">
                        <span className={`adm-badge ${pm.is_published ? 'adm-badge--pub' : ''}`}>
                          {pm.is_published ? 'Опубликовано' : 'Черновик'}
                        </span>
                        {pm.is_cover_prologue && (
                          <span className="adm-badge adm-badge--prol">На обложке</span>
                        )}
                        {pm.is_featured && (
                          <span className="adm-badge adm-badge--feat">На главной</span>
                        )}
                      </div>
                    </div>
                    <div className="adm-row">
                      <button
                        type="button"
                        className="adm-btn adm-btn--sm"
                        disabled={fullIndex <= 0}
                        onClick={() => void movePoem(fullIndex, -1)}
                      >
                        <ArrowUp size={14} />
                      </button>
                      <button
                        type="button"
                        className="adm-btn adm-btn--sm"
                        disabled={fullIndex === poems.length - 1}
                        onClick={() => void movePoem(fullIndex, 1)}
                      >
                        <ArrowDown size={14} />
                      </button>
                      <button
                        type="button"
                        className="adm-btn adm-btn--sm"
                        onClick={() => {
                          setPoemEditId(pm.id);
                          setPoemCycleId(pm.cycle_id ? String(pm.cycle_id) : '');
                          setPoemTitle(pm.title);
                          setPoemBody(pm.body);
                          setPoemYear(pm.written_year);
                          setPoemPrologue(pm.is_cover_prologue);
                          setPoemFeatured(pm.is_featured);
                          setPoemPub(pm.is_published);
                        }}
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        className="adm-btn adm-btn--sm adm-btn--danger"
                        onClick={async () => {
                          if (window.confirm('Удалить это стихотворение?')) {
                            await adminApi.deletePoem(pm.id);
                            if (poemEditId === pm.id) resetPoemForm();
                            await onRefresh();
                          }
                        }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
