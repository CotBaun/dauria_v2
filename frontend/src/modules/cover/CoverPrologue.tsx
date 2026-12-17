import { useEffect, useState } from 'react';
import { ArrowDown } from 'lucide-react';
import { PublicPoem } from '../../shared/api';
import './cover.css';

interface CoverPrologueProps {
  siteTitle: string;
  subtitle: string;
  coverImageUrl: string | null;
  coverAlt: string;
  prologuePoem: PublicPoem | null;
  onScrollToDiptych: () => void;
}

function DefaultWatercolorHorizon() {
  return (
    <svg
      className="cover__media"
      viewBox="0 0 1600 1000"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="skyWash" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#93aec2" />
          <stop offset="34%" stopColor="#cfd4d6" />
          <stop offset="56%" stopColor="#ecc8a5" />
          <stop offset="68%" stopColor="#e6b88e" />
        </linearGradient>
        <linearGradient id="farRidge" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#9a8ca8" stopOpacity="0.88" />
          <stop offset="100%" stopColor="#776486" stopOpacity="0.95" />
        </linearGradient>
        <linearGradient id="midRidge" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#655373" stopOpacity="0.92" />
          <stop offset="100%" stopColor="#4c4b63" stopOpacity="0.98" />
        </linearGradient>
        <linearGradient id="steppeWash" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#9c7c48" />
          <stop offset="45%" stopColor="#b98643" />
          <stop offset="100%" stopColor="#986936" />
        </linearGradient>
      </defs>
      <rect width="1600" height="1000" fill="url(#skyWash)" />
      <ellipse cx="340" cy="170" rx="340" ry="70" fill="#f5ede3" opacity="0.45" />
      <ellipse cx="1220" cy="230" rx="400" ry="85" fill="#f3dcc2" opacity="0.38" />
      <path
        d="M0 535 Q240 485 480 520 T980 495 T1420 515 L1600 500 L1600 720 L0 720 Z"
        fill="url(#farRidge)"
      />
      <path
        d="M0 595 Q290 555 590 588 T1160 562 T1600 582 L1600 780 L0 780 Z"
        fill="url(#midRidge)"
      />
      <path
        d="M0 675 Q410 645 830 668 T1600 662 L1600 1000 L0 1000 Z"
        fill="url(#steppeWash)"
      />
    </svg>
  );
}

export function CoverPrologue({
  siteTitle,
  subtitle,
  coverImageUrl,
  coverAlt,
  prologuePoem,
  onScrollToDiptych,
}: CoverPrologueProps) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(id);
  }, []);

  return (
    <section className={`cover ${ready ? 'cover--ready' : ''}`} aria-label="Обложка">
      {coverImageUrl ? (
        <img
          src={coverImageUrl}
          alt={coverAlt || siteTitle}
          className="cover__media"
        />
      ) : (
        <DefaultWatercolorHorizon />
      )}

      <div className="cover__paper-veil" aria-hidden="true" />

      <div className="container cover__content">
        <div className="cover__inner">
          {subtitle && <p className="cover__kicker">{subtitle}</p>}
          <h1 className="cover__title">{siteTitle || 'Даурская'}</h1>

          {prologuePoem && (
            <div className="cover__prologue">
              {prologuePoem.title && (
                <h2 className="cover__prologue-title">{prologuePoem.title}</h2>
              )}
              <blockquote className="cover__prologue-body">{prologuePoem.body}</blockquote>
            </div>
          )}

          <button
            type="button"
            className="cover__scroll-cue"
            onClick={onScrollToDiptych}
          >
            <span>Войти</span>
            <ArrowDown size={15} />
          </button>
        </div>
      </div>
    </section>
  );
}
