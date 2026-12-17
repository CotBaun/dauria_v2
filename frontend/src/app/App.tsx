import { useCallback, useEffect, useState } from 'react';
import { AudioProvider } from '../modules/audio-layer/AudioContext';
import { AudioDock } from '../modules/audio-layer/AudioDock';
import { PaintingsPage } from '../modules/paintings/PaintingsPage';
import { PoemsPage } from '../modules/poems/PoemsPage';
import { HomePage } from './HomePage';
import { SiteFooter } from './SiteFooter';
import { SiteHeader } from './SiteHeader';

function normalizeRoute(pathname: string): string {
  if (pathname.startsWith('/paintings')) return '/paintings';
  if (pathname.startsWith('/poems')) return '/poems';
  return '/';
}

export function App() {
  const [fullPath, setFullPath] = useState(
    () => `${window.location.pathname}${window.location.search}`
  );
  const [siteTitle, setSiteTitle] = useState('Даурская');

  const currentRoute = normalizeRoute(fullPath.split('?')[0]);

  useEffect(() => {
    const onPopState = () => {
      setFullPath(`${window.location.pathname}${window.location.search}`);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((nextPath: string) => {
    const current = `${window.location.pathname}${window.location.search}`;
    if (current !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setFullPath(nextPath);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  return (
    <AudioProvider>
      <SiteHeader siteTitle={siteTitle} currentPath={currentRoute} onNavigate={navigate} />
      <main>
        {currentRoute === '/' && (
          <HomePage onNavigate={navigate} onTitleLoaded={setSiteTitle} />
        )}
        {currentRoute === '/paintings' && <PaintingsPage />}
        {currentRoute === '/poems' && <PoemsPage />}
      </main>
      <SiteFooter siteTitle={siteTitle} />
      <AudioDock />
    </AudioProvider>
  );
}
