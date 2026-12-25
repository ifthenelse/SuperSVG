import { type UIEvent, useEffect, useLayoutEffect, useRef, useState } from "react";

const MAX_PIXELS = 4096; // per side: Safari on phones draws no larger canvas

/** The uploaded image and a raster of the result, side by side, zoomed and scrolled together. */
export function Compare({ file, svgUrl }: { file: File; svgUrl: string }) {
  const [zoom, setZoom] = useState(1);
  const [sourceUrl, setSourceUrl] = useState<string>();
  const [drawing, setDrawing] = useState<HTMLImageElement>();
  const [failed, setFailed] = useState(false);
  const source = useRef<HTMLDivElement>(null);
  const result = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const shownZoom = useRef(zoom);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    setSourceUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    const image = new Image();
    image.onload = () => setDrawing(image);
    image.onerror = () => setFailed(true);
    image.src = svgUrl;
  }, [svgUrl]);

  // The SVG itself never enters the page, only its pixels, drawn again for each zoom level to stay sharp.
  useLayoutEffect(() => {
    if (!drawing || !canvas.current) return;
    const side = Math.min(MAX_PIXELS, canvas.current.clientWidth * devicePixelRatio);
    const scale = side / Math.max(drawing.naturalWidth, drawing.naturalHeight);
    canvas.current.width = drawing.naturalWidth * scale;
    canvas.current.height = drawing.naturalHeight * scale;
    canvas.current.getContext("2d")!.drawImage(drawing, 0, 0, canvas.current.width, canvas.current.height);
  }, [drawing, zoom]);

  // Zoom around the middle of what is in view.
  useLayoutEffect(() => {
    const pane = source.current!;
    const middle = pane.clientWidth / 2;
    const ratio = zoom / shownZoom.current;
    pane.scrollTo((pane.scrollLeft + middle) * ratio - middle, (pane.scrollTop + middle) * ratio - middle);
    shownZoom.current = zoom;
  }, [zoom]);

  function scrollBoth({ currentTarget: { scrollLeft, scrollTop } }: UIEvent) {
    source.current!.scrollTo(scrollLeft, scrollTop);
    result.current!.scrollTo(scrollLeft, scrollTop);
  }

  const size = { width: `${zoom * 100}%` };
  return (
    <section aria-label="Comparison">
      <label htmlFor="zoom">Zoom</label>{" "}
      <input id="zoom" type="range" min="1" max="8" value={zoom} onChange={(event) => setZoom(Number(event.target.value))} />{" "}
      <output htmlFor="zoom">{zoom}×</output>
      <div className="compare">
        <figure>
          <figcaption>Your image</figcaption>
          <div ref={source} onScroll={scrollBoth} tabIndex={0} role="group" aria-label="Your image">
            <img src={sourceUrl} alt="The image you uploaded" style={size} />
          </div>
        </figure>
        <figure>
          <figcaption>SVG preview</figcaption>
          <div ref={result} onScroll={scrollBoth} tabIndex={0} role="group" aria-label="SVG preview">
            {failed ? (
              <p>The preview could not be shown. You can still download the SVG.</p>
            ) : (
              <canvas ref={canvas} role="img" aria-label="The converted image" style={size} />
            )}
          </div>
        </figure>
      </div>
    </section>
  );
}
