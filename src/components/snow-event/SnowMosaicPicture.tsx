import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { snowApi, type SnowChapter } from '@/api/snowEvent';

export default function SnowMosaicPicture({
  chapter,
  preview,
}: {
  chapter: SnowChapter;
  preview?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const images = useRef(new Map<number, HTMLImageElement>());
  const requests = useRef(new Map<number, AbortController>());
  const [failed, setFailed] = useState<ReadonlySet<number>>(new Set());
  const [revision, setRevision] = useState(0);
  const indices = chapter.tiles.join(',');

  useEffect(
    () => () => {
      for (const request of requests.current.values()) request.abort();
      requests.current.clear();
      images.current.clear();
    },
    [],
  );

  useEffect(() => {
    const opened = new Set(indices ? indices.split(',').map(Number) : []);
    for (const [index, request] of requests.current) {
      if (!opened.has(index)) {
        request.abort();
        requests.current.delete(index);
      }
    }
    for (const index of images.current.keys()) {
      if (!opened.has(index)) {
        images.current.delete(index);
      }
    }
    for (const index of opened) {
      if (requests.current.size >= 4) break;
      if (images.current.has(index) || requests.current.has(index) || failed.has(index)) continue;
      const request = new AbortController();
      requests.current.set(index, request);
      void (async () => {
        try {
          const blob = await snowApi.tile(chapter.id, index, request.signal, preview);
          if (request.signal.aborted) return;
          const url = URL.createObjectURL(blob);
          try {
            const image = new Image();
            image.src = url;
            await image.decode();
            if (!request.signal.aborted) {
              images.current.set(index, image);
              setRevision((value) => value + 1);
            }
          } finally {
            URL.revokeObjectURL(url);
          }
        } catch {
          if (!request.signal.aborted) setFailed((previous) => new Set(previous).add(index));
        } finally {
          if (requests.current.get(index) === request) requests.current.delete(index);
        }
      })();
    }
  }, [indices, chapter.id, preview, revision, failed]);

  // Composite in source pixels, then scale the single picture. Adjacent tiles share
  // one raster edge even on a screen with a fractional device pixel ratio.
  useLayoutEffect(() => {
    const surface = canvas.current;
    const ctx = surface?.getContext('2d');
    if (!surface || !ctx) return;
    ctx.clearRect(0, 0, surface.width, surface.height);
    const open = new Set(indices.split(',').filter(Boolean).map(Number));
    for (const index of open) {
      const image = images.current.get(index);
      if (!image) continue;
      const column = index % chapter.columns;
      const row = Math.floor(index / chapter.columns);
      const left = Math.round((column * surface.width) / chapter.columns);
      const top = Math.round((row * surface.height) / chapter.rows);
      const right = Math.round(((column + 1) * surface.width) / chapter.columns);
      const bottom = Math.round(((row + 1) * surface.height) / chapter.rows);
      const width = right - left;
      const height = bottom - top;
      ctx.drawImage(image, left, top, width, height);
      // Let frost soften only the edges bordering undiscovered pieces.
      // At completion every source pixel remains opaque.
      const rim = Math.min(width, height) * 0.075;
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      const soften = (x: number, y: number, dx: number, dy: number) => {
        const fade = ctx.createLinearGradient(x, y, x + dx, y + dy);
        fade.addColorStop(0, 'rgba(0,0,0,.62)');
        fade.addColorStop(1, 'transparent');
        ctx.fillStyle = fade;
        ctx.fillRect(left, top, width, height);
      };
      if (column > 0 && !open.has(index - 1)) soften(left, top, rim, 0);
      if (column + 1 < chapter.columns && !open.has(index + 1)) soften(right, top, -rim, 0);
      if (row > 0 && !open.has(index - chapter.columns)) soften(left, top, 0, rim);
      if (row + 1 < chapter.rows && !open.has(index + chapter.columns))
        soften(left, bottom, 0, -rim);
      ctx.restore();
    }
  }, [indices, revision, chapter.columns, chapter.rows, chapter.image_width, chapter.image_height]);

  const missing = chapter.tiles.filter((index) => failed.has(index)).length;
  const loading = chapter.tiles.some((index) => !images.current.has(index) && !failed.has(index));
  return (
    <div className="sm-art">
      <div
        className={chapter.count ? 'sm-picture' : 'sm-picture sm-picture-empty'}
        role={chapter.count ? 'img' : undefined}
        aria-label={
          chapter.count
            ? `Иллюстрация главы «${chapter.title}», открыто ${chapter.count} из ${chapter.total}`
            : undefined
        }
        style={{ aspectRatio: `${chapter.image_width}/${chapter.image_height}` }}
      >
        {chapter.count ? (
          <canvas
            ref={canvas}
            width={chapter.image_width}
            height={chapter.image_height}
            aria-hidden="true"
          />
        ) : (
          <p>Первый фрагмент появится после игры</p>
        )}
      </div>
      {missing > 0 ? (
        <div className="sm-art-status" role="status">
          <span>Часть иллюстрации не загрузилась</span>
          <button type="button" className="se-secondary" onClick={() => setFailed(new Set())}>
            Повторить
          </button>
        </div>
      ) : (
        loading && (
          <p className="sm-art-status" role="status">
            Загружаем фрагменты…
          </p>
        )
      )}
    </div>
  );
}
