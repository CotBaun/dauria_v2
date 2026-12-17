import { useEffect, useState } from 'react';
import { CoverPrologue } from '../modules/cover/CoverPrologue';
import { HomeDiptych } from '../modules/home-preview/HomeDiptych';
import { publicApi, PublicHomeData } from '../shared/api';

interface HomePageProps {
  onNavigate: (path: string) => void;
  onTitleLoaded?: (title: string) => void;
}

export function HomePage({ onNavigate, onTitleLoaded }: HomePageProps) {
  const [data, setData] = useState<PublicHomeData | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    publicApi
      .getHome()
      .then((res) => {
        if (!active) return;
        setData(res);
        if (res.settings.siteTitle && onTitleLoaded) {
          onTitleLoaded(res.settings.siteTitle);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Не удалось загрузить главную страницу.');
      });
    return () => {
      active = false;
    };
  }, [onTitleLoaded]);

  function scrollToDiptych() {
    const el = document.getElementById('mood-diptych');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  }

  if (error) {
    return (
      <div className="container" style={{ paddingTop: 120, paddingBottom: 80 }}>
        <p style={{ color: 'var(--ink-secondary)' }}>{error}</p>
      </div>
    );
  }

  return (
    <div className="page-enter">
      <CoverPrologue
        siteTitle={data?.settings.siteTitle || 'Даурская'}
        subtitle={data?.settings.coverSubtitle || 'Стихи и акварели'}
        coverImageUrl={data?.settings.coverImageUrl || null}
        coverAlt={data?.settings.coverAlt || 'Обложка'}
        prologuePoem={data?.prologuePoem || null}
        onScrollToDiptych={scrollToDiptych}
      />

      <HomeDiptych
        featuredPaintings={data?.featuredPaintings || []}
        featuredPoem={data?.featuredPoem || null}
        onNavigate={onNavigate}
      />
    </div>
  );
}
