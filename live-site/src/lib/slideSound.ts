import { formatSeconds, MAX_SLIDE_SECONDS } from "@/lib/storySlides";

const RATE = 32_000;
const KBPS = 64;
const MAX_INPUT_BYTES = 40 * 1024 * 1024;

const tooLong = (secs: number) => new Error(`This sound lasts ${formatSeconds(secs)}. A slide can have at most 3 minutes, so cut it shorter or split it over more slides.`);

function fileSeconds(file: Blob): Promise<number | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    const done = (secs: number | null) => { clearTimeout(timer); URL.revokeObjectURL(url); resolve(secs); };
    const timer = setTimeout(() => done(null), 5000);
    audio.preload = "metadata";
    audio.onloadedmetadata = () => done(Number.isFinite(audio.duration) ? audio.duration : null);
    audio.onerror = () => done(null);
    audio.src = url;
  });
}

/**
 * Turns any sound the browser can read (a recording, MP3, M4A, WAV) into a small mono MP3.
 * Phones record in different formats that not every other phone can play; MP3 plays everywhere.
 */
export async function toSlideSound(file: Blob): Promise<{ mp3: Blob; secs: number }> {
  if (file.size > MAX_INPUT_BYTES) throw new Error("This sound file is larger than 40 MB. Use a shorter one.");
  // Checked before decoding, because a very long file would fill the phone's memory.
  const known = await fileSeconds(file);
  if (known && known > MAX_SLIDE_SECONDS + 1) throw tooLong(known);

  const ctx = new AudioContext();
  let source: AudioBuffer;
  try {
    source = await ctx.decodeAudioData(await file.arrayBuffer());
  } catch {
    throw new Error("This sound couldn't be read. Use an MP3, M4A or WAV file.");
  } finally {
    void ctx.close();
  }
  if (source.duration > MAX_SLIDE_SECONDS + 1) throw tooLong(source.duration);
  if (source.duration < 0.3) throw new Error("There is no sound in this one. Please try again.");

  const mono = new OfflineAudioContext(1, Math.ceil(source.duration * RATE), RATE);
  const node = mono.createBufferSource();
  node.buffer = source;
  node.connect(mono.destination);
  node.start();
  const samples = (await mono.startRendering()).getChannelData(0);

  const { Mp3Encoder } = await import("@breezystack/lamejs");
  const encoder = new Mp3Encoder(1, RATE, KBPS);
  const parts: Uint8Array[] = [];
  const BLOCK = 1152;
  const pcm = new Int16Array(BLOCK);
  for (let i = 0, n = 0; i < samples.length; i += BLOCK, n++) {
    const size = Math.min(BLOCK, samples.length - i);
    for (let j = 0; j < size; j++) {
      const v = Math.max(-1, Math.min(1, samples[i + j]));
      pcm[j] = v < 0 ? v * 0x8000 : v * 0x7fff;
    }
    const out = encoder.encodeBuffer(pcm.subarray(0, size));
    if (out.length) parts.push(new Uint8Array(out));
    // Let the page breathe, so the spinner keeps turning.
    if (n % 200 === 199) await new Promise((r) => setTimeout(r));
  }
  const end = encoder.flush();
  if (end.length) parts.push(new Uint8Array(end));
  return { mp3: new Blob(parts as BlobPart[], { type: "audio/mpeg" }), secs: Math.min(MAX_SLIDE_SECONDS, Math.max(1, Math.round(source.duration))) };
}
