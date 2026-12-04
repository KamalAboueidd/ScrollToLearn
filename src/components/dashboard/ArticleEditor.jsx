import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Link from '@tiptap/extension-link';
import Image from '@tiptap/extension-image';
import Placeholder from '@tiptap/extension-placeholder';
import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight';
import { createLowlight, common } from 'lowlight';
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Strikethrough,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Quote,
  Code2,
  Minus,
  Link as LinkIcon,
  Image as ImageIcon,
  Undo,
  Redo,
  Eye,
  X,
  Upload,
  ChevronDown,
  ChevronUp,
  Check,
  Trash2,
  Loader2,
  ExternalLink,
} from 'lucide-react';
import { slugify, calculateReadingTime, formatDate } from '../../lib/utils.js';
import { SUPPORTED_PLATFORMS } from '../../lib/validation.js';
import AudioRecorder from './AudioRecorder.jsx';
import MediaPickerModal from './MediaPickerModal.jsx';
import ArticleContent from '../public/ArticleContent.jsx';
import CustomAudioPlayer from '../shared/CustomAudioPlayer.jsx';

const lowlight = createLowlight(common);
const BASE = '/system-dash-scrolly-dashboard';

function clsx(...args) {
  return args
    .flat(Infinity)
    .filter((item) => typeof item === 'string' && item.length > 0)
    .join(' ');
}

