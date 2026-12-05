import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  MousePointer,
  Hand,
  Square,
  Diamond,
  Circle,
  ArrowRight,
  Minus,
  Pencil,
  Type,
  Eraser,
  Undo2,
  Redo2,
  Download,
  Trash2,
  Save,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

const STORAGE_KEY = 'stl_sketchpad_v1';

const COLORS = [
  { id: 'ink', label: 'Ink', value: 'ink' },
  { id: 'blue', label: 'Blue', value: '#1971C2' },
  { id: 'red', label: 'Red', value: '#E03131' },
  { id: 'green', label: 'Green', value: '#2F9E44' },
  { id: 'amber', label: 'Amber', value: '#F08C00' },
];

const FONTS = [
  { id: 'Caveat, cursive', label: 'Hand', sample: 'Abc' },
  { id: 'Inter, sans-serif', label: 'Sans', sample: 'Abc' },
  { id: 'JetBrains Mono, monospace', label: 'Mono', sample: 'Abc' },
];

const TOOLS = [
  { id: 'select', label: 'Select (V)', icon: MousePointer, key: 'v' },
  { id: 'hand', label: 'Pan (H)', icon: Hand, key: 'h' },
  { id: 'rect', label: 'Rectangle (R)', icon: Square, key: 'r' },
  { id: 'diamond', label: 'Diamond (D)', icon: Diamond, key: 'd' },
  { id: 'ellipse', label: 'Ellipse (O)', icon: Circle, key: 'o' },
  { id: 'arrow', label: 'Arrow (A)', icon: ArrowRight, key: 'a' },
  { id: 'line', label: 'Line (L)', icon: Minus, key: 'l' },
  { id: 'pen', label: 'Draw (P)', icon: Pencil, key: 'p' },
  { id: 'text', label: 'Text (T)', icon: Type, key: 't' },
  { id: 'eraser', label: 'Eraser (E)', icon: Eraser, key: 'e' },
];

function resolveColor(c, isLight) {
  if (c === 'ink') return isLight ? '#111111' : '#FFFFFF';
  return c || (isLight ? '#111111' : '#FFFFFF');
}

let measureCtx = null;
function measureTextWidth(text, fontSize, fontFamily) {
  if (typeof document === 'undefined') return text.length * fontSize * 0.6;
  if (!measureCtx) {
    measureCtx = document.createElement('canvas').getContext('2d');
  }
  measureCtx.font = `600 ${fontSize}px ${fontFamily}`;
  return measureCtx.measureText(text).width;
}

function getElementBounds(el) {
  if (el.type === 'pen') {
    if (!el.points || el.points.length === 0) return { x: 0, y: 0, w: 0, h: 0 };
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const pt of el.points) {
      if (pt.x < minX) minX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y > maxY) maxY = pt.y;
    }
    return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
  }
  if (el.type === 'text') {
    const lines = (el.text || '').split('\n');
    const fontSize = el.fontSize || 26;
    const fontFamily = el.fontFamily || 'Caveat, cursive';
    const maxW = Math.max(24, ...lines.map((l) => measureTextWidth(l, fontSize, fontFamily)));
    const totalH = lines.length * fontSize * 1.25;
    return { x: el.x, y: el.y, w: maxW, h: totalH };
  }
  const x = Math.min(el.x, el.x2);
  const y = Math.min(el.y, el.y2);
  const w = Math.abs(el.x2 - el.x);
  const h = Math.abs(el.y2 - el.y);
  return { x, y, w, h };
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function hitTest(el, px, py) {
  const pad = 10;
  if (el.type === 'pen') {
    const pts = el.points || [];
    for (let i = 0; i < pts.length - 1; i++) {
      if (distToSegment(px, py, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y) <= pad) {
        return true;
      }
    }
    return pts.length === 1 && Math.hypot(px - pts[0].x, py - pts[0].y) <= pad;
  }
  if (el.type === 'line' || el.type === 'arrow') {
    return distToSegment(px, py, el.x, el.y, el.x2, el.y2) <= pad;
  }
  const b = getElementBounds(el);
  return px >= b.x - pad && px <= b.x + b.w + pad && py >= b.y - pad && py <= b.y + b.h + pad;
}

