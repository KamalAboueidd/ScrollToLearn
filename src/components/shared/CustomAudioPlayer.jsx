import React, { useState, useRef, useEffect } from 'react';
import { Play, Pause, Volume2, VolumeX } from 'lucide-react';

function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function CustomAudioPlayer({ src, theme = 'dark', initialDuration = 0 }) {
  const audioRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(initialDuration || 0);
  const [audioError, setAudioError] = useState('');

  useEffect(() => {
    setPlaying(false);
    setCurrentTime(0);
    setDuration(initialDuration || 0);
    setAudioError('');
  }, [src, initialDuration]);

  function togglePlay() {
    const audio = audioRef.current;
    if (!audio) return;
    setAudioError('');
    if (audio.paused) {
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          setAudioError('Unable to play this audio format on this device.');
          setPlaying(false);
        });
      }
    } else {
      audio.pause();
    }
  }

  function toggleMute() {
    const audio = audioRef.current;
    if (!audio) return;
    audio.muted = !audio.muted;
    setMuted(audio.muted);
  }

  function handleSeek(e) {
    const audio = audioRef.current;
    if (!audio || !duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    audio.currentTime = ratio * duration;
    setCurrentTime(audio.currentTime);
  }

  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const isDark = theme === 'dark';

  return (
    <div className="space-y-1.5">
      <div
        className={`audio-player-root flex items-center gap-3 py-2 ${
          isDark ? 'text-white' : 'text-[#111111]'
        }`}
      >
        <audio
          ref={audioRef}
          src={src}
          preload="metadata"
          playsInline
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => {
            setPlaying(false);
            setCurrentTime(0);
          }}
          onError={() => {
            setPlaying(false);
            setAudioError('Unable to load or play this audio on this device.');
          }}
          onTimeUpdate={(e) => {
            const el = e.currentTarget;
            if (Number.isFinite(el.duration) && el.duration > 0 && duration !== el.duration) {
              setDuration(el.duration);
            }
            setCurrentTime(el.currentTime);
          }}
          onDurationChange={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) setDuration(d);
          }}
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) setDuration(d);
          }}
        />

        <button
          type="button"
          onClick={togglePlay}
          aria-label={playing ? 'Pause audio' : 'Play audio'}
          className={`audio-play-btn w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-opacity hover:opacity-85 cursor-pointer ${
            isDark ? 'bg-white text-[#090909]' : 'bg-[#111111] text-white'
          }`}
        >
          {playing ? <Pause size={13} /> : <Play size={13} className="ml-0.5" />}
        </button>

        <span
          className={`audio-time text-[11px] font-mono tabular-nums shrink-0 ${
            isDark ? 'text-[#888888]' : 'text-[#777777]'
          }`}
        >
          {duration > 0 ? `${formatTime(currentTime)} / ${formatTime(duration)}` : formatTime(currentTime)}
        </span>

        <div
          role="slider"
          tabIndex={0}
          aria-label="Audio progress"
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={Math.round(currentTime)}
          onClick={handleSeek}
          className={`audio-track flex-1 h-1.5 rounded-full overflow-hidden cursor-pointer ${
            isDark ? 'bg-[#1F1F1F]' : 'bg-[#E7E7E7]'
          }`}
        >
          <div
            className={`audio-progress h-full transition-all duration-100 ${
              isDark ? 'bg-white' : 'bg-[#111111]'
            }`}
            style={{ width: `${progress}%` }}
          />
        </div>

        <button
          type="button"
          onClick={toggleMute}
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          className={`audio-mute-btn transition-opacity hover:opacity-100 opacity-70 cursor-pointer shrink-0 ${
            isDark ? 'text-white' : 'text-[#111111]'
          }`}
        >
          {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
        </button>
      </div>

      {audioError && <p className="text-xs text-red-500">{audioError}</p>}
    </div>
  );
}
