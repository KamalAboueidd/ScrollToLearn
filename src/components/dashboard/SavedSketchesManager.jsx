import React, { useState } from 'react';
import { Trash2, ArrowUpRight } from 'lucide-react';
import { formatDate } from '../../lib/utils.js';

const BASE = '/system-dash-scrolly-dashboard';

export default function SavedSketchesManager({ initialSketches = [] }) {
  const [sketches, setSketches] = useState(initialSketches);

  async function handleDelete(id) {
    if (!window.confirm('Delete this saved sketch?')) return;
    const res = await fetch(`/api/dashboard/sketches/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setSketches((prev) => prev.filter((s) => s.id !== id));
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-xs text-[#888888]">
          {sketches.length} {sketches.length === 1 ? 'saved sketch' : 'saved sketches'}
        </p>
        <a
          href={`${BASE}/sketchpad`}
          className="px-3.5 py-1.5 text-xs font-medium bg-white text-[#090909] rounded hover:opacity-90 transition-opacity"
        >
          New Sketch
        </a>
      </div>

      {sketches.length === 0 ? (
        <div className="py-16 text-center bg-[#111111] border border-[#1F1F1F] rounded-md">
          <p className="text-sm text-[#888888]">No saved sketches yet.</p>
          <a
            href={`${BASE}/sketchpad`}
            className="inline-block mt-4 px-4 py-2 text-xs font-medium bg-white text-[#090909] rounded hover:opacity-90"
          >
            Open Sketchpad
          </a>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {sketches.map((sketch) => (
            <div
              key={sketch.id}
              className="bg-[#111111] border border-[#1F1F1F] rounded-md overflow-hidden flex flex-col justify-between"
            >
              <a
                href={`${BASE}/sketchpad?id=${sketch.id}`}
                className="block aspect-[16/10] bg-[#0D0D0D] border-b border-[#1F1F1F] overflow-hidden hover:opacity-90 transition-opacity"
              >
                {sketch.thumbnail_data_url ? (
                  <img
                    src={sketch.thumbnail_data_url}
                    alt={sketch.title}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs text-[#888888]">
                    No preview
                  </div>
                )}
              </a>

              <div className="p-4 space-y-3">
                <div>
                  <h2 className="text-sm font-medium text-white truncate">{sketch.title}</h2>
                  <p className="text-[11px] text-[#888888] mt-0.5">
                    Updated {formatDate(sketch.updated_at)}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[#1F1F1F] text-xs">
                  <a
                    href={`${BASE}/sketchpad?id=${sketch.id}`}
                    className="inline-flex items-center gap-1 text-white hover:opacity-80 font-medium"
                  >
                    <span>Continue editing</span>
                    <ArrowUpRight size={13} />
                  </a>
                  <button
                    type="button"
                    onClick={() => handleDelete(sketch.id)}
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
