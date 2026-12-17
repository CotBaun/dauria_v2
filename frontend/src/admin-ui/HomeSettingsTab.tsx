import { useState, FormEvent } from 'react';
import {
  adminApi,
  AdminPainting,
  AdminPoem,
  AdminSettings,
} from './adminApi';
import { FileDropzone } from './FileDropzone';

interface HomeSettingsTabProps {
  settings: AdminSettings;
  paintings: AdminPainting[];
  poems: AdminPoem[];
  onRefresh: () => Promise<void>;
}

export function HomeSettingsTab({
  settings,
  paintings,
  poems,
  onRefresh,
}: HomeSettingsTabProps) {
  const [siteTitle, setSiteTitle] = useState(settings.site_title || '');
  const [coverSubtitle, setCoverSubtitle] = useState(settings.cover_subtitle || '');
  const [coverAlt, setCoverAlt] = useState(settings.cover_alt || '');
  const [coverPath, setCoverPath] = useState(settings.cover_image_path || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [savedMsg, setSavedMsg] = useState('');

  const prologuePoem = poems.find((p) => p.is_cover_prologue) || null;
  const featuredPaintings = paintings.filter((p) => p.is_featured);
  const featuredPoem = poems.find((p) => p.is_featured && !p.is_cover_prologue) ||
    poems.find((p) => p.is_featured) ||
    null;

  async function saveSettings(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSavedMsg('');
    try {
      await adminApi.updateSettings({
        site_title: siteTitle,
        cover_subtitle: coverSubtitle,
        cover_alt: coverAlt,
        cover_image_path: coverPath,
      });
      await onRefresh();
      setSavedMsg('Настройки обложки сохранены.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось сохранить настройки.');
    } finally {
      setSaving(false);
    }
  }

  async function selectPrologue(poemIdStr: string) {
    setError('');
    try {
      if (!poemIdStr) {
        if (prologuePoem) {
          await adminApi.updatePoem(prologuePoem.id, { is_cover_prologue: false });
        }
      } else {
        await adminApi.updatePoem(Number(poemIdStr), { is_cover_prologue: true });
      }
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка обновления стиха-приглашения.');
    }
  }

  async function togglePaintingFeatured(painting: AdminPainting) {
    setError('');
    try {
      await adminApi.updatePainting(painting.id, { is_featured: !painting.is_featured });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка обновления избранной картины.');
    }
  }

  async function selectFeaturedPoem(poemIdStr: string) {
    setError('');
    try {
      for (const p of poems) {
        if (p.is_featured && p.id !== Number(poemIdStr)) {
          await adminApi.updatePoem(p.id, { is_featured: false });
        }
      }
      if (poemIdStr) {
        await adminApi.updatePoem(Number(poemIdStr), { is_featured: true });
      }
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка выбора стиха для главной.');
    }
  }

  return (
    <div className="adm-grid-2">
      <form className="adm-panel" onSubmit={saveSettings}>
        <h2>Обложка-пролог</h2>
        {error && <div className="adm-alert adm-alert--error">{error}</div>}
        {savedMsg && <div className="adm-alert adm-alert--ok">{savedMsg}</div>}

        <div className="adm-field">
          <label>Визуал обложки</label>
          {coverPath ? (
            <div style={{ marginBottom: 10 }}>
              <img
                src={`/media/${coverPath}`}
                alt={coverAlt || 'Обложка'}
                style={{
                  width: '100%',
                  maxHeight: 210,
                  objectFit: 'cover',
                  borderRadius: 8,
                  border: '1px solid var(--adm-border)',
                }}
              />
              <div style={{ marginTop: 8 }}>
                <button
                  type="button"
                  className="adm-btn adm-btn--sm adm-btn--danger"
                  onClick={() => setCoverPath('')}
                >
                  Убрать изображение (использовать базовый пейзаж)
                </button>
              </div>
            </div>
          ) : (
            <div className="adm-alert" style={{ background: 'var(--adm-bg)' }}>
              Сейчас используется встроенный акварельный горизонт. Вы можете загрузить своё
              изображение ниже.
            </div>
          )}

          <FileDropzone
            endpoint="/api/admin/upload/cover"
            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
            label="Загрузить визуал обложки"
            hint="JPG, PNG или WEBP до 15 МБ"
            onUploaded={(res) => {
              setCoverPath(res.path);
              setSavedMsg('Изображение загружено. Нажмите «Сохранить обложку».');
            }}
            onError={setError}
          />
        </div>

        <div className="adm-field">
          <label htmlFor="site-title">Название портала</label>
          <input
            id="site-title"
            className="adm-input"
            value={siteTitle}
            onChange={(e) => setSiteTitle(e.target.value)}
          />
        </div>

        <div className="adm-field">
          <label htmlFor="cover-subtitle">Тихий подзаголовок</label>
          <input
            id="cover-subtitle"
            className="adm-input"
            value={coverSubtitle}
            onChange={(e) => setCoverSubtitle(e.target.value)}
          />
        </div>

        <div className="adm-field">
          <label htmlFor="cover-alt">Описание обложки (alt)</label>
          <input
            id="cover-alt"
            className="adm-input"
            value={coverAlt}
            onChange={(e) => setCoverAlt(e.target.value)}
          />
        </div>

        <button type="submit" className="adm-btn adm-btn--primary" disabled={saving}>
          {saving ? 'Сохранение…' : 'Сохранить обложку'}
        </button>
      </form>

      <div className="adm-list">
        <div className="adm-panel">
          <h2>Стих-приглашение на обложке</h2>
          <p className="adm-subtitle" style={{ marginBottom: 12 }}>
            Один короткий стих (4–8 строк), который звучит поверх спокойной зоны обложки.
          </p>
          <div className="adm-field">
            <select
              className="adm-select"
              value={prologuePoem ? String(prologuePoem.id) : ''}
              onChange={(e) => void selectPrologue(e.target.value)}
            >
              <option value="">— Не выбран —</option>
              {poems.map((p) => (
                <option key={p.id} value={String(p.id)}>
                  {p.title ? p.title : p.body.split('\n')[0].slice(0, 48)}
                  {!p.is_published ? ' (черновик)' : ''}
                </option>
              ))}
            </select>
          </div>
          {prologuePoem && (
            <div className="adm-poem-preview">{prologuePoem.body}</div>
          )}
        </div>

        <div className="adm-panel">
          <h2>«Диптих настроения» на Главной</h2>
          <p className="adm-subtitle" style={{ marginBottom: 12 }}>
            На главной странице показываются до 2 избранных картин и 1 цельное стихотворение.
          </p>

          <div className="adm-field">
            <label>Избранное стихотворение для главной</label>
            <select
              className="adm-select"
              value={featuredPoem ? String(featuredPoem.id) : ''}
              onChange={(e) => void selectFeaturedPoem(e.target.value)}
            >
              <option value="">— Не выбрано —</option>
              {poems
                .filter((p) => !p.is_cover_prologue)
                .map((p) => (
                  <option key={p.id} value={String(p.id)}>
                    {p.title ? p.title : p.body.split('\n')[0].slice(0, 48)}
                    {!p.is_published ? ' (черновик)' : ''}
                  </option>
                ))}
            </select>
          </div>

          <div className="adm-field" style={{ marginBottom: 0 }}>
            <label>Избранные картины ({featuredPaintings.length} / 2)</label>
            {paintings.length === 0 ? (
              <div style={{ color: 'var(--adm-muted)', fontSize: '0.9rem' }}>
                Сначала добавьте картины во вкладке «Картины».
              </div>
            ) : (
              <div className="adm-list" style={{ marginTop: 8 }}>
                {paintings.map((pt) => (
                  <label
                    key={pt.id}
                    className="adm-check"
                    style={{
                      padding: '8px 10px',
                      border: '1px solid var(--adm-border)',
                      borderRadius: 6,
                      marginBottom: 0,
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={pt.is_featured}
                      onChange={() => void togglePaintingFeatured(pt)}
                    />
                    <img
                      src={pt.image_url}
                      alt={pt.title}
                      style={{ width: 44, height: 34, objectFit: 'cover', borderRadius: 4 }}
                    />
                    <span style={{ flex: 1 }}>
                      {pt.title}
                      {!pt.is_published && (
                        <span style={{ color: 'var(--adm-muted)', marginLeft: 6 }}>(черновик)</span>
                      )}
                    </span>
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
