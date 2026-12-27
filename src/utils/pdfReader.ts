
import * as pdfjsLib from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

// Extract readable text from all PDF pages
export async function extractPdfText(
  file: File
): Promise<string> {
  if (file.type !== "application/pdf") {
    throw new Error("Please select a valid PDF file.");
  }

  const arrayBuffer = await file.arrayBuffer();

  const pdf = await pdfjsLib.getDocument({
    data: new Uint8Array(arrayBuffer),
  }).promise;

  let fullText = "";

  for (
    let pageNumber = 1;
    pageNumber <= pdf.numPages;
    pageNumber++
  ) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();

    const pageText = content.items
      .map((item) => {
        return "str" in item ? item.str : "";
      })
      .join(" ");

    fullText += `\n\n--- Page ${pageNumber} ---\n${pageText}`;
  }

  return fullText.trim();
}

// Get PDF page count
export async function getPdfPageCount(
  file: File
): Promise<number> {
  const arrayBuffer = await file.arrayBuffer();

  const pdf = await pdfjsLib.getDocument({
    data: new Uint8Array(arrayBuffer),
  }).promise;

  return pdf.numPages;
}

// Render PDF page as image
export async function renderPdfPage(
  file: File,
  pageNumber: number,
  scale = 1.2
): Promise<string> {
  const arrayBuffer = await file.arrayBuffer();

  const pdf = await pdfjsLib.getDocument({
    data: new Uint8Array(arrayBuffer),
  }).promise;

  if (pageNumber < 1 || pageNumber > pdf.numPages) {
    throw new Error("Invalid PDF page number.");
  }

  const page = await pdf.getPage(pageNumber);
  const viewport = page.getViewport({ scale });

  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Could not create PDF preview.");
  }

  canvas.width = viewport.width;
  canvas.height = viewport.height;

  await page.render({
    canvas,
    canvasContext: context,
    viewport,
  }).promise;

  return canvas.toDataURL("image/png");
}
