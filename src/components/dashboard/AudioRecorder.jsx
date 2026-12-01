import React, { useState, useRef, useEffect } from 'react';
import { Mic, Square, Upload, Trash2 } from 'lucide-react';
import CustomAudioPlayer from '../shared/CustomAudioPlayer.jsx';

export default function AudioRecorder({ audioUrl, onChange }) {
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  async function startRecording() {
    setError('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Audio recording is not supported in this browser. Please upload an audio file instead.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
          ? 'audio/webm;codecs=opus'
          : MediaRecorder.isTypeSupported('audio/webm')
            ? 'audio/webm'
            : '';

      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (timerRef.current) clearInterval(timerRef.current);
        const blobType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: blobType });
        const ext = blobType.includes('mp4') ? 'm4a' : blobType.includes('ogg') ? 'ogg' : 'webm';
        const file = new File([blob], `recording-${Date.now()}.${ext}`, { type: blobType.split(';')[0] });
        await uploadAudioFile(file, elapsed);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setElapsed(0);
      timerRef.current = setInterval(() => {
        setElapsed((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
        setError('Microphone permission was denied. Please allow microphone access in your browser.');
      } else {
        setError('Could not access microphone. Please check your device settings.');
      }
    }
  }

  function stopRecording() {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
    setRecording(false);
  }

  async function uploadAudioFile(file, durationSeconds = 0) {
    setUploading(true);
    setError('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/dashboard/media', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to upload audio.');
        return;
      }
      onChange(data.media.url, durationSeconds);
    } catch {
      setError('Network error while uploading audio.');
    } finally {
      setUploading(false);
    }
  }

  function handleFileSelect(e) {
    const file = e.target.files?.[0];
    if (file) {
      uploadAudioFile(file, 0);
    }
    e.target.value = '';
  }

  function formatTimer(sec) {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        {!recording ? (
          <button
            type="button"
            onClick={startRecording}
            disabled={uploading}
            className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium border border-[#2A2A2A] rounded text-white hover:border-white transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Mic size={14} />
            <span>Record audio</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={stopRecording}
            className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium bg-white text-[#090909] rounded hover:opacity-90 transition-opacity cursor-pointer"
          >
            <Square size={12} />
            <span>Stop ({formatTimer(elapsed)})</span>
          </button>
        )}

        <label
          className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium border border-[#2A2A2A] rounded text-[#888888] hover:text-white hover:border-[#444444] transition-colors cursor-pointer ${
            recording || uploading ? 'opacity-50 pointer-events-none' : ''
          }`}
        >
          <Upload size={14} />
          <span>{uploading ? 'Uploading...' : 'Upload audio file'}</span>
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            disabled={recording || uploading}
            onChange={handleFileSelect}
            className="sr-only"
          />
        </label>

        {audioUrl && (
          <button
            type="button"
            onClick={() => onChange('', 0)}
            className="inline-flex items-center gap-1.5 text-xs text-[#888888] hover:text-red-400 transition-colors cursor-pointer"
          >
            <Trash2 size={13} />
            <span>Remove</span>
          </button>
        )}
      </div>

      {error && <p className="text-xs text-red-400">{error}</p>}

      {audioUrl && (
        <div className="pt-1">
          <CustomAudioPlayer src={audioUrl} theme="dark" />
        </div>
      )}
    </div>
  );
}
