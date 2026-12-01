import React, { useState, useEffect, useRef } from 'react';
import { X, Upload } from 'lucide-react';

export default function MediaPickerModal({ isOpen, onClose, onSelect, filterType = 'image' }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    setLoading(true);
    setError('');
    fetch(`/api/dashboard/media?type=${filterType}`)
      .then((r) => r.json())
      .then((data) => setItems(data.media || []))
      .catch(() => setError('Failed to load media library'))
      .finally(() => setLoading(false));
  }, [isOpen, filterType]);

  async function handleUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/dashboard/media', { method: 'POST', body: formData });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Upload failed');
        return;
      }
      setItems((prev) => [data.media, ...prev]);
      onSelect(data.media.url);
      onClose();
    } catch {
      setError('Upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4">
      <div className="w-full max-w-2xl bg-[#111111] border border-[#242424] rounded-md overflow-hidden">
        <div className="px-5 py-4 border-b border-[#1F1F1F] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">Media Library</h2>
          <div className="flex items-center gap-3">
            <label
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white text-[#090909] rounded hover:opacity-90 cursor-pointer ${
                uploading ? 'opacity-50 pointer-events-none' : ''
              }`}
            >
              <Upload size={13} />
              <span>{uploading ? 'Uploading...' : 'Upload new'}</span>
              <input
                ref={fileRef}
                type="file"
                accept={filterType === 'audio' ? 'audio/*' : 'image/*'}
                disabled={uploading}
                onChange={handleUpload}
                className="sr-only"
              />
            </label>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="text-[#888888] hover:text-white cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="p-5 max-h-[60vh] overflow-y-auto">
          {error && <p className="text-xs text-red-400 mb-3">{error}</p>}
          {loading ? (
            <p className="text-xs text-[#888888] py-8 text-center">Loading media...</p>
          ) : items.length === 0 ? (
            <p className="text-xs text-[#888888] py-8 text-center">
              No {filterType} files uploaded yet.
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelect(item.url);
                    onClose();
                  }}
                  className="group text-left border border-[#1F1F1F] rounded overflow-hidden hover:border-white transition-colors cursor-pointer bg-[#090909]"
                >
                  {item.media_type === 'image' ? (
                    <div className="aspect-[16/10] bg-[#0D0D0D] overflow-hidden">
                      <img
                        src={item.url}
                        alt={item.alt_text || item.filename}
                        className="w-full h-full object-cover group-hover:opacity-85 transition-opacity"
                      />
                    </div>
                  ) : (
                    <div className="p-3 text-xs text-[#888888]">Audio file</div>
                  )}
                  <div className="px-2.5 py-2 text-[11px] text-[#888888] truncate">
                    {item.filename}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
