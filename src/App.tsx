import {
  useEffect,
  useRef,
  useState,
  isValidElement,
  type ReactNode,
} from "react";

import {
  Bot,
  Plus,
  MessageSquare,
  Settings,
  Send,
  Sparkles,
  Mic,
  Paperclip,
  PanelLeftClose,
  Cpu,
  ShieldCheck,
  Trash2,
  Pencil,
  Check,
  X,
  Search,
  Download,
  FileText,
  Volume2,
  Square,
  Copy,
  RefreshCw,
  Star,
  Folder,
  FolderPlus,
} from "lucide-react";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { useAI, type ChatMessage } from "./hooks/useAI";
import { useVoiceInput } from "./hooks/useVoiceInput";
import { useVoiceOutput } from "./hooks/useVoiceOutput";
import PdfAssistant from "./components/PdfAssistant";
import "./index.css";

interface Message {
  role: "user" | "assistant";
  content: string;
  timestamp?: number;
}

interface ChatSession {
  id: string;
  title: string;
  messages: Message[];
  updatedAt: number;
  pinned?: boolean;
  folderId?: string | null;
}

interface ChatFolder {
  id: string;
  name: string;
  createdAt: number;
}

function MarkdownPre({ children, ...props }: any) {
  const [copied, setCopied] = useState(false);

  const child = Array.isArray(children) ? children[0] : children;

  const code = isValidElement<{ children?: ReactNode }>(child)
    ? String(child.props.children ?? "")
    : "";

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      alert("Unable to copy code.");
    }
  };

  return (
    <div className="markdown-code-block">
      <button
        type="button"
        className="code-copy-button"
        onClick={handleCopy}
      >
        {copied ? <Check size={14} /> : <Copy size={14} />}
        {copied ? "Copied" : "Copy"}
      </button>
      <pre {...props}>{children}</pre>
    </div>
  );
}

const STORAGE_KEY = "neura-ai-chat-history";
const ACTIVE_CHAT_KEY = "neura-ai-active-chat";
const FOLDER_STORAGE_KEY = "neura-ai-chat-folders";

function loadChats(): ChatSession[] {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return [];

    const parsed: unknown = JSON.parse(saved);

    return Array.isArray(parsed) ? (parsed as ChatSession[]) : [];
  } catch {
    return [];
  }
}

function loadFolders(): ChatFolder[] {
  try {
    const saved = localStorage.getItem(FOLDER_STORAGE_KEY);
    if (!saved) return [];

    const parsed: unknown = JSON.parse(saved);

    return Array.isArray(parsed) ? (parsed as ChatFolder[]) : [];
  } catch {
    return [];
  }
}

function loadActiveChat(): string | null {
  try {
    return localStorage.getItem(ACTIVE_CHAT_KEY);
  } catch {
    return null;
  }
}

