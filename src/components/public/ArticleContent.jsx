import React from 'react';
import { createLowlight, common } from 'lowlight';
import { isSafeUrl } from '../../lib/utils.js';

const lowlight = createLowlight(common);

function renderHastNode(node, key) {
  if (!node) return null;
  if (node.type === 'text') {
    return node.value;
  }
  if (node.type === 'element') {
    const props = { key };
    if (node.properties?.className) {
      props.className = Array.isArray(node.properties.className)
        ? node.properties.className.join(' ')
        : String(node.properties.className);
    }
    const children = (node.children || []).map((child, idx) =>
      renderHastNode(child, `${key}-${idx}`)
    );
    return React.createElement(node.tagName || 'span', props, children);
  }
  return null;
}

function renderTextWithMarks(node, key) {
  let element = <React.Fragment key={key}>{node.text || ''}</React.Fragment>;
  if (!Array.isArray(node.marks) || node.marks.length === 0) {
    return element;
  }

  for (let i = 0; i < node.marks.length; i++) {
    const mark = node.marks[i];
    switch (mark.type) {
      case 'bold':
        element = <strong key={`${key}-b-${i}`}>{element}</strong>;
        break;
      case 'italic':
        element = <em key={`${key}-i-${i}`}>{element}</em>;
        break;
      case 'underline':
        element = <u key={`${key}-u-${i}`}>{element}</u>;
        break;
      case 'strike':
        element = <s key={`${key}-s-${i}`}>{element}</s>;
        break;
      case 'code':
        element = <code key={`${key}-c-${i}`}>{element}</code>;
        break;
      case 'link': {
        const href = mark.attrs?.href || '';
        if (isSafeUrl(href)) {
          const isExternal = href.startsWith('http');
          element = (
            <a
              key={`${key}-a-${i}`}
              href={href}
              target={isExternal ? '_blank' : undefined}
              rel={isExternal ? 'noopener noreferrer' : undefined}
            >
              {element}
            </a>
          );
        }
        break;
      }
      default:
        break;
    }
  }
  return element;
}

function renderNode(node, key) {
  if (!node || typeof node !== 'object') return null;

  const children = Array.isArray(node.content)
    ? node.content.map((child, idx) => renderNode(child, `${key}-${idx}`))
    : null;

  switch (node.type) {
    case 'doc':
      return <>{children}</>;
    case 'paragraph':
      return <p key={key}>{children && children.length > 0 ? children : <br />}</p>;
    case 'heading': {
      const level = Math.min(3, Math.max(1, Number(node.attrs?.level) || 2));
      const Tag = `h${level}`;
      return <Tag key={key}>{children}</Tag>;
    }
    case 'bulletList':
      return <ul key={key}>{children}</ul>;
    case 'orderedList':
      return (
        <ol key={key} start={node.attrs?.start || 1}>
          {children}
        </ol>
      );
    case 'listItem':
      return <li key={key}>{children}</li>;
    case 'blockquote':
      return <blockquote key={key}>{children}</blockquote>;
    case 'horizontalRule':
      return <hr key={key} />;
    case 'hardBreak':
      return <br key={key} />;
    case 'image': {
      const src = node.attrs?.src || '';
      if (!isSafeUrl(src)) return null;
      return (
        <figure key={key}>
          <img
            src={src}
            alt={node.attrs?.alt || ''}
            title={node.attrs?.title || undefined}
            loading="lazy"
          />
          {node.attrs?.title && (
            <figcaption className="text-xs text-[#777777] mt-2 text-center">
              {node.attrs.title}
            </figcaption>
          )}
        </figure>
      );
    }
    case 'codeBlock': {
      const lang = node.attrs?.language || '';
      const rawCode = (node.content || []).map((c) => c.text || '').join('');
      let highlighted = null;
      try {
        const tree =
          lang && lowlight.registered(lang)
            ? lowlight.highlight(lang, rawCode)
            : lowlight.highlightAuto(rawCode);
        highlighted = (tree.children || []).map((child, idx) =>
          renderHastNode(child, `${key}-hl-${idx}`)
        );
      } catch {
        highlighted = rawCode;
      }

      return (
        <pre key={key}>
          <code className={lang ? `language-${lang}` : undefined}>{highlighted}</code>
        </pre>
      );
    }
    case 'text':
      return renderTextWithMarks(node, key);
    default:
      return children ? <div key={key}>{children}</div> : null;
  }
}

export default function ArticleContent({ contentJson }) {
  let doc = contentJson;
  if (typeof contentJson === 'string') {
    try {
      doc = JSON.parse(contentJson);
    } catch {
      doc = { type: 'doc', content: [] };
    }
  }

  return <div className="editorial-prose">{renderNode(doc, 'root')}</div>;
}
