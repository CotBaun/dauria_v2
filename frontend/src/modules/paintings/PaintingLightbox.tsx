import { useCallback, useEffect, useRef, useState, PointerEvent, WheelEvent } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Music, Pause, X, ZoomIn, ZoomOut } from 'lucide-react';
import { PublicPainting } from '../../shared/api';
import { useAudioLayer } from '../audio-layer/AudioContext';

interface PaintingLightboxProps {
  paintings: PublicPainting[];
  activeIndex: number;
  onClose: () => void;
  onChangeIndex: (index: number) => void;
}

const MIN_SCALE = 1;
const MAX_SCALE = 3.5;

function clampScale(val: number): number {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, Number(val.toFixed(2))));
}

export function PaintingLightbox({
  paintings,
  activeIndex,
  onClose,
  onChangeIndex,
}: PaintingLightboxProps) {
  const { currentTrack, isPlaying, playTrack } = useAudioLayer();
  const painting = paintings[activeIndex];

  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);

  const wasDraggedRef = useRef(false);
  const dragStartRef = useRef<{
    pointerX: number;
    pointerY: number;
    originX: number;
    originY: number;
  } | null>(null);

  const resetZoom = useCallback(() => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
  }, []);

  const zoomBy = useCallback((delta: number) => {
    setScale((prev) => {
      const next = clampScale(prev + delta);
      if (next <= 1) {
        setOffset({ x: 0, y: 0 });
      }
      return next;
    });
  }, []);

  // Reset zoom/pan when switching works
  useEffect(() => {
    resetZoom();
  }, [activeIndex, resetZoom]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' && paintings.length > 1) {
        onChangeIndex((activeIndex + 1) % paintings.length);
      }
      if (e.key === 'ArrowLeft' && paintings.length > 1) {
        onChangeIndex((activeIndex - 1 + paintings.length) % paintings.length);
      }
      if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        zoomBy(0.4);
      }
      if (e.key === '-') {
        e.preventDefault();
        zoomBy(-0.4);
      }
      if (e.key === '0') {
        e.preventDefault();
        resetZoom();
      }
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [activeIndex, paintings.length, onClose, onChangeIndex, zoomBy, resetZoom]);

  if (!painting) return null;

  const linkedTrack = painting.linkedTrack || null;
  const isLinkedPlaying =
    Boolean(linkedTrack) && currentTrack?.id === linkedTrack?.id && isPlaying;

  function handleWheel(e: WheelEvent<HTMLDivElement>) {
    e.preventDefault();
    const step = e.deltaY < 0 ? 0.25 : -0.25;
    zoomBy(step);
  }

  function handlePointerDown(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    wasDraggedRef.current = false;
    if (scale <= 1) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    dragStartRef.current = {
      pointerX: e.clientX,
      pointerY: e.clientY,
      originX: offset.x,
      originY: offset.y,
    };
  }

  function handlePointerMove(e: PointerEvent<HTMLDivElement>) {
    if (!dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.pointerX;
    const dy = e.clientY - dragStartRef.current.pointerY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      wasDraggedRef.current = true;
    }
    setOffset({
      x: dragStartRef.current.originX + dx,
      y: dragStartRef.current.originY + dy,
    });
  }

  function handlePointerUp(e: PointerEvent<HTMLDivElement>) {
    if (dragStartRef.current) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore if not captured
      }
      dragStartRef.current = null;
      setDragging(false);
    }
  }

  function toggleZoomClick() {
    if (scale > 1) {
      resetZoom();
    } else {
      setScale(2);
      setOffset({ x: 0, y: 0 });
    }
  }

  const cursorStyle =
    scale > 1 ? (dragging ? 'grabbing' : 'grab') : 'zoom-in';

  return createPortal(
    <div
      className="lightbox"
      role="dialog"
      aria-modal="true"
      aria-label={painting.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="lightbox__top">
        <span className="lightbox__counter">
          {activeIndex + 1} / {paintings.length}
        </span>

        <div className="lightbox__actions">
          <div className="lightbox__zoom-group" aria-label="Масштаб просмотра">
            <button
              type="button"
              className="lightbox__btn lightbox__btn--circle"
              style={{ width: 32, height: 32, border: 'none', background: 'transparent' }}
              onClick={() => zoomBy(-0.4)}
              disabled={scale <= MIN_SCALE}
              aria-label="Уменьшить масштаб"
              title="Уменьшить (-)"
            >
              <ZoomOut size={15} />
            </button>
            <button
              type="button"
              className="lightbox__zoom-label"
              onClick={resetZoom}
              title="Сбросить масштаб (0)"
            >
              {Math.round(scale * 100)}%
            </button>
            <button
              type="button"
              className="lightbox__btn lightbox__btn--circle"
              style={{ width: 32, height: 32, border: 'none', background: 'transparent' }}
              onClick={() => zoomBy(0.4)}
              disabled={scale >= MAX_SCALE}
              aria-label="Увеличить масштаб"
              title="Увеличить (+)"
            >
              <ZoomIn size={15} />
            </button>
          </div>

          <button
            type="button"
            className="lightbox__btn lightbox__btn--circle"
            onClick={onClose}
            aria-label="Закрыть просмотр"
            title="Закрыть (Esc)"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {paintings.length > 1 && (
        <>
          <button
            type="button"
            className="lightbox__btn lightbox__btn--circle lightbox__arrow lightbox__arrow--prev"
            onClick={() => onChangeIndex((activeIndex - 1 + paintings.length) % paintings.length)}
            aria-label="Предыдущая картина"
          >
            <ChevronLeft size={20} />
          </button>
          <button
            type="button"
            className="lightbox__btn lightbox__btn--circle lightbox__arrow lightbox__arrow--next"
            onClick={() => onChangeIndex((activeIndex + 1) % paintings.length)}
            aria-label="Следующая картина"
          >
            <ChevronRight size={20} />
          </button>
        </>
      )}

      <div className="lightbox__stage">
        <div
          className="lightbox__img-wrap"
          style={{ cursor: cursorStyle }}
          onWheel={handleWheel}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onClick={(e) => {
            if (wasDraggedRef.current) {
              wasDraggedRef.current = false;
              return;
            }
            if (e.target === e.currentTarget && scale <= 1) {
              onClose();
            } else if (e.target !== e.currentTarget) {
              toggleZoomClick();
            }
          }}
        >
          <img
            src={painting.imageUrl}
            alt={painting.title}
            className="lightbox__img"
            style={{
              transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${scale})`,
              transition: dragging ? 'none' : 'transform 160ms ease-out',
            }}
          />
        </div>
      </div>

      <div className="lightbox__bottom">
        <div>
          <h2 className="lightbox__title">{painting.title}</h2>
          {painting.yearOrSeries && <p className="lightbox__series">{painting.yearOrSeries}</p>}
          {painting.note && <p className="lightbox__note">{painting.note}</p>}
        </div>

        {linkedTrack && (
          <button
            type="button"
            className="lightbox__btn"
            onClick={() => playTrack(linkedTrack)}
          >
            {isLinkedPlaying ? <Pause size={15} /> : <Music size={15} />}
            <span>
              {isLinkedPlaying ? `Пауза · ${linkedTrack.title}` : `Звук · ${linkedTrack.title}`}
            </span>
          </button>
        )}
      </div>
    </div>,
    document.body
  );
}
