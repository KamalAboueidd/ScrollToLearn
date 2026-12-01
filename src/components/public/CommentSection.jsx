import React, { useState, useEffect, useRef } from 'react';
import { formatDate } from '../../lib/utils.js';

export default function CommentSection({ articleId, initialComments = [], turnstileSiteKey = '' }) {
  const [comments] = useState(initialComments);
  const [authorName, setAuthorName] = useState('');
  const [authorEmail, setAuthorEmail] = useState('');
  const [content, setContent] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const turnstileRef = useRef(null);
  const widgetIdRef = useRef(null);

  useEffect(() => {
    if (!turnstileSiteKey || !turnstileRef.current) return;

    const renderWidget = () => {
      if (window.turnstile && turnstileRef.current && widgetIdRef.current === null) {
        widgetIdRef.current = window.turnstile.render(turnstileRef.current, {
          sitekey: turnstileSiteKey,
          theme: 'light',
          callback: (token) => setTurnstileToken(token),
          'expired-callback': () => setTurnstileToken(''),
        });
      }
    };

    if (window.turnstile) {
      renderWidget();
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.defer = true;
    script.onload = renderWidget;
    document.head.appendChild(script);

    return () => {
      if (window.turnstile && widgetIdRef.current !== null) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // ignore
        }
        widgetIdRef.current = null;
      }
    };
  }, [turnstileSiteKey]);

  async function handleSubmit(e) {
    e.preventDefault();
    setFeedback(null);
    setSubmitting(true);

    try {
      const res = await fetch('/api/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          articleId,
          authorName,
          authorEmail,
          content,
          turnstileToken,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', message: data.error || 'Could not submit comment.' });
      } else {
        setFeedback({
          type: 'success',
          message: data.message || 'Comment submitted and awaiting moderation.',
        });
        setAuthorName('');
        setAuthorEmail('');
        setContent('');
        setTurnstileToken('');
        if (window.turnstile && widgetIdRef.current !== null) {
          window.turnstile.reset(widgetIdRef.current);
        }
      }
    } catch {
      setFeedback({ type: 'error', message: 'Network error. Please try again.' });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section aria-labelledby="comments-heading" className="reader-border pt-12 mt-12 border-t border-[#E7E7E7]">
      <div className="flex items-baseline justify-between mb-8">
        <h2 id="comments-heading" className="reader-text text-xl font-bold tracking-tight text-[#111111]">
          Discussion
        </h2>
        <span className="reader-muted text-sm text-[#777777]">
          {comments.length} {comments.length === 1 ? 'comment' : 'comments'}
        </span>
      </div>

      {/* Approved Comments List */}
      {comments.length > 0 ? (
        <div className="space-y-6 mb-12">
          {comments.map((c) => (
            <div key={c.id} className="reader-border pb-6 border-b border-[#E7E7E7] last:border-b-0">
              <div className="flex items-center gap-2.5 text-sm mb-2">
                <span className="reader-text font-semibold text-[#111111]">{c.author_name}</span>
                <span className="reader-muted text-[#E7E7E7]">·</span>
                <time className="reader-muted text-xs text-[#777777]" dateTime={c.created_at}>
                  {formatDate(c.created_at)}
                </time>
              </div>
              <p className="reader-text text-[15px] text-[#222222] leading-relaxed whitespace-pre-line">
                {c.content}
              </p>
            </div>
          ))}
        </div>
      ) : (
        <p className="reader-muted text-sm text-[#777777] mb-10">
          No comments yet. Share your thoughts or questions below.
        </p>
      )}

      {/* Comment Form */}
      <form
        onSubmit={handleSubmit}
        className="reader-surface bg-[#F5F5F3] border border-[#E7E7E7] rounded-md p-6 space-y-4"
      >
        <h3 className="reader-text text-base font-semibold text-[#111111]">Leave a comment</h3>
        <p className="reader-muted text-xs text-[#777777]">
          Your email address is kept private and never published. Comments appear after moderation.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="comment-name" className="reader-text block text-xs font-medium text-[#111111] mb-1.5">
              Name
            </label>
            <input
              id="comment-name"
              type="text"
              required
              minLength={2}
              maxLength={80}
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              placeholder="Your name"
              className="reader-input w-full px-3.5 py-2 text-sm bg-white border border-[#E7E7E7] rounded focus:outline-none focus:border-[#111111]"
            />
          </div>
          <div>
            <label htmlFor="comment-email" className="reader-text block text-xs font-medium text-[#111111] mb-1.5">
              Email (private)
            </label>
            <input
              id="comment-email"
              type="email"
              required
              maxLength={150}
              value={authorEmail}
              onChange={(e) => setAuthorEmail(e.target.value)}
              placeholder="you@example.com"
              className="reader-input w-full px-3.5 py-2 text-sm bg-white border border-[#E7E7E7] rounded focus:outline-none focus:border-[#111111]"
            />
          </div>
        </div>

        <div>
          <label htmlFor="comment-body" className="reader-text block text-xs font-medium text-[#111111] mb-1.5">
            Comment
          </label>
          <textarea
            id="comment-body"
            required
            rows={4}
            minLength={3}
            maxLength={2000}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Write a thoughtful note..."
            className="reader-input w-full px-3.5 py-2.5 text-sm bg-white border border-[#E7E7E7] rounded focus:outline-none focus:border-[#111111] resize-y"
          />
        </div>

        {turnstileSiteKey && <div ref={turnstileRef} className="pt-1" />}

        {feedback && (
          <div
            role="status"
            className={`text-sm px-3.5 py-2.5 rounded border ${
              feedback.type === 'success'
                ? 'reader-surface bg-white border-[#111111] text-[#111111] reader-text'
                : 'bg-white border-red-300 text-red-700'
            }`}
          >
            {feedback.message}
          </div>
        )}

        <div>
          <button
            type="submit"
            disabled={submitting}
            className="reader-btn-primary px-5 py-2.5 text-sm font-medium bg-[#111111] text-white rounded hover:opacity-85 transition-opacity disabled:opacity-50 cursor-pointer"
          >
            {submitting ? 'Submitting...' : 'Post comment'}
          </button>
        </div>
      </form>
    </section>
  );
}
