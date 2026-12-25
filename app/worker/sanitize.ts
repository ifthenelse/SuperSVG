// Everything the model drew with in 1,308 benchmark results, plus a few plain drawing elements.
// Never add an element that can run a script, load a file or change another element (script, style, image, a, set, …).
const ELEMENTS = words(`svg g defs symbol use title desc path rect circle ellipse line polyline polygon text tspan textPath
  linearGradient radialGradient stop pattern clipPath mask marker filter feGaussianBlur`);
const TEXT_ELEMENTS = words("title desc text tspan textPath");
const ATTRIBUTES = words(`id href x y x1 y1 x2 y2 cx cy r rx ry fx fy dx dy d points width height viewBox preserveAspectRatio transform
  fill fill-opacity fill-rule stroke stroke-width stroke-opacity stroke-linecap stroke-linejoin stroke-miterlimit stroke-dasharray
  stroke-dashoffset color opacity display visibility overflow paint-order vector-effect
  offset stop-color stop-opacity gradientUnits gradientTransform spreadMethod
  patternUnits patternContentUnits patternTransform clip-path clip-rule clipPathUnits mask maskUnits maskContentUnits
  marker-start marker-mid marker-end markerWidth markerHeight markerUnits refX refY orient
  filter filterUnits primitiveUnits stdDeviation in result color-interpolation-filters
  font-family font-size font-style font-weight font-stretch letter-spacing word-spacing text-anchor text-decoration
  dominant-baseline alignment-baseline baseline-shift textLength lengthAdjust startOffset rotate`);
const NOTES = /^(data|aria)-/; // such as data-ocr: harmless, but of no use in the file, so they are left out

const NAMESPACE = "http://www.w3.org/2000/svg";
const TOKEN = /<(\/?)([a-zA-Z]+)((?:\s+[\w:-]+\s*=\s*(?:"[^"<]*"|'[^'<]*'))*)\s*(\/?)>|([^<]+)/y;
const ATTRIBUTE = /([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
// The only brackets a value may have. A link to another file needs others, or one of the characters that PLAIN leaves out (: / \ &).
const FUNCTIONS = /\burl\(#[\p{L}\p{N}_.-]+\)|\b(?:matrix|translate|scale|rotate|skewX|skewY|rgba?|hsla?)\([\d\s.,%e+-]*\)/gu;
const PLAIN = /^[\p{L}\p{N}\s_.,;#%+'-]*$/u;
const UNKNOWN_ENTITY = /&(?!(?:amp|lt|gt|quot|apos);)/;

/** Writes the SVG again from allowed parts only. Throws on anything else: leaving a part out would change the drawing. */
export function sanitizeSvg(svg: string) {
  let clean = "";
  const open: string[] = [];
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < svg.length) {
    const at = TOKEN.lastIndex;
    const token = TOKEN.exec(svg);
    if (!token) throw new Error(`markup not allowed at character ${at}`);
    const [, closing, name = "", attributes = "", selfClosing, text] = token;
    if (at > 0 && !open.length && text?.trim() !== "") throw new Error("content after the drawing");
    if (text !== undefined) {
      if (text.trim() && !TEXT_ELEMENTS.has(open.at(-1)!)) throw new Error("text outside a text element");
      if (UNKNOWN_ENTITY.test(text)) throw new Error("unknown entity");
      clean += text;
    } else if (closing) {
      if (open.pop() !== name || attributes || selfClosing) throw new Error(`unexpected end of ${name}`);
      clean += `</${name}>`;
    } else {
      if (!ELEMENTS.has(name)) throw new Error(`element ${name} not allowed`);
      if (at === 0 && name !== "svg") throw new Error("not an SVG");
      clean += `<${name}${at === 0 ? ` xmlns="${NAMESPACE}"` : ""}${sanitizeAttributes(attributes)}${selfClosing}>`;
      if (!selfClosing) open.push(name);
    }
  }
  if (!clean || open.length) throw new Error("incomplete SVG");
  return clean;
}

function sanitizeAttributes(attributes: string) {
  const seen = new Set<string>();
  let clean = "";
  for (const [, name = "", double, single] of attributes.matchAll(ATTRIBUTE)) {
    const value = double ?? single ?? "";
    if (seen.has(name)) throw new Error(`attribute ${name} given twice`);
    seen.add(name);
    if (NOTES.test(name) || (name === "xmlns" && value === NAMESPACE)) continue;
    if (!ATTRIBUTES.has(name)) throw new Error(`attribute ${name} not allowed`);
    if (!PLAIN.test(value.replace(FUNCTIONS, "")) || (name === "href" && !value.startsWith("#"))) {
      throw new Error(`value of ${name} not allowed`);
    }
    clean += ` ${name}="${value}"`;
  }
  return clean;
}

function words(list: string) {
  return new Set(list.split(/\s+/));
}
