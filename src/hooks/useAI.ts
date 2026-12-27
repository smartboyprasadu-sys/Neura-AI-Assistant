
import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

interface WorkerMessage {
  type: string;
  message?: string;
  token?: string;
  device?: string;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export function useAI() {
  const workerRef = useRef<Worker | null>(null);
  const generatingRef = useRef(false);
  const loadingRef = useRef(false);

  const [status, setStatus] = useState("AI model not loaded");
  const [isReady, setIsReady] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [response, setResponse] = useState("");
  const [error, setError] = useState("");
  const [device, setDevice] = useState("");

  useEffect(() => {
    const worker = new Worker(
      new URL("../ai/worker.ts", import.meta.url),
      { type: "module" }
    );

    workerRef.current = worker;

    worker.onmessage = (
      event: MessageEvent<WorkerMessage>
    ) => {
      const data = event.data;

      switch (data.type) {
        case "status":
          setStatus(data.message || "Working...");
          break;

        case "loaded":
          loadingRef.current = false;
          setIsReady(true);
          setIsLoading(false);
          setStatus("AI model ready!");
          setDevice(data.device || "wasm");
          setError("");
          break;

        case "start":
          setResponse("");
          setIsGenerating(true);
          setError("");
          setStatus("Neura AI is thinking...");
          break;

        case "token":
          if (data.token) {
            setResponse((previous) => previous + data.token);
          }
          break;

        case "complete":
          generatingRef.current = false;
          setIsGenerating(false);
          setStatus("Response complete");
          break;

        case "error":
          generatingRef.current = false;
          loadingRef.current = false;
          setError(data.message || "AI error occurred");
          setIsLoading(false);
          setIsGenerating(false);
          setStatus("Something went wrong");
          break;
      }
    };

    worker.onerror = (event) => {
      generatingRef.current = false;
      loadingRef.current = false;

      console.error("AI Worker Error:", event.message);

      setError(
        event.message || "AI worker failed to start."
      );

      setIsLoading(false);
      setIsGenerating(false);
      setStatus("Worker error");
    };

    return () => {
      generatingRef.current = false;
      loadingRef.current = false;

      worker.terminate();
      workerRef.current = null;
    };
  }, []);

  // LOAD MODEL
  const loadModel = useCallback(() => {
    if (!workerRef.current) return;
    if (loadingRef.current || isReady) return;

    loadingRef.current = true;

    setError("");
    setIsLoading(true);
    setStatus("Starting Neura AI model...");

    workerRef.current.postMessage({
      type: "load",
    });
  }, [isReady]);

  // GENERATE RESPONSE
  const generate = useCallback(
    (
      prompt: string,
      history: ChatMessage[] = []
    ) => {
      if (!workerRef.current || !isReady) {
        setError("Please wait until the AI model is ready.");
        return;
      }

      if (generatingRef.current) return;
      if (!prompt.trim()) return;

      generatingRef.current = true;

      setError("");
      setResponse("");
      setStatus("Generating response...");
      setIsGenerating(true);

      workerRef.current.postMessage({
        type: "generate",
        prompt: prompt.trim(),
        history: history.slice(-6),
      });
    },
    [isReady]
  );

  // AUTOMATIC MODEL LOADING
  useEffect(() => {
    if (
      workerRef.current &&
      !isReady &&
      !isLoading
    ) {
      loadModel();
    }
  }, [loadModel, isReady, isLoading]);

  return {
    status,
    isReady,
    isLoading,
    isGenerating,
    response,
    error,
    device,
    loadModel,
    generate,
  };
}
