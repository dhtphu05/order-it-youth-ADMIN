"use client";

import { useState } from "react";
import { Package, RefreshCw, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function ProductPhoto({
  name,
  imageUrl,
  imageUrls,
  className,
  imageClassName,
  fallbackIcon: Icon = Package,
  showFallbackLabel = false,
}: {
  name: string;
  imageUrl?: string | null;
  imageUrls?: string[] | null;
  className?: string;
  imageClassName?: string;
  fallbackIcon?: LucideIcon;
  showFallbackLabel?: boolean;
}) {
  const [selectedUrl, setSelectedUrl] = useState<string>();
  const [failedUrls, setFailedUrls] = useState<string[]>([]);
  const cover = typeof imageUrl === "string" ? imageUrl.trim() : "";
  const gallery = Array.isArray(imageUrls)
    ? imageUrls
        .filter(
          (url): url is string =>
            typeof url === "string" && Boolean(url.trim()),
        )
        .map((url) => url.trim())
    : [];
  const sources = Array.from(
    new Set(gallery.length ? gallery : cover ? [cover] : []),
  );
  const index = Math.max(0, sources.indexOf(selectedUrl ?? ""));
  const current = sources[index];
  const visible =
    current && !failedUrls.includes(current) ? current : undefined;
  const hasGallery = sources.length > 1;
  const nextIndex = hasGallery ? (index + 1) % sources.length : 0;

  return (
    <div
      className={cn(
        "relative flex min-w-0 flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl bg-secondary text-primary",
        className,
      )}
    >
      {visible ? (
        <img
          src={visible}
          alt={hasGallery ? `${name} · Mặt ${index + 1}` : name}
          loading="lazy"
          className={cn(
            "absolute inset-0 block size-full object-contain",
            hasGallery && "pb-5",
            imageClassName,
          )}
          onError={() =>
            setFailedUrls((previous) =>
              previous.includes(visible) ? previous : [...previous, visible],
            )
          }
        />
      ) : (
        <div
          role="img"
          aria-label={`Chưa có ảnh ${name}`}
          className={cn(
            "flex flex-col items-center justify-center gap-2",
            hasGallery && "pb-5",
          )}
        >
          <Icon size={26} strokeWidth={1.5} aria-hidden="true" />
          {showFallbackLabel && (
            <span className="text-center text-[10px] font-medium text-secondary-foreground">
              {sources.length ? "Ảnh chưa sẵn sàng" : "Chưa có ảnh"}
            </span>
          )}
        </div>
      )}
      {hasGallery && (
        <button
          type="button"
          onClick={() => setSelectedUrl(sources[nextIndex])}
          aria-label={
            sources.length === 2
              ? `Xem mặt ${nextIndex + 1} của ${name}`
              : `Xem ảnh tiếp theo của ${name}`
          }
          title={`Xem mặt ${nextIndex + 1}`}
          className="absolute inset-0 flex min-h-11 min-w-11 items-end justify-center rounded-[inherit] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
        >
          <span className="mb-1 inline-flex max-w-full items-center gap-0.5 whitespace-nowrap rounded-md bg-card/95 px-0.5 py-0.5 text-[10px] font-medium leading-4 text-foreground shadow-sm">
            <span>
              Mặt {index + 1}/{sources.length}
            </span>
            <RefreshCw className="size-2.5 shrink-0" aria-hidden="true" />
          </span>
        </button>
      )}
    </div>
  );
}
