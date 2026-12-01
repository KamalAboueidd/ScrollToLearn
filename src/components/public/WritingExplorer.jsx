import React, { useState, useEffect, useRef } from 'react';
import { Search, ChevronDown, Check } from 'lucide-react';
import { formatDate } from '../../lib/utils.js';

const PAGE_SIZE = 10;

function EditorialSelect({
  value,
  options,
  onChange,
  ariaLabel,
  minWidth = 'sm:min-w-[155px]',
  align = 'right',
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  const selectedOption = options.find((opt) => opt.value === value) || options[0];

  useEffect(() => {
    function handleOutsideClick(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    function handleKeyDown(e) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  return (
    <div ref={containerRef} className={`relative ${minWidth}`}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`w-full flex items-center justify-between gap-3 px-3.5 py-2 text-sm bg-white border rounded transition-colors cursor-pointer ${
          open ? 'border-[#111111]' : 'border-[#E7E7E7] hover:border-[#BBBBBB]'
        } text-[#111111]`}
      >
        <span className="truncate">{selectedOption?.label}</span>
        <ChevronDown
          size={14}
          className={`text-[#777777] shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180 text-[#111111]' : ''
          }`}
        />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={ariaLabel}
          className={`absolute ${
            align === 'left' ? 'left-0' : 'right-0'
          } mt-1.5 w-full min-w-[190px] sm:min-w-[210px] max-h-72 overflow-y-auto bg-white border border-[#E7E7E7] rounded-md py-1 z-30`}
        >
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <li key={opt.value} role="option" aria-selected={isSelected}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-3 px-3.5 py-2 text-sm text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#F5F5F3] text-[#111111] font-medium'
                      : 'text-[#444444] hover:bg-[#F5F5F3] hover:text-[#111111]'
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {opt.count !== undefined && (
                    <span className="text-xs text-[#777777] shrink-0 flex items-center gap-1.5">
                      <span>{opt.count}</span>
                      {isSelected && <Check size={13} className="text-[#111111]" />}
                    </span>
                  )}
                  {opt.count === undefined && isSelected && (
                    <Check size={13} className="text-[#111111] shrink-0" />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default function WritingExplorer({
  initialArticles = [],
  initialTotal = 0,
  topics = [],
  initialTopic = '',
  initialSearch = '',
  initialSort = 'newest',
}) {
  const [articles, setArticles] = useState(initialArticles);
  const [total, setTotal] = useState(initialTotal);
  const [search, setSearch] = useState(initialSearch);
  const [topic, setTopic] = useState(initialTopic);
  const [sort, setSort] = useState(initialSort);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);

  async function fetchArticles(nextOffset = 0, append = false) {
    if (append) setLoadingMore(true);
    else setLoading(true);

    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('q', search.trim());
      if (topic) params.set('topic', topic);
      params.set('sort', sort);
      params.set('limit', String(PAGE_SIZE));
      params.set('offset', String(nextOffset));

      const res = await fetch(`/api/articles?${params.toString()}`);
      if (!res.ok) return;
      const data = await res.json();
      setArticles((prev) => (append ? [...prev, ...(data.articles || [])] : data.articles || []));
      setTotal(data.total || 0);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }

  useEffect(() => {
    if (!hasInteracted) return;
    const timer = setTimeout(() => {
      fetchArticles(0, false);
    }, 220);
    return () => clearTimeout(timer);
  }, [search, topic, sort]);

  const handleTopicChange = (slug) => {
    setHasInteracted(true);
    setTopic(slug);
  };

  const handleSortChange = (nextSort) => {
    setHasInteracted(true);
    setSort(nextSort);
  };

  const handleSearchChange = (val) => {
    setHasInteracted(true);
    setSearch(val);
  };

  return (
    <div>
      {/* Filter & Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-[#E7E7E7]">
        <div className="relative flex-1 max-w-md">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[#777777] pointer-events-none"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="Search articles..."
            aria-label="Search articles"
            className="w-full pl-9 pr-3.5 py-2 text-sm bg-[#F5F5F3] border border-[#E7E7E7] rounded focus:outline-none focus:bg-white focus:border-[#111111]"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
          <EditorialSelect
            value={topic}
            onChange={handleTopicChange}
            ariaLabel="Filter by topic"
            minWidth="w-full sm:w-auto sm:min-w-[180px]"
            align="left"
            options={[
              { value: '', label: 'All topics' },
              ...topics.map((t) => ({
                value: t.slug,
                label: t.name,
                count: t.article_count || 0,
              })),
            ]}
          />

          <EditorialSelect
            value={sort}
            onChange={handleSortChange}
            ariaLabel="Sort articles"
            minWidth="w-full sm:w-auto sm:min-w-[148px]"
            align="right"
            options={[
              { value: 'newest', label: 'Newest first' },
              { value: 'oldest', label: 'Oldest first' },
            ]}
          />
        </div>
      </div>

      {/* Results Count */}
      <div className="py-4 text-xs text-[#777777]">
        {loading ? 'Updating...' : `${total} ${total === 1 ? 'article' : 'articles'} found`}
      </div>

      {/* Article List */}
      {articles.length === 0 && !loading ? (
        <div className="py-16 text-center border border-dashed border-[#E7E7E7] rounded-md">
          <p className="text-sm text-[#777777]">No published articles match your filters.</p>
        </div>
      ) : (
        <div>
          {articles.map((article) => {
            const primaryTopic = article.topics?.[0];
            const dateStr = formatDate(article.published_at || article.created_at);
            return (
              <article key={article.id} className="group py-7 border-b border-[#E7E7E7] first:pt-2">
                <a
                  href={`/articles/${article.slug}`}
                  className="grid grid-cols-1 md:grid-cols-12 gap-5 md:gap-8 items-start"
                >
                  <div
                    className={
                      article.cover_image_url
                        ? 'md:col-span-8 space-y-2.5'
                        : 'md:col-span-12 space-y-2.5'
                    }
                  >
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#777777]">
                      {primaryTopic && (
                        <span className="font-medium text-[#111111]">{primaryTopic.name}</span>
                      )}
                      {primaryTopic && <span aria-hidden="true">·</span>}
                      <time dateTime={article.published_at || article.created_at}>{dateStr}</time>
                      <span aria-hidden="true">·</span>
                      <span>{article.reading_time_minutes || 1} min read</span>
                    </div>

                    <h2 className="text-xl sm:text-[22px] font-bold tracking-tight text-[#111111] group-hover:opacity-70 transition-opacity leading-snug">
                      {article.title}
                    </h2>

                    {article.description && (
                      <p className="text-[15px] text-[#777777] leading-relaxed line-clamp-2">
                        {article.description}
                      </p>
                    )}
                  </div>

                  {article.cover_image_url && (
                    <div className="md:col-span-4">
                      <div className="aspect-[16/10] w-full overflow-hidden rounded-md bg-[#F5F5F3] border border-[#E7E7E7]">
                        <img
                          src={article.cover_image_url}
                          alt={article.title}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:opacity-90 transition-opacity"
                        />
                      </div>
                    </div>
                  )}
                </a>
              </article>
            );
          })}
        </div>
      )}

      {/* Load More */}
      {articles.length < total && (
        <div className="pt-8 text-center">
          <button
            type="button"
            onClick={() => fetchArticles(articles.length, true)}
            disabled={loadingMore}
            className="px-5 py-2.5 text-sm font-medium border border-[#E7E7E7] text-[#111111] rounded hover:border-[#111111] transition-colors disabled:opacity-50 cursor-pointer"
          >
            {loadingMore ? 'Loading...' : 'Load more articles'}
          </button>
        </div>
      )}
    </div>
  );
}
