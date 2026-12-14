/** Minimal PCM WAV handling: read clips, join them, and time each one. */
export type Wav = { sampleRate: number; channels: number; bitsPerSample: number; data: Buffer }

export function readWav(buf: Buffer): Wav {
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') throw new Error('not a WAV file')
  let fmt: Omit<Wav, 'data'> | null = null
  let off = 12
  while (off + 8 <= buf.length) {
    const id = buf.toString('ascii', off, off + 4)
    let size = buf.readUInt32LE(off + 4)
    const start = off + 8
    if (id === 'fmt ') {
      if (buf.readUInt16LE(start) !== 1) throw new Error('WAV is not PCM')
      fmt = { channels: buf.readUInt16LE(start + 2), sampleRate: buf.readUInt32LE(start + 4), bitsPerSample: buf.readUInt16LE(start + 14) }
    } else if (id === 'data') {
      if (!fmt) throw new Error('WAV data before format')
      // Streamed WAVs may carry a 0 or 0xFFFFFFFF size: take the rest of the file.
      if (size === 0 || start + size > buf.length) size = buf.length - start
      return { ...fmt, data: buf.subarray(start, start + size) }
    }
    off = start + size + (size % 2)
  }
  throw new Error('WAV has no data')
}

export function writeWav(w: Wav): Buffer {
  const h = Buffer.alloc(44)
  const blockAlign = (w.channels * w.bitsPerSample) / 8
  h.write('RIFF', 0, 'ascii')
  h.writeUInt32LE(36 + w.data.length, 4)
  h.write('WAVE', 8, 'ascii')
  h.write('fmt ', 12, 'ascii')
  h.writeUInt32LE(16, 16)
  h.writeUInt16LE(1, 20)
  h.writeUInt16LE(w.channels, 22)
  h.writeUInt32LE(w.sampleRate, 24)
  h.writeUInt32LE(w.sampleRate * blockAlign, 28)
  h.writeUInt16LE(blockAlign, 32)
  h.writeUInt16LE(w.bitsPerSample, 34)
  h.write('data', 36, 'ascii')
  h.writeUInt32LE(w.data.length, 40)
  return Buffer.concat([h, w.data])
}

const seconds = (w: Omit<Wav, 'data'>, bytes: number) => bytes / (w.sampleRate * w.channels * (w.bitsPerSample / 8))

/**
 * Joins clips with a short pause between them and returns each clip's start and
 * end in the joined file, rounded to hundredths of a second.
 */
export function joinWav(clips: Buffer[], pauseSeconds = 0.35): { wav: Buffer; timings: { start: number; end: number }[]; duration: number } {
  if (clips.length === 0) throw new Error('no audio clips')
  const parsed = clips.map(readWav)
  const first = parsed[0]
  for (const p of parsed) {
    if (p.sampleRate !== first.sampleRate || p.channels !== first.channels || p.bitsPerSample !== first.bitsPerSample) {
      throw new Error('audio clips have different formats')
    }
  }
  const blockAlign = (first.channels * first.bitsPerSample) / 8
  const pause = Buffer.alloc(Math.round(pauseSeconds * first.sampleRate) * blockAlign)
  const parts: Buffer[] = []
  const timings: { start: number; end: number }[] = []
  let bytes = 0
  parsed.forEach((p, i) => {
    if (i > 0) {
      parts.push(pause)
      bytes += pause.length
    }
    const start = seconds(first, bytes)
    parts.push(p.data)
    bytes += p.data.length
    timings.push({ start: Math.round(start * 100) / 100, end: Math.round(seconds(first, bytes) * 100) / 100 })
  })
  return { wav: writeWav({ ...first, data: Buffer.concat(parts) }), timings, duration: Math.round(seconds(first, bytes) * 10) / 10 }
}

/** Joins the clips Sarvam returns for one long request into one WAV. */
export const concatWav = (clips: Buffer[]) => (clips.length === 1 ? clips[0] : joinWav(clips, 0).wav)
