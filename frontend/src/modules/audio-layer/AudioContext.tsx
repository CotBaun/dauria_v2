import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { publicApi, PublicTrack } from '../../shared/api';

interface AudioContextValue {
  tracks: PublicTrack[];
  currentTrack: PublicTrack | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  togglePlay: () => void;
  playTrack: (track: PublicTrack) => void;
  playTrackById: (id: number) => void;
  nextTrack: () => void;
  prevTrack: () => void;
  seek: (seconds: number) => void;
}

const AudioCtx = createContext<AudioContextValue | null>(null);

export function AudioProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [tracks, setTracks] = useState<PublicTrack[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    let active = true;
    publicApi
      .getMusic()
      .then((list) => {
        if (!active) return;
        setTracks(list);
      })
      .catch(() => {
        // fail quietly if music endpoint is temporarily unavailable
      });
    return () => {
      active = false;
    };
  }, []);

  const currentTrack = tracks[currentIndex] || null;

  // Create single persistent Audio instance once; never autoplays
  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'metadata';
    audioRef.current = audio;

    const onTimeUpdate = () => setCurrentTime(audio.currentTime || 0);
    const onLoadedMeta = () => {
      if (Number.isFinite(audio.duration)) setDuration(audio.duration);
    };
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('loadedmetadata', onLoadedMeta);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);

    return () => {
      audio.pause();
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('loadedmetadata', onLoadedMeta);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
    };
  }, []);

  // Sync audio src when track changes (without auto-playing unless triggered explicitly)
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    if (audio.dataset.trackUrl !== currentTrack.audioUrl) {
      audio.dataset.trackUrl = currentTrack.audioUrl;
      audio.src = currentTrack.audioUrl;
      setCurrentTime(0);
      setDuration(currentTrack.durationSec ?? 0);
    }
  }, [currentTrack]);

  const nextTrack = useCallback(() => {
    if (tracks.length === 0) return;
    const nextIdx = (currentIndex + 1) % tracks.length;
    const nextItem = tracks[nextIdx];
    const audio = audioRef.current;
    setCurrentIndex(nextIdx);
    if (audio && nextItem) {
      audio.dataset.trackUrl = nextItem.audioUrl;
      audio.src = nextItem.audioUrl;
      void audio.play().catch(() => {});
    }
  }, [currentIndex, tracks]);

  const prevTrack = useCallback(() => {
    if (tracks.length === 0) return;
    const prevIdx = (currentIndex - 1 + tracks.length) % tracks.length;
    const prevItem = tracks[prevIdx];
    const audio = audioRef.current;
    setCurrentIndex(prevIdx);
    if (audio && prevItem) {
      audio.dataset.trackUrl = prevItem.audioUrl;
      audio.src = prevItem.audioUrl;
      void audio.play().catch(() => {});
    }
  }, [currentIndex, tracks]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onEnded = () => {
      if (tracks.length > 1) {
        nextTrack();
      } else {
        setIsPlaying(false);
        setCurrentTime(0);
      }
    };
    audio.addEventListener('ended', onEnded);
    return () => audio.removeEventListener('ended', onEnded);
  }, [tracks.length, nextTrack]);

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    if (audio.paused) {
      if (audio.dataset.trackUrl !== currentTrack.audioUrl) {
        audio.dataset.trackUrl = currentTrack.audioUrl;
        audio.src = currentTrack.audioUrl;
      }
      void audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  }, [currentTrack]);

  const playTrack = useCallback(
    (track: PublicTrack) => {
      const idx = tracks.findIndex((t) => t.id === track.id);
      const audio = audioRef.current;
      if (idx >= 0) {
        if (idx === currentIndex && audio && !audio.paused) {
          audio.pause();
          return;
        }
        setCurrentIndex(idx);
      }
      if (audio) {
        audio.dataset.trackUrl = track.audioUrl;
        audio.src = track.audioUrl;
        void audio.play().catch(() => {});
      }
    },
    [tracks, currentIndex]
  );

  const playTrackById = useCallback(
    (id: number) => {
      const found = tracks.find((t) => t.id === id);
      if (found) playTrack(found);
    },
    [tracks, playTrack]
  );

  const seek = useCallback((seconds: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = Math.max(0, seconds);
    setCurrentTime(audio.currentTime);
  }, []);

  return (
    <AudioCtx.Provider
      value={{
        tracks,
        currentTrack,
        isPlaying,
        currentTime,
        duration,
        togglePlay,
        playTrack,
        playTrackById,
        nextTrack,
        prevTrack,
        seek,
      }}
    >
      {children}
    </AudioCtx.Provider>
  );
}

export function useAudioLayer() {
  const ctx = useContext(AudioCtx);
  if (!ctx) {
    throw new Error('useAudioLayer must be used inside AudioProvider');
  }
  return ctx;
}
