import React, { useState } from 'react';
import { formatDate } from '../../lib/utils.js';

const BASE = '/system-dash-scrolly-dashboard';

export default function ArticlesManager({ initialArticles = [], mode = 'all' }) {
  const [articles, setArticles] = useState(initialArticles);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(mode === 'drafts' ? 'draft' : 'all');
  const [busyId, setBusyId] = useState(null);

  const filtered = articles.filter((a) => {
    if (statusFilter !== 'all' && a.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        a.title.toLowerCase().includes(q) ||
        a.slug.toLowerCase().includes(q)
      );
    }
    return true;
  });

  async function togglePublish(article) {
    setBusyId(article.id);
    const nextStatus = article.status === 'published' ? 'draft' : 'published';
    try {
      const parsedContent =
        typeof article.content_json === 'string'
          ? JSON.parse(article.content_json)
          : article.content_json;

      const res = await fetch(`/api/dashboard/articles/${article.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: article.title,
          slug: article.slug,
          description: article.description || '',
          contentJson: parsedContent,
          status: nextStatus,
          coverImageUrl: article.cover_image_url || '',
          audioUrl: article.audio_url || '',
          audioDurationSeconds: article.audio_duration_seconds || 0,
          publishedAt: article.published_at || null,
          topicIds: (article.topics || []).map((t) => t.id),
          tags: (article.tags || []).map((t) => t.name),
          source: article.source || undefined,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setArticles((prev) => prev.map((item) => (item.id === article.id ? data.article : item)));
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(id) {
    if (!window.confirm('Delete this article permanently?')) return;
    setBusyId(id);
    try {
      const res = await fetch(`/api/dashboard/articles/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setArticles((prev) => prev.filter((a) => a.id !== id));
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by title or slug..."
          className="w-full sm:max-w-xs px-3 py-2 text-xs bg-[#111111] border border-[#1F1F1F] rounded text-white placeholder-[#666666] focus:outline-none focus:border-white"
        />

        {mode !== 'drafts' && (
          <div className="flex items-center gap-2 text-xs">
            {['all', 'published', 'draft'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded border capitalize transition-colors cursor-pointer ${
                  statusFilter === st
                    ? 'bg-white text-[#090909] border-white font-medium'
                    : 'bg-[#111111] text-[#888888] border-[#1F1F1F] hover:text-white'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="py-16 text-center bg-[#111111] border border-[#1F1F1F] rounded-md">
          <p className="text-sm text-[#888888]">No articles found.</p>
          <a
            href={`${BASE}/new`}
            className="inline-block mt-4 px-4 py-2 text-xs font-medium bg-white text-[#090909] rounded hover:opacity-90"
          >
            Write your first article
          </a>
        </div>
      ) : (
        <div className="bg-[#111111] border border-[#1F1F1F] rounded-md overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#1F1F1F] text-[11px] uppercase tracking-wider text-[#888888]">
                <th className="py-3 px-4 font-medium">Title</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium hidden md:table-cell">Topics</th>
                <th className="py-3 px-4 font-medium hidden sm:table-cell">Updated</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1F1F1F] text-sm">
              {filtered.map((article) => (
                <tr key={article.id} className="hover:bg-[#151515] transition-colors">
                  <td className="py-3.5 px-4">
                    <a
                      href={`${BASE}/edit/${article.id}`}
                      className="font-medium text-white hover:opacity-80 block"
                    >
                      {article.title}
                    </a>
                    <span className="text-xs text-[#888888] font-mono">/articles/{article.slug}</span>
                  </td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`inline-block px-2 py-0.5 text-[11px] rounded border ${
                        article.status === 'published'
                          ? 'border-white/30 text-white'
                          : 'border-[#2A2A2A] text-[#888888]'
                      }`}
                    >
                      {article.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-[#888888] hidden md:table-cell">
                    {(article.topics || []).map((t) => t.name).join(', ') || '—'}
                  </td>
                  <td className="py-3.5 px-4 text-xs text-[#888888] hidden sm:table-cell">
                    {formatDate(article.updated_at)}
                  </td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-3 text-xs">
                    <a
                      href={`${BASE}/edit/${article.id}`}
                      className="text-white hover:opacity-75"
                    >
                      Edit
                    </a>
                    {article.status === 'published' && (
                      <a
                        href={`/articles/${article.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#888888] hover:text-white"
                      >
                        View
                      </a>
                    )}
                    <button
                      type="button"
                      disabled={busyId === article.id}
                      onClick={() => togglePublish(article)}
                      className="text-[#888888] hover:text-white cursor-pointer disabled:opacity-40"
                    >
                      {article.status === 'published' ? 'Unpublish' : 'Publish'}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === article.id}
                      onClick={() => handleDelete(article.id)}
                      className="text-[#888888] hover:text-red-400 cursor-pointer disabled:opacity-40"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
