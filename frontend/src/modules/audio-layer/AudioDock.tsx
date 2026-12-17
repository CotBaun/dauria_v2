import { useState } from 'react';
import { ChevronDown, ChevronUp, Music, Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { useAudioLayer } from './AudioContext';
import './audio-layer.css';

function fmtTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function AudioDock() {
  const {
    tracks,
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    togglePlay,
    playTrack,
    nextTrack,
    prevTrack,
    seek,
  } = useAudioLayer();

  const [expanded, setExpanded] = useState(false);

  if (tracks.length === 0 || !currentTrack) {
    return null;
  }

  return (
    <aside className="audio-dock" aria-label="Музыкальное сопровождение">
      {!expanded ? (
        <div className="audio-pill">
          <button
            type="button"
            className="audio-icon-btn"
            onClick={togglePlay}
            aria-label={isPlaying ? 'Приостановить музыку' : 'Включить музыку'}
            title={isPlaying ? 'Пауза' : 'Слушать'}
          >
            {isPlaying ? <Pause size={14} /> : <Play size={14} style={{ marginLeft: 1 }} />}
          </button>

          <button
            type="button"
            className="audio-pill__title"
            onClick={() => setExpanded(true)}
            title="Открыть мини-плеер"
          >
            {isPlaying ? currentTrack.title : `Звук · ${currentTrack.title}`}
          </button>

          <button
            type="button"
            className="audio-icon-btn audio-icon-btn--ghost"
            onClick={() => setExpanded(true)}
            aria-label="Развернуть плеер"
          >
            <ChevronUp size={15} />
          </button>
        </div>
      ) : (
        <div className="audio-card">
          <div className="audio-card__head">
            <span className="audio-card__label">
              <Music size={12} style={{ verticalAlign: '-1px', marginRight: 5 }} />
              Звуковой слой
            </span>
            <button
              type="button"
              className="audio-icon-btn audio-icon-btn--ghost"
              onClick={() => setExpanded(false)}
              aria-label="Свернуть плеер"
            >
              <ChevronDown size={15} />
            </button>
          </div>

          <div className="audio-card__title" title={currentTrack.title}>
            {currentTrack.title}
          </div>

          <div className="audio-card__controls">
            {tracks.length > 1 && (
              <button
                type="button"
                className="audio-icon-btn audio-icon-btn--ghost"
                onClick={prevTrack}
                aria-label="Предыдущий трек"
              >
                <SkipBack size={14} />
              </button>
            )}

            <button
              type="button"
              className="audio-icon-btn"
              onClick={togglePlay}
              aria-label={isPlaying ? 'Пауза' : 'Играть'}
            >
              {isPlaying ? <Pause size={14} /> : <Play size={14} style={{ marginLeft: 1 }} />}
            </button>

            {tracks.length > 1 && (
              <button
                type="button"
                className="audio-icon-btn audio-icon-btn--ghost"
                onClick={nextTrack}
                aria-label="Следующий трек"
              >
                <SkipForward size={14} />
              </button>
            )}

            <span className="audio-card__time">
              {fmtTime(currentTime)} / {fmtTime(duration || currentTrack.durationSec || 0)}
            </span>
          </div>

          <input
            type="range"
            className="audio-seek"
            min={0}
            max={Math.max(1, duration || currentTrack.durationSec || 1)}
            value={Math.min(currentTime, duration || currentTrack.durationSec || 1)}
            onChange={(e) => seek(Number(e.target.value))}
            aria-label="Позиция воспроизведения"
          />

          {tracks.length > 1 && (
            <div className="audio-tracklist">
              {tracks.map((tr) => (
                <button
                  key={tr.id}
                  type="button"
                  className={`audio-tracklist__item ${
                    tr.id === currentTrack.id ? 'audio-tracklist__item--active' : ''
                  }`}
                  onClick={() => playTrack(tr)}
                >
                  {tr.title}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
