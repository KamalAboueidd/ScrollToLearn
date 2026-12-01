import React, { useState } from 'react';
import { slugify } from '../../lib/utils.js';

export default function TopicsManager({ initialTopics = [] }) {
  const [topics, setTopics] = useState(initialTopics);
  const [editingId, setEditingId] = useState(null);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  function resetForm() {
    setEditingId(null);
    setName('');
    setSlug('');
    setDescription('');
    setError('');
  }

  function startEdit(topic) {
    setEditingId(topic.id);
    setName(topic.name);
    setSlug(topic.slug);
    setDescription(topic.description || '');
    setError('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const url = editingId
        ? `/api/dashboard/topics/${editingId}`
        : '/api/dashboard/topics';
      const method = editingId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          slug: slug.trim() || slugify(name),
          description: description.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not save topic');
        return;
      }
      if (editingId) {
        setTopics((prev) =>
          prev.map((t) => (t.id === editingId ? { ...t, ...data.topic } : t))
        );
      } else {
        setTopics((prev) => [...prev, data.topic]);
      }
      resetForm();
    } catch {
      setError('Network error');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    if (!window.confirm('Delete this topic? Articles will remain intact.')) return;
    const res = await fetch(`/api/dashboard/topics/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setTopics((prev) => prev.filter((t) => t.id !== id));
      if (editingId === id) resetForm();
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Form */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-4 bg-[#111111] border border-[#1F1F1F] rounded-md p-5 space-y-4"
      >
        <h2 className="text-sm font-semibold text-white">
          {editingId ? 'Edit Topic' : 'Create Topic'}
        </h2>

        <div>
          <label className="block text-xs text-[#888888] mb-1.5">Name</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (!editingId) setSlug(slugify(e.target.value));
            }}
            placeholder="System Design"
            className="w-full px-3 py-2 text-xs bg-[#090909] border border-[#242424] rounded text-white focus:outline-none focus:border-white"
          />
        </div>

        <div>
          <label className="block text-xs text-[#888888] mb-1.5">Slug</label>
          <input
            type="text"
            required
            value={slug}
            onChange={(e) => setSlug(slugify(e.target.value))}
            placeholder="system-design"
            className="w-full px-3 py-2 text-xs font-mono bg-[#090909] border border-[#242424] rounded text-white focus:outline-none focus:border-white"
          />
        </div>

        <div>
          <label className="block text-xs text-[#888888] mb-1.5">Description</label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short description of this topic..."
            className="w-full px-3 py-2 text-xs bg-[#090909] border border-[#242424] rounded text-white focus:outline-none focus:border-white resize-y"
          />
        </div>

        {error && <p className="text-xs text-red-400">{error}</p>}

        <div className="flex items-center gap-2">
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-xs font-medium bg-white text-[#090909] rounded hover:opacity-90 cursor-pointer disabled:opacity-50"
          >
            {saving ? 'Saving...' : editingId ? 'Update Topic' : 'Create Topic'}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="px-3 py-2 text-xs text-[#888888] hover:text-white cursor-pointer"
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      {/* Topics Table */}
      <div className="lg:col-span-8 bg-[#111111] border border-[#1F1F1F] rounded-md overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#1F1F1F] text-[11px] uppercase tracking-wider text-[#888888]">
              <th className="py-3 px-4 font-medium">Topic</th>
              <th className="py-3 px-4 font-medium">Published</th>
              <th className="py-3 px-4 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1F1F1F] text-sm">
            {topics.map((topic) => (
              <tr key={topic.id} className="hover:bg-[#151515]">
                <td className="py-3.5 px-4">
                  <div className="font-medium text-white">{topic.name}</div>
                  <div className="text-xs text-[#888888] font-mono">/{topic.slug}</div>
                </td>
                <td className="py-3.5 px-4 text-xs text-[#888888]">
                  {topic.article_count || 0}
                </td>
                <td className="py-3.5 px-4 text-right space-x-3 text-xs whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => startEdit(topic)}
                    className="text-white hover:opacity-75 cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(topic.id)}
                    className="text-[#888888] hover:text-red-400 cursor-pointer"
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
