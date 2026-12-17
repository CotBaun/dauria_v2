import { useEffect, useState } from 'react';
import './header.css';

interface SiteHeaderProps {
  siteTitle: string;
  currentPath: string;
  onNavigate: (path: string) => void;
}

export function SiteHeader({ siteTitle, currentPath, onNavigate }: SiteHeaderProps) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 40);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const isHomeTop = currentPath === '/' && !scrolled;

  const links = [
    { path: '/', label: 'Главная' },
    { path: '/paintings', label: 'Картины' },
    { path: '/poems', label: 'Стихи' },
  ];

  return (
    <header className={`site-header ${isHomeTop ? 'site-header--over-cover' : 'site-header--solid'}`}>
      <div className="container site-header__inner">
        <a
          href="/"
          className="site-header__brand"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/');
          }}
        >
          {siteTitle || 'Даурская'}
        </a>

        <nav className="site-header__nav" aria-label="Основная навигация">
          {links.map((item) => (
            <a
              key={item.path}
              href={item.path}
              className={`site-header__link ${
                currentPath === item.path ? 'site-header__link--active' : ''
              }`}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(item.path);
              }}
            >
              {item.label}
            </a>
          ))}
        </nav>
      </div>
    </header>
  );
}
