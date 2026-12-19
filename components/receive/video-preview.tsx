"use client";

import { PlayIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export function VideoPreview({ src, name }: { src: string; name: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);
  const [needsPlay, setNeedsPlay] = useState(false);
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = true;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    const start = () => {
      video.muted = true;
      void video
        .play()
        .then(() => setStarted(true))
        .catch(() => setNeedsPlay(true));
    };

    video.addEventListener("loadeddata", start, { once: true });
    video.preload = "auto";
    video.load();
    return () => video.removeEventListener("loadeddata", start);
  }, [src]);

  function playFromPoster() {
    const video = videoRef.current;
    if (!video) return;
    video.muted = true;
    video.preload = "auto";
    void video
      .play()
      .then(() => {
        setStarted(true);
        setNeedsPlay(false);
      })
      .catch(() => setNeedsPlay(true));
  }

  if (broken) {
    return (
      <p className="px-3 py-4 text-sm text-muted-foreground">
        This preview cannot open. You can still download the file.
      </p>
    );
  }

  return (
    <div
      className="preview-shell relative aspect-video w-full overflow-hidden bg-black"
      data-started={started ? "true" : "false"}
      data-needs-play={needsPlay ? "true" : "false"}
    >
      <video
        ref={videoRef}
        className="preview-video h-full w-full bg-black object-contain"
        src={src}
        muted
        playsInline
        controls
        controlsList="nodownload"
        preload="none"
        aria-label={`Preview of ${name}`}
        onError={() => setBroken(true)}
      />
      <button
        type="button"
        className="preview-poster focus-ring absolute inset-0 flex flex-col items-center justify-center gap-2 bg-surface-2 px-4 text-foreground"
        onClick={playFromPoster}
        aria-label={`Play ${name}`}
      >
        <span className="flex size-11 items-center justify-center rounded-full bg-primary-solid text-primary-foreground">
          <PlayIcon className="size-5" />
        </span>
        <span className="max-w-full truncate text-xs text-muted-foreground">{name}</span>
      </button>
    </div>
  );
}
