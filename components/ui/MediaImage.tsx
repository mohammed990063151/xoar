"use client";

import NextImage, { type ImageProps } from "next/image";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";

type LoadStatus = "loading" | "loaded" | "error";

export interface MediaImageProps extends ImageProps {
  readonly fallbackSrc?: string;
  readonly showLoader?: boolean;
}

function srcKey(src: ImageProps["src"]): string {
  if (typeof src === "string") return src;
  if (typeof src === "object" && src !== null && "src" in src) {
    return String(src.src);
  }
  return "static";
}

export function MediaImage({
  className,
  onLoad,
  onError,
  alt,
  src,
  fill,
  fallbackSrc,
  showLoader = true,
  priority,
  preload,
  loading,
  ...rest
}: MediaImageProps): React.ReactElement {
  const [status, setStatus] = useState<LoadStatus>("loading");
  const [attempt, setAttempt] = useState(0);
  const [useFallback, setUseFallback] = useState(false);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const activeSrc = useFallback && fallbackSrc ? fallbackSrc : src;
  useEffect(() => {
    setStatus("loading");
    setAttempt(0);
    setUseFallback(false);
  }, [srcKey(src)]);

  useEffect(() => {
    const node = imageRef.current;
    if (node?.complete && node.naturalWidth > 0) {
      setStatus("loaded");
    }
  }, [activeSrc, attempt]);

  return (
    <span
      className={cn(
        "media-image",
        fill ? "media-image--fill" : "media-image--intrinsic",
        !fill && className,
      )}
      data-status={status}
      aria-busy={status === "loading"}
    >
      {showLoader && status === "loading" ? (
        <span className="media-image__loader" aria-hidden="true">
          <span className="media-image__spinner" />
        </span>
      ) : null}

      {status === "error" && !useFallback ? (
        <span className="media-image__error" aria-hidden="true">
          !
        </span>
      ) : null}

      <NextImage
        {...rest}
        ref={imageRef}
        key={`${srcKey(activeSrc)}-${attempt}-${useFallback ? "fb" : "src"}`}
        src={activeSrc}
        alt={alt}
        fill={fill}
        priority={priority}
        preload={preload}
        loading={priority || preload ? loading : (loading ?? "lazy")}
        decoding={rest.decoding ?? "async"}
        className={cn("media-image__img", status === "loaded" && "is-ready", className)}
        onLoad={(event) => {
          setStatus("loaded");
          onLoad?.(event);
        }}
        onError={(event) => {
          if (attempt < 2) {
            setAttempt((value) => value + 1);
            setStatus("loading");
            return;
          }
          if (fallbackSrc && !useFallback) {
            setUseFallback(true);
            setAttempt(0);
            setStatus("loading");
            return;
          }
          setStatus("error");
          onError?.(event);
        }}
      />
    </span>
  );
}