function DarkSelect({ value, options, onChange, ariaLabel }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    function handleOutside(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    function handleKey(e) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.remov‍eEventListener('keydown', handleKey);
    };
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs bg-[#090909] border rounded text-white transition-colors cursor-pointer ${
          open ? 'border-white' : 'border-[#242424] hover:border-[#444444]'
        }`}
      >
        <span className="truncate">{value}</span>
        <ChevronDown
          size={13}
          className={`text-[#888888] shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180 text-white' : ''
          }`}
        />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={ariaLabel}
          className={clsx('absolute', 'left-0', 'right-0', 'mt-1', 'max-h-60', 'overflow-y-auto', 'bg-[#0D0D0D]', 'border', 'border-[#242424]', 'rounded-md', 'py-1', 'z-30')}
        >
          {options.map((opt) => {
            const selected = opt === value;
            return (
              <li key={opt} role="option" aria-selected={selected}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(opt);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 text-xs text-left transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#1A1A1A] text-white font-medium'
                      : 'text-[#999999] hover:bg-[#161616] hover:text-white'
                  }`}
                >
                  <span className="truncate">{opt}</span>
                  {selected && <Check size={12} className={clsx('text-white', 'shrink-0')} />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function ToolbarButton({ onClick, active, disabled, title, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-label={title}
      className={`p-1.5 transition-opacity cursor-pointer disabled:opacity-25 ${
        active ? 'text-white opacity-100' : 'text-[#888888] opacity-75 hover:opacity-100 hover:text-white'
      }`}
    >
      {children}
    </button>
  );
}

export default function ArticleEditor({ initialArticle = null, topics = [] }) {
  const [articleId, setArticleId] = useState(initialArticle?.id || null);
  const [title, setTitle] = useState(initialArticle?.title || '');
  const [slug, setSlug] = useState(initialArticle?.slug || '');
  const [slugEdited, setSlugEdited] = useState(Boolean(initialArticle?.slug));
  const [description, setDescription] = useState(initialArticle?.description || '');
  const [status, setStatus] = useState(initialArticle?.status || 'draft');
  const [coverImageUrl, setCoverImageUrl] = useState(initialArticle?.cover_image_url || '');
  const [audioUrl, setAudioUrl] = useState(initialArticle?.audio_url || '');
  const [audioDuration, setAudioDuration] = useState(initialArticle?.audio_duration_seconds || 0);
  const [publishedAt, setPublishedAt] = useState(
    initialArticle?.published_at ? initialArticle.published_at.slice(0, 16) : ''
  );
  const [availableTopics, setAvailableTopics] = useState(topics);
  const [newTopicName, setNewTopicName] = useState('');
  const [addingTopic, setAddingTopic] = useState(false);
  const [selectedTopicIds, setSelectedTopicIds] = useState(
    (initialArticle?.topics || []).map((t) => t.id)
  );
  const [selectedTags, setSelectedTags] = useState(
    (initialArticle?.tags || []).map((t) => t.name)
  );
  const [newTagName, setNewTagName] = useState('');

  // Source tracking metadata
  const [sourcePlatform, setSourcePlatform] = useState(initialArticle?.source?.platform || 'Other');
  const [sourceUrl, setSourceUrl] = useState(initialArticle?.source?.originalUrl || '');
  const [sourceAuthor, setSourceAuthor] = useState(initialArticle?.source?.originalAuthor || '');
  const [sourceDate, setSourceDate] = useState(initialArticle?.source?.discoveredAt || '');
  const [sourceNotes, setSourceNotes] = useState(initialArticle?.source?.notes || '');
  const [sourcePublic, setSourcePublic] = useState(
    initialArticle?.source ? Boolean(initialArticle.source.isPublic) : true
  );

  const [contentJson, setContentJson] = useState(() => {
    if (initialArticle?.content_json) {
      try {
        return typeof initialArticle.content_json === 'string'
          ? JSON.parse(initialArticle.content_json)
          : initialArticle.content_json;
      } catch {
        return { type: 'doc', content: [{ type: 'paragraph' }] };
      }
    }
    return { type: 'doc', content: [{ type: 'paragraph' }] };
  });

  const [saveState, setSaveState] = useState(initialArticle ? 'Saved' : 'Draft');
  const [errorMsg, setErrorMsg] = useState('');
  const [showMeta, setShowMeta] = useState(true);
  const [showPreview, setShowPreview] = useState(false);
  const [mediaModalTarget, setMediaModalTarget] = useState(null); // 'cover' | 'inline' | null
  const [uploadingCover, setUploadingCover] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const coverInputRef = useRef(null);
  const inlineImageInputRef = useRef(null);
  const dirtyRef = useRef(false);
  const savingRef = useRef(false);
  const restoredLocalRef = useRef(false);
  const editorRef = useRef(null);

  async function uploadImageFile(file) {
    const formData = new FormData();
    formData.append('file', file, file.name || `pasted-${Date.now()}.png`);
    const res = await fetch('/api/dashboard/media', { method: 'POST', body: formData });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Image upload failed');
    }
    return data.media.url;
  }

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        codeBlock: false,
      }),
      Underline,
      Link.configure({
        openOnClick: false,
        HTMLAttributes: { rel: 'noopener noreferrer' },
      }),
      Image.configure({
        inline: false,
      }),
      CodeBlockLowlight.configure({
        lowlight,
      }),
      Placeholder.configure({
        placeholder: 'Start writing what you discovered and learned...',
      }),
    ],
    content: contentJson,
    editorProps: {
      handlePaste: (_view, event) => {
        const items = Array.from(event.clipboardData?.items || []);
        const imageItem = items.find((item) => item.type && item.type.startsWith('image/'));
        const file = imageItem?.getAsFile() || Array.from(event.clipboardData?.files || []).find((f) => f.type.startsWith('image/'));
        if (!file) return false;

        event.preventDefault();
        setSaveState('Uploading image...');
        setErrorMsg('');
        uploadImageFile(file)
          .then((url) => {
            editorRef.current
              ?.chain()
              .focus()
              .setImage({ src: url, alt: file.name || 'Pasted image' })
              .run();
            markDirty();
          })
          .catch((err) => {
            setErrorMsg(err?.message || 'Failed to paste image');
            setSaveState('Unsaved changes');
          });
        return true;
      },
      handleDrop: (_view, event) => {
        const file = Array.from(event.dataTransfer?.files || []).find((f) =>
          f.type.startsWith('image/')
        );
        if (!file) return false;

        event.preventDefault();
        setSaveState('Uploading image...');
        setErrorMsg('');
        uploadImageFile(file)
          .then((url) => {
            editorRef.current
              ?.chain()
              .focus()
              .setImage({ src: url, alt: file.name || 'Dropped image' })
              .run();
            markDirty();
          })
          .catch((err) => {
            setErrorMsg(err?.message || 'Failed to upload dropped image');
            setSaveState('Unsaved changes');
          });
        return true;
      },
    },
    onUpdate: ({ editor: ed }) => {
      setContentJson(ed.getJSON());
      dirtyRef.current = true;
      setSaveState('Unsaved changes');
    },
  });

  editorRef.current = editor;

  // Restore unsaved local draft on mount (prevents losing work on page reload)
  useEffect(() => {
    if (restoredLocalRef.current) return;
    const key = `stl_editor_draft_${initialArticle?.id || 'new'}`;
    try {
      const raw = localStorage.getItem(key);
      if (!raw) {
        restoredLocalRef.current = true;
        return;
      }
      const draft = JSON.parse(raw);
      if (draft.title !== undefined) setTitle(draft.title);
      if (draft.slug !== undefined) {
        setSlug(draft.slug);
        if (draft.slug) setSlugEdited(true);
      }
      if (draft.description !== undefined) setDescription(draft.description);
      if (draft.coverImageUrl !== undefined) setCoverImageUrl(draft.coverImageUrl);
      if (draft.audioUrl !== undefined) setAudioUrl(draft.audioUrl);
      if (draft.audioDuration !== undefined) setAudioDuration(draft.audioDuration);
      if (draft.publishedAt !== undefined) setPublishedAt(draft.publishedAt);
      if (Array.isArray(draft.selectedTopicIds)) setSelectedTopicIds(draft.selectedTopicIds);
      if (Array.isArray(draft.selectedTags)) setSelectedTags(draft.selectedTags);
      if (draft.sourcePlatform !== undefined) setSourcePlatform(draft.sourcePlatform);
      if (draft.sourceUrl !== undefined) setSourceUrl(draft.sourceUrl);
      if (draft.sourceAuthor !== undefined) setSourceAuthor(draft.sourceAuthor);
      if (draft.sourceDate !== undefined) setSourceDate(draft.sourceDate);
      if (draft.sourceNotes !== undefined) setSourceNotes(draft.sourceNotes);
      if (draft.sourcePublic !== undefined) setSourcePublic(draft.sourcePublic);
      if (draft.contentJson) {
        setContentJson(draft.contentJson);
        if (editor) {
          editor.commands.setContent(draft.contentJson);
        }
      }
      dirtyRef.current = true;
      setSaveState('Restored unsaved draft');
      restoredLocalRef.current = true;
    } catch {
      restoredLocalRef.current = true;
    }
  }, [editor, initialArticle?.id]);

  function markDirty() {
    dirtyRef.current = true;
    setSaveState('Unsaved changes');
  }

  function handleTitleChange(val) {
    setTitle(val);
    if (!slugEdited) {
      setSlug(slugify(val));
    }
    markDirty();
  }

  const buildPayload = useCallback(
    (overrideStatus = null) => {
      const targetStatus = overrideStatus || status;
      const pendingTag = newTagName.trim().replace(/^#/, '');
      const tags =
        pendingTag && !selectedTags.some((t) => t.toLowerCase() === pendingTag.toLowerCase())
          ? [...selectedTags, pendingTag]
          : selectedTags;

      return {
        title: title.trim(),
        slug: slug.trim() || slugify(title),
        description: description.trim(),
        contentJson: editor ? editor.getJSON() : contentJson,
        status: targetStatus,
        coverImageUrl: coverImageUrl.trim(),
        audioUrl: audioUrl.trim(),
        audioDurationSeconds: audioDuration || 0,
        publishedAt: publishedAt ? new Date(publishedAt).toISOString() : null,
        topicIds: selectedTopicIds,
        tags,
        source: {
          platform: sourcePlatform,
          originalUrl: sourceUrl.trim(),
          originalAuthor: sourceAuthor.trim(),
          discoveredAt: sourceDate.trim(),
          notes: sourceNotes.trim(),
          isPublic: sourcePublic,
        },
      };
    },
    [
      title,
      slug,
      description,
      editor,
      contentJson,
      status,
      coverImageUrl,
      audioUrl,
      audioDuration,
      publishedAt,
      selectedTopicIds,
      selectedTags,
      newTagName,
      sourcePlatform,
      sourceUrl,
      sourceAuthor,
      sourceDate,
      sourceNotes,
      sourcePublic,
    ]
  );

  const persistArticle = useCallback(
    async (overrideStatus = null, isAutoSave = false) => {
      if (savingRef.current) return;
      if (!title.trim()) {
        if (!isAutoSave) setErrorMsg('Please enter an article title before saving.');
        return;
      }

      savingRef.current = true;
      setSaveState('Saving...');
      setErrorMsg('');

      try {
        const payload = buildPayload(overrideStatus);
        const url = articleId
          ? `/api/dashboard/articles/${articleId}`
          : '/api/dashboard/articles';
        const method = articleId ? 'PUT' : 'POST';

        const res = await fetch(url, {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();

        if (!res.ok) {
          setErrorMsg(data.error || 'Failed to save article');
          setSaveState('Save failed');
          return;
        }

        const saved = data.article;
        if (!articleId && saved?.id) {
          setArticleId(saved.id);
          window.history.replaceState({}, '', `${BASE}/edit/${saved.id}`);
        }
        if (saved?.status) setStatus(saved.status);
        if (saved?.published_at && !publishedAt) {
          setPublishedAt(saved.published_at.slice(0, 16));
        }
        dirtyRef.current = false;
        try {
          localStorage.removeItem('stl_editor_draft_new');
          if (saved?.id) localStorage.removeItem(`stl_editor_draft_${saved.id}`);
        } catch {}
        setSaveState(
          saved?.status === 'published'
            ? 'Published'
            : `Saved at ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
        );
      } catch {
        setErrorMsg('Network error while saving');
        setSaveState('Save failed');
      } finally {
        savingRef.current = false;
      }
    },
    [articleId, buildPayload, publishedAt, title]
  );

  // Immediately persist unsaved edits to localStorage so reload never loses work,
  // and debounce autosave to D1 when title is present.
  useEffect(() => {
    if (!dirtyRef.current) return;
    const key = `stl_editor_draft_${articleId || 'new'}`;
    try {
      localStorage.setItem(
        key,
        JSON.stringify({
          title,
          slug,
          description,
          contentJson: editor ? editor.getJSON() : contentJson,
          coverImageUrl,
          audioUrl,
          audioDuration,
          publishedAt,
          selectedTopicIds,
          selectedTags,
          sourcePlatform,
          sourceUrl,
          sourceAuthor,
          sourceDate,
          sourceNotes,
          sourcePublic,
        })
      );
    } catch {}

    if (!title.trim()) return;
    const timer = setTimeout(() => {
      persistArticle(null, true);
    }, 1200);
    return () => clearTimeout(timer);
  }, [
    articleId,
    title,
    slug,
    description,
    contentJson,
    coverImageUrl,
    audioUrl,
    audioDuration,
    publishedAt,
    selectedTopicIds,
    selectedTags,
    sourcePlatform,
    sourceUrl,
    sourceAuthor,
    sourceDate,
    sourceNotes,
    sourcePublic,
    editor,
    persistArticle,
  ]);

  async function handleImageUpload(file, target) {
    if (!file) return;
    if (target === 'cover') setUploadingCover(true);
    setErrorMsg('');

    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/dashboard/media', { method: 'POST', body: formData });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Image upload failed');
        return;
      }
      if (target === 'cover') {
        setCoverImageUrl(data.media.url);
        markDirty();
      } else if (target === 'inline' && editor) {
        editor.chain().focus().setImage({ src: data.media.url, alt: file.name }).run();
      } else if (target === 'replace-inline' && editor) {
        editor.chain().focus().updateAttributes('image', { src: data.media.url }).run();
        markDirty();
      }
    } catch {
      setErrorMsg('Image upload failed');
    } finally {
      if (target === 'cover') setUploadingCover(false);
    }
  }

  function handleAddLink() {
    if (!editor) return;
    const previousUrl = editor.getAttributes('link').href || '';
    const url = window.prompt('Enter URL (https://...)', previousUrl);
    if (url === null) return;
    if (url.trim() === '') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href: url.trim() }).run();
  }

  async function handlePublishClick() {
    if (publishing) return;
    if (!title.trim()) {
      setErrorMsg('Please enter an article title before publishing.');
      return;
    }
    setPublishing(true);
    setSaveState('Publishing...');
    setErrorMsg('');
    try {
      await new Promise((resolve) => setTimeout(resolve, 600));
      await persistArticle('published');
    } finally {
      setPublishing(false);
    }
  }

  function handleAddTag() {
    const cleaned = newTagName.trim().replace(/^#/, '');
    if (!cleaned) return;
    if (!selectedTags.some((t) => t.toLowerCase() === cleaned.toLowerCase())) {
      setSelectedTags((prev) => [...prev, cleaned]);
      markDirty();
    }
    setNewTagName('');
  }

  function handleRemoveTag(tagToRemove) {
    setSelectedTags((prev) => prev.filter((t) => t !== tagToRemove));
    markDirty();
  }

  function toggleTopic(id) {
    setSelectedTopicIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
    markDirty();
  }

  async function handleCreateTopic() {
    const trimmed = newTopicName.trim();
    if (!trimmed || addingTopic) return;

    const targetSlug = slugify(trimmed);
    const existing = availableTopics.find(
      (t) => t.slug === targetSlug || t.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (existing) {
      if (!selectedTopicIds.includes(existing.id)) {
        setSelectedTopicIds((prev) => [...prev, existing.id]);
        markDirty();
      }
      setNewTopicName('');
      return;
    }

    setAddingTopic(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/dashboard/topics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: trimmed,
          slug: targetSlug,
          description: '',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not add topic');
        return;
      }
      setAvailableTopics((prev) => [...prev, data.topic]);
      setSelectedTopicIds((prev) => [...prev, data.topic.id]);
      setNewTopicName('');
      markDirty();
    } catch {
      setErrorMsg('Network error while creating topic');
    } finally {
      setAddingTopic(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className={clsx('flex', 'flex-wrap', 'items-center', 'justify-between', 'gap-4', 'pb-4', 'border-b', 'border-[#1F1F1F]')}>
        <div className={clsx('flex', 'items-center', 'gap-3', 'text-xs')}>
          <span
            className={`px-2 py-0.5 rounded border ${
              status === 'published'
                ? 'border-white/30 text-white'
                : 'border-[#2A2A2A] text-[#888888]'
            }`}
          >
            {status === 'published' ? 'Published' : 'Draft'}
          </span>
          <span className="text-[#888888]">{saveState}</span>
        </div>

        <div className={clsx('flex', 'flex-wrap', 'items-center', 'gap-3')}>
          <button
            type="button"
            onClick={() => setShowPreview(true)}
            className={clsx('inline-flex', 'items-center', 'gap-1.5', 'px-3', 'py-1.5', 'text-xs', 'text-[#888888]', 'hover:text-white', 'transition-colors', 'cursor-pointer')}
          >
            <Eye size={14} />
            <span>Preview</span>
          </button>

          {status === 'published' && (
            <button
              type="button"
              onClick={() => persistArticle('draft')}
              className={clsx('px-3.5', 'py-1.5', 'text-xs', 'font-medium', 'border', 'border-[#2A2A2A]', 'text-[#888888]', 'hover:text-white', 'hover:border-[#444444]', 'rounded', 'transition-colors', 'cursor-pointer')}
            >
              Unpublish
            </button>
          )}

          {status === 'published' && slug && (
            <a
              href={`/articles/${slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className={clsx('inline-flex', 'items-center', 'gap-1.5', 'px-3', 'py-1.5', 'text-xs', 'text-[#888888]', 'hover:text-white', 'transition-colors')}
            >
              <span>View live</span>
              <ExternalLink size={13} />
            </a>
          )}

          {status !== 'published' && (
            <button
              type="button"
              onClick={() => persistArticle('draft')}
              disabled={publishing}
              className={clsx('px-3.5', 'py-1.5', 'text-xs', 'font-medium', 'border', 'border-[#2A2A2A]', 'text-white', 'hover:border-white', 'rounded', 'transition-colors', 'cursor-pointer', 'disabled:opacity-50')}
            >
              Save Draft
            </button>
          )}

          <button
            type="button"
            onClick={handlePublishClick}
            disabled={publishing}
            className={clsx('inline-flex', 'items-center', 'gap-1.5', 'px-4', 'py-1.5', 'text-xs', 'font-medium', 'bg-white', 'text-[#090909]', 'rounded', 'hover:opacity-90', 'transition-opacity', 'cursor-pointer', 'disabled:opacity-70')}
          >
            {publishing && <Loader2 size={13} className="animate-spin" />}
            <span>
              {publishing
                ? 'Publishing...'
                : status === 'published'
                  ? 'Update Published'
                  : 'Publish'}
            </span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div role="alert" className={clsx('text-xs', 'text-red-400', 'border', 'border-red-900/60', 'bg-red-950/30', 'px-4', 'py-2.5', 'rounded')}>
          {errorMsg}
        </div>
      )}

      <div className={clsx('grid', 'grid-cols-1', 'lg:grid-cols-12', 'gap-8', 'items-start')}>
        {/* Main Writing Column */}
        <div className={clsx('lg:col-span-8', 'space-y-5')}>
          {/* Title & Description */}
          <div className="space-y-3">
            <input
              type="text"
              value={title}
              onChange={(e) => handleTitleChange(e.target.value)}
              placeholder="Article title..."
              className={clsx('w-full', 'bg-transparent', 'text-2xl', 'sm:text-3xl', 'font-bold', 'tracking-tight', 'text-white', 'placeholder-[#444444]', 'focus:outline-none')}
            />

            <div className={clsx('flex', 'items-center', 'gap-2', 'text-xs', 'text-[#888888]')}>
              <span>/articles/</span>
              <input
                type="text"
                value={slug}
                onChange={(e) => {
                  setSlugEdited(true);
                  setSlug(slugify(e.target.value));
                  markDirty();
                }}
                placeholder="article-slug"
                className={clsx('flex-1', 'bg-transparent', 'text-[#CCCCCC]', 'focus:outline-none', 'focus:text-white', 'font-mono')}
              />
            </div>

            <textarea
              rows={2}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                markDirty();
              }}
              placeholder="Short editorial summary or subtitle..."
              className={clsx('w-full', 'bg-transparent', 'text-sm', 'sm:text-base', 'text-[#AAAAAA]', 'placeholder-[#444444]', 'focus:outline-none', 'resize-none', 'leading-relaxed')}
            />
          </div>

          {/* Tiptap Editor Surface */}
          <div className={clsx('bg-[#0D0D0D]', 'border', 'border-[#1F1F1F]', 'rounded-md')}>
            {/* Minimal Toolbar (No background containers or borders on icons) */}
            <div className={clsx('sticky', 'top-0', 'z-10', 'bg-[#0D0D0D]', 'border-b', 'border-[#1F1F1F]', 'px-3', 'py-2', 'flex', 'flex-wrap', 'items-center', 'gap-1')}>
              <ToolbarButton
                title="Bold"
                active={editor?.isActive('bold')}
                onClick={() => editor?.chain().focus().toggleBold().run()}
              >
                <Bold size={15} />
              </ToolbarButton>
              <ToolbarButton
                title="Italic"
                active={editor?.isActive('italic')}
                onClick={() => editor?.chain().focus().toggleItalic().run()}
              >
                <Italic size={15} />
              </ToolbarButton>
              <ToolbarButton
                title="Underline"
                active={editor?.isActive('underline')}
                onClick={() => editor?.chain().focus().toggleUnderline().run()}
              >
                <UnderlineIcon size={15} />
              </ToolbarButton>
              <ToolbarButton
                title="Strikethrough"
                active={editor?.isActive('strike')}
                onClick={() => editor?.chain().focus().toggleStrike().run()}
              >
                <Strikethrough size={15} />
              </ToolbarButton>

              <span className={clsx('w-px', 'h-4', 'bg-[#222222]', 'mx-1.5')} />

              <ToolbarButton
                title="Heading 1"
                active={editor?.isActive('heading', { level: 1 })}
                onClick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()}
              >
                <Heading1 size={15} />
              </ToolbarButton>
              <ToolbarButton
                title="Heading 2"
                active={editor?.isActive('heading', { level: 2 })}
                onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
              >
                <Heading2 size={15} />
              </ToolbarButton>
              <ToolbarButton
                title="Heading 3"
                active={editor?.isActive('heading', { level: 3 })}
                onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}
              >
                <Heading3 size={15} />
              </ToolbarButton>

              <span className={clsx('w-px', 'h-4', 'bg-[#222222]', 'mx-1.5')} />

              <ToolbarButton
                title="Bullet List"
                active={editor?.isActive('bulletList')}
                onClick={() => editor?.chain().focus().toggleBulletList().run()}
              >
                <List size={15} />
              </ToolbarButton>
              <ToolbarButton
                title="Ordered List"
                active={editor?.isActive('orderedList')}
                onClick={() => editor?.chain().focus().toggleOrderedList().run()}
              >
                <ListOrdered size={15} />
              </ToolbarButton>
              <ToolbarButton
                title="Blockquote"
                active={editor?.isActive('blockquote')}
                onClick={() => editor?.chain().focus().toggleBlockquote().run()}
              >
                <Quote size={15} />
              </ToolbarButton>
              <ToolbarButton
                title="Code Block"
                active={editor?.isActive('codeBlock')}
                onClick={() => editor?.chain().focus().toggleCodeBlock().run()}
              >
                <Code2 size={15} />
              </ToolbarButton>
              <ToolbarButton
                title="Horizontal Separator"
                onClick={() => editor?.chain().focus().setHorizontalRule().run()}
              >
                <Minus size={15} />
              </ToolbarButton>

              <span className={clsx('w-px', 'h-4', 'bg-[#222222]', 'mx-1.5')} />

              <ToolbarButton
                title="Add Link"
                active={editor?.isActive('link')}
                onClick={handleAddLink}
              >
                <LinkIcon size={15} />
              </ToolbarButton>
              <label
                title="Upload Inline Image"
                aria-label="Upload Inline Image"
                className={clsx('p-1.5', 'transition-opacity', 'cursor-pointer', 'text-[#888888]', 'opacity-75', 'hover:opacity-100', 'hover:text-white', 'inline-flex', 'items-center')}
              >
                <Upload size={15} />
                <input
                  ref={inlineImageInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleImageUpload(file, 'inline');
                    e.target.value = '';
                  }}
                  className="sr-only"
                />
              </label>
              <ToolbarButton
                title="Insert Image from Library"
                onClick={() => setMediaModalTarget('inline')}
              >
                <ImageIcon size={15} />
              </ToolbarButton>

              <span className={clsx('w-px', 'h-4', 'bg-[#222222]', 'mx-1.5')} />

              <ToolbarButton
                title="Undo"
                disabled={!editor?.can().undo()}
                onClick={() => editor?.chain().focus().undo().run()}
              >
                <Undo size={15} />
              </ToolbarButton>
              <ToolbarButton
                title="Redo"
                disabled={!editor?.can().redo()}
                onClick={() => editor?.chain().focus().redo().run()}
              >
                <Redo size={15} />
              </ToolbarButton>
            </div>

            {/* Contextual Image Toolbar when an inline image is selected */}
            {editor?.isActive('image') && (
              <div className={clsx('bg-[#141414]', 'border-b', 'border-[#222222]', 'px-4', 'py-2', 'flex', 'flex-wrap', 'items-center', 'justify-between', 'gap-3', 'text-xs')}>
                <div className={clsx('flex', 'flex-wrap', 'items-center', 'gap-3')}>
                  <label className={clsx('text-white', 'hover:opacity-80', 'cursor-pointer', 'font-medium')}>
                    <span>Replace image</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleImageUpload(file, 'replace-inline');
                        e.target.value = '';
                      }}
                      className="sr-only"
                    />
                  </label>
                  <span className="text-[#333333]">|</span>
                  <button
                    type="button"
                    onClick={() => setMediaModalTarget('replace-inline')}
                    className={clsx('text-[#888888]', 'hover:text-white', 'cursor-pointer')}
                  >
                    From library
                  </button>
                  <span className="text-[#333333]">|</span>
                  <button
                    type="button"
                    onClick={() => {
                      const currentAlt = editor.getAttributes('image').alt || '';
                      const nextAlt = window.prompt('Image alt text', currentAlt);
                      if (nextAlt !== null) {
                        editor.chain().focus().updateAttributes('image', { alt: nextAlt }).run();
                        markDirty();
                      }
                    }}
                    className={clsx('text-[#888888]', 'hover:text-white', 'cursor-pointer')}
                  >
                    Alt text
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    editor.chain().focus().deleteSelection().run();
                    markDirty();
                  }}
                  title="Delete image"
                  aria-label="Delete image"
                  className={clsx('text-red-400', 'hover:text-red-300', 'cursor-pointer', 'inline-flex', 'items-center', 'gap-1')}
                >
                  <Trash2 size={14} />
                  <span>Delete</span>
                </button>
              </div>
            )}

            <div className={clsx('p-5', 'sm:p-7', 'tiptap-editor-content')}>
              <EditorContent editor={editor} />
            </div>
          </div>
        </div>

        {/* Metadata, Source Tracking & Audio Sidebar */}
        <div className={clsx('lg:col-span-4', 'space-y-5', 'lg:sticky', 'lg:top-6', 'lg:max-h-[calc(100vh-3rem)]', 'lg:overflow-y-auto', 'no-scrollbar')}>
          <button
            type="button"
            onClick={() => setShowMeta(!showMeta)}
            className={clsx('lg:hidden', 'w-full', 'flex', 'items-center', 'justify-between', 'px-4', 'py-2.5', 'bg-[#111111]', 'border', 'border-[#1F1F1F]', 'rounded', 'text-xs', 'font-medium', 'text-white', 'cursor-pointer')}
          >
            <span>Article Details & Source Tracking</span>
            {showMeta ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>

          <div className={`${showMeta ? 'block' : 'hidden'} lg:block space-y-5`}>
            {/* Cover Image */}
            <div className={clsx('bg-[#111111]', 'border', 'border-[#1F1F1F]', 'rounded-md', 'p-4', 'space-y-3')}>
              <div className={clsx('flex', 'items-center', 'justify-between')}>
                <span className={clsx('text-xs', 'font-medium', 'text-white')}>Cover Image</span>
                {coverImageUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setCoverImageUrl('');
                      markDirty();
                    }}
                    className={clsx('text-[11px]', 'text-[#888888]', 'hover:text-red-400', 'cursor-pointer')}
                  >
                    Remove
                  </button>
                )}
              </div>

              {coverImageUrl && (
                <div className={clsx('aspect-[16/9]', 'rounded', 'overflow-hidden', 'border', 'border-[#1F1F1F]', 'bg-[#090909]')}>
                  <img src={coverImageUrl} alt="Cover preview" className={clsx('w-full', 'h-full', 'object-cover')} />
                </div>
              )}

              <div className={clsx('flex', 'items-center', 'gap-2')}>
                <label
                  className={`flex-1 py-1.5 text-xs text-center border border-[#242424] rounded text-white hover:border-white transition-colors cursor-pointer ${
                    uploadingCover ? 'opacity-50 pointer-events-none' : ''
                  }`}
                >
                  <span>{uploadingCover ? 'Uploading...' : 'Upload'}</span>
                  <input
                    ref={coverInputRef}
                    type="file"
                    accept="image/*"
                    disabled={uploadingCover}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleImageUpload(file, 'cover');
                      e.target.value = '';
                    }}
                    className="sr-only"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setMediaModalTarget('cover')}
                  className={clsx('flex-1', 'py-1.5', 'text-xs', 'border', 'border-[#242424]', 'rounded', 'text-[#888888]', 'hover:text-white', 'hover:border-[#444444]', 'transition-colors', 'cursor-pointer')}
                >
                  Library
                </button>
              </div>
            </div>

            {/* Topics & Tags */}
            <div className={clsx('bg-[#111111]', 'border', 'border-[#1F1F1F]', 'rounded-md', 'p-4', 'space-y-4')}>
              <div>
                <span className={clsx('block', 'text-xs', 'font-medium', 'text-white', 'mb-2')}>Topics</span>
                <div className={clsx('flex', 'flex-wrap', 'gap-1.5')}>
                  {availableTopics.map((t) => {
                    const selected = selectedTopicIds.includes(t.id);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => toggleTopic(t.id)}
                        className={`px-2.5 py-1 text-xs rounded border transition-colors cursor-pointer ${
                          selected
                            ? 'bg-white text-[#090909] border-white font-medium'
                            : 'bg-[#090909] text-[#888888] border-[#242424] hover:text-white'
                        }`}
                      >
                        {t.name}
                      </button>
                    );
                  })}
                </div>
                <div className={clsx('flex', 'items-center', 'gap-2', 'mt-3')}>
                  <input
                    type="text"
                    value={newTopicName}
                    onChange={(e) => setNewTopicName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleCreateTopic();
                      }
                    }}
                    placeholder="Write a new topic..."
                    className={clsx('flex-1', 'px-2.5', 'py-1.5', 'text-xs', 'bg-[#090909]', 'border', 'border-[#242424]', 'rounded', 'text-white', 'placeholder-[#666666]', 'focus:outline-none', 'focus:border-white')}
                  />
                  <button
                    type="button"
                    onClick={handleCreateTopic}
                    disabled={addingTopic || !newTopicName.trim()}
                    className={clsx('px-3', 'py-1.5', 'text-xs', 'font-medium', 'bg-white', 'text-[#090909]', 'rounded', 'hover:opacity-90', 'transition-opacity', 'disabled:opacity-40', 'cursor-pointer')}
                  >
                    {addingTopic ? '...' : 'Add'}
                  </button>
                </div>
              </div>

              <div>
                <label className={clsx('block', 'text-xs', 'font-medium', 'text-white', 'mb-2')}>
                  Tags
                </label>
                {selectedTags.length > 0 && (
                  <div className={clsx('flex', 'flex-wrap', 'gap-1.5', 'mb-2.5')}>
                    {selectedTags.map((tag) => (
                      <span
                        key={tag}
                        className={clsx('inline-flex', 'items-center', 'gap-1.5', 'px-2.5', 'py-1', 'text-xs', 'bg-[#090909]', 'border', 'border-[#242424]', 'rounded', 'text-white')}
                      >
                        <span>#{tag}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveTag(tag)}
                          aria-label={`Remove tag ${tag}`}
                          className={clsx('text-[#888888]', 'hover:text-white', 'cursor-pointer', 'leading-none')}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}
                <div className={clsx('flex', 'items-center', 'gap-2')}>
                  <input
                    type="text"
                    value={newTagName}
                    onChange={(e) => setNewTagName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddTag();
                      }
                    }}
                    placeholder="Add a tag..."
                    className={clsx('flex-1', 'px-2.5', 'py-1.5', 'text-xs', 'bg-[#090909]', 'border', 'border-[#242424]', 'rounded', 'text-white', 'placeholder-[#666666]', 'focus:outline-none', 'focus:border-white')}
                  />
                  <button
                    type="button"
                    onClick={handleAddTag}
                    disabled={!newTagName.trim()}
                    className={clsx('px-3', 'py-1.5', 'text-xs', 'font-medium', 'bg-white', 'text-[#090909]', 'rounded', 'hover:opacity-90', 'transition-opacity', 'disabled:opacity-40', 'cursor-pointer')}
                  >
                    Add
                  </button>
                </div>
              </div>

              <div>
                <label className={clsx('block', 'text-xs', 'font-medium', 'text-white', 'mb-1.5')}>
                  Publication Date
                </label>
                <input
                  type="datetime-local"
                  value={publishedAt}
                  onClick={(e) => {
                    try {
                      e.currentTarget.showPicker?.();
                    } catch {}
                  }}
                  onChange={(e) => {
                    setPublishedAt(e.target.value);
                    markDirty();
                  }}
                  className={clsx('w-full', 'px-3', 'py-1.5', 'text-xs', 'bg-[#090909]', 'border', 'border-[#242424]', 'rounded', 'text-white', 'focus:outline-none', 'focus:border-white', '[color-scheme:dark]', 'cursor-pointer')}
                />
              </div>
            </div>

            {/* Source Tracking System */}
            <div className={clsx('bg-[#111111]', 'border', 'border-[#1F1F1F]', 'rounded-md', 'p-4', 'space-y-3')}>
              <div className={clsx('flex', 'items-center', 'justify-between')}>
                <span className={clsx('text-xs', 'font-medium', 'text-white')}>Source Tracking</span>
                <label className={clsx('inline-flex', 'items-center', 'gap-1.5', 'text-[11px]', 'text-[#888888]', 'cursor-pointer')}>
                  <input
                    type="checkbox"
                    checked={sourcePublic}
                    onChange={(e) => {
                      setSourcePublic(e.target.checked);
                      markDirty();
                    }}
                    className="accent-white"
                  />
                  <span>Show publicly</span>
                </label>
              </div>

              <div>
                <label className={clsx('block', 'text-[11px]', 'text-[#888888]', 'mb-1')}>Discovery Platform</label>
                <DarkSelect
                  value={sourcePlatform}
                  options={SUPPORTED_PLATFORMS}
                  ariaLabel="Discovery Platform"
                  onChange={(val) => {
                    setSourcePlatform(val);
                    markDirty();
                  }}
                />
              </div>

              <div>
                <label className={clsx('block', 'text-[11px]', 'text-[#888888]', 'mb-1')}>Original Post URL</label>
                <input
                  type="url"
                  value={sourceUrl}
                  onChange={(e) => {
                    setSourceUrl(e.target.value);
                    markDirty();
                  }}
                  placeholder="https://..."
                  className={clsx('w-full', 'px-2.5', 'py-1.5', 'text-xs', 'bg-[#090909]', 'border', 'border-[#242424]', 'rounded', 'text-white', 'focus:outline-none', 'focus:border-white')}
                />
              </div>

              <div className={clsx('grid', 'grid-cols-2', 'gap-2')}>
                <div>
                  <label className={clsx('block', 'text-[11px]', 'text-[#888888]', 'mb-1')}>Creator / Author</label>
                  <input
                    type="text"
                    value={sourceAuthor}
                    onChange={(e) => {
                      setSourceAuthor(e.target.value);
                      markDirty();
                    }}
                    placeholder="@handle"
                    className={clsx('w-full', 'px-2.5', 'py-1.5', 'text-xs', 'bg-[#090909]', 'border', 'border-[#242424]', 'rounded', 'text-white', 'focus:outline-none', 'focus:border-white')}
                  />
                </div>
                <div>
                  <label className={clsx('block', 'text-[11px]', 'text-[#888888]', 'mb-1')}>Discovery Date</label>
                  <input
                    type="date"
                    value={sourceDate}
                    onClick={(e) => {
                      try {
                        e.currentTarget.showPicker?.();
                      } catch {}
                    }}
                    onChange={(e) => {
                      setSourceDate(e.target.value);
                      markDirty();
                    }}
                    className={clsx('w-full', 'px-2.5', 'py-1.5', 'text-xs', 'bg-[#090909]', 'border', 'border-[#242424]', 'rounded', 'text-white', 'focus:outline-none', 'focus:border-white', '[color-scheme:dark]', 'cursor-pointer')}
                  />
                </div>
              </div>

              <div>
                <label className={clsx('block', 'text-[11px]', 'text-[#888888]', 'mb-1')}>
                  Personal Notes (always private)
                </label>
                <textarea
                  rows={3}
                  value={sourceNotes}
                  onChange={(e) => {
                    setSourceNotes(e.target.value);
                    markDirty();
                  }}
                  placeholder="Why this caught my attention, follow-up questions..."
                  className={clsx('w-full', 'px-2.5', 'py-1.5', 'text-xs', 'bg-[#090909]', 'border', 'border-[#242424]', 'rounded', 'text-white', 'focus:outline-none', 'focus:border-white', 'resize-y')}
                />
              </div>
            </div>

            {/* Audio Recording & Attachment */}
            <div className={clsx('bg-[#111111]', 'border', 'border-[#1F1F1F]', 'rounded-md', 'p-4', 'space-y-2.5')}>
              <span className={clsx('block', 'text-xs', 'font-medium', 'text-white')}>Audio Companion</span>
              <p className={clsx('text-[11px]', 'text-[#888888]')}>
                Record voice thoughts directly or attach an audio file.
              </p>
              <AudioRecorder
                audioUrl={audioUrl}
                onChange={(url, duration) => {
                  setAudioUrl(url);
                  setAudioDuration(duration);
                  markDirty();
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Media Library Picker Modal */}
      <MediaPickerModal
        isOpen={Boolean(mediaModalTarget)}
        onClose={() => setMediaModalTarget(null)}
        filterType="image"
        onSelect={(url) => {
          if (mediaModalTarget === 'cover') {
            setCoverImageUrl(url);
            markDirty();
          } else if (mediaModalTarget === 'inline' && editor) {
            editor.chain().focus().setImage({ src: url }).run();
          } else if (mediaModalTarget === 'replace-inline' && editor) {
            editor.chain().focus().updateAttributes('image', { src: url }).run();
            markDirty();
          }
        }}
      />

      {/* Editorial Preview Modal */}
      {showPreview && (
        <div className={clsx('fixed', 'inset-0', 'z-50', 'bg-black/85', 'overflow-y-auto', 'px-4', 'py-10')}>
          <div className={clsx('max-w-[740px]', 'mx-auto', 'bg-white', 'text-[#111111]', 'rounded-md', 'p-6', 'sm:p-12', 'relative')}>
            <button
              type="button"
              onClick={() => setShowPreview(false)}
              aria-label="Close preview"
              className={clsx('absolute', 'top-5', 'right-5', 'text-[#777777]', 'hover:text-[#111111]', 'cursor-pointer')}
            >
              <X size={20} />
            </button>

            <p className={clsx('text-[11px]', 'font-mono', 'uppercase', 'tracking-[0.14em]', 'text-[#777777]', 'mb-6')}>
              Live Publication Preview
            </p>

            {coverImageUrl && (
              <figure className="mb-7">
                <img
                  src={coverImageUrl}
                  alt={title}
                  className={clsx('w-full', 'rounded-md', 'max-h-[420px]', 'object-cover')}
                />
              </figure>
            )}

            <header className={clsx('space-y-3', 'pb-6', 'border-b', 'border-[#E7E7E7]')}>
              <div className={clsx('flex', 'flex-wrap', 'items-center', 'gap-x-1.5', 'gap-y-1', 'text-xs', 'text-[#777777]')}>
                {availableTopics
                  .filter((t) => selectedTopicIds.includes(t.id))
                  .map((t, idx) => (
                    <React.Fragment key={t.id}>
                      {idx > 0 && <span aria-hidden="true">·</span>}
                      <span className={clsx('font-bold', 'text-[#111111]')}>{t.name}</span>
                    </React.Fragment>
                  ))}
                {selectedTopicIds.length > 0 && <span aria-hidden="true">·</span>}
                <span className="font-medium">
                  {formatDate(publishedAt || new Date().toISOString(), {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                  })}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-medium">
                  {calculateReadingTime(editor ? editor.getJSON() : contentJson)} min read
                </span>
              </div>

              <h1 className={clsx('text-3xl', 'sm:text-[38px]', 'font-bold', 'tracking-[-0.03em]', 'text-[#111111]', 'leading-[1.12]')}>
                {title || 'Untitled Article'}
              </h1>

              {description && (
                <p className={clsx('text-base', 'sm:text-lg', 'font-medium', 'text-[#555555]', 'leading-snug')}>
                  {description}
                </p>
              )}
            </header>

            <div className="mt-7">
              <ArticleContent contentJson={editor ? editor.getJSON() : contentJson} />
            </div>

            {audioUrl && (
              <div className={clsx('mt-10', 'pt-6', 'border-t', 'border-[#E7E7E7]', 'space-y-1')}>
                <span className={clsx('block', 'text-[11px]', 'font-bold', 'uppercase', 'tracking-wider', 'text-[#777777]')}>
                  Audio Note
                </span>
                <CustomAudioPlayer src={audioUrl} initialDuration={audioDuration || 0} theme="light" />
              </div>
            )}

            {selectedTags.length > 0 && (
              <div className={clsx('mt-10', 'pt-6', 'border-t', 'border-[#E7E7E7]', 'flex', 'flex-wrap', 'items-center', 'gap-2')}>
                <span className={clsx('text-xs', 'text-[#777777]', 'mr-1')}>Tags:</span>
                {selectedTags.map((tag) => (
                  <span
                    key={tag}
                    className={clsx('px-2.5', 'py-1', 'text-xs', 'bg-[#F5F5F3]', 'border', 'border-[#E7E7E7]', 'rounded', 'text-[#111111]')}
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}

            {sourcePublic && (sourceUrl || sourceAuthor || sourcePlatform) && (
              <aside className={clsx('mt-8', 'p-5', 'bg-[#F5F5F3]', 'border', 'border-[#E7E7E7]', 'rounded-md', 'space-y-2')}>
                <p className={clsx('text-xs', 'font-medium', 'uppercase', 'tracking-[0.12em]', 'text-[#777777]')}>
                  Discovery Source
                </p>
                <div className={clsx('text-sm', 'text-[#111111]', 'flex', 'flex-wrap', 'items-center', 'gap-x-3', 'gap-y-1')}>
                  <span>
                    Discovered on <strong>{sourcePlatform}</strong>
                  </span>
                  {sourceAuthor && (
                    <>
                      <span className="text-[#777777]">·</span>
                      <span>by {sourceAuthor}</span>
                    </>
                  )}
                  {sourceDate && (
                    <>
                      <span className="text-[#777777]">·</span>
                      <span className="text-[#777777]">{sourceDate}</span>
                    </>
                  )}
                </div>
                {sourceUrl && (
                  <a
                    href={sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={clsx('inline-block', 'text-xs', 'font-medium', 'text-[#111111]', 'underline', 'underline-offset-4', 'break-all')}
                  >
                    View original post →
                  </a>
                )}
              </aside>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
