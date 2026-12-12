'use client'

import { useEffect, useRef, useState } from 'react'

import { formatDuration } from '@/lib/content/format'

type Sentence = { text: string; start: number; end: number }
type Props = { audio: { url: string; duration: number; sentences: Sentence[] } | null }

const SPEEDS = [1, 1.25, 1.5, 1.75, 2]

/** Two-minute audio brief with a sentence-synced transcript (R12: per-sentence timings). */
export function AudioBrief({ audio }: Props) {
  const ref = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [speed, setSpeed] = useState(1)
  const [follow, setFollow] = useState(true)
  const nowRef = useRef<HTMLButtonElement | null>(null)

  const sentences = audio?.sentences ?? []
  const current = sentences.findIndex((s) => time >= s.start && time < s.end)

  useEffect(() => {
    if (follow && playing) nowRef.current?.scrollIntoView({ block: 'nearest' })
  }, [current, follow, playing])

  useEffect(() => {
    const stop = () => setFollow(false)
    window.addEventListener('wheel', stop, { passive: true })
    window.addEventListener('touchmove', stop, { passive: true })
    return () => {
      window.removeEventListener('wheel', stop)
      window.removeEventListener('touchmove', stop)
    }
  }, [])

  if (!audio) {
    return (
      <div className="player">
        <p className="audio-missing">Audio brief coming soon. The brief and full text below are ready to read.</p>
      </div>
    )
  }

  const el = () => ref.current!
  const seek = (t: number) => {
    el().currentTime = Math.max(0, Math.min(audio.duration, t))
    setTime(el().currentTime)
  }

  return (
    <div>
      <div className="player">
        <audio
          ref={ref}
          src={audio.url}
          preload="metadata"
          onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
        />
        <button className="play" type="button" aria-label={playing ? 'Pause audio brief' : 'Play audio brief'} onClick={() => (playing ? el().pause() : el().play())}>
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
            {playing ? <path d="M4 3h3v12H4zM11 3h3v12h-3z" fill="currentColor" /> : <path d="M5 3l10 6-10 6z" fill="currentColor" />}
          </svg>
        </button>
        <div className="player-body">
          <div className="player-label">
            <b>Two-minute brief</b>
            <span>
              {formatDuration(time)} / {formatDuration(audio.duration)}
            </span>
          </div>
          <input
            className="progress"
            type="range"
            min={0}
            max={audio.duration}
            step={0.1}
            value={time}
            aria-label="Position in audio brief"
            aria-valuetext={`${formatDuration(time)} of ${formatDuration(audio.duration)}`}
            onChange={(e) => seek(Number(e.target.value))}
          />
        </div>
        <div className="player-tools">
          <button type="button" aria-label="Back 10 seconds" onClick={() => seek(time - 10)}>
            −10
          </button>
          <button type="button" aria-label="Forward 10 seconds" onClick={() => seek(time + 10)}>
            +10
          </button>
          <label className="sr-only" htmlFor="speed">
            Playback speed
          </label>
          <select
            id="speed"
            value={speed}
            onChange={(e) => {
              const v = Number(e.target.value)
              setSpeed(v)
              el().playbackRate = v
            }}
          >
            {SPEEDS.map((s) => (
              <option key={s} value={s}>
                {s}x
              </option>
            ))}
          </select>
        </div>
      </div>
      {sentences.length > 0 && (
        <details className="transcript">
          <summary className="sidehead">Transcript</summary>
          <p>
            {sentences.map((s, i) => (
              <button
                key={i}
                type="button"
                ref={i === current ? nowRef : undefined}
                className={i === current ? 'now' : undefined}
                onClick={() => {
                  seek(s.start)
                  setFollow(true)
                }}
              >
                {s.text}{' '}
              </button>
            ))}
          </p>
          {!follow && playing && (
            <button type="button" className="btn btn-quiet" onClick={() => setFollow(true)}>
              Back to now
            </button>
          )}
        </details>
      )}
    </div>
  )
}
