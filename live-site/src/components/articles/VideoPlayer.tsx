import { useState } from "react";
import { ExternalLink, Play } from "lucide-react";
import { parseVideoLink, videoLabel, videoState } from "@/lib/videoLinks";
import { cn } from "@/lib/utils";

interface VideoPlayerProps {
  url: string;
  liveAt: string | null;
  poster: string | null;
  title: string;
}

/** The article's photo with a play button. YouTube and the others load only after a press. */
const VideoPlayer = ({ url, liveAt, poster, title }: VideoPlayerProps) => {
  const [playing, setPlaying] = useState(false);
  const video = parseVideoLink(url);
  if (!video) return null;
  const article = { video_url: url, live_at: liveAt };
  const state = videoState(article);
  return (
    <figure className="mt-6">
      <div className={cn("relative mx-auto overflow-hidden rounded-lg bg-black", video.tall ? "aspect-[9/16] max-w-sm" : "aspect-video w-full")}>
        {playing ? (
          <iframe
            src={video.embed(window.location.hostname)}
            title={title}
            className="absolute inset-0 h-full w-full border-0"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        ) : (
          <button type="button" onClick={() => setPlaying(true)} className="group absolute inset-0 h-full w-full" aria-label={`Play: ${title}`}>
            {poster && <img src={poster} alt="" className="h-full w-full object-cover opacity-80 transition-opacity group-hover:opacity-100" />}
            <span className="absolute inset-0 flex items-center justify-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-accent text-accent-foreground shadow-lg transition-transform group-hover:scale-105">
                <Play className="ml-1 h-7 w-7 fill-current" />
              </span>
            </span>
            {state !== "video" && (
              <span className={cn("absolute left-3 top-3 rounded px-2 py-1 text-xs font-semibold", state === "live" ? "bg-red-600 text-white" : "bg-black/75 text-white")}>
                {videoLabel(article)}
              </span>
            )}
          </button>
        )}
      </div>
      <figcaption className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>{state === "upcoming" ? "The stream starts at this time, shown in your own time zone." : `Playing it loads the player from ${video.platform}.`}</span>
        <a href={video.url} target="_blank" rel="noopener noreferrer nofollow ugc" className="inline-flex items-center gap-1 text-accent hover:underline">
          Open on {video.platform} <ExternalLink className="h-3 w-3" />
        </a>
      </figcaption>
    </figure>
  );
};

export default VideoPlayer;
