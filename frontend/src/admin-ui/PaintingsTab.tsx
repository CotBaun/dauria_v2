import { FormEvent, useState } from 'react';
import { ArrowDown, ArrowUp, Pencil, Trash2 } from 'lucide-react';
import { adminApi, AdminPainting } from './adminApi';
import { FileDropzone } from './FileDropzone';

interface PaintingsTabProps {
  paintings: AdminPainting[];
  onRefresh: () => Promise<void>;
}

export function PaintingsTab({ paintings, onRefresh }: PaintingsTabProps) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [yearOrSeries, setYearOrSeries] = useState('');
  const [note, setNote] = useState('');
  const [imagePath, setImagePath] = useState('');
  const [orientation, setOrientation] = useState<'landscape' | 'portrait' | 'square'>('landscape');
  const [width, setWidth] = useState<number | null>(null);
  const [height, setHeight] = useState<number | null>(null);
  const [isFeatured, setIsFeatured] = useState(false);
  const [isPublished, setIsPublished] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  function resetForm() {
    setEditingId(null);
    setTitle('');
    setYearOrSeries('');
    setNote('');
    setImagePath('');
    setOrientation('landscape');
    setWidth(null);
    setHeight(null);
    setIsFeatured(false);
    setIsPublished(true);
    setError('');
  }

  function startEdit(p: AdminPainting) {
    setEditingId(p.id);
    setTitle(p.title);
    setYearOrSeries(p.year_or_series);
    setNote(p.note);
    setImagePath(p.image_path);
    setOrientation(p.orientation);
    setWidth(p.width);
    setHeight(p.height);
    setIsFeatured(p.is_featured);
    setIsPublished(p.is_published);
    setError('');
  }

  function detectImageDimensions(url: string) {
    const img = new Image();
    img.onload = () => {
      setWidth(img.naturalWidth);
      setHeight(img.naturalHeight);
      if (img.naturalWidth > img.naturalHeight * 1.1) {
        setOrientation('landscape');
      } else if (img.naturalHeight > img.naturalWidth * 1.1) {
        setOrientation('portrait');
      } else {
        setOrientation('square');
      }
    };
    img.src = url;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!imagePath) {
      setError('Сначала загрузите изображение картины.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const payload = {
        title: title.trim(),
        year_or_series: yearOrSeries.trim(),
        note,
        image_path: imagePath,
        orientation,
        width,
        height,
        is_featured: isFeatured,
        is_published: isPublished,
      };
      if (editingId !== null) {
        await adminApi.updatePainting(editingId, payload);
      } else {
        await adminApi.createPainting(payload);
      }
      resetForm();
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка сохранения картины.');
    } finally {
      setSaving(false);
    }
  }

  async function move(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= paintings.length) return;
    const ids = paintings.map((p) => p.id);
    const [item] = ids.splice(index, 1);
    ids.splice(target, 0, item);
    await adminApi.reorderPaintings(ids);
    await onRefresh();
  }

  async function handleDelete(p: AdminPainting) {
    if (!window.confirm(`Удалить картину «${p.title}»? Файл изображения также будет удалён.`)) {
      return;
    }
    await adminApi.deletePainting(p.id);
    if (editingId === p.id) resetForm();
    await onRefresh();
  }

  return (
    <div className="adm-grid-2">
      <form className="adm-panel" onSubmit={handleSubmit}>
        <h2>{editingId ? 'Редактирование картины' : 'Новая картина'}</h2>
        {error && <div className="adm-alert adm-alert--error">{error}</div>}

        <div className="adm-field">
          <label>Изображение</label>
          {imagePath && (
            <img
              src={`/media/${imagePath}`}
              alt="Предпросмотр"
              style={{
                width: '100%',
                maxHeight: 220,
                objectFit: 'contain',
                background: 'var(--adm-bg)',
                borderRadius: 6,
                marginBottom: 10,
                border: '1px solid var(--adm-border)',
              }}
            />
          )}
          <FileDropzone
            endpoint="/api/admin/upload/painting"
            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
            label={imagePath ? 'Заменить изображение' : 'Перетащите или выберите картину'}
            hint="JPG, PNG или WEBP до 15 МБ"
            onUploaded={(res, file) => {
              setImagePath(res.path);
              if (!title) {
                setTitle(file.name.replace(/\.[^.]+$/, ''));
              }
              detectImageDimensions(res.url);
            }}
            onError={setError}
          />
        </div>

        <div className="adm-field">
          <label htmlFor="p-title">Название</label>
          <input
            id="p-title"
            className="adm-input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
        </div>

        <div className="adm-field">
          <label htmlFor="p-series">Год / серия</label>
          <input
            id="p-series"
            className="adm-input"
            placeholder="Например: 2024 · Вечерняя вода"
            value={yearOrSeries}
            onChange={(e) => setYearOrSeries(e.target.value)}
          />
        </div>

        <div className="adm-field">
          <label htmlFor="p-orient">Ориентация</label>
          <select
            id="p-orient"
            className="adm-select"
            value={orientation}
            onChange={(e) =>
              setOrientation(e.target.value as 'landscape' | 'portrait' | 'square')
            }
          >
            <option value="landscape">Горизонтальная</option>
            <option value="portrait">Вертикальная</option>
            <option value="square">Квадратная</option>
          </select>
        </div>

        <div className="adm-field">
          <label htmlFor="p-note">Авторская заметка (для крупного просмотра)</label>
          <textarea
            id="p-note"
            className="adm-textarea"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>

        <label className="adm-check">
          <input
            type="checkbox"
            checked={isFeatured}
            onChange={(e) => setIsFeatured(e.target.checked)}
          />
          Показывать в «Диптихе настроения» на Главной
        </label>

        <label className="adm-check">
          <input
            type="checkbox"
            checked={isPublished}
            onChange={(e) => setIsPublished(e.target.checked)}
          />
          Опубликовано на сайте
        </label>

        <div className="adm-row" style={{ marginTop: 14 }}>
          <button type="submit" className="adm-btn adm-btn--primary" disabled={saving}>
            {saving ? 'Сохранение…' : editingId ? 'Сохранить изменения' : 'Добавить картину'}
          </button>
          {editingId && (
            <button type="button" className="adm-btn" onClick={resetForm}>
              Отмена
            </button>
          )}
        </div>
      </form>

      <div className="adm-panel">
        <h2>Картины ({paintings.length})</h2>
        {paintings.length === 0 ? (
          <p className="adm-subtitle">Пока нет загруженных картин.</p>
        ) : (
          <div className="adm-list">
            {paintings.map((p, idx) => (
              <div key={p.id} className="adm-item">
                <img src={p.image_url} alt={p.title} className="adm-thumb" />
                <div className="adm-item-body">
                  <div className="adm-item-title">{p.title}</div>
                  {p.year_or_series && (
                    <div style={{ fontSize: '0.84rem', color: 'var(--adm-muted)' }}>
                      {p.year_or_series}
                    </div>
                  )}
                  <div className="adm-badges">
                    <span className={`adm-badge ${p.is_published ? 'adm-badge--pub' : ''}`}>
                      {p.is_published ? 'Опубликовано' : 'Черновик'}
                    </span>
                    {p.is_featured && (
                      <span className="adm-badge adm-badge--feat">На главной</span>
                    )}
                  </div>
                </div>
                <div className="adm-row">
                  <button
                    type="button"
                    className="adm-btn adm-btn--sm"
                    disabled={idx === 0}
                    onClick={() => void move(idx, -1)}
                    title="Выше"
                  >
                    <ArrowUp size={14} />
                  </button>
                  <button
                    type="button"
                    className="adm-btn adm-btn--sm"
                    disabled={idx === paintings.length - 1}
                    onClick={() => void move(idx, 1)}
                    title="Ниже"
                  >
                    <ArrowDown size={14} />
                  </button>
                  <button
                    type="button"
                    className="adm-btn adm-btn--sm"
                    onClick={() => startEdit(p)}
                    title="Редактировать"
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    type="button"
                    className="adm-btn adm-btn--sm adm-btn--danger"
                    onClick={() => void handleDelete(p)}
                    title="Удалить"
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
