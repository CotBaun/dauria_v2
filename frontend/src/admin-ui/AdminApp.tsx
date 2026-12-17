import { useCallback, useEffect, useState } from 'react';
import { LogOut, ExternalLink } from 'lucide-react';
import {
  adminApi,
  AdminCycle,
  AdminPainting,
  AdminPoem,
  AdminSettings,
  AdminTrack,
} from './adminApi';
import { HomeSettingsTab } from './HomeSettingsTab';
import { LoginView } from './LoginView';
import { MusicTab } from './MusicTab';
import { PaintingsTab } from './PaintingsTab';
import { PoemsTab } from './PoemsTab';

type TabKey = 'home' | 'paintings' | 'poems' | 'music';

export function AdminApp() {
  const [authChecked, setAuthChecked] = useState(false);
  const [username, setUsername] = useState<string | null>(null);
  const [tab, setTab] = useState<TabKey>('home');

  const [settings, setSettings] = useState<AdminSettings>({
    site_title: 'Даурская',
    cover_image_path: '',
    cover_alt: '',
    cover_subtitle: '',
  });
  const [paintings, setPaintings] = useState<AdminPainting[]>([]);
  const [cycles, setCycles] = useState<AdminCycle[]>([]);
  const [poems, setPoems] = useState<AdminPoem[]>([]);
  const [tracks, setTracks] = useState<AdminTrack[]>([]);
  const [loadError, setLoadError] = useState('');

  const loadAllData = useCallback(async () => {
    setLoadError('');
    try {
      const [s, pt, cy, pm, tr] = await Promise.all([
        adminApi.getSettings(),
        adminApi.getPaintings(),
        adminApi.getCycles(),
        adminApi.getPoems(),
        adminApi.getTracks(),
      ]);
      setSettings(s);
      setPaintings(pt);
      setCycles(cy);
      setPoems(pm);
      setTracks(tr);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Ошибка загрузки данных.');
    }
  }, []);

  useEffect(() => {
    adminApi
      .checkSession()
      .then((res) => {
        setUsername(res.username);
        return loadAllData();
      })
      .catch(() => {
        setUsername(null);
      })
      .finally(() => {
        setAuthChecked(true);
      });
  }, [loadAllData]);

  if (!authChecked) {
    return (
      <div className="adm-login-wrap">
        <div style={{ color: 'var(--adm-muted)' }}>Проверка сессии…</div>
      </div>
    );
  }

  if (!username) {
    return (
      <LoginView
        onSuccess={(user) => {
          setUsername(user);
          void loadAllData();
        }}
      />
    );
  }

  return (
    <div className="adm-shell">
      <header className="adm-topbar">
        <div className="adm-brand">
          <strong>{settings.site_title || 'Портал'} · Мастерская</strong>
          <span>вход: {username}</span>
        </div>

        <div className="adm-row">
          <a href="/" target="_blank" rel="noreferrer" className="adm-btn adm-btn--sm">
            <ExternalLink size={14} /> Открыть сайт
          </a>
          <button
            type="button"
            className="adm-btn adm-btn--sm"
            onClick={async () => {
              await adminApi.logout();
              setUsername(null);
            }}
          >
            <LogOut size={14} /> Выйти
          </button>
        </div>
      </header>

      <nav className="adm-tabs" aria-label="Разделы управления">
        <button
          type="button"
          className={`adm-tab ${tab === 'home' ? 'adm-tab--active' : ''}`}
          onClick={() => setTab('home')}
        >
          Обложка и Главная
        </button>
        <button
          type="button"
          className={`adm-tab ${tab === 'paintings' ? 'adm-tab--active' : ''}`}
          onClick={() => setTab('paintings')}
        >
          Картины ({paintings.length})
        </button>
        <button
          type="button"
          className={`adm-tab ${tab === 'poems' ? 'adm-tab--active' : ''}`}
          onClick={() => setTab('poems')}
        >
          Стихи и циклы ({poems.length})
        </button>
        <button
          type="button"
          className={`adm-tab ${tab === 'music' ? 'adm-tab--active' : ''}`}
          onClick={() => setTab('music')}
        >
          Музыка ({tracks.length})
        </button>
      </nav>

      <main className="adm-main">
        {loadError && <div className="adm-alert adm-alert--error">{loadError}</div>}

        {tab === 'home' && (
          <HomeSettingsTab
            settings={settings}
            paintings={paintings}
            poems={poems}
            onRefresh={loadAllData}
          />
        )}
        {tab === 'paintings' && (
          <PaintingsTab paintings={paintings} onRefresh={loadAllData} />
        )}
        {tab === 'poems' && (
          <PoemsTab cycles={cycles} poems={poems} onRefresh={loadAllData} />
        )}
        {tab === 'music' && (
          <MusicTab
            tracks={tracks}
            cycles={cycles}
            paintings={paintings}
            onRefresh={loadAllData}
          />
        )}
      </main>
    </div>
  );
}
