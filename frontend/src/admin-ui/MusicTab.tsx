import { FormEvent, useState } from 'react';
import { ArrowDown, ArrowUp, Pencil, Trash2 } from 'lucide-react';
import {
  adminApi,
  AdminCycle,
  AdminPainting,
  AdminTrack,
} from './adminApi';
import { FileDropzone } from './FileDropzone';

interface MusicTabProps {
  tracks: AdminTrack[];
  cycles: AdminCycle[];
  paintings: AdminPainting[];
  onRefresh: () => Promise<void>;
}

function formatDuration(sec: number | null): string {
  if (sec === null || !Number.isFinite(sec)) return '';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function MusicTab({ tracks, cycles, paintings, onRefresh }: MusicTabProps) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [audioPath, setAudioPath] = useState('');
  const [durationSec, setDurationSec] = useState<number | null>(null);
  const [cycleId, setCycleId] = useState('');
  const [paintingId, setPaintingId] = useState('');
  const [isPublished, setIsPublished] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  function resetForm() {
    setEditingId(null);
    setTitle('');
    setAudioPath('');
    setDurationSec(null);
    setCycleId('');
    setPaintingId('');
    setIsPublished(true);
    setError('');
  }

  function detectAudioDuration(url: string) {
    const audio = new Audio(url);
    audio.addEventListener('loadedmetadata', () => {
      if (Number.isFinite(audio.duration)) {
        setDurationSec(Math.round(audio.duration));
      }
    });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!audioPath) {
      setError('Сначала загрузите аудиофайл.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const payload = {
        title: title.trim(),
        duration_sec: durationSec,
        audio_path: audioPath,
        cycle_id: cycleId ? Number(cycleId) : null,
        painting_id: paintingId ? Number(paintingId) : null,
        is_published: isPublished,
      };
      if (editingId !== null) {
        await adminApi.updateTrack(editingId, payload);
      } else {
        await adminApi.createTrack(payload);
      }
      resetForm();
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка сохранения композиции.');
    } finally {
      setSaving(false);
    }
  }

  async function move(idx: number, delta: -1 | 1) {
    const target = idx + delta;
    if (target < 0 || target >= tracks.length) return;
    const ids = tracks.map((t) => t.id);
    const [item] = ids.splice(idx, 1);
    ids.splice(target, 0, item);
    await adminApi.reorderTracks(ids);
    await onRefresh();
  }

  return (
    <div className="adm-grid-2">
      <form className="adm-panel" onSubmit={handleSubmit}>
        <h2>{editingId ? 'Редактировать композицию' : 'Новая композиция'}</h2>
        {error && <div className="adm-alert adm-alert--error">{error}</div>}

        <div className="adm-field">
          <label>Аудиофайл</label>
          {audioPath && (
            <audio
              controls
              src={`/media/${audioPath}`}
              style={{ width: '100%', marginBottom: 10 }}
            />
          )}
          <FileDropzone
            endpoint="/api/admin/upload/audio"
            accept=".mp3,.ogg,.m4a,.wav,audio/mpeg,audio/ogg,audio/mp4,audio/wav"
            label={audioPath ? 'Заменить аудиофайл' : 'Перетащите или выберите аудиофайл'}
            hint="MP3, OGG, M4A или WAV до 40 МБ"
            onUploaded={(res, file) => {
              setAudioPath(res.path);
              if (!title) setTitle(file.name.replace(/\.[^.]+$/, ''));
              detectAudioDuration(res.url);
            }}
            onError={setError}
          />
        </div>

        <div className="adm-field">
          <label htmlFor="m-title">Название композиции</label>
          <input
            id="m-title"
            className="adm-input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
        </div>

        <div className="adm-field">
          <label htmlFor="m-cycle">Привязать к циклу стихов (необязательно)</label>
          <select
            id="m-cycle"
            className="adm-select"
            value={cycleId}
            onChange={(e) => setCycleId(e.target.value)}
          >
            <option value="">Без привязки</option>
            {cycles.map((c) => (
              <option key={c.id} value={String(c.id)}>
                {c.title}
              </option>
            ))}
          </select>
        </div>

        <div className="adm-field">
          <label htmlFor="m-painting">Привязать к картине (необязательно)</label>
          <select
            id="m-painting"
            className="adm-select"
            value={paintingId}
            onChange={(e) => setPaintingId(e.target.value)}
          >
            <option value="">Без привязки</option>
            {paintings.map((p) => (
              <option key={p.id} value={String(p.id)}>
                {p.title}
              </option>
            ))}
          </select>
        </div>

        <label className="adm-check">
          <input
            type="checkbox"
            checked={isPublished}
            onChange={(e) => setIsPublished(e.target.checked)}
          />
          Опубликовано на сайте
        </label>

        <div className="adm-row" style={{ marginTop: 12 }}>
          <button type="submit" className="adm-btn adm-btn--primary" disabled={saving}>
            {saving ? 'Сохранение…' : editingId ? 'Сохранить' : 'Добавить трек'}
          </button>
          {editingId && (
            <button type="button" className="adm-btn" onClick={resetForm}>
              Отмена
            </button>
          )}
        </div>
      </form>

      <div className="adm-panel">
        <h2>Музыкальный слой ({tracks.length})</h2>
        {tracks.length === 0 ? (
          <p className="adm-subtitle">Композиции ещё не загружены.</p>
        ) : (
          <div className="adm-list">
            {tracks.map((tr, idx) => (
              <div key={tr.id} className="adm-item">
                <div className="adm-item-body">
                  <div className="adm-item-title">
                    {tr.title}{' '}
                    {tr.duration_sec !== null && (
                      <span style={{ fontWeight: 400, color: 'var(--adm-muted)', fontSize: '0.85rem' }}>
                        ({formatDuration(tr.duration_sec)})
                      </span>
                    )}
                  </div>
                  <div className="adm-badges">
                    <span className={`adm-badge ${tr.is_published ? 'adm-badge--pub' : ''}`}>
                      {tr.is_published ? 'Опубликован' : 'Черновик'}
                    </span>
                    {tr.cycle_id && <span className="adm-badge">К циклу стихов</span>}
                    {tr.painting_id && <span className="adm-badge">К картине</span>}
                  </div>
                  <audio controls src={tr.audio_url} style={{ width: '100%', marginTop: 6, height: 34 }} />
                </div>
                <div className="adm-row">
                  <button
                    type="button"
                    className="adm-btn adm-btn--sm"
                    disabled={idx === 0}
                    onClick={() => void move(idx, -1)}
                  >
                    <ArrowUp size={14} />
                  </button>
                  <button
                    type="button"
                    className="adm-btn adm-btn--sm"
                    disabled={idx === tracks.length - 1}
                    onClick={() => void move(idx, 1)}
                  >
                    <ArrowDown size={14} />
                  </button>
                  <button
                    type="button"
                    className="adm-btn adm-btn--sm"
                    onClick={() => {
                      setEditingId(tr.id);
                      setTitle(tr.title);
                      setAudioPath(tr.audio_path);
                      setDurationSec(tr.duration_sec);
                      setCycleId(tr.cycle_id ? String(tr.cycle_id) : '');
                      setPaintingId(tr.painting_id ? String(tr.painting_id) : '');
                      setIsPublished(tr.is_published);
                    }}
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    type="button"
                    className="adm-btn adm-btn--sm adm-btn--danger"
                    onClick={async () => {
                      if (window.confirm(`Удалить композицию «${tr.title}»?`)) {
                        await adminApi.deleteTrack(tr.id);
                        if (editingId === tr.id) resetForm();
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
  );
}
