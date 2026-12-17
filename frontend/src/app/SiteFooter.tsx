import './header.css';

export function SiteFooter({ siteTitle }: { siteTitle: string }) {
  return (
    <footer className="site-footer">
      <div className="container site-footer__inner">
        <span>{siteTitle || 'Даурская'} · стихи и живопись</span>
        <span>art.daurskaya-art.ru</span>
      </div>
    </footer>
  );
}