function App() {
  const [message, setMessage] = useState("");
  const [chats, setChats] = useState<ChatSession[]>(loadChats);
  const [folders, setFolders] = useState<ChatFolder[]>(loadFolders);
  const [activeChatId, setActiveChatId] = useState<string | null>(
    loadActiveChat
  );
  const [activePage, setActivePage] = useState("Chat Assistant");
  const [editingChatId, setEditingChatId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [chatSearch, setChatSearch] = useState("");
  const [copiedMessageIndex, setCopiedMessageIndex] = useState<number | null>(
    null
  );
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(
    null
  );

  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const shouldAutoScroll = useRef(true);
  const activeChatIdRef = useRef(activeChatId);

  const {
    status,
    isReady,
    isLoading,
    isGenerating,
    response,
    error,
    device,
    loadModel,
    generate,
  } = useAI();

  const { isListening, startListening } = useVoiceInput();
  const { speak, stopSpeaking, isSpeaking } = useVoiceOutput();

  const suggestions = [
    "Explain React hooks",
    "Write Python code",
    "Explain Artificial Intelligence",
    "Help me prepare for interviews",
  ];

  useEffect(() => {
    const handleVoiceResult = (event: Event) => {
      const customEvent = event as CustomEvent<string>;

      if (customEvent.detail) {
        setMessage((previous) =>
          previous
            ? `${previous} ${customEvent.detail}`
            : customEvent.detail
        );
      }
    };

    window.addEventListener("neura-voice-result", handleVoiceResult);

    return () =>
      window.removeEventListener("neura-voice-result", handleVoiceResult);
  }, []);

  useEffect(() => {
    return () => window.speechSynthesis?.cancel();
  }, []);

  useEffect(() => {
    activeChatIdRef.current = activeChatId;
  }, [activeChatId]);

  const filteredChats = [...chats]
    .filter((chat) => {
      const search = chatSearch.trim().toLowerCase();

      const matchesSearch =
        !search ||
        chat.title.toLowerCase().includes(search) ||
        chat.messages.some((item) =>
          item.content.toLowerCase().includes(search)
        );

      const matchesFolder =
        selectedFolderId === null ||
        chat.folderId === selectedFolderId;

      return matchesSearch && matchesFolder;
    })
    .sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) {
        return Number(Boolean(b.pinned)) - Number(Boolean(a.pinned));
      }

      return b.updatedAt - a.updatedAt;
    });

  const activeChat = chats.find((chat) => chat.id === activeChatId);
  const messages = activeChat?.messages || [];

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(chats));
    } catch (err) {
      console.error("Unable to save chats:", err);
    }
  }, [chats]);

  useEffect(() => {
    try {
      localStorage.setItem(FOLDER_STORAGE_KEY, JSON.stringify(folders));
    } catch (err) {
      console.error("Unable to save folders:", err);
    }
  }, [folders]);

  useEffect(() => {
    try {
      if (activeChatId) {
        localStorage.setItem(ACTIVE_CHAT_KEY, activeChatId);
      } else {
        localStorage.removeItem(ACTIVE_CHAT_KEY);
      }
    } catch (err) {
      console.error("Unable to save active chat:", err);
    }
  }, [activeChatId]);

  useEffect(() => {
    if (
      activeChatId &&
      !chats.some((chat) => chat.id === activeChatId)
    ) {
      setActiveChatId(chats[0]?.id || null);
    }
  }, [activeChatId, chats]);

  useEffect(() => {
    const chatId = activeChatIdRef.current;

    if (!response || !chatId || activePage !== "Chat Assistant") return;

    setChats((previous) =>
      previous.map((chat) => {
        if (chat.id !== chatId) return chat;

        const updated = [...chat.messages];
        const last = updated[updated.length - 1];

        if (last?.role === "assistant") {
          updated[updated.length - 1] = {
            ...last,
            content: response,
          };
        } else {
          updated.push({
            role: "assistant",
            content: response,
            timestamp: Date.now(),
          });
        }

        return {
          ...chat,
          messages: updated,
          updatedAt: Date.now(),
        };
      })
    );
  }, [response, activePage]);

  useEffect(() => {
    const container = messagesContainerRef.current;

    if (!container || !shouldAutoScroll.current) return;

    container.scrollTo({
      top: container.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, isGenerating]);

  // CREATE FOLDER
  const createFolder = () => {
    const name = window.prompt("Enter a folder name:");

    if (!name || !name.trim()) return;

    const folderName = name.trim();

    if (
      folders.some(
        (folder) => folder.name.toLowerCase() === folderName.toLowerCase()
      )
    ) {
      alert("A folder with this name already exists.");
      return;
    }

    const newFolder: ChatFolder = {
      id: `folder-${Date.now()}`,
      name: folderName.slice(0, 35),
      createdAt: Date.now(),
    };

    setFolders((previous) => [...previous, newFolder]);
    setSelectedFolderId(newFolder.id);
  };

  // RENAME FOLDER
  const renameFolder = (folder: ChatFolder) => {
    const name = window.prompt("Enter the new folder name:", folder.name);

    if (!name || !name.trim()) return;

    const folderName = name.trim();

    if (
      folders.some(
        (item) =>
          item.id !== folder.id &&
          item.name.toLowerCase() === folderName.toLowerCase()
      )
    ) {
      alert("A folder with this name already exists.");
      return;
    }

    setFolders((previous) =>
      previous.map((item) =>
        item.id === folder.id
          ? { ...item, name: folderName.slice(0, 35) }
          : item
      )
    );
  };

  // DELETE FOLDER WITHOUT DELETING CHATS
  const deleteFolder = (folderId: string) => {
    const folder = folders.find((item) => item.id === folderId);

    if (!folder) return;

    const confirmed = window.confirm(
      `Delete "${folder.name}" folder? Chats inside it will remain in All Chats.`
    );

    if (!confirmed) return;

    setFolders((previous) =>
      previous.filter((item) => item.id !== folderId)
    );

    setChats((previous) =>
      previous.map((chat) =>
        chat.folderId === folderId
          ? { ...chat, folderId: null }
          : chat
      )
    );

    if (selectedFolderId === folderId) {
      setSelectedFolderId(null);
    }
  };

  // MOVE CHAT TO FOLDER
  const moveChatToFolder = (chatId: string, folderId: string) => {
    setChats((previous) =>
      previous.map((chat) =>
        chat.id === chatId
          ? {
              ...chat,
              folderId: folderId || null,
              updatedAt: Date.now(),
            }
          : chat
      )
    );
  };

  const copyResponse = async (text: string, index: number) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMessageIndex(index);

      window.setTimeout(() => {
        setCopiedMessageIndex((previous) =>
          previous === index ? null : previous
        );
      }, 1800);
    } catch {
      alert("Unable to copy response.");
    }
  };

  const regenerateResponse = () => {
    if (!activeChat || !isReady || isGenerating) return;

    const current = activeChat.messages;

    if (
      current.length === 0 ||
      current[current.length - 1].role !== "assistant"
    ) {
      return;
    }

    let userIndex = -1;

    for (let i = current.length - 2; i >= 0; i--) {
      if (current[i].role === "user") {
        userIndex = i;
        break;
      }
    }

    if (userIndex < 0) return;

    const userMessage = current[userIndex];

    const history: ChatMessage[] = current
      .slice(0, userIndex)
      .slice(-6)
      .map((item) => ({
        role: item.role,
        content: item.content,
      }));

    stopSpeaking();
    shouldAutoScroll.current = true;

    setChats((previous) =>
      previous.map((chat) =>
        chat.id === activeChat.id
          ? {
              ...chat,
              messages: chat.messages.slice(0, userIndex + 1),
              updatedAt: Date.now(),
            }
          : chat
      )
    );

    generate(userMessage.content, history);
  };

  const exportChat = () => {
    if (!activeChat || activeChat.messages.length === 0) return;

    const content = [
      "NEURA AI - CHAT EXPORT",
      `Chat Title: ${activeChat.title}`,
      `Exported: ${new Date().toLocaleString()}`,
      "",
      ...activeChat.messages.flatMap((item) => [
        item.role === "user" ? "YOU:" : "NEURA AI:",
        item.content,
        "",
      ]),
    ].join("\n");

    const blob = new Blob([content], {
      type: "text/plain;charset=utf-8",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "Neura_AI_Chat.txt";

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
  };

  const sendMessage = (text = message) => {
    const userText = text.trim();

    if (!userText || !isReady || isGenerating) return;

    stopSpeaking();
    shouldAutoScroll.current = true;

    const chatId = activeChatId || Date.now().toString();
    const existingChat = chats.find((chat) => chat.id === chatId);

    const history: ChatMessage[] = (existingChat?.messages || [])
      .slice(-6)
      .map((item) => ({
        role: item.role,
        content: item.content,
      }));

    const newMessage: Message = {
      role: "user",
      content: userText,
      timestamp: Date.now(),
    };

    if (!existingChat) {
      const newSession: ChatSession = {
        id: chatId,
        title: userText.slice(0, 35),
        messages: [newMessage],
        updatedAt: Date.now(),
        pinned: false,
        folderId: selectedFolderId,
      };

      setChats((previous) => [newSession, ...previous]);
      setActiveChatId(chatId);
      activeChatIdRef.current = chatId;
    } else {
      setChats((previous) =>
        previous.map((chat) =>
          chat.id === chatId
            ? {
                ...chat,
                messages: [...chat.messages, newMessage],
                updatedAt: Date.now(),
              }
            : chat
        )
      );
    }

    setMessage("");
    generate(userText, history);
  };

  const newChat = () => {
    if (isGenerating) return;

    stopSpeaking();
    setActiveChatId(null);
    activeChatIdRef.current = null;
    setMessage("");
    setActivePage("Chat Assistant");
    setEditingChatId(null);
    setEditingTitle("");
    setChatSearch("");
    shouldAutoScroll.current = true;
  };

  const openChat = (id: string) => {
    if (isGenerating) return;

    stopSpeaking();
    setActiveChatId(id);
    activeChatIdRef.current = id;
    setActivePage("Chat Assistant");
    setMessage("");
    shouldAutoScroll.current = true;
  };

  const deleteChat = (id: string) => {
    if (isGenerating) return;

    const updated = chats.filter((chat) => chat.id !== id);

    setChats(updated);

    if (activeChatId === id) {
      const nextId = updated[0]?.id || null;

      setActiveChatId(nextId);
      activeChatIdRef.current = nextId;
      stopSpeaking();
    }
  };

  const togglePinChat = (id: string) => {
    if (isGenerating) return;

    setChats((previous) =>
      previous.map((chat) =>
        chat.id === id
          ? {
              ...chat,
              pinned: !chat.pinned,
              updatedAt: Date.now(),
            }
          : chat
      )
    );
  };

  const startRename = (chat: ChatSession) => {
    if (isGenerating) return;

    setEditingChatId(chat.id);
    setEditingTitle(chat.title);
  };

  const saveRename = (id: string) => {
    const title = editingTitle.trim();

    if (!title) return;

    setChats((previous) =>
      previous.map((chat) =>
        chat.id === id
          ? {
              ...chat,
              title: title.slice(0, 60),
              updatedAt: Date.now(),
            }
          : chat
      )
    );

    setEditingChatId(null);
    setEditingTitle("");
  };

  const cancelRename = () => {
    setEditingChatId(null);
    setEditingTitle("");
  };

  const handleMessagesScroll = () => {
    const container = messagesContainerRef.current;

    if (!container) return;

    const distance =
      container.scrollHeight -
      container.scrollTop -
      container.clientHeight;

    shouldAutoScroll.current = distance < 120;
  };

  const formatMessageTime = (timestamp?: number) => {
    if (!timestamp) return "";

    return new Date(timestamp).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="app-container">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <Bot size={25} />
          </div>

          <div>
            <h2>Neura AI</h2>
            <span>LOCAL INTELLIGENCE</span>
          </div>
        </div>

        <button
          className="new-chat"
          onClick={newChat}
          disabled={isGenerating}
        >
          <Plus size={18} /> New Chat
        </button>

        <div className="side-label">WORKSPACE</div>

        {[
          { name: "Chat Assistant", icon: <MessageSquare size={18} /> },
          { name: "PDF Assistant", icon: <FileText size={18} /> },
          { name: "AI Models", icon: <Cpu size={18} /> },
          { name: "Prompt Library", icon: <Sparkles size={18} /> },
        ].map((item) => (
          <button
            key={item.name}
            className={`side-item ${
              activePage === item.name ? "active" : ""
            }`}
            onClick={() => setActivePage(item.name)}
          >
            {item.icon}
            {item.name}
          </button>
        ))}

        <div className="side-label">PREFERENCES</div>

        <button
          className={`side-item ${
            activePage === "Settings" ? "active" : ""
          }`}
          onClick={() => setActivePage("Settings")}
        >
          <Settings size={18} /> Settings
        </button>

        <div className="folder-heading">
          <div className="side-label">FOLDERS</div>

          <button
            className="icon-button"
            onClick={createFolder}
            title="Create folder"
            aria-label="Create folder"
          >
            <FolderPlus size={17} />
          </button>
        </div>

        <button
          className={`side-item ${
            selectedFolderId === null ? "active" : ""
          }`}
          onClick={() => setSelectedFolderId(null)}
        >
          <MessageSquare size={17} />
          All Chats
          <span className="folder-count">{chats.length}</span>
        </button>

        <div className="folder-list">
          {folders.map((folder) => {
            const folderCount = chats.filter(
              (chat) => chat.folderId === folder.id
            ).length;

            return (
              <div className="folder-row" key={folder.id}>
                <button
                  className={`side-item folder-button ${
                    selectedFolderId === folder.id ? "active" : ""
                  }`}
                  onClick={() => setSelectedFolderId(folder.id)}
                  title={folder.name}
                >
                  <Folder size={17} />
                  <span>{folder.name}</span>
                  <span className="folder-count">{folderCount}</span>
                </button>

                <button
                  className="icon-button"
                  onClick={() => renameFolder(folder)}
                  title="Rename folder"
                  aria-label="Rename folder"
                >
                  <Pencil size={13} />
                </button>

                <button
                  className="icon-button"
                  onClick={() => deleteFolder(folder.id)}
                  title="Delete folder"
                  aria-label="Delete folder"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            );
          })}
        </div>

        <div className="side-label">CHAT HISTORY</div>

        <div className="chat-search">
          <Search size={16} />

          <input
            placeholder="Search chats..."
            value={chatSearch}
            onChange={(event) => setChatSearch(event.target.value)}
          />

          {chatSearch && (
            <button
              onClick={() => setChatSearch("")}
              aria-label="Clear search"
            >
              <X size={15} />
            </button>
          )}
        </div>

        <div className="chat-history-list">
          {filteredChats.length === 0 ? (
            <p className="empty-history">No chats found</p>
          ) : (
            filteredChats.map((chat) => (
              <div className="history-row" key={chat.id}>
                {editingChatId === chat.id ? (
                  <>
                    <input
                      autoFocus
                      value={editingTitle}
                      onChange={(event) =>
                        setEditingTitle(event.target.value)
                      }
                      onKeyDown={(event) => {
                        if (event.key === "Enter") saveRename(chat.id);
                        if (event.key === "Escape") cancelRename();
                      }}
                    />

                    <button onClick={() => saveRename(chat.id)}>
                      <Check size={15} />
                    </button>

                    <button onClick={cancelRename}>
                      <X size={15} />
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      className={`side-item history-button ${
                        activeChatId === chat.id ? "active" : ""
                      }`}
                      onClick={() => openChat(chat.id)}
                      disabled={isGenerating}
                      title={chat.title}
                    >
                      <MessageSquare size={16} />
                      <span>{chat.title}</span>
                    </button>

                    <button
                      className="icon-button"
                      onClick={() => togglePinChat(chat.id)}
                      disabled={isGenerating}
                      title={chat.pinned ? "Unpin chat" : "Pin chat"}
                      aria-label={chat.pinned ? "Unpin chat" : "Pin chat"}
                    >
                      <Star
                        size={14}
                        fill={chat.pinned ? "currentColor" : "none"}
                        color={chat.pinned ? "#F5C542" : "currentColor"}
                      />
                    </button>

                    <select
                      className="chat-folder-select"
                      value={chat.folderId || ""}
                      onChange={(event) =>
                        moveChatToFolder(chat.id, event.target.value)
                      }
                      disabled={isGenerating}
                      title="Move chat to folder"
                      aria-label="Move chat to folder"
                    >
                      <option value="">No folder</option>
                      {folders.map((folder) => (
                        <option key={folder.id} value={folder.id}>
                          {folder.name}
                        </option>
                      ))}
                    </select>

                    <button
                      className="icon-button"
                      onClick={() => startRename(chat)}
                      disabled={isGenerating}
                      title="Rename chat"
                    >
                      <Pencil size={14} />
                    </button>

                    <button
                      className="icon-button"
                      onClick={() => deleteChat(chat.id)}
                      disabled={isGenerating}
                      title="Delete chat"
                    >
                      <Trash2 size={14} />
                    </button>
                  </>
                )}
              </div>
            ))
          )}
        </div>

        <div className="sidebar-bottom">
          <div className="privacy-card">
            <ShieldCheck size={20} />

            <div>
              <strong>Private AI</strong>
              <span>Your data stays in this browser</span>
            </div>
          </div>

          <div className="profile">
            <div className="avatar">P</div>

            <div>
              <strong>My Workspace</strong>
              <span>Personal Account</span>
            </div>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button className="icon-button" aria-label="Sidebar">
            <PanelLeftClose size={20} />
          </button>

          <div className="model-status">
            <span className="status-dot" />
            {isReady ? `AI Ready · ${device.toUpperCase()}` : status}
          </div>

          <button
            className="icon-button"
            onClick={exportChat}
            disabled={!activeChat || activeChat.messages.length === 0}
            title="Export chat"
          >
            <Download size={19} />
          </button>

          <button
            className="new-chat"
            onClick={loadModel}
            disabled={isReady || isLoading}
          >
            {isReady
              ? "Model Ready"
              : isLoading
                ? "Loading..."
                : "Load AI Model"}
          </button>
        </header>

        <section className="chat-area">
          {activePage === "Chat Assistant" &&
            (messages.length === 0 ? (
              <div className="welcome">
                <div className="welcome-icon">
                  <Sparkles size={35} />
                </div>

                <span className="eyebrow">YOUR PERSONAL AI SPACE</span>

                <h1>
                  What can I help you <span>create?</span>
                </h1>

                <p>
                  An intelligent assistant running directly in your browser.
                  Private, personal and powered by local AI.
                </p>

                <div className="suggestions">
                  {suggestions.map((item) => (
                    <button
                      key={item}
                      onClick={() => sendMessage(item)}
                      disabled={!isReady || isGenerating}
                    >
                      <Sparkles size={15} /> {item}
                    </button>
                  ))}
                </div>

                {!isReady && (
                  <p>
                    {isLoading
                      ? "Loading local AI model..."
                      : "Load the AI model to start chatting."}
                  </p>
                )}
              </div>
            ) : (
              <div
                className="messages"
                ref={messagesContainerRef}
                onScroll={handleMessagesScroll}
              >
                {messages.map((item, index) => (
                  <div
                    className="message"
                    key={`${activeChatId}-${index}`}
                  >
                    <div className="message-avatar">
                      {item.role === "user" ? "P" : <Bot size={20} />}
                    </div>

                    <div className="message-body">
                      <div className="message-heading">
                        <strong>
                          {item.role === "user" ? "You" : "Neura AI"}
                        </strong>

                        {item.timestamp && (
                          <span className="message-time">
                            {formatMessageTime(item.timestamp)}
                          </span>
                        )}
                      </div>

                      {item.role === "assistant" ? (
                        <div className="markdown-content">
                          <ReactMarkdown
                            remarkPlugins={[remarkGfm]}
                            components={{ pre: MarkdownPre }}
                          >
                            {item.content}
                          </ReactMarkdown>
                        </div>
                      ) : (
                        <p>{item.content}</p>
                      )}

                      {item.role === "assistant" &&
                        item.content.trim() && (
                          <div className="message-tools">
                            <button
                              className="icon-button"
                              onClick={() =>
                                isSpeaking
                                  ? stopSpeaking()
                                  : speak(item.content)
                              }
                              title={isSpeaking ? "Stop speaking" : "Listen"}
                            >
                              {isSpeaking ? (
                                <Square size={15} />
                              ) : (
                                <Volume2 size={16} />
                              )}
                              {isSpeaking ? "Stop" : "Listen"}
                            </button>

                            <button
                              className="icon-button"
                              onClick={() =>
                                copyResponse(item.content, index)
                              }
                            >
                              {copiedMessageIndex === index ? (
                                <Check size={15} />
                              ) : (
                                <Copy size={15} />
                              )}
                              {copiedMessageIndex === index
                                ? "Copied"
                                : "Copy"}
                            </button>

                            {index === messages.length - 1 && (
                              <button
                                className="icon-button"
                                onClick={regenerateResponse}
                                disabled={!isReady || isGenerating}
                              >
                                <RefreshCw size={15} /> Regenerate
                              </button>
                            )}
                          </div>
                        )}
                    </div>
                  </div>
                ))}

                {isGenerating &&
                  messages[messages.length - 1]?.role === "user" && (
                    <div className="message">
                      <div className="message-avatar">
                        <Bot size={20} />
                      </div>

                      <div className="message-body">
                        <strong>Neura AI</strong>
                        <p>Thinking...</p>
                      </div>
                    </div>
                  )}
              </div>
            ))}

          {activePage === "PDF Assistant" && (
            <PdfAssistant
              isReady={isReady}
              isGenerating={isGenerating}
              response={response}
              error={error}
              generate={generate}
            />
          )}

          {activePage === "AI Models" && (
            <div className="welcome">
              <div className="welcome-icon">
                <Cpu size={35} />
              </div>

              <h1>AI Models</h1>
              <p>{status}</p>
              <p>Device: {device || "Not selected"}</p>

              <button
                className="new-chat"
                onClick={loadModel}
                disabled={isReady || isLoading}
              >
                {isReady
                  ? "Model Ready"
                  : isLoading
                    ? "Loading..."
                    : "Load AI Model"}
              </button>
            </div>
          )}

          {activePage === "Prompt Library" && (
            <div className="welcome">
              <div className="welcome-icon">
                <Sparkles size={35} />
              </div>

              <h1>Prompt Library</h1>
              <p>Select a prompt to start chatting.</p>

              <div className="suggestions">
                {suggestions.map((item) => (
                  <button
                    key={item}
                    onClick={() => {
                      setActivePage("Chat Assistant");
                      sendMessage(item);
                    }}
                    disabled={!isReady || isGenerating}
                  >
                    <Sparkles size={15} /> {item}
                  </button>
                ))}
              </div>
            </div>
          )}

          {activePage === "Settings" && (
            <div className="welcome">
              <div className="welcome-icon">
                <Settings size={35} />
              </div>

              <h1>Settings</h1>
              <p>Model status: {status}</p>
              <p>Processing device: {device || "Not selected"}</p>
              <p>Saved conversations: {chats.length}</p>
              <p>Saved folders: {folders.length}</p>
              <p>Chat history is stored in this browser.</p>
            </div>
          )}

          {error && activePage !== "PDF Assistant" && (
            <p className="error-message">{error}</p>
          )}
        </section>

        {activePage === "Chat Assistant" && (
          <div className="input-section">
            <div className="input-box">
              <textarea
                placeholder={
                  !isReady
                    ? "Please wait... AI model is loading"
                    : isListening
                      ? "Listening... Speak now"
                      : "Type or speak your message..."
                }
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    sendMessage();
                  }
                }}
                disabled={!isReady || isGenerating}
              />

              <div className="input-actions">
                <button
                  className="icon-button"
                  title="File attachment coming soon"
                  disabled
                >
                  <Paperclip size={19} />
                </button>

                <div className="right-actions">
                  <button
                    className="icon-button"
                    onClick={startListening}
                    disabled={!isReady || isGenerating || isListening}
                    title="Voice input"
                  >
                    <Mic size={19} />
                  </button>

                  <button
                    className="send-button"
                    onClick={() => sendMessage()}
                    disabled={!message.trim() || isGenerating || !isReady}
                    aria-label="Send message"
                  >
                    <Send size={18} />
                  </button>
                </div>
              </div>
            </div>

            {isListening && (
              <p className="input-note">
                Listening... Speak into your microphone.
              </p>
            )}

            {isSpeaking && (
              <p className="input-note">Neura AI is speaking...</p>
            )}

            <p className="input-note">
              <ShieldCheck size={13} />
              Privacy-first AI · Browser-based processing
            </p>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
