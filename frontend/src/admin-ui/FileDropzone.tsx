import { useRef, useState, DragEvent } from 'react';
import { Upload } from 'lucide-react';
import { uploadWithProgress, UploadResult } from './adminApi';

interface FileDropzoneProps {
  endpoint: '/api/admin/upload/painting' | '/api/admin/upload/cover' | '/api/admin/upload/audio';
  accept: string;
  label: string;
  hint: string;
  onUploaded: (result: UploadResult, file: File) => void;
  onError: (msg: string) => void;
}

export function FileDropzone({
  endpoint,
  accept,
  label,
  hint,
  onUploaded,
  onError,
}: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setProgress(0);
    onError('');
    try {
      const result = await uploadWithProgress(endpoint, file, setProgress);
      onUploaded(result, file);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Ошибка загрузки файла.');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  function onDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    void handleFile(file);
  }

  return (
    <div>
      <div
        className={`adm-dropzone ${dragOver ? 'adm-dropzone--active' : ''}`}
        onClick={() => !uploading && inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !uploading) {
            inputRef.current?.click();
          }
        }}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          style={{ display: 'none' }}
          onChange={(e) => void handleFile(e.target.files?.[0])}
        />
        <Upload size={20} style={{ marginBottom: 6, opacity: 0.7 }} />
        <div style={{ fontWeight: 500, fontSize: '0.92rem' }}>
          {uploading ? `Загрузка… ${progress}%` : label}
        </div>
        <div style={{ fontSize: '0.8rem', color: 'var(--adm-muted)', marginTop: 4 }}>{hint}</div>
      </div>
      {uploading && (
        <div className="adm-progress">
          <div style={{ width: `${progress}%` }} />
        </div>
      )}
    </div>
  );
}
