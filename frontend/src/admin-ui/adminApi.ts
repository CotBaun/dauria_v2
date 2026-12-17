export interface AdminSettings {
  site_title: string;
  cover_image_path: string;
  cover_alt: string;
  cover_subtitle: string;
}

export interface AdminPainting {
  id: number;
  title: string;
  year_or_series: string;
  note: string;
  image_path: string;
  image_url: string;
  orientation: 'landscape' | 'portrait' | 'square';
  width: number | null;
  height: number | null;
  sort_order: number;
  is_featured: boolean;
  is_published: boolean;
}

export interface AdminCycle {
  id: number;
  title: string;
  description: string;
  sort_order: number;
  is_published: boolean;
}

export interface AdminPoem {
  id: number;
  cycle_id: number | null;
  title: string;
  body: string;
  written_year: string;
  sort_order: number;
  is_cover_prologue: boolean;
  is_featured: boolean;
  is_published: boolean;
}

export interface AdminTrack {
  id: number;
  title: string;
  duration_sec: number | null;
  audio_path: string;
  audio_url: string;
  cycle_id: number | null;
  painting_id: number | null;
  sort_order: number;
  is_published: boolean;
}

export interface UploadResult {
  path: string;
  url: string;
  mime: string;
  size: number;
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    ...init,
    headers: {
      ...(init?.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...(init?.headers || {}),
    },
  });

  if (!res.ok) {
    let message = `Ошибка запроса (${res.status})`;
    try {
      const data = (await res.json()) as { error?: string };
      if (data?.error) message = data.error;
    } catch {
      // ignore non-json error
    }
    throw new Error(message);
  }

  return (await res.json()) as T;
}

export function uploadWithProgress(
  endpoint: '/api/admin/upload/painting' | '/api/admin/upload/cover' | '/api/admin/upload/audio',
  file: File,
  onProgress: (percent: number) => void
): Promise<UploadResult> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', endpoint, true);
    xhr.withCredentials = true;

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable) {
        onProgress(Math.round((ev.loaded / ev.total) * 100));
      }
    };

    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText || '{}') as UploadResult & { error?: string };
        if (xhr.status >= 200 && xhr.status < 300) {
          onProgress(100);
          resolve(parsed);
        } else {
          reject(new Error(parsed.error || `Ошибка загрузки (${xhr.status})`));
        }
      } catch {
        reject(new Error(`Некорректный ответ сервера (${xhr.status})`));
      }
    };

    xhr.onerror = () => reject(new Error('Сетевая ошибка при загрузке файла.'));

    const formData = new FormData();
    formData.append('file', file);
    xhr.send(formData);
  });
}

export const adminApi = {
  checkSession: () => request<{ authenticated: boolean; username: string }>('/api/admin/auth/me'),
  login: (username: string, password: string) =>
    request<{ authenticated: boolean; username: string }>('/api/admin/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  logout: () => request<{ ok: boolean }>('/api/admin/auth/logout', { method: 'POST' }),

  getSettings: () => request<AdminSettings>('/api/admin/settings'),
  updateSettings: (payload: Partial<AdminSettings>) =>
    request<AdminSettings>('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  getPaintings: () => request<AdminPainting[]>('/api/admin/paintings'),
  createPainting: (payload: Omit<AdminPainting, 'id' | 'image_url' | 'sort_order'>) =>
    request<AdminPainting>('/api/admin/paintings', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updatePainting: (id: number, payload: Partial<Omit<AdminPainting, 'id' | 'image_url'>>) =>
    request<AdminPainting>(`/api/admin/paintings/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  reorderPaintings: (ids: number[]) =>
    request<AdminPainting[]>('/api/admin/paintings/reorder', {
      method: 'PATCH',
      body: JSON.stringify({ ids }),
    }),
  deletePainting: (id: number) =>
    request<{ ok: boolean }>(`/api/admin/paintings/${id}`, { method: 'DELETE' }),

  getCycles: () => request<AdminCycle[]>('/api/admin/cycles'),
  createCycle: (payload: { title: string; description: string; is_published: boolean }) =>
    request<AdminCycle>('/api/admin/cycles', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateCycle: (id: number, payload: Partial<AdminCycle>) =>
    request<AdminCycle>(`/api/admin/cycles/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  reorderCycles: (ids: number[]) =>
    request<AdminCycle[]>('/api/admin/cycles/reorder', {
      method: 'PATCH',
      body: JSON.stringify({ ids }),
    }),
  deleteCycle: (id: number) =>
    request<{ ok: boolean }>(`/api/admin/cycles/${id}`, { method: 'DELETE' }),

  getPoems: () => request<AdminPoem[]>('/api/admin/poems'),
  createPoem: (payload: Omit<AdminPoem, 'id' | 'sort_order'>) =>
    request<AdminPoem>('/api/admin/poems', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updatePoem: (id: number, payload: Partial<Omit<AdminPoem, 'id'>>) =>
    request<AdminPoem>(`/api/admin/poems/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  reorderPoems: (ids: number[]) =>
    request<AdminPoem[]>('/api/admin/poems/reorder', {
      method: 'PATCH',
      body: JSON.stringify({ ids }),
    }),
  deletePoem: (id: number) =>
    request<{ ok: boolean }>(`/api/admin/poems/${id}`, { method: 'DELETE' }),

  getTracks: () => request<AdminTrack[]>('/api/admin/music'),
  createTrack: (payload: Omit<AdminTrack, 'id' | 'audio_url' | 'sort_order'>) =>
    request<AdminTrack>('/api/admin/music', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateTrack: (id: number, payload: Partial<Omit<AdminTrack, 'id' | 'audio_url'>>) =>
    request<AdminTrack>(`/api/admin/music/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  reorderTracks: (ids: number[]) =>
    request<AdminTrack[]>('/api/admin/music/reorder', {
      method: 'PATCH',
      body: JSON.stringify({ ids }),
    }),
  deleteTrack: (id: number) =>
    request<{ ok: boolean }>(`/api/admin/music/${id}`, { method: 'DELETE' }),
};
