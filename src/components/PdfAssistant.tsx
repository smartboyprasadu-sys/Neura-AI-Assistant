
import { useEffect, useRef, useState } from "react";
import {
  FileText,
  Send,
  Trash2,
  Bot,
  User,
  Upload,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

import {
  extractPdfText,
  renderPdfPage,
  getPdfPageCount,
} from "../utils/pdfReader";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

interface PdfAssistantProps {
  isReady: boolean;
  isGenerating: boolean;
  response: string;
  error: string;
  generate: (prompt: string, history?: ChatMessage[]) => void;
}

const STOP_WORDS = new Set([
  "what", "where", "when", "which", "who", "why",
  "how", "the", "and", "for", "are", "was", "were",
  "is", "in", "on", "of", "to", "a", "an", "this",
  "that", "with", "from", "explain", "tell", "about",
  "give", "please", "can", "you", "me", "its",
  "their", "them", "advantages", "disadvantages",
]);

function findRelevantPages(
  pdfText: string,
  question: string,
  previousQuestions: string[]
): string {
  const pages = pdfText
    .split(/(?=--- Page \d+ ---)/)
    .filter((page) => page.trim());

  const searchText = [
    ...previousQuestions.slice(-3),
    question,
  ].join(" ");

  const keywords = searchText
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(
      (word) => word.length > 2 && !STOP_WORDS.has(word)
    );

  const scoredPages = pages.map((page, index) => {
    const pageText = page.toLowerCase();

    const score = keywords.reduce(
      (total, keyword) =>
        total + pageText.split(keyword).length - 1,
      0
    );

    return { page, index, score };
  });

  const relevant = scoredPages
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .sort((a, b) => a.index - b.index);

  return (
    relevant.length
      ? relevant
      : scoredPages.slice(0, 3)
  )
    .map((item) => item.page)
    .join("\n\n")
    .slice(0, 4500);
}

export default function PdfAssistant({
  isReady,
  isGenerating,
  response,
  error,
  generate,
}: PdfAssistantProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previousResponse = useRef(response);

  const [file, setFile] = useState<File | null>(null);
  const [fileName, setFileName] = useState("");
  const [pdfText, setPdfText] = useState("");
  const [pageCount, setPageCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [preview, setPreview] = useState("");
  const [zoom, setZoom] = useState(1.2);

  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);

  const [chat, setChat] = useState<ChatMessage[]>([]);

  // Display streaming AI response
  useEffect(() => {
    if (response === previousResponse.current) return;

    previousResponse.current = response;

    if (!response) return;

    setChat((previous) => {
      const updated = [...previous];
      const last = updated[updated.length - 1];

      if (last?.role === "assistant") {
        updated[updated.length - 1] = {
          ...last,
          content: response,
        };
      } else if (last?.role === "user") {
        updated.push({
          role: "assistant",
          content: response,
        });
      }

      return updated;
    });
  }, [response]);

  // PDF preview
  useEffect(() => {
    if (!file) return;

    let cancelled = false;

    const loadPreview = async () => {
      setPreviewLoading(true);

      try {
        const image = await renderPdfPage(
          file,
          currentPage,
          zoom
        );

        if (!cancelled) {
          setPreview(image);
        }
      } catch (err) {
        if (!cancelled) {
          console.error("PDF preview error:", err);
          setPreview("");
        }
      } finally {
        if (!cancelled) {
          setPreviewLoading(false);
        }
      }
    };

    loadPreview();

    return () => {
      cancelled = true;
    };
  }, [file, currentPage, zoom]);

  // Upload PDF
  const handleFileUpload = async (selectedFile?: File) => {
    if (!selectedFile) return;

    if (selectedFile.type !== "application/pdf") {
      alert("Please select a valid PDF file.");
      return;
    }

    setLoading(true);
    setFile(selectedFile);
    setFileName(selectedFile.name);
    setPdfText("");
    setPreview("");
    setChat([]);
    setCurrentPage(1);
    setZoom(1.2);
    previousResponse.current = "";

    try {
      const [text, totalPages] = await Promise.all([
        extractPdfText(selectedFile),
        getPdfPageCount(selectedFile),
      ]);

      if (!text.trim()) {
        throw new Error("No readable text found in this PDF.");
      }

      setPdfText(text);
      setPageCount(totalPages);
    } catch (err) {
      alert(
        err instanceof Error
          ? err.message
          : "PDF reading failed."
      );

      setFile(null);
      setFileName("");
      setPdfText("");
      setPageCount(0);
    } finally {
      setLoading(false);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  // Ask PDF question with conversation memory
  const askQuestion = () => {
    const userQuestion = question.trim();

    if (
      !userQuestion ||
      !pdfText ||
      !isReady ||
      isGenerating
    ) {
      return;
    }

    const previousChat = chat.slice(-6);

    const previousQuestions = chat
      .filter((item) => item.role === "user")
      .map((item) => item.content);

    const relevantContent = findRelevantPages(
      pdfText,
      userQuestion,
      previousQuestions
    );

    const prompt = `
You are Neura AI PDF Assistant.

Answer using the provided PDF content.
Use the previous conversation to understand follow-up questions.
For example, understand words like "it", "its", "they" and "their"
using the earlier conversation.

If information is not available in the PDF, say so.
Use simple English and clear explanations.
Mention page numbers when possible.
Do not invent information.

PDF DOCUMENT:
${relevantContent}

CURRENT QUESTION:
${userQuestion}

ANSWER:
`;

    setChat((previous) => [
      ...previous,
      { role: "user", content: userQuestion },
    ]);

    setQuestion("");

    generate(prompt, previousChat);
  };

  // Clear PDF and conversation
  const clearPdf = () => {
    if (isGenerating) return;

    setFile(null);
    setFileName("");
    setPdfText("");
    setPageCount(0);
    setCurrentPage(1);
    setPreview("");
    setChat([]);
    setQuestion("");
    previousResponse.current = "";

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  return (
    <div
      style={{
        padding: "24px",
        color: "#fff",
        width: "100%",
        boxSizing: "border-box",
      }}
    >
      {/* HEADER */}
      <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
        <FileText size={30} color="#38bdf8" />

        <div>
          <h2 style={{ margin: 0 }}>PDF Assistant</h2>
          <p style={{ color: "#999", marginTop: "5px" }}>
            Preview PDF pages and ask questions using local AI.
          </p>
        </div>
      </div>

      {/* UPLOAD */}
      {!file && (
        <div
          onClick={() => fileInputRef.current?.click()}
          style={{
            border: "2px dashed #555",
            borderRadius: "14px",
            padding: "40px 20px",
            textAlign: "center",
            cursor: "pointer",
            marginTop: "25px",
            background: "#111820",
          }}
        >
          <Upload size={40} color="#38bdf8" />
          <h3>Upload your PDF</h3>
          <p style={{ color: "#999" }}>
            Click here to select a PDF file
          </p>

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            hidden
            onChange={(event) =>
              handleFileUpload(event.target.files?.[0])
            }
          />
        </div>
      )}

      {loading && (
        <p style={{ color: "#38bdf8" }}>
          Reading PDF... Please wait.
        </p>
      )}

      {/* PDF PREVIEW */}
      {file && pdfText && (
        <>
          <div
            style={{
              marginTop: "20px",
              padding: "14px",
              borderRadius: "12px",
              background: "#15191f",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "10px",
            }}
          >
            <div style={{ display: "flex", gap: "10px", alignItems: "center", minWidth: 0 }}>
              <FileText color="#38bdf8" />

              <div style={{ minWidth: 0 }}>
                <strong style={{
                  display: "block",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}>
                  {fileName}
                </strong>

                <span style={{ color: "#999", fontSize: "12px" }}>
                  {pageCount} pages · {pdfText.length.toLocaleString()} characters
                </span>
              </div>
            </div>

            <button
              className="icon-button"
              onClick={clearPdf}
              disabled={isGenerating}
              title="Remove PDF"
              aria-label="Remove PDF"
            >
              <Trash2 size={18} />
            </button>
          </div>

          {/* PREVIEW */}
          <div style={{
            marginTop: "18px",
            padding: "15px",
            background: "#15191f",
            borderRadius: "12px",
          }}>
            <h3 style={{ marginTop: 0 }}>PDF Preview</h3>

            <div style={{
              minHeight: "250px",
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              background: "#080b10",
              borderRadius: "8px",
              padding: "10px",
              overflow: "auto",
            }}>
              {previewLoading ? (
                <p style={{ color: "#aaa" }}>Loading page preview...</p>
              ) : preview ? (
                <img
                  src={preview}
                  alt={`PDF page ${currentPage}`}
                  style={{
                    display: "block",
                    maxWidth: "100%",
                    height: "auto",
                    borderRadius: "4px",
                  }}
                />
              ) : (
                <p style={{ color: "#aaa" }}>Preview unavailable.</p>
              )}
            </div>

            {/* PAGE NAVIGATION */}
            <div style={{
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "12px",
              marginTop: "15px",
            }}>
              <button
                className="icon-button"
                disabled={currentPage <= 1 || previewLoading}
                onClick={() => setCurrentPage((page) => page - 1)}
                title="Previous page"
                aria-label="Previous page"
              >
                <ChevronLeft size={20} />
              </button>

              <span style={{ fontSize: "13px" }}>
                Page {currentPage} of {pageCount}
              </span>

              <button
                className="icon-button"
                disabled={currentPage >= pageCount || previewLoading}
                onClick={() => setCurrentPage((page) => page + 1)}
                title="Next page"
                aria-label="Next page"
              >
                <ChevronRight size={20} />
              </button>

              <button
                className="icon-button"
                disabled={zoom <= 0.6 || previewLoading}
                onClick={() => setZoom((value) => Math.max(0.6, value - 0.2))}
                title="Zoom out"
                aria-label="Zoom out"
              >
                <ZoomOut size={18} />
              </button>

              <span style={{ fontSize: "12px", color: "#aaa" }}>
                {Math.round((zoom / 1.2) * 100)}%
              </span>

              <button
                className="icon-button"
                disabled={zoom >= 2.4 || previewLoading}
                onClick={() => setZoom((value) => Math.min(2.4, value + 0.2))}
                title="Zoom in"
                aria-label="Zoom in"
              >
                <ZoomIn size={18} />
              </button>
            </div>
          </div>

          {/* PDF CHAT */}
          <div style={{
            background: "#15191f",
            borderRadius: "12px",
            padding: "15px",
            marginTop: "18px",
          }}>
            <h3>Ask your PDF</h3>

            <div style={{
              maxHeight: "350px",
              overflowY: "auto",
              marginBottom: "15px",
            }}>
              {chat.length === 0 && (
                <p style={{ color: "#999" }}>
                  Ask anything about your PDF.
                </p>
              )}

              {chat.map((item, index) => (
                <div
                  key={index}
                  style={{
                    display: "flex",
                    gap: "10px",
                    marginBottom: "18px",
                  }}
                >
                  {item.role === "user" ? (
                    <User size={20} color="#38bdf8" />
                  ) : (
                    <Bot size={20} color="#7CFCB2" />
                  )}

                  <div>
                    <strong>
                      {item.role === "user" ? "You" : "Neura AI"}
                    </strong>

                    <p style={{ whiteSpace: "pre-wrap", lineHeight: 1.6 }}>
                      {item.content}
                    </p>
                  </div>
                </div>
              ))}

              {isGenerating && (
                <p style={{ color: "#aaa" }}>
                  Neura AI is thinking...
                </p>
              )}

              {error && (
                <p style={{ color: "#ff7777" }}>{error}</p>
              )}
            </div>

            <div style={{ display: "flex", gap: "10px" }}>
              <input
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") askQuestion();
                }}
                placeholder="Ask something about your PDF..."
                disabled={!isReady || isGenerating}
                style={{
                  flex: 1,
                  minWidth: 0,
                  padding: "12px",
                  borderRadius: "8px",
                  border: "1px solid #444",
                  background: "#0d1117",
                  color: "#fff",
                }}
              />

              <button
                className="send-button"
                onClick={askQuestion}
                disabled={!question.trim() || !isReady || isGenerating}
                aria-label="Ask PDF question"
              >
                <Send size={18} />
              </button>
            </div>

            {!isReady && (
              <p style={{ color: "#aaa", fontSize: "12px" }}>
                Local AI model is loading. Please wait.
              </p>
            )}

            <p style={{ color: "#777", fontSize: "11px" }}>
              Conversation memory: last 6 messages · Local AI
            </p>
          </div>
        </>
      )}
    </div>
  );
}
