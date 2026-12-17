import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const lines = [
  "Field notes",
  "Demonstration document. Not a live analysis.",
  "Keep each claim attached to the page it came from.",
  "Next, compare the March draft with the April draft",
  "and cite the paragraph each difference comes from.",
];

function pdfEscape(value) {
  return value.replaceAll("\\", "\\\\").replaceAll("(", "\\(").replaceAll(")", "\\)");
}

function buildSamplePdf(textLines) {
  const commands = ["BT", "/F1 18 Tf", "64 740 Td", `(${pdfEscape(textLines[0])}) Tj`, "/F1 12 Tf"];
  for (const line of textLines.slice(1)) {
    commands.push("0 -22 Td", `(${pdfEscape(line)}) Tj`);
  }
  commands.push("ET");
  const stream = `${commands.join("\n")}\n`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}endstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];

  let body = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(Buffer.byteLength(body));
    body += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });

  const xrefAt = Buffer.byteLength(body);
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let index = 1; index < offsets.length; index += 1) {
    xref += `${String(offsets[index]).padStart(10, "0")} 00000 n \n`;
  }
  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefAt}\n%%EOF\n`;
  return Buffer.from(body + xref + trailer, "latin1");
}

const pdf = buildSamplePdf(lines);
const here = dirname(fileURLToPath(import.meta.url));
const outPath = resolve(here, "../src/assets/field-notes-sample.pdf");
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, pdf);

const require = createRequire(import.meta.url);
let canvas = null;
try {
  canvas = require("/tmp/pdfcanvas/node_modules/@napi-rs/canvas");
  globalThis.DOMMatrix = canvas.DOMMatrix;
  globalThis.Path2D = canvas.Path2D;
} catch {
  canvas = null;
}

const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
const fontDir = pathToFileURL(resolve(here, "../node_modules/pdfjs-dist/standard_fonts/")).href;
const task = getDocument({
  data: new Uint8Array(pdf),
  disableWorker: true,
  standardFontDataUrl: fontDir.endsWith("/") ? fontDir : `${fontDir}/`,
  useSystemFonts: true,
});
const document = await task.promise;
const page = await document.getPage(1);
const text = await page.getTextContent();
const joined = text.items.map((item) => ("str" in item ? item.str : "")).join(" ");
const viewport = page.getViewport({ scale: 1 });

if (document.numPages !== 1) {
  throw new Error(`Expected 1 page, got ${document.numPages}`);
}
if (!joined.includes("Keep each claim attached to the page it came from.")) {
  throw new Error(`Text missing from sample PDF: ${joined}`);
}
if (viewport.width < 100 || viewport.height < 100) {
  throw new Error(`Unexpected page size ${viewport.width}x${viewport.height}`);
}

console.log(
  JSON.stringify({
    path: outPath,
    bytes: pdf.length,
    pages: document.numPages,
    width: viewport.width,
    height: viewport.height,
    text: joined,
  }),
);

if (canvas) {
  const renderCanvas = canvas.createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
  const renderContext = renderCanvas.getContext("2d");
  renderContext.fillStyle = "#ffffff";
  renderContext.fillRect(0, 0, renderCanvas.width, renderCanvas.height);
  await page.render({ canvasContext: renderContext, canvas: renderCanvas, viewport }).promise;
  const pixels = renderContext.getImageData(0, 0, renderCanvas.width, renderCanvas.height).data;
  let inked = 0;
  for (let index = 0; index < pixels.length; index += 16) {
    const alpha = pixels[index + 3];
    if (alpha > 16 && pixels[index] < 240 && pixels[index + 1] < 240 && pixels[index + 2] < 240) {
      inked += 1;
    }
  }
  if (inked < 20) {
    throw new Error(`Rendered page looks blank (${inked} dark samples)`);
  }
  console.log(`rendered-ink-samples:${inked}`);
}

const operators = await page.getOperatorList();
if (!operators.fnArray || operators.fnArray.length === 0) {
  throw new Error("Sample PDF has no paint operators");
}

console.log(`operators:${operators.fnArray.length}`);
await task.destroy();
