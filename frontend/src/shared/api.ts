export interface PublicTrack {
  id: number;
  title: string;
  durationSec: number | null;
  audioUrl: string;
  cycleId: number | null;
  paintingId: number | null;
}

export interface PublicPoem {
  id: number;
  cycleId?: number | null;
  title: string;
  body: string;
  writtenYear: string;
  isCoverPrologue?: boolean;
}

export interface PublicPainting {
  id: number;
  title: string;
  yearOrSeries: string;
  note: string;
  imageUrl: string;
  orientation: 'landscape' | 'portrait' | 'square';
  width: number | null;
  height: number | null;
  linkedTrack?: PublicTrack | null;
}

export interface PublicHomeData {
  settings: {
    siteTitle: string;
    coverImageUrl: string | null;
    coverAlt: string;
    coverSubtitle: string;
  };
  prologuePoem: PublicPoem | null;
  featuredPaintings: PublicPainting[];
  featuredPoem: PublicPoem | null;
  counts: {
    paintings: number;
    poems: number;
    tracks: number;
  };
}

export interface PublicCycle {
  id: number;
  title: string;
  description: string;
  linkedTrack: PublicTrack | null;
  poems: PublicPoem[];
}

export interface PublicPoemsData {
  cycles: PublicCycle[];
  uncategorized: PublicPoem[];
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Ошибка загрузки данных (${res.status})`);
  }
  return (await res.json()) as T;
}

export const publicApi = {
  getHome: () => fetchJson<PublicHomeData>('/api/public/home'),
  getPaintings: () => fetchJson<PublicPainting[]>('/api/public/paintings'),
  getPoems: () => fetchJson<PublicPoemsData>('/api/public/poems'),
  getMusic: () => fetchJson<PublicTrack[]>('/api/public/music'),
};