function drawElement(ctx, el, isLight) {
  const stroke = resolveColor(el.color, isLight);
  ctx.save();
  ctx.strokeStyle = stroke;
  ctx.fillStyle = stroke;
  ctx.lineWidth = el.strokeWidth || 2.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (el.type === 'rect') {
    const x = Math.min(el.x, el.x2);
    const y = Math.min(el.y, el.y2);
    const w = Math.abs(el.x2 - el.x);
    const h = Math.abs(el.y2 - el.y);
    const r = Math.min(8, w / 4, h / 4);
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.stroke();
  } else if (el.type === 'diamond') {
    const x = Math.min(el.x, el.x2);
    const y = Math.min(el.y, el.y2);
    const w = Math.abs(el.x2 - el.x);
    const h = Math.abs(el.y2 - el.y);
    const cx = x + w / 2;
    const cy = y + h / 2;
    ctx.beginPath();
    ctx.moveTo(cx, y);
    ctx.lineTo(x + w, cy);
    ctx.lineTo(cx, y + h);
    ctx.lineTo(x, cy);
    ctx.closePath();
    ctx.stroke();
  } else if (el.type === 'ellipse') {
    const x = Math.min(el.x, el.x2);
    const y = Math.min(el.y, el.y2);
    const w = Math.abs(el.x2 - el.x);
    const h = Math.abs(el.y2 - el.y);
    ctx.beginPath();
    ctx.ellipse(x + w / 2, y + h / 2, Math.max(1, w / 2), Math.max(1, h / 2), 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (el.type === 'line') {
    ctx.beginPath();
    ctx.moveTo(el.x, el.y);
    ctx.lineTo(el.x2, el.y2);
    ctx.stroke();
  } else if (el.type === 'arrow') {
    ctx.beginPath();
    ctx.moveTo(el.x, el.y);
    ctx.lineTo(el.x2, el.y2);
    ctx.stroke();

    const angle = Math.atan2(el.y2 - el.y, el.x2 - el.x);
    const headLen = Math.max(10, (el.strokeWidth || 2.5) * 4.5);
    ctx.beginPath();
    ctx.moveTo(el.x2, el.y2);
    ctx.lineTo(
      el.x2 - headLen * Math.cos(angle - Math.PI / 6),
      el.y2 - headLen * Math.sin(angle - Math.PI / 6)
    );
    ctx.moveTo(el.x2, el.y2);
    ctx.lineTo(
      el.x2 - headLen * Math.cos(angle + Math.PI / 6),
      el.y2 - headLen * Math.sin(angle + Math.PI / 6)
    );
    ctx.stroke();
  } else if (el.type === 'pen') {
    const pts = el.points || [];
    if (pts.length === 1) {
      ctx.beginPath();
      ctx.arc(pts[0].x, pts[0].y, (el.strokeWidth || 2.5) / 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (pts.length > 1) {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length - 1; i++) {
        const midX = (pts[i].x + pts[i + 1].x) / 2;
        const midY = (pts[i].y + pts[i + 1].y) / 2;
        ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
      }
      const last = pts[pts.length - 1];
      ctx.lineTo(last.x, last.y);
      ctx.stroke();
    }
  } else if (el.type === 'text') {
    const fontSize = el.fontSize || 24;
    const fontFamily = el.fontFamily || 'Caveat, cursive';
    ctx.font = `600 ${fontSize}px ${fontFamily}`;
    ctx.textBaseline = 'top';
    const lines = (el.text || '').split('\n');
    lines.forEach((line, idx) => {
      ctx.fillText(line, el.x, el.y + idx * fontSize * 1.25);
    });
  }

  ctx.restore();
}

export default function Sketchpad({ initialSketch = null }) {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const textInputRef = useRef(null);

  const [sketchId, setSketchId] = useState(initialSketch?.id || null);
  const [sketchTitle, setSketchTitle] = useState(initialSketch?.title || 'Untitled Sketch');
  const [isLight, setIsLight] = useState(() =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('dash-light')
  );
  const [tool, setTool] = useState('pen');
  const [color, setColor] = useState('ink');
  const [strokeWidth, setStrokeWidth] = useState(2.5);
  const [fontFamily, setFontFamily] = useState('Caveat, cursive');
  const [fontSize, setFontSize] = useState(26);

  const [elements, setElements] = useState(() => {
    if (initialSketch?.elements_json) {
      try {
        return JSON.parse(initialSketch.elements_json);
      } catch {
        return [];
      }
    }
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [history, setHistory] = useState([[]]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const [selectedId, setSelectedId] = useState(null);
  const [draftElement, setDraftElement] = useState(null);

  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);

  const [textEditor, setTextEditor] = useState(null); // { x, y, value }
  const [savingSketch, setSavingSketch] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const interactionRef = useRef({
    active: false,
    mode: null, // 'draw' | 'pan' | 'move' | 'erase'
    startScreenX: 0,
    startScreenY: 0,
    startWorldX: 0,
    startWorldY: 0,
    origPan: { x: 0, y: 0 },
    origEl: null,
  });

  // Sync with dashboard Light/Dark toggle
  useEffect(() => {
    const onThemeChange = (e) => setIsLight(Boolean(e.detail?.light));
    window.addEventListener('dash-theme-change', onThemeChange);
    return () => window.removeEventListener('dash-theme-change', onThemeChange);
  }, []);

  // Persist unsaved local buffer only when creating a new sketch
  useEffect(() => {
    if (sketchId) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(elements));
    } catch {}
  }, [elements, sketchId]);

  const commitHistory = useCallback(
    (nextElements) => {
      setElements(nextElements);
      setHistory((prev) => [...prev.slice(0, historyIndex + 1), nextElements].slice(-50));
      setHistoryIndex((prev) => Math.min(prev + 1, 49));
    },
    [historyIndex]
  );

  const handleUndo = useCallback(() => {
    if (historyIndex <= 0) return;
    const nextIdx = historyIndex - 1;
    setHistoryIndex(nextIdx);
    setElements(history[nextIdx] || []);
    setSelectedId(null);
  }, [history, historyIndex]);

  const handleRedo = useCallback(() => {
    if (historyIndex >= history.length - 1) return;
    const nextIdx = historyIndex + 1;
    setHistoryIndex(nextIdx);
    setElements(history[nextIdx] || []);
    setSelectedId(null);
  }, [history, historyIndex]);

  // Keyboard shortcuts
  useEffect(() => {
    function onKeyDown(e) {
      if (textEditor) return;
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }
      if ((e.key === 'Backspace' || e.key === 'Delete') && selectedId) {
        e.preventDefault();
        commitHistory(elements.filter((el) => el.id !== selectedId));
        setSelectedId(null);
        return;
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [textEditor, selectedId, elements, handleUndo, handleRedo, commitHistory]);

  // Redraw canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = container.getBoundingClientRect();
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Clear background
    ctx.fillStyle = isLight ? '#FFFFFF' : '#0D0D0D';
    ctx.fillRect(0, 0, rect.width, rect.height);

    // Subtle dot grid
    ctx.fillStyle = isLight ? '#E7E7E7' : '#1E1E1E';
    const gridStep = 24 * zoom;
    if (gridStep >= 10) {
      const startX = ((pan.x % gridStep) + gridStep) % gridStep;
      const startY = ((pan.y % gridStep) + gridStep) % gridStep;
      for (let gx = startX; gx < rect.width; gx += gridStep) {
        for (let gy = startY; gy < rect.height; gy += gridStep) {
          ctx.fillRect(gx, gy, 1.25, 1.25);
        }
      }
    }

    ctx.save();
    ctx.translate(pan.x, pan.y);
    ctx.scale(zoom, zoom);

    for (const el of elements) {
      if (textEditor?.editingId === el.id) continue;
      drawElement(ctx, el, isLight);
      if (el.id === selectedId) {
        const b = getElementBounds(el);
        const pad = 6;
        const bx = b.x - pad;
        const by = b.y - pad;
        const bw = b.w + pad * 2;
        const bh = b.h + pad * 2;
        ctx.save();
        ctx.strokeStyle = '#3B82F6';
        ctx.lineWidth = 1.25 / zoom;
        ctx.setLineDash([4 / zoom, 4 / zoom]);
        ctx.strokeRect(bx, by, bw, bh);
        ctx.setLineDash([]);

        if (el.type === 'text' || el.type === 'rect' || el.type === 'diamond' || el.type === 'ellipse') {
          const hs = 7 / zoom;
          const corners = [
            [bx, by],
            [bx + bw, by],
            [bx, by + bh],
            [bx + bw, by + bh],
          ];
          for (const [cx, cy] of corners) {
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(cx - hs / 2, cy - hs / 2, hs, hs);
            ctx.strokeRect(cx - hs / 2, cy - hs / 2, hs, hs);
          }
        }
        ctx.restore();
      }
    }

    if (draftElement) {
      drawElement(ctx, draftElement, isLight);
    }

    ctx.restore();
  }, [elements, draftElement, selectedId, textEditor, pan, zoom, isLight]);

  // Resize observer
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const ro = new ResizeObserver(() => {
      setZoom((z) => z); // trigger redraw
    });
    ro.observe(container);
    return () => ro.disconnect();
  }, []);

  function screenToWorld(clientX, clientY) {
    const rect = canvasRef.current.getBoundingClientRect();
    return {
      x: (clientX - rect.left - pan.x) / zoom,
      y: (clientY - rect.top - pan.y) / zoom,
    };
  }

  function commitTextEditor() {
    if (!textEditor) return;
    const trimmed = textEditor.value.trim();
    if (textEditor.editingId) {
      if (trimmed) {
        commitHistory(
          elements.map((el) =>
            el.id === textEditor.editingId ? { ...el, text: textEditor.value } : el
          )
        );
      } else {
        commitHistory(elements.filter((el) => el.id !== textEditor.editingId));
      }
    } else if (trimmed) {
      const newEl = {
        id: `el_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        type: 'text',
        x: textEditor.x,
        y: textEditor.y,
        text: textEditor.value,
        color,
        fontFamily,
        fontSize,
      };
      commitHistory([...elements, newEl]);
      setSelectedId(newEl.id);
    }
    setTextEditor(null);
  }

  function openTextEditorFor(el) {
    setSelectedId(el.id);
    setColor(el.color || 'ink');
    setFontFamily(el.fontFamily || 'Caveat, cursive');
    setFontSize(el.fontSize || 26);
    setTextEditor({ x: el.x, y: el.y, value: el.text || '', editingId: el.id });
    setTimeout(() => {
      textInputRef.current?.focus();
    }, 20);
  }

  function handleDoubleClick(e) {
    if (textEditor) return;
    const pt = screenToWorld(e.clientX, e.clientY);
    const hit = [...elements].reverse().find((el) => el.type === 'text' && hitTest(el, pt.x, pt.y));
    if (hit) {
      openTextEditorFor(hit);
    }
  }

  function getResizeHandleHit(el, px, py) {
    if (!el || !['text', 'rect', 'diamond', 'ellipse'].includes(el.type)) return null;
    const b = getElementBounds(el);
    const pad = 6;
    const bx = b.x - pad;
    const by = b.y - pad;
    const bw = b.w + pad * 2;
    const bh = b.h + pad * 2;
    const tol = 11 / zoom;
    const corners = [
      { id: 'nw', x: bx, y: by },
      { id: 'ne', x: bx + bw, y: by },
      { id: 'sw', x: bx, y: by + bh },
      { id: 'se', x: bx + bw, y: by + bh },
    ];
    for (const c of corners) {
      if (Math.abs(px - c.x) <= tol && Math.abs(py - c.y) <= tol) return c.id;
    }
    return null;
  }

  function handlePointerDown(e) {
    if (textEditor) {
      commitTextEditor();
      return;
    }

    const pt = screenToWorld(e.clientX, e.clientY);

    if (tool === 'text') {
      const hitText = [...elements].reverse().find((el) => el.type === 'text' && hitTest(el, pt.x, pt.y));
      if (hitText) {
        openTextEditorFor(hitText);
        return;
      }
      setSelectedId(null);
      setTextEditor({ x: pt.x, y: pt.y, value: '' });
      setTimeout(() => textInputRef.current?.focus(), 20);
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);

    if (tool === 'hand' || e.button === 1) {
      interactionRef.current = {
        active: true,
        mode: 'pan',
        startScreenX: e.clientX,
        startScreenY: e.clientY,
        origPan: { ...pan },
      };
      return;
    }

    if (tool === 'select') {
      if (selectedId) {
        const currentSelected = elements.find((el) => el.id === selectedId);
        const handle = getResizeHandleHit(currentSelected, pt.x, pt.y);
        if (handle && currentSelected) {
          interactionRef.current = {
            active: true,
            mode: 'resize',
            handle,
            startWorldX: pt.x,
            startWorldY: pt.y,
            origBounds: getElementBounds(currentSelected),
            origEl: structuredClone(currentSelected),
          };
          return;
        }
      }

      const hit = [...elements].reverse().find((el) => hitTest(el, pt.x, pt.y));
      setSelectedId(hit ? hit.id : null);
      if (hit) {
        if (hit.color) setColor(hit.color);
        if (hit.type === 'text') {
          if (hit.fontFamily) setFontFamily(hit.fontFamily);
          if (hit.fontSize) setFontSize(hit.fontSize);
        } else if (hit.strokeWidth) {
          setStrokeWidth(hit.strokeWidth);
        }
        interactionRef.current = {
          active: true,
          mode: 'move',
          startWorldX: pt.x,
          startWorldY: pt.y,
          origEl: structuredClone(hit),
        };
      }
      return;
    }

    if (tool === 'eraser') {
      interactionRef.current = { active: true, mode: 'erase' };
      const remaining = elements.filter((el) => !hitTest(el, pt.x, pt.y));
      if (remaining.length !== elements.length) {
        commitHistory(remaining);
      }
      return;
    }

    setSelectedId(null);
    const id = `el_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const base =
      tool === 'pen'
        ? { id, type: 'pen', points: [{ x: pt.x, y: pt.y }], color, strokeWidth }
        : { id, type: tool, x: pt.x, y: pt.y, x2: pt.x, y2: pt.y, color, strokeWidth };

    setDraftElement(base);
    interactionRef.current = {
      active: true,
      mode: 'draw',
      startWorldX: pt.x,
      startWorldY: pt.y,
    };
  }

  function handlePointerMove(e) {
    const state = interactionRef.current;
    if (!state.active) return;

    if (state.mode === 'pan') {
      setPan({
        x: state.origPan.x + (e.clientX - state.startScreenX),
        y: state.origPan.y + (e.clientY - state.startScreenY),
      });
      return;
    }

    const pt = screenToWorld(e.clientX, e.clientY);

    if (state.mode === 'resize' && state.origEl) {
      const orig = state.origEl;
      const b = state.origBounds;
      const h = state.handle;

      if (orig.type === 'text') {
        const origFontSize = orig.fontSize || 26;
        const dx = pt.x - state.startWorldX;
        const dy = pt.y - state.startWorldY;
        const signedDelta =
          h === 'se' ? (dx + dy) / 2 :
          h === 'nw' ? -(dx + dy) / 2 :
          h === 'ne' ? (dx - dy) / 2 :
          (-dx + dy) / 2;
        const baseDiag = Math.max(40, (b.w + b.h) / 2);
        const scale = Math.max(0.35, Math.min(4, (baseDiag + signedDelta) / baseDiag));
        const nextFontSize = Math.round(Math.max(10, Math.min(140, origFontSize * scale)));
        setFontSize(nextFontSize);

        setElements((prev) =>
          prev.map((el) => {
            if (el.id !== orig.id) return el;
            const ratio = nextFontSize / origFontSize;
            const newW = b.w * ratio;
            const newH = b.h * ratio;
            const nx = h === 'nw' || h === 'sw' ? orig.x + (b.w - newW) : orig.x;
            const ny = h === 'nw' || h === 'ne' ? orig.y + (b.h - newH) : orig.y;
            return { ...el, fontSize: nextFontSize, x: nx, y: ny };
          })
        );
        return;
      }

      // Shapes: rect, diamond, ellipse
      let nx1 = Math.min(orig.x, orig.x2);
      let ny1 = Math.min(orig.y, orig.y2);
      let nx2 = Math.max(orig.x, orig.x2);
      let ny2 = Math.max(orig.y, orig.y2);
      if (h === 'nw') { nx1 = pt.x; ny1 = pt.y; }
      else if (h === 'ne') { nx2 = pt.x; ny1 = pt.y; }
      else if (h === 'sw') { nx1 = pt.x; ny2 = pt.y; }
      else if (h === 'se') { nx2 = pt.x; ny2 = pt.y; }

      setElements((prev) =>
        prev.map((el) => (el.id === orig.id ? { ...el, x: nx1, y: ny1, x2: nx2, y2: ny2 } : el))
      );
      return;
    }

    if (state.mode === 'move' && state.origEl) {
      const dx = pt.x - state.startWorldX;
      const dy = pt.y - state.startWorldY;
      setElements((prev) =>
        prev.map((el) => {
          if (el.id !== state.origEl.id) return el;
          if (el.type === 'pen') {
            return {
              ...state.origEl,
              points: state.origEl.points.map((p) => ({ x: p.x + dx, y: p.y + dy })),
            };
          }
          if (el.type === 'text') {
            return { ...state.origEl, x: state.origEl.x + dx, y: state.origEl.y + dy };
          }
          return {
            ...state.origEl,
            x: state.origEl.x + dx,
            y: state.origEl.y + dy,
            x2: state.origEl.x2 + dx,
            y2: state.origEl.y2 + dy,
          };
        })
      );
      return;
    }

    if (state.mode === 'erase') {
      const remaining = elements.filter((el) => !hitTest(el, pt.x, pt.y));
      if (remaining.length !== elements.length) {
        setElements(remaining);
      }
      return;
    }

    if (state.mode === 'draw' && draftElement) {
      if (draftElement.type === 'pen') {
        setDraftElement((prev) => ({
          ...prev,
          points: [...prev.points, { x: pt.x, y: pt.y }],
        }));
      } else {
        setDraftElement((prev) => ({ ...prev, x2: pt.x, y2: pt.y }));
      }
    }
  }

  function handlePointerUp() {
    const state = interactionRef.current;
    if (!state.active) return;
    interactionRef.current.active = false;

    if (state.mode === 'draw' && draftElement) {
      commitHistory([...elements, draftElement]);
      setDraftElement(null);
    } else if (state.mode === 'move' || state.mode === 'resize') {
      commitHistory([...elements]);
    } else if (state.mode === 'erase') {
      commitHistory([...elements]);
    }
  }

  function renderExportCanvas() {
    if (elements.length === 0) return null;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const el of elements) {
      const b = getElementBounds(el);
      minX = Math.min(minX, b.x);
      minY = Math.min(minY, b.y);
      maxX = Math.max(maxX, b.x + b.w);
      maxY = Math.max(maxY, b.y + b.h);
    }
    const pad = 40;
    const width = Math.max(200, Math.ceil(maxX - minX + pad * 2));
    const height = Math.max(200, Math.ceil(maxY - minY + pad * 2));
    const offscreen = document.createElement('canvas');
    offscreen.width = width * 2;
    offscreen.height = height * 2;
    const ctx = offscreen.getContext('2d');
    ctx.scale(2, 2);
    ctx.fillStyle = isLight ? '#FFFFFF' : '#0D0D0D';
    ctx.fillRect(0, 0, width, height);
    ctx.translate(-minX + pad, -minY + pad);
    for (const el of elements) {
      drawElement(ctx, el, isLight);
    }
    return offscreen;
  }

  function handleExportPng() {
    const offscreen = renderExportCanvas();
    if (!offscreen) return;
    const link = document.createElement('a');
    link.download = `sketch-${Date.now()}.png`;
    link.href = offscreen.toDataURL('image/png');
    link.click();
  }

  async function handleSaveSketch() {
    if (elements.length === 0 || savingSketch) return;
    setSavingSketch(true);
    setStatusMsg('');
    try {
      const offscreen = renderExportCanvas();
      const thumbnailDataUrl = offscreen ? offscreen.toDataURL('image/png', 0.7) : '';
      const url = sketchId
        ? `/api/dashboard/sketches/${sketchId}`
        : '/api/dashboard/sketches';
      const method = sketchId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: sketchTitle.trim() || 'Untitled Sketch',
          elements,
          thumbnailDataUrl,
        }),
      });
      const data = await res.json();
      if (res.ok && data.sketch) {
        if (!sketchId) {
          setSketchId(data.sketch.id);
          window.history.replaceState(
            {},
            '',
            `/system-dash-scrolly-dashboard/sketchpad?id=${data.sketch.id}`
          );
          try {
            localStorage.removeItem(STORAGE_KEY);
          } catch {}
        }
        setStatusMsg('Saved');
        setTimeout(() => setStatusMsg(''), 2500);
      } else {
        setStatusMsg(data.error || 'Save failed');
      }
    } catch {
      setStatusMsg('Network error');
    } finally {
      setSavingSketch(false);
    }
  }

  return (
    <div className="flex flex-col h-[calc(100vh-8.5rem)] min-h-[540px] gap-3">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Tools Strip (Excalidraw-inspired) */}
        <div className="flex flex-wrap items-center gap-1 bg-[#111111] border border-[#1F1F1F] rounded-md p-1">
          {TOOLS.map((t) => {
            const Icon = t.icon;
            const active = tool === t.id;
            return (
              <button
                key={t.id}
                type="button"
                title={t.label}
                aria-label={t.label}
                onClick={() => setTool(t.id)}
                className={`p-2 rounded transition-colors cursor-pointer ${
                  active
                    ? 'bg-white text-[#090909]'
                    : 'text-[#888888] hover:text-white'
                }`}
              >
                <Icon size={15} />
              </button>
            );
          })}
        </div>

        {/* Style & Font Controls */}
        <div className="flex flex-wrap items-center gap-3 bg-[#111111] border border-[#1F1F1F] rounded-md px-3 py-1.5">
          {/* Colors */}
          <div className="flex items-center gap-1.5">
            {COLORS.map((c) => {
              const displayColor = resolveColor(c.value, isLight);
              const active = color === c.value;
              return (
                <button
                  key={c.id}
                  type="button"
                  title={c.label}
                  onClick={() => {
                    setColor(c.value);
                    if (selectedId) {
                      commitHistory(
                        elements.map((el) =>
                          el.id === selectedId ? { ...el, color: c.value } : el
                        )
                      );
                    }
                  }}
                  className={`w-4 h-4 rounded-full cursor-pointer border transition-transform ${
                    active ? 'scale-125 border-white ring-1 ring-[#888888]' : 'border-[#444444]'
                  }`}
                  style={{ backgroundColor: displayColor }}
                />
              );
            })}
          </div>

          <span className="w-px h-4 bg-[#242424]" />

          {/* Stroke Width */}
          <div className="flex items-center gap-1">
            {[
              { w: 2, fs: 20, label: 'S' },
              { w: 3.5, fs: 26, label: 'M' },
              { w: 5.5, fs: 36, label: 'L' },
            ].map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => {
                  setStrokeWidth(s.w);
                  setFontSize(s.fs);
                  if (selectedId) {
                    commitHistory(
                      elements.map((el) => {
                        if (el.id !== selectedId) return el;
                        return el.type === 'text'
                          ? { ...el, fontSize: s.fs }
                          : { ...el, strokeWidth: s.w };
                      })
                    );
                  }
                }}
                className={`px-1.5 py-0.5 text-[11px] rounded cursor-pointer ${
                  strokeWidth === s.w
                    ? 'bg-white text-[#090909] font-semibold'
                    : 'text-[#888888] hover:text-white'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <span className="w-px h-4 bg-[#242424]" />

          {/* Font Family Selector */}
          <div className="flex items-center gap-1">
            {FONTS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  setFontFamily(f.id);
                  if (selectedId) {
                    commitHistory(
                      elements.map((el) =>
                        el.id === selectedId && el.type === 'text'
                          ? { ...el, fontFamily: f.id }
                          : el
                      )
                    );
                  }
                }}
                style={{ fontFamily: f.id }}
                className={`px-2 py-0.5 text-xs rounded cursor-pointer ${
                  fontFamily === f.id
                    ? 'bg-white text-[#090909] font-semibold'
                    : 'text-[#888888] hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Save & Export Actions */}
        <div className="flex flex-wrap items-center gap-2">
          {statusMsg && <span className="text-xs text-[#888888]">{statusMsg}</span>}
          <input
            type="text"
            value={sketchTitle}
            onChange={(e) => setSketchTitle(e.target.value)}
            placeholder="Sketch title..."
            aria-label="Sketch title"
            className="w-36 sm:w-44 px-2.5 py-1.5 text-xs bg-[#111111] border border-[#1F1F1F] rounded text-white placeholder-[#666666] focus:outline-none focus:border-white"
          />
          <button
            type="button"
            onClick={handleSaveSketch}
            disabled={savingSketch || elements.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white text-[#090909] rounded hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-40"
          >
            <Save size={14} />
            <span>{savingSketch ? 'Saving...' : 'Save Sketch'}</span>
          </button>
          <button
            type="button"
            onClick={handleExportPng}
            disabled={elements.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#242424] rounded text-white hover:border-white transition-colors cursor-pointer disabled:opacity-40"
          >
            <Download size={14} />
            <span>Export PNG</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (elements.length > 0 && window.confirm('Clear entire canvas?')) {
                commitHistory([]);
                setSelectedId(null);
              }
            }}
            title="Clear canvas"
            className="p-1.5 text-[#888888] hover:text-red-400 transition-colors cursor-pointer"
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>

      {/* Canvas Workspace */}
      <div
        ref={containerRef}
        className="relative flex-1 border border-[#1F1F1F] rounded-md overflow-hidden select-none touch-none"
      >
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onDoubleClick={handleDoubleClick}
          className={`w-full h-full block ${
            tool === 'hand'
              ? 'cursor-grab active:cursor-grabbing'
              : tool === 'select'
                ? 'cursor-default'
                : tool === 'text'
                  ? 'cursor-text'
                  : 'cursor-crosshair'
          }`}
        />

        {/* Floating Selection Actions Bar (Edit Text / Delete) */}
        {selectedId && !textEditor && (() => {
          const sel = elements.find((el) => el.id === selectedId);
          if (!sel) return null;
          const b = getElementBounds(sel);
          const left = Math.max(8, b.x * zoom + pan.x);
          const top = Math.max(8, b.y * zoom + pan.y - 38);
          return (
            <div
              style={{ left: `${left}px`, top: `${top}px` }}
              className="absolute z-20 flex items-center gap-1.5 bg-[#111111] border border-[#242424] rounded px-2 py-1 text-xs"
            >
              {sel.type === 'text' && (
                <button
                  type="button"
                  onClick={() => openTextEditorFor(sel)}
                  className="px-2 py-0.5 text-white hover:opacity-80 cursor-pointer font-medium"
                >
                  Edit text
                </button>
              )}
              {sel.type === 'text' && <span className="text-[#333333]">|</span>}
              <button
                type="button"
                onClick={() => {
                  commitHistory(elements.filter((el) => el.id !== sel.id));
                  setSelectedId(null);
                }}
                className="px-1.5 py-0.5 text-red-400 hover:text-red-300 cursor-pointer"
              >
                Delete
              </button>
            </div>
          );
        })()}

        {/* Floating Inline Text Editor (auto-expands in width & height as you type) */}
        {textEditor && (() => {
          const lines = (textEditor.value || 'Type here...').split('\n');
          const scaledFontSize = fontSize * zoom;
          const autoWidth = Math.max(
            180,
            ...lines.map((line) => measureTextWidth(line || ' ', scaledFontSize, fontFamily) + 32)
          );
          const autoHeight = Math.max(
            scaledFontSize * 1.4,
            lines.length * scaledFontSize * 1.25 + 14
          );
          return (
            <textarea
              ref={textInputRef}
              value={textEditor.value}
              onChange={(e) => setTextEditor((prev) => ({ ...prev, value: e.target.value }))}
              onBlur={commitTextEditor}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.preventDefault();
                  commitTextEditor();
                }
              }}
              placeholder="Type here..."
              wrap="off"
              style={{
                left: `${textEditor.x * zoom + pan.x}px`,
                top: `${textEditor.y * zoom + pan.y}px`,
                width: `${autoWidth}px`,
                height: `${autoHeight}px`,
                fontFamily,
                fontSize: `${scaledFontSize}px`,
                lineHeight: 1.25,
                color: resolveColor(color, isLight),
              }}
              className="absolute z-20 bg-transparent border border-dashed border-[#3B82F6] rounded px-1 outline-none resize-none overflow-hidden font-semibold whitespace-pre"
            />
          );
        })()}

        {/* Bottom-Left Undo/Redo & Zoom */}
        <div className="absolute bottom-3 left-3 flex items-center gap-2">
          <div className="flex items-center gap-1 bg-[#111111] border border-[#1F1F1F] rounded px-1.5 py-1">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.25, Number((z - 0.1).toFixed(2))))}
              aria-label="Zoom out"
              className="p-1 text-[#888888] hover:text-white cursor-pointer"
            >
              <ZoomOut size={14} />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              className="px-1.5 text-[11px] font-mono text-white cursor-pointer"
              title="Reset zoom & pan"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(3, Number((z + 0.1).toFixed(2))))}
              aria-label="Zoom in"
              className="p-1 text-[#888888] hover:text-white cursor-pointer"
            >
              <ZoomIn size={14} />
            </button>
          </div>

          <div className="flex items-center gap-1 bg-[#111111] border border-[#1F1F1F] rounded px-1.5 py-1">
            <button
              type="button"
              onClick={handleUndo}
              disabled={historyIndex <= 0}
              aria-label="Undo"
              className="p-1 text-[#888888] hover:text-white cursor-pointer disabled:opacity-30"
            >
              <Undo2 size={14} />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={historyIndex >= history.length - 1}
              aria-label="Redo"
              className="p-1 text-[#888888] hover:text-white cursor-pointer disabled:opacity-30"
            >
              <Redo2 size={14} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
