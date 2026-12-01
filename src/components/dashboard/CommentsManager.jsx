import React, { useState } from 'react';
import { formatDate } from '../../lib/utils.js';

export default function CommentsManager({ initialComments = [] }) {
  const [comments, setComments] = useState(initialComments);
  const [filter, setFilter] = useState('all');
  const [busyId, setBusyId] = useState(null);

  const filtered = comments.filter((c) => (filter === 'all' ? true : c.status === filter));

  async function updateStatus(id, status) {
    setBusyId(id);
    try {
      const res = await fetch(`/api/dashboard/comments/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        setComments((prev) => prev.map((c) => (c.id === id ? { ...c, status } : c)));
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(id) {
    if (!window.confirm('Delete this comment permanently?')) return;
    setBusyId(id);
    try {
      const res = await fetch(`/api/dashboard/comments/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setComments((prev) => prev.filter((c) => c.id !== id));
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {['all', 'pending', 'approved', 'rejected'].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setFilter(st)}
            className={`px-3 py-1.5 rounded border capitalize transition-colors cursor-pointer ${
              filter === st
                ? 'bg-white text-[#090909] border-white font-medium'
                : 'bg-[#111111] text-[#888888] border-[#1F1F1F] hover:text-white'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="py-14 text-center bg-[#111111] border border-[#1F1F1F] rounded-md">
          <p className="text-sm text-[#888888]">No comments in this view.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((c) => (
            <div
              key={c.id}
              className="bg-[#111111] border border-[#1F1F1F] rounded-md p-4 sm:p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-semibold text-white">{c.author_name}</span>
                  <span className="text-[#888888]">({c.author_email})</span>
                  <span className="text-[#444444]">·</span>
                  <span className="text-[#888888]">{formatDate(c.created_at)}</span>
                  <span className="text-[#444444]">·</span>
                  <a
                    href={`/articles/${c.article_slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#CCCCCC] hover:text-white underline underline-offset-2"
                  >
                    {c.article_title}
                  </a>
                </div>

                <span
                  className={`px-2 py-0.5 text-[11px] rounded border capitalize ${
                    c.status === 'approved'
                      ? 'border-white/30 text-white'
                      : 'border-[#2A2A2A] text-[#888888]'
                  }`}
                >
                  {c.status}
                </span>
              </div>

              <p className="text-sm text-[#DDDDDD] leading-relaxed whitespace-pre-line">
                {c.content}
              </p>

              <div className="flex items-center gap-4 pt-1 text-xs">
                {c.status !== 'approved' && (
                  <button
                    type="button"
                    disabled={busyId === c.id}
                    onClick={() => updateStatus(c.id, 'approved')}
                    className="text-white hover:opacity-75 cursor-pointer"
                  >
                    Approve
                  </button>
                )}
                {c.status !== 'rejected' && (
                  <button
                    type="button"
                    disabled={busyId === c.id}
                    onClick={() => updateStatus(c.id, 'rejected')}
                    className="text-[#888888] hover:text-white cursor-pointer"
                  >
                    Reject
                  </button>
                )}
                <button
                  type="button"
                  disabled={busyId === c.id}
                  onClick={() => handleDelete(c.id)}
                  className="text-[#888888] hover:text-red-400 cursor-pointer"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
