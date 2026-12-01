import React, { useState, useRef } from 'react';
import { Upload, Copy, Trash2, Check } from 'lucide-react';
import { formatDate } from '../../lib/utils.js';
import AudioRecorder from './AudioRecorder.jsx';
import CustomAudioPlayer from '../shared/CustomAudioPlayer.jsx';

export default function MediaManager({ initialMedia = [] }) {
  const [items, setItems] = useState(initialMedia);
  const [filter, setFilter] = useState('all');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const fileRef = useRef(null);

  const filtered = items.filter((m) => (filter === 'all' ? true : m.media_type === filter));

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
    } catch {
      setError('Upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  async function handleDelete(id) {
    if (!window.confirm('Delete this file from R2 storage?')) return;
    const res = await fetch(`/api/dashboard/media/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setItems((prev) => prev.filter((item) => item.id !== id));
    }
  }

  function copyUrl(item) {
    navigator.clipboard?.writeText(item.url);
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 1500);
  }

  function formatBytes(bytes) {
    if (!bytes) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-xs">
          {['all', 'image', 'audio'].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setFilter(t)}
              className={`px-3 py-1.5 rounded border capitalize transition-colors cursor-pointer ${
                filter === t
                  ? 'bg-white text-[#090909] border-white font-medium'
                  : 'bg-[#111111] text-[#888888] border-[#1F1F1F] hover:text-white'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <div>
          <label
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-white text-[#090909] rounded hover:opacity-90 cursor-pointer ${
              uploading ? 'opacity-50 pointer-events-none' : ''
            }`}
          >
            <Upload size={14} />
            <span>{uploading ? 'Uploading...' : 'Upload Image or Audio'}</span>
            <input
              ref={fileRef}
              type="file"
              accept="image/*,audio/*"
              disabled={uploading}
              onChange={handleUpload}
              className="sr-only"
            />
          </label>
        </div>
      </div>

      {/* Quick Audio Recorder in Media Library */}
      <div className="bg-[#111111] border border-[#1F1F1F] rounded-md p-4 space-y-2">
        <span className="text-xs font-medium text-white block">Record New Audio Clip</span>
        <AudioRecorder
          audioUrl=""
          onChange={async (url) => {
            if (url) {
              const res = await fetch('/api/dashboard/media');
              if (res.ok) {
                const data = await res.json();
                setItems(data.media || []);
              }
            }
          }}
        />
      </div>

      {error && <p className="text-xs text-red-400">{error}</p>}

      {filtered.length === 0 ? (
        <div className="py-16 text-center bg-[#111111] border border-[#1F1F1F] rounded-md">
          <p className="text-sm text-[#888888]">No media files uploaded yet.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="bg-[#111111] border border-[#1F1F1F] rounded-md overflow-hidden flex flex-col justify-between"
            >
              {item.media_type === 'image' ? (
                <div className="aspect-[16/10] bg-[#090909] border-b border-[#1F1F1F] overflow-hidden">
                  <img
                    src={item.url}
                    alt={item.alt_text || item.filename}
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : (
                <div className="p-4 bg-[#0D0D0D] border-b border-[#1F1F1F]">
                  <CustomAudioPlayer src={item.url} theme="dark" />
                </div>
              )}

              <div className="p-3.5 space-y-2">
                <div className="text-xs font-medium text-white truncate">{item.filename}</div>
                <div className="flex items-center justify-between text-[11px] text-[#888888]">
                  <span>{formatBytes(item.size_bytes)}</span>
                  <span>{formatDate(item.created_at)}</span>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-[#1F1F1F] text-xs">
                  <button
                    type="button"
                    onClick={() => copyUrl(item)}
                    className="inline-flex items-center gap-1.5 text-[#888888] hover:text-white cursor-pointer"
                  >
                    {copiedId === item.id ? <Check size={13} /> : <Copy size={13} />}
                    <span>{copiedId === item.id ? 'Copied' : 'Copy URL'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    className="inline-flex items-center gap-1 text-[#888888] hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 size={13} />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
