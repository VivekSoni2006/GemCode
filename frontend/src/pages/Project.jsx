import React, { useState, useEffect, useRef, useId, useCallback, useMemo } from 'react';
import { useUser } from "../context/user-context";
import { Link, useLocation, useParams } from 'react-router-dom';
import axios from '../config/axios';
import GemCodeMark from "../components/GemCodeMark";
import InlineAlert from "../components/ui/InlineAlert";
import { disconnectSocket, initializeSocket, recieveMessage, sendMessage } from "../config/socket";
import Markdown from 'markdown-to-jsx';
import CodeMirror, { EditorView } from '@uiw/react-codemirror';
import { javascript } from '@codemirror/lang-javascript';
import { dracula } from '@uiw/codemirror-theme-dracula';
import { getWebContainer } from '../config/webContainer';

const WORKSPACE_LAYOUT_STORAGE_KEY = "gemcode.workspace-layout.v1";
const DEFAULT_WORKSPACE_LAYOUT = {
  explorerWidth: 220,
  chatWidth: 320,
  outputRatio: 0.34,
  terminalRatio: 0.5,
  explorerCollapsed: false,
  chatCollapsed: false,
};
const RESIZE_HANDLE_SIZE = 8;
const MIN_EXPLORER_WIDTH = 160;
const MAX_EXPLORER_WIDTH = 360;
const MIN_CHAT_WIDTH = 260;
const MAX_CHAT_WIDTH = 520;
const MIN_EDITOR_WIDTH = 320;

function useDebouncedValue(value, delay) {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const handler = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(handler);
  }, [value, delay]);

  return debouncedValue;
}

function clampLayoutValue(value, minimum, maximum) {
  return Math.min(maximum, Math.max(minimum, value));
}

function readWorkspaceLayout() {
  try {
    const storedLayout = window.localStorage.getItem(WORKSPACE_LAYOUT_STORAGE_KEY);
    if (!storedLayout) return { ...DEFAULT_WORKSPACE_LAYOUT };

    const savedLayout = JSON.parse(storedLayout);
    if (!savedLayout || typeof savedLayout !== "object" || Array.isArray(savedLayout)) {
      console.warn("Saved workspace layout is invalid; using the default layout.");
      return { ...DEFAULT_WORKSPACE_LAYOUT };
    }

    let hasInvalidValue = false;
    const readNumber = (key, minimum, maximum) => {
      const value = savedLayout[key];
      if (value === undefined) return DEFAULT_WORKSPACE_LAYOUT[key];
      if (!Number.isFinite(value)) {
        hasInvalidValue = true;
        return DEFAULT_WORKSPACE_LAYOUT[key];
      }
      return clampLayoutValue(value, minimum, maximum);
    };
    const readBoolean = (key) => {
      const value = savedLayout[key];
      if (value === undefined) return DEFAULT_WORKSPACE_LAYOUT[key];
      if (typeof value !== "boolean") {
        hasInvalidValue = true;
        return DEFAULT_WORKSPACE_LAYOUT[key];
      }
      return value;
    };

    const layout = {
      explorerWidth: readNumber("explorerWidth", MIN_EXPLORER_WIDTH, MAX_EXPLORER_WIDTH),
      chatWidth: readNumber("chatWidth", MIN_CHAT_WIDTH, MAX_CHAT_WIDTH),
      outputRatio: readNumber("outputRatio", 0.24, 0.6),
      terminalRatio: readNumber("terminalRatio", 0.25, 0.75),
      explorerCollapsed: readBoolean("explorerCollapsed"),
      chatCollapsed: readBoolean("chatCollapsed"),
    };
    if (hasInvalidValue) {
      console.warn("Invalid workspace layout values were replaced with defaults.");
    }
    return layout;
  } catch (error) {
    console.error("Could not read the saved workspace layout.", error);
    return { ...DEFAULT_WORKSPACE_LAYOUT };
  }
}

function resolveWorkspaceLayout(layout, viewportWidth) {
  const visibleHandleCount =
    Number(!layout.explorerCollapsed) + Number(!layout.chatCollapsed);
  const availablePanelWidth = Math.max(
    MIN_EDITOR_WIDTH,
    viewportWidth - MIN_EDITOR_WIDTH - visibleHandleCount * RESIZE_HANDLE_SIZE,
  );
  const maxExplorerWidth = Math.max(
    MIN_EXPLORER_WIDTH,
    Math.min(
      MAX_EXPLORER_WIDTH,
      viewportWidth * 0.34,
      availablePanelWidth - (layout.chatCollapsed ? 0 : MIN_CHAT_WIDTH),
    ),
  );
  const explorerWidth = layout.explorerCollapsed
    ? 0
    : clampLayoutValue(layout.explorerWidth, MIN_EXPLORER_WIDTH, maxExplorerWidth);
  const maxChatWidth = Math.max(
    MIN_CHAT_WIDTH,
    Math.min(
      MAX_CHAT_WIDTH,
      viewportWidth * 0.42,
      availablePanelWidth - (layout.explorerCollapsed ? 0 : explorerWidth),
    ),
  );
  const chatWidth = layout.chatCollapsed
    ? 0
    : clampLayoutValue(layout.chatWidth, MIN_CHAT_WIDTH, maxChatWidth);

  return { ...layout, explorerWidth, chatWidth };
}

function getWorkspaceGridColumns(layout, viewportWidth) {
  const resolvedLayout = resolveWorkspaceLayout(layout, viewportWidth);
  return `${resolvedLayout.explorerWidth}px ${
    resolvedLayout.explorerWidth ? `${RESIZE_HANDLE_SIZE}px` : "0px"
  } minmax(0, 1fr) ${
    resolvedLayout.chatWidth ? `${RESIZE_HANDLE_SIZE}px` : "0px"
  } ${resolvedLayout.chatWidth}px`;
}

function getFileGridColumns(layout, viewportWidth) {
  const resolvedLayout = resolveWorkspaceLayout(layout, viewportWidth);
  return `${resolvedLayout.explorerWidth}px ${
    resolvedLayout.explorerWidth ? `${RESIZE_HANDLE_SIZE}px` : "0px"
  } minmax(0, 1fr)`;
}

function getEditorGridRows(layout) {
  return `minmax(0, 1fr) ${RESIZE_HANDLE_SIZE}px minmax(180px, ${layout.outputRatio * 100}%)`;
}

function getOutputGridColumns(layout) {
  return `${layout.terminalRatio}fr ${RESIZE_HANDLE_SIZE}px ${1 - layout.terminalRatio}fr`;
}

function WorkspaceResizeHandle({
  active,
  ariaValueText,
  className = "",
  controls,
  label,
  max,
  min,
  onDoubleClick,
  onKeyDown,
  onPointerDown,
  orientation,
  value,
}) {
  const isVertical = orientation === "vertical";

  return (
    <div
      role="separator"
      tabIndex={0}
      aria-label={label}
      aria-orientation={orientation}
      aria-controls={controls}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={Math.round(value)}
      aria-valuetext={ariaValueText}
      data-active={active}
      title="Drag to resize. Use arrow keys to adjust; double-click to reset."
      className={`gc-resize-handle ${className} ${
        isVertical ? "gc-resize-handle--vertical" : "gc-resize-handle--horizontal"
      }`}
      onPointerDown={onPointerDown}
      onDoubleClick={onDoubleClick}
      onKeyDown={onKeyDown}
    />
  );
}

function WorkspaceDialog({
  children,
  description,
  isBusy = false,
  onClose,
  open,
  title,
}) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
      dialog.querySelector("[data-dialog-initial-focus]")?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className="gc-dialog m-auto max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)] max-w-[28rem] overflow-y-auto rounded-panel border border-border bg-surface p-0 text-foreground shadow-none"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      aria-busy={isBusy || undefined}
      onCancel={(event) => {
        event.preventDefault();
        if (!isBusy) onClose();
      }}
      onClick={(event) => {
        if (!isBusy && event.target === event.currentTarget) onClose();
      }}
    >
      <div className="relative p-6">
        <button
          type="button"
          onClick={onClose}
          disabled={isBusy}
          aria-label={`Close ${title.toLowerCase()} dialog`}
          title={`Close ${title.toLowerCase()} dialog`}
          className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-control text-muted hover:bg-elevated hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
        >
          <i className="ri-close-line text-xl" aria-hidden="true" />
        </button>
        <h2
          id={titleId}
          className="pr-10 text-lg font-semibold tracking-tight text-foreground"
        >
          {title}
        </h2>
        {description && (
          <p
            id={descriptionId}
            className="mt-1 text-sm leading-5 text-muted"
          >
            {description}
          </p>
        )}
        <div className="mt-5">{children}</div>
      </div>
    </dialog>
  );
}

function WriteAiMessage({ text }) {
  const [parsedText, setParsedText] = useState({ text: '' });
  
  useEffect(() => {
    try {
      // Handle different formats of AI messages
      if (typeof text === 'string') {
        try {
          const parsed = JSON.parse(text);
          setParsedText(parsed);
        } catch {
          // If not valid JSON, just use as text
          setParsedText({ text: text });
        }
      } else {
        setParsedText(text);
      }
    } catch (error) {
      console.error('Error parsing message:', error);
      setParsedText({ text: 'Error: Invalid message format.' });
    }
  }, [text]);

  // Don't display code or fileTree, just show text message
  const displayText = typeof parsedText === 'object' && parsedText.text ? parsedText.text : parsedText;

  return (
    <article
      className="min-w-0 max-w-full overflow-hidden rounded-panel border border-primary/30 bg-primary/5 p-3"
    >
      <div className="mb-2 flex items-center gap-2 text-xs font-medium text-primary">
        <i className="ri-sparkling-line" aria-hidden="true" />
        <span>GemCode AI</span>
      </div>
      {displayText && (
        <div className="min-w-0 break-words text-sm leading-6 text-foreground [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-4 [&_blockquote]:border-l-2 [&_blockquote]:border-border [&_blockquote]:pl-3 [&_code]:rounded [&_code]:bg-elevated [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.8em] [&_h1]:mb-2 [&_h1]:text-base [&_h1]:font-semibold [&_h2]:mb-2 [&_h2]:text-sm [&_h2]:font-semibold [&_li]:ml-4 [&_li]:list-disc [&_ol_li]:list-decimal [&_p]:mb-2 [&_pre]:my-3 [&_pre]:max-w-full [&_pre]:overflow-x-auto [&_pre]:rounded-control [&_pre]:border [&_pre]:border-border [&_pre]:bg-background [&_pre]:p-3 [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_ul]:my-2">
          <Markdown
            children={
              typeof displayText === 'string'
                ? displayText
                : JSON.stringify(displayText, null, 2)
            }
          />
        </div>
      )}
    </article>
  );
}

function ProjectPage() {
  const location = useLocation();
  const { projectId: routeProjectId } = useParams();
  const initialProject = location.state?.project || null;
  const projectId = routeProjectId || initialProject?._id || null;
  const [project, setProject] = useState(null);
  const [isLoadingProject, setIsLoadingProject] = useState(true);
  const [projectError, setProjectError] = useState("");
  const [showDetails, setShowDetails] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showRemoveModal, setShowRemoveModal] = useState(false);
  const [isAddingCollaborators, setIsAddingCollaborators] = useState(false);
  const [isRemovingCollaborators, setIsRemovingCollaborators] = useState(false);
  const [availableUsersError, setAvailableUsersError] = useState("");
  const [addCollaboratorError, setAddCollaboratorError] = useState("");
  const [removeCollaboratorError, setRemoveCollaboratorError] = useState("");
  const [allUsers, setAllUsers] = useState([]);
  const [selectedUserIds, setSelectedUserIds] = useState([]);
  const [selectedRemoveUserIds, setSelectedRemoveUserIds] = useState([]);
  const { user, refreshUser } = useUser();
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [fileTree, setFileTree] = useState({});
  const [selectedFile, setSelectedFile] = useState("");
  const [fileContent, setFileContent] = useState("");
  const selectedFileRef = useRef(selectedFile);
  const messagesEndRef = useRef(null);
  const [webContainer, setWebContainer] = useState(null);
  const webContainerRef = useRef(webContainer);
  const [isRunning, setIsRunning] = useState(false);
  const [runOutput, setRunOutput] = useState("");
  const [runtimeError, setRuntimeError] = useState("");
  const [showFileSidebar, setShowFileSidebar] = useState(true);
  const [showChatSidebar, setShowChatSidebar] = useState(true);
  const [workspaceLayout, setWorkspaceLayout] = useState(readWorkspaceLayout);
  const [viewportWidth, setViewportWidth] = useState(() => window.innerWidth);
  const [activeResizePanel, setActiveResizePanel] = useState(null);
  const [isPreviewMaximized, setIsPreviewMaximized] = useState(false);
  const [layoutPersistenceError, setLayoutPersistenceError] = useState("");
  const [iframeUrl, setIframeUrl] = useState(null);
  const [routing, setRouting] = useState('/');
  const editorRef = useRef(null);
  const workspaceRef = useRef(null);
  const fileAreaRef = useRef(null);
  const editorAreaRef = useRef(null);
  const outputSplitRef = useRef(null);
  const resizeCleanupRef = useRef(null);
  const workspaceLayoutRef = useRef(workspaceLayout);
  const previewSectionRef = useRef(null);
  const previewMaximizeButtonRef = useRef(null);
  const [isSaved, setIsSaved] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [saveError, setSaveError] = useState("");
  workspaceLayoutRef.current = workspaceLayout;

  useEffect(() => {
    selectedFileRef.current = selectedFile;
    webContainerRef.current = webContainer;
  }, [selectedFile, webContainer]);
  
  // Store reference to current running processes
  const activeProcessRef = useRef(null);

  const consoleOutputRef = useRef(null);
  //const isEditable = selectedFile && fileTree[selectedFile] && fileTree[selectedFile].file;

  useEffect(() => {
    try {
      window.localStorage.setItem(
        WORKSPACE_LAYOUT_STORAGE_KEY,
        JSON.stringify(workspaceLayout),
      );
      setLayoutPersistenceError("");
    } catch (error) {
      console.error("Could not save the workspace layout.", error);
      setLayoutPersistenceError("Workspace layout could not be saved locally.");
    }
  }, [workspaceLayout]);

  useEffect(() => {
    if (!activeResizePanel) return undefined;
    const resizeClass = activeResizePanel === "output"
      ? "gc-workspace-resizing-y"
      : "gc-workspace-resizing-x";
    document.body.classList.add(resizeClass);
    return () => document.body.classList.remove(resizeClass);
  }, [activeResizePanel]);

  useEffect(() => () => resizeCleanupRef.current?.(), []);

  useEffect(() => {
    if (!isPreviewMaximized) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setIsPreviewMaximized(false);
        return;
      }
      if (event.key !== "Tab") return;

      const focusableElements = Array.from(
        previewSectionRef.current?.querySelectorAll(
          'button:not([disabled]), input:not([disabled]), iframe',
        ) || [],
      );
      if (!focusableElements.length) {
        event.preventDefault();
        previewMaximizeButtonRef.current?.focus();
        return;
      }

      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];
      if (event.shiftKey && (document.activeElement === firstElement || !previewSectionRef.current?.contains(document.activeElement))) {
        event.preventDefault();
        lastElement.focus();
      } else if (!event.shiftKey && (document.activeElement === lastElement || !previewSectionRef.current?.contains(document.activeElement))) {
        event.preventDefault();
        firstElement.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isPreviewMaximized]);

  useEffect(() => {
    if (consoleOutputRef.current) {
      consoleOutputRef.current.scrollTop = consoleOutputRef.current.scrollHeight;
    }
  }, [runOutput]);

  const resetPreview = () => {
    setRouting('/');
    setIframeUrl(null);
  };

  const getResizeBounds = (panel, layout) => {
    const resolvedLayout = resolveWorkspaceLayout(layout, window.innerWidth);
    if (panel === "explorer" || panel === "chat") {
      const handleCount =
        Number(!layout.explorerCollapsed) + Number(!layout.chatCollapsed);
      const availablePanelWidth = Math.max(
        MIN_EDITOR_WIDTH,
        window.innerWidth - MIN_EDITOR_WIDTH - handleCount * RESIZE_HANDLE_SIZE,
      );
      if (panel === "explorer") {
        return {
          min: MIN_EXPLORER_WIDTH,
          max: Math.max(
            MIN_EXPLORER_WIDTH,
            Math.min(
              MAX_EXPLORER_WIDTH,
              window.innerWidth * 0.34,
              availablePanelWidth - resolvedLayout.chatWidth,
            ),
          ),
        };
      }
      return {
        min: MIN_CHAT_WIDTH,
        max: Math.max(
          MIN_CHAT_WIDTH,
          Math.min(
            MAX_CHAT_WIDTH,
            window.innerWidth * 0.42,
            availablePanelWidth - resolvedLayout.explorerWidth,
          ),
        ),
      };
    }

    if (panel === "output") {
      const height = Math.max(1, editorAreaRef.current?.clientHeight || 720);
      const minimum = Math.max(0.24, 180 / height);
      const maximum = Math.min(0.6, (height - 160 - RESIZE_HANDLE_SIZE) / height);
      return { min: Math.min(minimum, maximum), max: Math.max(minimum, maximum) };
    }

    return { min: 0.25, max: 0.75 };
  };

  const applyWorkspaceLayoutToDOM = (layout) => {
    const width = window.innerWidth;
    if (workspaceRef.current) {
      workspaceRef.current.style.gridTemplateColumns = getWorkspaceGridColumns(layout, width);
    }
    if (fileAreaRef.current) {
      fileAreaRef.current.style.gridTemplateColumns = getFileGridColumns(layout, width);
    }
    if (editorAreaRef.current) {
      editorAreaRef.current.style.gridTemplateRows = getEditorGridRows(layout);
    }
    if (outputSplitRef.current) {
      outputSplitRef.current.style.gridTemplateColumns = getOutputGridColumns(layout);
    }
  };

  const startWorkspaceResize = (event, panel) => {
    if (event.button !== 0 || event.isPrimary === false) return;
    event.preventDefault();

    const startX = event.clientX;
    const startY = event.clientY;
    const startLayout = { ...workspaceLayoutRef.current };
    const pointerId = event.pointerId;
    const centerHeight = Math.max(1, editorAreaRef.current?.clientHeight || 720);
    const outputWidth = Math.max(1, outputSplitRef.current?.clientWidth || 720);
    let nextLayout = startLayout;

    const updateFromPointer = (clientX, clientY) => {
      const deltaX = clientX - startX;
      const deltaY = clientY - startY;
      const bounds = getResizeBounds(panel, startLayout);

      if (panel === "explorer") {
        const currentWidth = resolveWorkspaceLayout(startLayout, window.innerWidth).explorerWidth;
        nextLayout = {
          ...startLayout,
          explorerWidth: clampLayoutValue(currentWidth + deltaX, bounds.min, bounds.max),
        };
      } else if (panel === "chat") {
        const currentWidth = resolveWorkspaceLayout(startLayout, window.innerWidth).chatWidth;
        nextLayout = {
          ...startLayout,
          chatWidth: clampLayoutValue(currentWidth - deltaX, bounds.min, bounds.max),
        };
      } else if (panel === "output") {
        nextLayout = {
          ...startLayout,
          outputRatio: clampLayoutValue(
            startLayout.outputRatio - deltaY / centerHeight,
            bounds.min,
            bounds.max,
          ),
        };
      } else {
        nextLayout = {
          ...startLayout,
          terminalRatio: clampLayoutValue(
            startLayout.terminalRatio + deltaX / outputWidth,
            bounds.min,
            bounds.max,
          ),
        };
      }

      applyWorkspaceLayoutToDOM(nextLayout);
    };

    const removeListeners = () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerEnd);
      window.removeEventListener("pointercancel", handlePointerEnd);
      window.removeEventListener("blur", handleWindowBlur);
      resizeCleanupRef.current = null;
    };
    const handlePointerMove = (moveEvent) => {
      if (moveEvent.pointerId === pointerId) {
        updateFromPointer(moveEvent.clientX, moveEvent.clientY);
      }
    };
    const finishResize = (pointerEvent) => {
      if (pointerEvent?.pointerId !== undefined && pointerEvent.pointerId !== pointerId) return;
      if (pointerEvent) updateFromPointer(pointerEvent.clientX, pointerEvent.clientY);
      removeListeners();
      setWorkspaceLayout(nextLayout);
      setActiveResizePanel(null);
    };
    const handlePointerEnd = (endEvent) => finishResize(endEvent);
    const handleWindowBlur = () => finishResize();

    resizeCleanupRef.current?.();
    setActiveResizePanel(panel);
    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerEnd);
    window.addEventListener("pointercancel", handlePointerEnd);
    window.addEventListener("blur", handleWindowBlur);
    resizeCleanupRef.current = removeListeners;
  };

  const resetResizePanel = (panel) => {
    const defaults = {
      explorer: { explorerWidth: DEFAULT_WORKSPACE_LAYOUT.explorerWidth },
      chat: { chatWidth: DEFAULT_WORKSPACE_LAYOUT.chatWidth },
      output: { outputRatio: DEFAULT_WORKSPACE_LAYOUT.outputRatio },
      terminal: { terminalRatio: DEFAULT_WORKSPACE_LAYOUT.terminalRatio },
    };
    setWorkspaceLayout((current) => ({ ...current, ...defaults[panel] }));
  };

  const adjustWorkspaceLayout = (event, panel) => {
    if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      const bounds = getResizeBounds(panel, workspaceLayoutRef.current);
      const value = event.key === "Home" ? bounds.min : bounds.max;
      const values = {
        explorer: { explorerWidth: value },
        chat: { chatWidth: value },
        output: { outputRatio: value },
        terminal: { terminalRatio: value },
      };
      setWorkspaceLayout((current) => ({ ...current, ...values[panel] }));
      return;
    }

    const key = event.key;
    const horizontalPanel = panel === "explorer" || panel === "chat" || panel === "terminal";
    if (
      (horizontalPanel && key !== "ArrowLeft" && key !== "ArrowRight") ||
      (!horizontalPanel && key !== "ArrowUp" && key !== "ArrowDown")
    ) {
      return;
    }

    event.preventDefault();
    const step = event.shiftKey ? 40 : 12;
    setWorkspaceLayout((current) => {
      const bounds = getResizeBounds(panel, current);
      if (panel === "explorer") {
        const currentWidth = resolveWorkspaceLayout(current, window.innerWidth).explorerWidth;
        const delta = key === "ArrowRight" ? step : -step;
        return { ...current, explorerWidth: clampLayoutValue(currentWidth + delta, bounds.min, bounds.max) };
      }
      if (panel === "chat") {
        const currentWidth = resolveWorkspaceLayout(current, window.innerWidth).chatWidth;
        const delta = key === "ArrowLeft" ? step : -step;
        return { ...current, chatWidth: clampLayoutValue(currentWidth + delta, bounds.min, bounds.max) };
      }
      if (panel === "output") {
        const height = Math.max(1, editorAreaRef.current?.clientHeight || 720);
        const delta = (key === "ArrowUp" ? step : -step) / height;
        return { ...current, outputRatio: clampLayoutValue(current.outputRatio + delta, bounds.min, bounds.max) };
      }
      const width = Math.max(1, outputSplitRef.current?.clientWidth || 720);
      const delta = (key === "ArrowRight" ? step : -step) / width;
      return { ...current, terminalRatio: clampLayoutValue(current.terminalRatio + delta, bounds.min, bounds.max) };
    });
  };

  const resetWorkspaceLayout = () => {
    setWorkspaceLayout({ ...DEFAULT_WORKSPACE_LAYOUT });
    setIsPreviewMaximized(false);
  };
  
  const fileEdit = useMemo(
    () => ({ fileName: selectedFile, contents: fileContent }),
    [selectedFile, fileContent],
  );
  const debouncedFileEdit = useDebouncedValue(fileEdit, 1000);

  // Kill any active process
  const killActiveProcess = async () => {
    if (activeProcessRef.current) {
      try {
        setRunOutput(prev => prev + "\nStopping previous process...\n");
        // Ensure we properly kill the process and wait for it to complete
        await activeProcessRef.current.kill();
        // Important: Clear the reference after killing
        activeProcessRef.current = null;
        setIsRunning(false); // Make sure to set running state to false
        setRunOutput(prev => prev + "Previous process terminated successfully.\n");
        return true;
      } catch (error) {
        console.error("Error killing process:", error);
        setRunOutput(prev => prev + `Error stopping process: ${error.message}\n`);
        setRuntimeError(error.message || "Could not stop the running process.");
        // Reset state even on error to allow rerunning
        activeProcessRef.current = null;
        setIsRunning(false);
        return false;
      }
    }
    return true;
  };

  const handleStopCode = async () => {
    await killActiveProcess();
    // Clear the iframe URL to remove the preview
    setIframeUrl(null);
    setRunOutput(prev => prev + "Process stopped and preview cleared.\n");
  };

  // Process and validate fileTree
  const processFileTree = (rawFileTree) => {
    const processedTree = { ...rawFileTree };
    
    // Make sure package.json is valid JSON if it exists
    if (processedTree["package.json"] && processedTree["package.json"].file) {
      try {
        // Try to parse as JSON to validate
        JSON.parse(processedTree["package.json"].file.contents);
      } catch {
        // If it's not valid JSON, create a basic valid package.json
        console.warn("Invalid package.json detected, creating a default one");
        processedTree["package.json"].file.contents = JSON.stringify({
          "name": "web-project",
          "version": "1.0.0",
          "description": "Web project",
          "main": "app.js",
          "scripts": {
            "start": "node app.js",
            "test": "echo \"Error: no test specified\" && exit 1"
          },
          "dependencies": {
            "express": "^4.18.2"
          }
        }, null, 2);
      }
    } else {
      // If package.json doesn't exist, create it
      processedTree["package.json"] = {
        file: {
          contents: JSON.stringify({
            "name": "web-project",
            "version": "1.0.0",
            "description": "Web project",
            "main": "app.js",
            "scripts": {
              "start": "node app.js",
              "test": "echo \"Error: no test specified\" && exit 1"
            },
            "dependencies": {
              "express": "^4.18.2"
            }
          }, null, 2)
        }
      };
    }
    
    return processedTree;
  };

  const loadProjectData = useCallback(async (projectId, isCurrent = () => true) => {
    try {
      const response = await axios.get(`/projects/get-project/${projectId}`);
      if (!isCurrent()) return;

      const projectData = response.data?.project;
      if (!projectData) {
        setProjectError("Project not found or you do not have access.");
        return;
      }

      setProject(projectData);
      setFileTree(projectData.fileTree || {});
      setAvailableUsersError("");

      try {
        const userResponse = await axios.get("/users/all");
        if (!isCurrent()) return;

        const availableUsers = userResponse.data.users || [];
        setAllUsers(availableUsers.filter(
          (availableUser) =>
            !projectData.users.some((projectUser) => projectUser._id === availableUser._id)
        ));
      } catch (error) {
        console.error("Error fetching available collaborators:", error);
        setAllUsers([]);
        setAvailableUsersError("Could not load the collaborator list. Please try again later.");
      }
    } catch (error) {
      if (!isCurrent()) return;

      console.error("Error fetching project data:", error);
      if (error.response?.status === 401) {
        void refreshUser();
      }
      setProjectError(
        error.response?.status === 404
          ? "Project not found or you do not have access."
          : "Could not load this project. Check your connection and try again.",
      );
      setProject(null);
    } finally {
      if (isCurrent()) {
        setIsLoadingProject(false);
      }
    }
  }, [refreshUser]);

  useEffect(() => {
    let isCurrent = true;

    if (projectId) {
      setProject(null);
      setProjectError("");
      setIsLoadingProject(true);
      setAllUsers([]);
      setAvailableUsersError("");
      initializeSocket(projectId);

      // Initialize WebContainer only once
      if (!webContainerRef.current) {
        getWebContainer().then(container => {
          webContainerRef.current = container;
          setWebContainer(container);
          console.log("Web container started");
        }).catch(error => {
          console.error("Failed to start web container:", error);
          setRunOutput("Failed to initialize web container: " + error.message);
          setRuntimeError(error.message || "Failed to initialize the browser runtime.");
        });
      }

      recieveMessage("project-message", (data) => {
        if (!isCurrent) return;
        const ID = `${data?.sender?._id?.toString?.() || "temp"}${Math.random().toString(12)}`;

        // Check if message is from AI and try to parse JSON
        if (data.sender.name === "AI") {
          try {
            let parsedMessage;
            if (typeof data.message === 'string') {
              parsedMessage = JSON.parse(data.message);
            } else {
              parsedMessage = data.message;
            }
            
            // If the message contains a fileTree, update the fileTree state
            if (parsedMessage.fileTree) {
              const validatedFileTree = processFileTree(parsedMessage.fileTree);
              setFileTree(validatedFileTree);
              setIsDirty(true);
              
              // Kill any running process before mounting new files
              killActiveProcess().then(() => {
                // Mount files to webContainer when available
                if (webContainerRef.current) {
                  console.log("Mounting file tree:", validatedFileTree);
                  webContainerRef.current.mount(validatedFileTree).catch(err => {
                    console.error("Error mounting file tree:", err);
                    setRunOutput(prev => prev + `\nError mounting files: ${err.message}\n`);
                    setRuntimeError(err.message || "Could not load generated files into the runtime.");
                  });
                }
              });
              
              // If the currently selected file exists in the new fileTree, update its content
              const currentSelectedFile = selectedFileRef.current;
              if (currentSelectedFile && validatedFileTree[currentSelectedFile]?.file) {
                setFileContent(validatedFileTree[currentSelectedFile].file.contents);
              }
            }
          } catch (e) {
            console.error('Error parsing AI message:', e);
          }
        }

        const tempMessage = {
          id: ID,
          type: "incoming",
          text: data.message,
          sender: data.sender.name
        };
        setMessages((prev) => [...prev, tempMessage]);
      });

      // Fetch project data and users
      void loadProjectData(projectId, () => isCurrent);
    } else {
      setIsLoadingProject(false);
      setProjectError("This project link is incomplete. Return to your projects.");
    }
    
    return () => {
      isCurrent = false;
      disconnectSocket();
      killActiveProcess();
    };
  }, [projectId, loadProjectData]);

  // Keep the debounced edit associated with the file it came from.
  useEffect(() => {
    const { fileName, contents } = debouncedFileEdit;
    if (!fileName) return;

    setFileTree((currentFileTree) => {
      const currentEntry = currentFileTree[fileName];
      if (!currentEntry?.file || currentEntry.file.contents === contents) {
        return currentFileTree;
      }

      return {
        ...currentFileTree,
        [fileName]: {
          ...currentEntry,
          file: { ...currentEntry.file, contents },
        },
      };
    });
  }, [debouncedFileEdit]);

  // Auto scroll to bottom when messages change
  useEffect(() => {
    if (messagesEndRef.current) {
      const reduceMotion =
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
      messagesEndRef.current.scrollIntoView({
        behavior: reduceMotion ? "auto" : "smooth",
      });
    }
  }, [messages]);

  useEffect(() => {
    try {
      if (selectedFile && fileTree) {
        if (fileTree[selectedFile] && fileTree[selectedFile].file) {
          // Set file content from file tree
          setFileContent(fileTree[selectedFile].file.contents || "");
        } else {
          // Handle directories or non-existent files
          setFileContent("");
        }
      }
    } catch (error) {
      console.error("Error loading file content:", error);
      setFileContent(""); // Reset content on error
    }
  }, [selectedFile, fileTree]);
  
  // 3. Completely revise the file selection handler
  const handleFileSelect = (fileName) => {
    // Don't do anything if selecting the same file
    if (fileName === selectedFile) return;
    
    // First save the current file content
    if (selectedFile && fileTree[selectedFile] && fileTree[selectedFile].file) {
      // Create a new copy of the file tree (use a safer approach)
      const updatedFileTree = {};
      
      // Copy all properties without mutation
      if (fileTree && typeof fileTree === 'object') {
        Object.keys(fileTree).forEach(key => {
          updatedFileTree[key] = { ...fileTree[key] };
          if (fileTree[key].file) {
            updatedFileTree[key].file = { ...fileTree[key].file };
          }
        });
      }
      
      
      // Only update the current file's content
      if (updatedFileTree[selectedFile] && updatedFileTree[selectedFile].file) {
        updatedFileTree[selectedFile].file.contents = fileContent;
      }
      
      // Update the file tree
      setFileTree(updatedFileTree);
    }
    
    // Now update the selected file
    setSelectedFile(fileName);
  }

  // Check viewport size and adjust sidebar visibility
  useEffect(() => {
    const handleResize = () => {
      setViewportWidth(window.innerWidth);
      if (window.innerWidth < 768) {
        setShowFileSidebar(false);
        setShowChatSidebar(true); // Show chat by default on mobile
      } else {
        setShowFileSidebar(true);
        setShowChatSidebar(true);
      }
    };

    // Initial check
    handleResize();
    
    // Add event listener
    window.addEventListener('resize', handleResize);
    
    // Cleanup
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Function to determine language extension for CodeMirror
  const getLanguageExtension = () => {
    // Only use JavaScript for now
    return javascript();
  };

  const handleAddCollaborator = async () => {
    if (!selectedUserIds.length || !project || isAddingCollaborators) return;

    const userIds = [...selectedUserIds];
    setAddCollaboratorError("");
    setIsAddingCollaborators(true);

    try {
      await axios.put("/projects/add-user", {
        projectId: project._id,
        users: userIds,
      });

      const addedUsers = allUsers.filter((availableUser) =>
        userIds.includes(availableUser._id),
      );
      setProject((currentProject) =>
        currentProject
          ? { ...currentProject, users: [...currentProject.users, ...addedUsers] }
          : currentProject,
      );
      setAllUsers((availableUsers) =>
        availableUsers.filter((availableUser) => !userIds.includes(availableUser._id)),
      );
      setSelectedUserIds([]);
      setShowAddModal(false);
    } catch (error) {
      console.error("Could not add project collaborators.", error);
      setAddCollaboratorError("Couldn't add these collaborators. Please try again.");
    } finally {
      setIsAddingCollaborators(false);
    }
  };

  const handleRemoveCollaborator = async () => {
    if (!selectedRemoveUserIds.length || !project || isRemovingCollaborators) return;

    if (selectedRemoveUserIds.includes(user?._id)) {
      console.warn('You cannot remove yourself from the project.');
      return;
    }

    const userIds = [...selectedRemoveUserIds];
    setRemoveCollaboratorError("");
    setIsRemovingCollaborators(true);

    try {
      await axios.put("/projects/remove-user", {
        projectId: project._id,
        users: userIds,
      });

      const removedUsers = project.users.filter((projectUser) =>
        userIds.includes(projectUser._id),
      );
      setProject((currentProject) =>
        currentProject
          ? {
              ...currentProject,
              users: currentProject.users.filter(
                (projectUser) => !userIds.includes(projectUser._id),
              ),
            }
          : currentProject,
      );
      setAllUsers((availableUsers) => [...availableUsers, ...removedUsers]);
      setSelectedRemoveUserIds([]);
      setShowRemoveModal(false);
    } catch (error) {
      console.error("Could not remove project collaborators.", error);
      setRemoveCollaboratorError("Couldn't remove these collaborators. Please try again.");
    } finally {
      setIsRemovingCollaborators(false);
    }
  };

  const handleSendMessage = () => {
    if (!newMessage.trim()) return;

    sendMessage("project-message", {
      message: newMessage,
      sender: user
    });

    const ID = `${user?._id?.toString?.() || 'temp'}-${Math.random().toString(36)}`;

    const tempMessage = {
      id: ID,
      type: "outgoing",
      text: newMessage,
      sender: user.name
    };

    setMessages((prev) => [...prev, tempMessage]);
    setNewMessage('');
  };

  const handleRunCode = async () => {

    resetPreview();
    if (!webContainer) {
      const message = "Browser runtime is still starting. Try running the project again shortly.";
      setRunOutput("Web container not initialized yet. Please try again later.");
      setRuntimeError(message);
      return;
    }
  
    // Kill any existing process before starting a new one
    const killSuccess = await killActiveProcess();
    if (!killSuccess) return;
  
    setIsRunning(true);
    setRunOutput("Running code...\n");
    setRuntimeError("");
    setIframeUrl(null); // Reset iframe URL
  
    try {
      // Make sure fileTree is up to date with latest editor changes
      const updatedFileTree = { ...fileTree };
      if (updatedFileTree[selectedFile] && updatedFileTree[selectedFile].file) {
        updatedFileTree[selectedFile].file.contents = fileContent;
      }
      
      // Ensure package.json exists and is valid
      if (!updatedFileTree["package.json"] || !updatedFileTree["package.json"].file) {
        updatedFileTree["package.json"] = {
          file: {
            contents: JSON.stringify({
              "name": "web-project",
              "version": "1.0.0",
              "description": "Web project",
              "main": "app.js",
              "scripts": {
                "start": "node app.js",
                "test": "echo \"Error: no test specified\" && exit 1"
              },
              "dependencies": {
                "express": "^4.18.2"
              }
            }, null, 2)
          }
        };
      } else {
        try {
          // Validate package.json is proper JSON
          const packageContent = updatedFileTree["package.json"].file.contents;
          JSON.parse(packageContent);
        } catch {
          setRunOutput(prev => prev + `\nError: package.json is not valid JSON. Creating default package.json...\n`);
          updatedFileTree["package.json"].file.contents = JSON.stringify({
            "name": "web-project",
            "version": "1.0.0",
            "description": "Web project",
            "main": "app.js",
            "scripts": {
              "start": "node app.js",
              "test": "echo \"Error: no test specified\" && exit 1"
            },
            "dependencies": {
              "express": "^4.18.2"
            }
          }, null, 2);
        }
      }
      
      // Ensure app.js exists
      if (!updatedFileTree["app.js"] || !updatedFileTree["app.js"].file) {
        updatedFileTree["app.js"] = {
          file: {
            contents: `const express = require('express');
  const app = express();
  const port = 3111;
  
  app.use(express.static('public'));
  app.use(express.json());
  
  app.get('/', (req, res) => {
    res.send('<h1>Welcome to the Web Project</h1>');
  });
  
  app.listen(port, () => {
    console.log(\`Server running at http://localhost:\${port}\`);
  });`
          }
        };
      }
      
      // Log out fileTree for debugging
      console.log("Mounting file tree before run:", updatedFileTree);
      setRunOutput(prev => prev + `Preparing files for execution...\n`);
      
      // Mount the files to the web container
      await webContainer.mount(updatedFileTree);
      setFileTree(updatedFileTree); // Update the file tree state
      
      // Install dependencies
      setRunOutput(prev => prev + "Installing dependencies...\n");
      const installProcess = await webContainer.spawn("npm", ["install"]);
      activeProcessRef.current = installProcess;
      
      installProcess.output.pipeTo(new WritableStream({
        write(chunk) {
          setRunOutput(prev => prev + chunk);
        }
      }));
      
      // Wait for the install process to complete before continuing
      const installExitCode = await installProcess.exit;
      
      if (installExitCode !== 0) {
        const message = `Dependency installation failed with exit code ${installExitCode}.`;
        setRunOutput(prev => prev + `\n${message}\n`);
        setRuntimeError(message);
        setIsRunning(false);
        return;
      }
      
      // Start the application
      setRunOutput(prev => prev + "\nStarting application...\n");
      const startProcess = await webContainer.spawn("node", ["app.js"]);
      activeProcessRef.current = startProcess;
      
      startProcess.output.pipeTo(new WritableStream({
        write(chunk) {
          setRunOutput(prev => prev + chunk);
        }
      }));
      
      // Listen for server ready event (this is handled by WebContainer)
      webContainer.on("server-ready", (port, url) => {
        setIframeUrl(url);
        setRuntimeError("");
        setRunOutput(prev => prev + `\nServer running at: ${url}\n`);
        console.log("Server ready:", port, url);
      });
      
    } catch (error) {
      setRunOutput(prev => prev + `\nError: ${error.message}\n`);
      setRuntimeError(error.message || "The project could not be started.");
      console.error("Runtime error:", error);
      setIsRunning(false);
      activeProcessRef.current = null; // Clear reference on error
    }
  };

  // Add this function to save the file tree to the database
  const saveFileTree = async () => {
    if (!project || !fileTree) {
      console.error("Cannot save: Project or fileTree is missing");
      setSaveError("Project files are not ready to save yet.");
      return;
    }
    
    try {
      setSaveError("");
      // First, ensure the current file content is saved to the fileTree
      const updatedFileTree = { ...fileTree };
      if (selectedFile && updatedFileTree[selectedFile] && updatedFileTree[selectedFile].file) {
        updatedFileTree[selectedFile].file.contents = fileContent;
      }
      
      // Send the fileTree to the server
      const response = await axios.put('/projects/update-file-tree', {
        projectId: project._id,
        fileTree: updatedFileTree
      });
      
      
      if (response.request.status === 200) {
        console.log("File tree saved successfully");
        
        // You could show a success notification here
        // For example, add a temporary state to show a "Saved!" message
        setIsSaved(true);
        setIsDirty(false);
        setTimeout(() => setIsSaved(false), 2000);
      } else {
        console.error("Failed to save file tree:", response.data.message);
        setSaveError(response.data.message || "Could not save project files. Try again.");
      }
    } catch (error) {
      console.error("Error saving file tree:", error);
      setSaveError(
        error.response?.data?.message || error.message || "Could not save project files. Try again."
      );
    }
  };
  
  // Handle code changes
  const handleCodeChange = (value) => {
    setFileContent(value);
    setIsDirty(true);
    setIsSaved(false);
    setSaveError("");
  };
  
  // Handle route change for iframe preview
  const handleRouteChange = (e) => {
    e.preventDefault();
    if (!iframeUrl) {
      setRunOutput(prev => prev + "\nNo preview available. Run the application first.\n");
      return;
    }
    
    try {
      // Parse the current URL to get the origin
      const url = new URL(iframeUrl);
      const origin = url.origin;
      
      // Create a new URL with the provided route path
      // Ensure the path starts with a slash
      const path = routing.startsWith('/') ? routing : `/${routing}`;
      const newUrl = `${origin}${path}`;
      
      console.log(`Changing route from ${iframeUrl} to ${newUrl}`);
      setRunOutput(prev => prev + `\nNavigating to ${newUrl}\n`);
      setIframeUrl(newUrl);
    } catch (error) {
      console.error("Error changing route:", error);
      setRunOutput(prev => prev + `\nError changing route: ${error.message}\n`);
    }
  };

  if (!project) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4 text-foreground">
        {isLoadingProject ? (
          <div
            className="flex items-center gap-3 text-sm text-muted"
            role="status"
            aria-live="polite"
            aria-busy="true"
          >
            <span className="gc-spinner text-primary" aria-hidden="true" />
            <span>Loading project…</span>
          </div>
        ) : (
          <div className="flex max-w-md flex-col items-start gap-4">
            <p className="text-sm text-danger" role="alert">
              {projectError || "This project is unavailable."}
            </p>
            <Link
              to="/"
              className="rounded-control border border-border px-3 py-2 text-sm text-foreground hover:bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Back to projects
            </Link>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex h-screen min-h-[480px] flex-col overflow-hidden bg-background text-foreground">
      <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-border bg-surface px-2.5 md:px-4">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            to="/"
            title="Back to projects"
            aria-label="Back to projects"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-control text-muted hover:bg-elevated hover:text-foreground"
          >
            <i className="ri-arrow-left-line text-lg" aria-hidden="true" />
          </Link>
          <span className="hidden shrink-0 items-center gap-2 sm:flex">
            <GemCodeMark className="h-6 w-6 text-primary" />
            <span className="text-sm font-semibold tracking-tight">GemCode</span>
          </span>
          <span className="hidden h-5 w-px bg-border sm:block" aria-hidden="true" />
          <h1 className="min-w-0 truncate text-sm font-medium">{project.name}</h1>
        </div>

        <div className="hidden shrink-0 items-center gap-1 md:flex" role="group" aria-label="Workspace layout controls">
          <button
            type="button"
            onClick={() => setWorkspaceLayout((layout) => ({
              ...layout,
              explorerCollapsed: !layout.explorerCollapsed,
            }))}
            className="grid h-8 w-8 place-items-center rounded-control text-muted hover:bg-elevated hover:text-foreground"
            title={workspaceLayout.explorerCollapsed ? "Expand file explorer" : "Collapse file explorer"}
            aria-label={workspaceLayout.explorerCollapsed ? "Expand file explorer" : "Collapse file explorer"}
            aria-controls="workspace-file-explorer"
            aria-pressed={!workspaceLayout.explorerCollapsed}
          >
            <i className="ri-layout-left-line" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setWorkspaceLayout((layout) => ({
              ...layout,
              chatCollapsed: !layout.chatCollapsed,
            }))}
            className="grid h-8 w-8 place-items-center rounded-control text-muted hover:bg-elevated hover:text-foreground"
            title={workspaceLayout.chatCollapsed ? "Expand collaboration panel" : "Collapse collaboration panel"}
            aria-label={workspaceLayout.chatCollapsed ? "Expand collaboration panel" : "Collapse collaboration panel"}
            aria-controls="workspace-collaboration"
            aria-pressed={!workspaceLayout.chatCollapsed}
          >
            <i className="ri-chat-3-line" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={resetWorkspaceLayout}
            className="inline-flex h-8 items-center gap-1 rounded-control px-2 text-xs text-muted hover:bg-elevated hover:text-foreground"
            title="Reset workspace layout"
            aria-label="Reset workspace layout"
          >
            <i className="ri-refresh-line" aria-hidden="true" />
            <span className="hidden xl:inline">Reset layout</span>
          </button>
          {layoutPersistenceError && (
            <span className="max-w-40 text-[11px] text-danger" role="status">
              {layoutPersistenceError}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <div
            className={`hidden items-center gap-2 rounded-control border px-2.5 py-1 text-xs sm:flex ${
              runtimeError
                ? "border-danger/40 text-danger"
                : isRunning
                  ? "border-success/40 text-success"
                  : "border-border text-muted"
            }`}
            role="status"
            aria-live="polite"
            title={runtimeError || undefined}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                runtimeError
                  ? "bg-danger"
                  : isRunning
                    ? "bg-success"
                    : "bg-muted"
              }`}
              aria-hidden="true"
            />
            {runtimeError ? "Runtime error" : isRunning ? "Running" : webContainer ? "Runtime ready" : "Starting runtime"}
          </div>
          {isRunning ? (
            <button
              type="button"
              onClick={handleStopCode}
              className="inline-flex h-8 items-center gap-1.5 rounded-control border border-border px-2.5 text-xs font-medium text-foreground hover:bg-elevated"
              title="Stop project"
              aria-label="Stop project"
            >
              <i className="ri-stop-line text-base text-danger" aria-hidden="true" />
              <span className="hidden sm:inline">Stop</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleRunCode}
              className="inline-flex h-8 items-center gap-1.5 rounded-control bg-success px-2.5 text-xs font-semibold text-background hover:brightness-110"
              title="Run project"
              aria-label="Run project"
            >
              <i className="ri-play-line text-base" aria-hidden="true" />
              <span className="hidden sm:inline">Run</span>
            </button>
          )}
        </div>
      </header>

      {/* Mobile navigation bar */}
      <nav className="flex h-11 shrink-0 items-center justify-center gap-2 border-b border-border bg-surface px-3 md:hidden" aria-label="Workspace panels">
        <button 
          type="button"
          aria-pressed={showChatSidebar}
          onClick={() => {
            setShowChatSidebar(true);
            setShowFileSidebar(false);
          }}
          className={`h-8 rounded-control px-3 text-xs font-medium ${showChatSidebar ? 'bg-elevated text-foreground' : 'text-muted hover:bg-elevated'}`}>
          <i className="ri-chat-3-line mr-1" aria-hidden="true" /> Chat
        </button>
        <button 
          type="button"
          aria-pressed={showFileSidebar}
          onClick={() => {
            setShowChatSidebar(false);
            setShowFileSidebar(true);
          }}
          className={`h-8 rounded-control px-3 text-xs font-medium ${showFileSidebar ? 'bg-elevated text-foreground' : 'text-muted hover:bg-elevated'}`}>
          <i className="ri-code-line mr-1" aria-hidden="true" /> Code
        </button>
      </nav>
  
      <main
        ref={workspaceRef}
        style={{ gridTemplateColumns: getWorkspaceGridColumns(workspaceLayout, viewportWidth) }}
        className={`flex min-h-0 flex-1 flex-col overflow-hidden md:grid ${
          activeResizePanel ? "select-none" : ""
        }`}
      >
        {/* Left sidebar - Chat & Collaborator Section */}
        <aside
          id="workspace-collaboration"
          aria-hidden={!showChatSidebar || workspaceLayout.chatCollapsed}
          inert={!showChatSidebar || workspaceLayout.chatCollapsed}
          className={`${showChatSidebar ? "flex" : "hidden md:flex"} order-last min-h-0 w-full shrink-0 flex-col overflow-hidden border-t border-border bg-surface md:col-start-5 md:row-start-1 md:w-auto md:min-w-0 md:border-t-0`}
        >
            <div className="flex min-h-12 items-center justify-between gap-2 border-b border-border px-3">
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-foreground">Collaboration</h2>
                <p className="text-xs text-muted">{project.users.length} collaborators</p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setAddCollaboratorError("");
                    setShowAddModal(true);
                  }}
                  className="grid h-8 w-8 place-items-center rounded-control text-muted hover:bg-elevated hover:text-primary"
                  title="Add collaborator"
                  aria-label="Add collaborator"
                >
                  <i className="ri-user-add-line" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRemoveCollaboratorError("");
                    setShowRemoveModal(true);
                  }}
                  className="grid h-8 w-8 place-items-center rounded-control text-muted hover:bg-elevated hover:text-danger"
                  title="Remove collaborator"
                  aria-label="Remove collaborator"
                >
                  <i className="ri-user-unfollow-line" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowDetails((current) => !current)}
                  className={`grid h-8 w-8 place-items-center rounded-control ${
                    showDetails ? "bg-elevated text-primary" : "text-muted hover:bg-elevated hover:text-foreground"
                  }`}
                  title={showDetails ? "Show conversation" : "Show project details"}
                  aria-label={showDetails ? "Show conversation" : "Show project details"}
                  aria-pressed={showDetails}
                >
                  <i className="ri-group-line" aria-hidden="true" />
                </button>
              </div>
              
              {/* Mobile only close button */}
              <button 
                type="button"
                className="ml-1 grid h-8 w-8 place-items-center rounded-control text-muted hover:bg-elevated md:hidden"
                onClick={() => setShowChatSidebar(false)}
                title="Close collaboration panel"
                aria-label="Close collaboration panel"
              >
                <i className="ri-close-line text-xl" aria-hidden="true" />
              </button>
            </div>
  
            {showDetails ? (
              <div className="min-h-0 flex-1 overflow-y-auto p-4">
                <div className="mb-5">
                  <p className="mb-1 text-xs font-medium text-muted">Project name</p>
                  <p className="break-words text-sm text-foreground">{project.name}</p>
                </div>
                <div>
                  <h3 className="mb-3 text-xs font-semibold text-muted">
                    Collaborators ({project.users.length})
                  </h3>
                  <ul className="divide-y divide-border">
                    {project.users.map((projectUser, idx) => (
                      <li key={projectUser._id || idx} className="flex items-center gap-3 py-3">
                        <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-elevated text-muted">
                          <i className="ri-user-line text-sm" aria-hidden="true" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-foreground">
                            {projectUser.name || `User ${idx + 1}`}
                          </p>
                          <p className="truncate text-xs text-muted">{projectUser.email}</p>
                        </div>
                        {projectUser._id === project.owner && (
                          <span className="rounded-control border border-border px-2 py-1 text-[11px] text-muted">
                            Owner
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : (
              <>
                <div
                  className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3"
                  role="log"
                  aria-label="Project conversation"
                  aria-live="polite"
                >
                  {messages.length === 0 ? (
                    <div className="flex h-full min-h-32 flex-col items-center justify-center px-4 text-center">
                      <i className="ri-chat-3-line mb-2 text-xl text-muted" aria-hidden="true" />
                      <p className="text-sm font-medium text-foreground">No messages yet</p>
                      <p className="mt-1 max-w-[24ch] text-xs leading-5 text-muted">
                        Send a message to your collaborators or start with @ai for code help.
                      </p>
                    </div>
                  ) : messages.map((msg) =>
                    msg.sender === "AI" ? (
                      <WriteAiMessage key={msg.id} text={msg.text} />
                    ) : (
                      <article
                        key={msg.id}
                        className={`w-fit max-w-[92%] rounded-panel border p-3 ${
                          msg.type === "incoming"
                            ? "border-border bg-elevated"
                            : "ml-auto border-primary/30 bg-primary/10"
                        }`}
                      >
                        <div className={`mb-1 flex items-center gap-2 text-xs font-medium ${
                          msg.type === "incoming" ? "text-muted" : "text-primary"
                        }`}>
                          <span>{msg.sender}</span>
                          {msg.type === "outgoing" && <span className="text-[11px]">You</span>}
                        </div>
                        <p className="whitespace-pre-wrap break-words text-sm leading-5 text-foreground">
                          {msg.text}
                        </p>
                      </article>
                    )
                  )}
                  <div ref={messagesEndRef} />
                </div>
                <div className="shrink-0 border-t border-border bg-surface p-3">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newMessage}
                      onChange={(e) => setNewMessage(e.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          handleSendMessage();
                        }
                      }}
                      placeholder="Message or start with @ai…"
                      aria-label="Message collaborators"
                      className="gc-field min-w-0 flex-1 text-sm"
                    />
                    <button
                      type="button"
                      onClick={handleSendMessage}
                      disabled={!newMessage.trim()}
                      className="grid h-11 w-11 shrink-0 place-items-center rounded-control bg-primary text-background hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
                      title="Send message"
                      aria-label="Send message"
                    >
                      <i className="ri-send-plane-fill" aria-hidden="true" />
                    </button>
                  </div>
                  <p className="mt-2 text-[11px] text-muted">
                    Start a message with <code className="font-mono text-primary">@ai</code> to ask for code help.
                  </p>
                </div>
              </>
            )}
          </aside>
  
        {/* Right section of the page - Code Editor Area */}
          <div
            ref={fileAreaRef}
            style={{ gridTemplateColumns: getFileGridColumns(workspaceLayout, viewportWidth) }}
            aria-hidden={!showFileSidebar}
            inert={!showFileSidebar}
            className={`${showFileSidebar ? "flex" : "hidden md:grid"} min-h-0 min-w-0 flex-1 flex-col overflow-hidden md:grid md:col-start-1 md:col-span-3 md:row-start-1`}
          >
            {/* File list sidebar */}
            <aside
              id="workspace-file-explorer"
              aria-hidden={workspaceLayout.explorerCollapsed}
              inert={workspaceLayout.explorerCollapsed}
              className="flex h-40 w-full shrink-0 flex-col overflow-hidden border-b border-border bg-surface md:col-start-1 md:row-start-1 md:h-auto md:w-auto md:min-w-0 md:border-b-0"
            >
              <div className="flex h-11 shrink-0 items-center justify-between border-b border-border px-3">
                <h2 className="text-xs font-semibold text-muted">Files</h2>
                <span className="text-[11px] text-muted">
                  {Object.keys(fileTree || {}).length}
                </span>
                <button 
                  type="button"
                  className="grid h-8 w-8 place-items-center rounded-control text-muted hover:bg-elevated hover:text-foreground md:hidden"
                  onClick={() => setShowFileSidebar(false)}
                  title="Close file explorer"
                  aria-label="Close file explorer"
                >
                  <i className="ri-close-line text-xl" aria-hidden="true" />
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto p-2">
                {Object.keys(fileTree || {}).length === 0 ? (
                  <p className="px-2 py-3 text-xs leading-5 text-muted">No files in this project.</p>
                ) : (
                  <ul className="space-y-0.5">
                  {fileTree && Object.keys(fileTree).map((fileName) => (
                    <li key={fileName}>
                      <button
                        type="button"
                        aria-current={selectedFile === fileName ? "page" : undefined}
                        title={fileName}
                        onClick={() => handleFileSelect(fileName)}
                        className={`flex min-h-8 w-full items-center gap-2 rounded-control px-2 text-left text-xs ${
                          selectedFile === fileName
                            ? "bg-elevated text-foreground"
                            : "text-muted hover:bg-elevated/70 hover:text-foreground"
                        }`}
                      >
                        <i
                          className={`ri-file-code-line shrink-0 ${
                            fileName.endsWith('.js') ? 'text-primary' :
                            fileName.endsWith('.json') ? 'text-success' :
                            fileName.endsWith('.html') ? 'text-danger' :
                            fileName.endsWith('.css') ? 'text-primary' : 'text-muted'
                          }`}
                          aria-hidden="true"
                        />
                        <span className="truncate">{fileName}</span>
                      </button>
                    </li>
                  ))}
                  </ul>
                )}
              </div>
            </aside>

            <WorkspaceResizeHandle
              active={activeResizePanel === "explorer"}
              ariaValueText={`${Math.round(resolveWorkspaceLayout(workspaceLayout, viewportWidth).explorerWidth)} pixels`}
              className={workspaceLayout.explorerCollapsed ? "hidden" : "hidden md:block md:col-start-2 md:row-start-1"}
              controls="workspace-file-explorer workspace-editor"
              label="Resize file explorer"
              min={getResizeBounds("explorer", workspaceLayout).min}
              max={getResizeBounds("explorer", workspaceLayout).max}
              onPointerDown={(event) => startWorkspaceResize(event, "explorer")}
              onDoubleClick={() => resetResizePanel("explorer")}
              onKeyDown={(event) => adjustWorkspaceLayout(event, "explorer")}
              orientation="vertical"
              value={resolveWorkspaceLayout(workspaceLayout, viewportWidth).explorerWidth}
            />
            
            {/* Code editor area */}
            <section
              id="workspace-editor"
              ref={editorAreaRef}
              style={{ gridTemplateRows: getEditorGridRows(workspaceLayout) }}
              className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden md:col-start-3 md:row-start-1 md:grid"
            >
              <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
                {/* Editor toolbar - modified to include Save button */}
                <div className="flex min-h-11 shrink-0 items-center justify-between gap-2 border-b border-border bg-background px-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="truncate text-xs font-medium text-foreground"
                      title={selectedFile || undefined}
                    >
                      {selectedFile ? (
                        <>
                          <i className="ri-file-code-line mr-1.5 text-primary" aria-hidden="true" />
                          {selectedFile}
                        </>
                      ) : "No file selected"}
                    </span>
                    {isDirty ? (
                      <span className="shrink-0 text-[11px] text-muted" role="status">
                        Unsaved changes
                      </span>
                    ) : isSaved ? (
                      <span className="shrink-0 text-[11px] text-success" role="status" aria-live="polite">
                        <i className="ri-check-line mr-1" aria-hidden="true" />Saved
                      </span>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2">
                    <button 
                      type="button"
                      onClick={saveFileTree}
                      className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-control border border-border px-2.5 text-xs font-medium text-foreground hover:bg-elevated"
                    >
                      <i className="ri-save-line" aria-hidden="true" />
                      Save
                    </button>
                  </div>
                </div>
                
                {/* Code editor */}
                {saveError && (
                  <p className="shrink-0 border-b border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger" role="alert">
                    {saveError}
                  </p>
                )}
                <div className="min-h-0 min-w-0 flex-1 overflow-hidden">
                  <div className="h-full min-w-0 overflow-auto">
                    <CodeMirror
                      ref={editorRef}
                      value={fileContent}
                      height="100%"
                      theme={dracula}
                      onChange={handleCodeChange}
                      extensions={[
                        getLanguageExtension(),
                        EditorView.contentAttributes.of({
                          "aria-label": selectedFile ? `Code editor for ${selectedFile}` : "Code editor",
                        }),
                      ]}
                      basicSetup={{
                        lineNumbers: true,
                        highlightActiveLineGutter: true,
                        highlightSpecialChars: true,
                        foldGutter: true,
                        dropCursor: true,
                        allowMultipleSelections: true,
                        indentOnInput: true,
                        syntaxHighlighting: true,
                        bracketMatching: true,
                        closeBrackets: true,
                        autocompletion: true,
                        rectangularSelection: true,
                        crosshairCursor: true,
                        highlightActiveLine: true,
                        highlightSelectionMatches: true,
                        closeBracketsKeymap: true,
                        defaultKeymap: true,
                        searchKeymap: true,
                        historyKeymap: true,
                        foldKeymap: true,
                        completionKeymap: true,
                        lintKeymap: true
                      }}
                    />
                  </div>
                </div>
              </div>

              <WorkspaceResizeHandle
                active={activeResizePanel === "output"}
                ariaValueText={`${Math.round(workspaceLayout.outputRatio * 100)} percent of workspace height for terminal and preview`}
                className="hidden md:block md:col-start-1 md:row-start-2"
                controls="workspace-editor workspace-output"
                label="Resize editor and output split"
                min={Math.round(getResizeBounds("output", workspaceLayout).min * 100)}
                max={Math.round(getResizeBounds("output", workspaceLayout).max * 100)}
                onPointerDown={(event) => startWorkspaceResize(event, "output")}
                onDoubleClick={() => resetResizePanel("output")}
                onKeyDown={(event) => adjustWorkspaceLayout(event, "output")}
                orientation="horizontal"
                value={Math.round(workspaceLayout.outputRatio * 100)}
              />

              {/* Terminal and live preview */}
              <div
                id="workspace-output"
                className="flex h-[34%] min-h-[220px] max-h-[50%] shrink-0 flex-col overflow-hidden border-t border-border bg-background text-foreground md:col-start-1 md:row-start-3 md:h-auto md:min-h-0 md:max-h-none md:shrink md:flex-1 md:border-t-0"
              >
                <div
                  ref={outputSplitRef}
                  style={{ gridTemplateColumns: getOutputGridColumns(workspaceLayout) }}
                  className="flex min-h-0 flex-1 flex-col overflow-hidden md:grid"
                >
                  <section id="workspace-terminal" className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background md:col-start-1 md:row-start-1">
                    <div className="flex min-h-10 shrink-0 items-center justify-between gap-2 border-b border-border bg-surface px-3">
                      <div className="flex min-w-0 items-center gap-2">
                        <i className="ri-terminal-line text-muted" aria-hidden="true" />
                        <span className="text-xs font-semibold">Terminal</span>
                        <span className={`hidden text-[11px] sm:inline ${runtimeError ? "text-danger" : isRunning ? "text-success" : "text-muted"}`}>
                          {runtimeError ? "Execution error" : isRunning ? "Process running" : webContainer ? "Runtime ready" : "Starting runtime"}
                        </span>
                      </div>
                    </div>
                    {runtimeError && (
                      <p className="shrink-0 border-b border-danger/30 bg-danger/10 px-3 py-1.5 text-xs text-danger" role="alert">
                        {runtimeError}
                      </p>
                    )}
                    <pre
                      ref={consoleOutputRef}
                      role="log"
                      aria-label="Terminal output"
                      aria-live="polite"
                      className="min-h-0 min-w-0 flex-1 overflow-auto whitespace-pre p-3 font-mono text-xs leading-5 text-foreground"
                    >
                      {runOutput || "Run the project to see terminal output."}
                    </pre>
                  </section>

                  <WorkspaceResizeHandle
                    active={activeResizePanel === "terminal"}
                    ariaValueText={`${Math.round(workspaceLayout.terminalRatio * 100)} percent of output width for terminal`}
                    className="hidden md:block md:col-start-2 md:row-start-1"
                    controls="workspace-terminal workspace-live-preview"
                    label="Resize terminal and live preview"
                    min={25}
                    max={75}
                    onPointerDown={(event) => startWorkspaceResize(event, "terminal")}
                    onDoubleClick={() => resetResizePanel("terminal")}
                    onKeyDown={(event) => adjustWorkspaceLayout(event, "terminal")}
                    orientation="vertical"
                    value={Math.round(workspaceLayout.terminalRatio * 100)}
                  />

                  <section
                    id="workspace-live-preview"
                    ref={previewSectionRef}
                    aria-label="Live preview"
                    role={isPreviewMaximized ? "dialog" : "region"}
                    aria-modal={isPreviewMaximized ? "true" : undefined}
                    className={`${
                      isPreviewMaximized ? "flex" : iframeUrl ? "flex" : "hidden md:flex"
                    } min-h-0 min-w-0 flex-col overflow-hidden bg-background md:col-start-3 md:row-start-1 ${
                      isPreviewMaximized ? "gc-workspace-preview--maximized" : ""
                    }`}
                  >
                    <div className="flex min-h-10 shrink-0 items-center justify-between gap-2 border-b border-border bg-surface px-3">
                      <div className="flex min-w-0 items-center gap-2">
                        <i className="ri-window-line text-muted" aria-hidden="true" />
                        <span className="text-xs font-semibold">Live preview</span>
                      </div>
                      <div className="flex min-w-0 items-center gap-1">
                        {iframeUrl && (
                          <>
                            <form onSubmit={handleRouteChange} className="flex items-center">
                              <input
                                type="text"
                                value={routing}
                                onChange={(e) => setRouting(e.target.value)}
                                aria-label="Preview route"
                                placeholder="/"
                                className="h-8 w-24 min-w-0 rounded-l-control border border-border bg-background px-2 py-1 text-xs text-foreground placeholder:text-muted focus-visible:border-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary sm:w-32"
                              />
                              <button
                                type="submit"
                                className="h-8 rounded-r-control border border-primary bg-primary px-2.5 text-xs font-medium text-background hover:brightness-110"
                              >
                                Go
                              </button>
                            </form>
                            <button
                              onClick={() => {
                                try {
                                  const url = new URL(iframeUrl);
                                  setRouting('/');
                                  setIframeUrl(`${url.origin}/`);
                                } catch (error) {
                                  console.error("Error navigating to preview home:", error);
                                }
                              }}
                              type="button"
                              className="grid h-8 w-8 place-items-center rounded-control border border-border text-muted hover:bg-elevated hover:text-foreground"
                              title="Open preview home"
                              aria-label="Open preview home"
                            >
                              <i className="ri-home-line" aria-hidden="true" />
                            </button>
                            <button
                              onClick={() => {
                                try {
                                  const url = new URL(iframeUrl);
                                  setIframeUrl(`${url.origin}${url.pathname}`);
                                } catch (error) {
                                  console.error("Error refreshing preview:", error);
                                }
                              }}
                              type="button"
                              className="grid h-8 w-8 place-items-center rounded-control border border-border text-muted hover:bg-elevated hover:text-foreground"
                              title="Refresh preview"
                              aria-label="Refresh preview"
                            >
                              <i className="ri-refresh-line" aria-hidden="true" />
                            </button>
                          </>
                        )}
                        <button
                          ref={previewMaximizeButtonRef}
                          type="button"
                          onClick={() => setIsPreviewMaximized((maximized) => !maximized)}
                          className="grid h-8 w-8 shrink-0 place-items-center rounded-control border border-border text-muted hover:bg-elevated hover:text-foreground"
                          title={isPreviewMaximized ? "Restore live preview" : "Maximize live preview"}
                          aria-label={isPreviewMaximized ? "Restore live preview" : "Maximize live preview"}
                          aria-pressed={isPreviewMaximized}
                        >
                          <i
                            className={isPreviewMaximized ? "ri-fullscreen-exit-line" : "ri-fullscreen-line"}
                            aria-hidden="true"
                          />
                        </button>
                      </div>
                    </div>
                    <div className="min-h-0 min-w-0 flex-1 overflow-hidden">
                      {iframeUrl ? (
                        <iframe
                          src={iframeUrl}
                          className="h-full w-full bg-white"
                          title="Project Preview"
                          sandbox="allow-forms allow-modals allow-pointer-lock allow-popups allow-same-origin allow-scripts allow-top-navigation"
                        />
                      ) : (
                        <div className="flex h-full flex-col items-center justify-center px-4 text-center">
                          <i className="ri-window-line mb-2 text-lg text-muted" aria-hidden="true" />
                          <p className="text-xs font-medium text-foreground">Live preview</p>
                          <p className="mt-1 text-[11px] leading-4 text-muted">
                            Run the project to open its preview here.
                          </p>
                        </div>
                      )}
                    </div>
                  </section>
                </div>
              </div>
            </section>
          </div>

          <WorkspaceResizeHandle
            active={activeResizePanel === "chat"}
            ariaValueText={`${Math.round(resolveWorkspaceLayout(workspaceLayout, viewportWidth).chatWidth)} pixels`}
            className={workspaceLayout.chatCollapsed ? "hidden" : "hidden md:block md:col-start-4 md:row-start-1"}
            controls="workspace-editor workspace-collaboration"
            label="Resize collaboration panel"
            min={getResizeBounds("chat", workspaceLayout).min}
            max={getResizeBounds("chat", workspaceLayout).max}
            onPointerDown={(event) => startWorkspaceResize(event, "chat")}
            onDoubleClick={() => resetResizePanel("chat")}
            onKeyDown={(event) => adjustWorkspaceLayout(event, "chat")}
            orientation="vertical"
            value={resolveWorkspaceLayout(workspaceLayout, viewportWidth).chatWidth}
          />
  
        <WorkspaceDialog
          open={showAddModal}
          onClose={() => setShowAddModal(false)}
          title="Add collaborators"
          description="Choose people to add to this project."
          isBusy={isAddingCollaborators}
        >
          {availableUsersError && <InlineAlert>{availableUsersError}</InlineAlert>}
          {addCollaboratorError && <InlineAlert>{addCollaboratorError}</InlineAlert>}
          <div className="max-h-64 overflow-y-auto">
            {availableUsersError ? null : allUsers.length === 0 ? (
              <p className="py-4 text-sm text-muted" role="status">
                No available users to add.
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {allUsers.map((availableUser, index) => (
                  <li key={availableUser._id} className="flex items-center gap-3 py-3">
                    <input
                      type="checkbox"
                      id={`add-user-${availableUser._id}`}
                      checked={selectedUserIds.includes(availableUser._id)}
                      disabled={isAddingCollaborators}
                      onChange={(event) => {
                        if (event.target.checked) {
                          setSelectedUserIds([...selectedUserIds, availableUser._id]);
                        } else {
                          setSelectedUserIds(selectedUserIds.filter(id => id !== availableUser._id));
                        }
                      }}
                      className="h-4 w-4 accent-primary"
                      data-dialog-initial-focus={index === 0 ? "" : undefined}
                    />
                    <label htmlFor={`add-user-${availableUser._id}`} className="min-w-0 flex-1 cursor-pointer">
                      <span className="block truncate text-sm font-medium text-foreground">
                        {availableUser.name}
                      </span>
                      <span className="block truncate text-xs text-muted">{availableUser.email}</span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="mt-5 flex justify-end gap-2 border-t border-border pt-4">
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              disabled={isAddingCollaborators}
              className="h-9 rounded-control border border-border px-3 text-xs font-medium text-foreground hover:bg-elevated disabled:cursor-not-allowed disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleAddCollaborator}
              disabled={isAddingCollaborators || selectedUserIds.length === 0}
              aria-busy={isAddingCollaborators || undefined}
              className="h-9 rounded-control bg-primary px-3 text-xs font-semibold text-background hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isAddingCollaborators && <span className="gc-spinner" aria-hidden="true" />}
              {isAddingCollaborators ? "Adding..." : "Add selected"}
            </button>
          </div>
        </WorkspaceDialog>

        <WorkspaceDialog
          open={showRemoveModal}
          onClose={() => setShowRemoveModal(false)}
          title="Remove collaborators"
          description="Choose people to remove. You cannot remove yourself."
          isBusy={isRemovingCollaborators}
        >
          {removeCollaboratorError && <InlineAlert>{removeCollaboratorError}</InlineAlert>}
          <div className="max-h-64 overflow-y-auto">
            {project.users.length <= 1 ? (
              <p className="py-4 text-sm text-muted" role="status">
                No collaborators to remove.
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {project.users.map((projectUser, index) => (
                  projectUser._id !== user._id && (
                    <li key={projectUser._id} className="flex items-center gap-3 py-3">
                      <input
                        type="checkbox"
                        id={`remove-user-${projectUser._id}`}
                        checked={selectedRemoveUserIds.includes(projectUser._id)}
                        disabled={isRemovingCollaborators}
                        onChange={(event) => {
                          if (event.target.checked) {
                            setSelectedRemoveUserIds([...selectedRemoveUserIds, projectUser._id]);
                          } else {
                            setSelectedRemoveUserIds(selectedRemoveUserIds.filter(id => id !== projectUser._id));
                          }
                        }}
                        className="h-4 w-4 accent-danger"
                        data-dialog-initial-focus={index === 0 ? "" : undefined}
                      />
                      <label htmlFor={`remove-user-${projectUser._id}`} className="min-w-0 flex-1 cursor-pointer">
                        <span className="block truncate text-sm font-medium text-foreground">{projectUser.name}</span>
                        <span className="block truncate text-xs text-muted">{projectUser.email}</span>
                      </label>
                    </li>
                  )
                ))}
              </ul>
            )}
          </div>
          <div className="mt-5 flex justify-end gap-2 border-t border-border pt-4">
            <button
              type="button"
              onClick={() => setShowRemoveModal(false)}
              disabled={isRemovingCollaborators}
              className="h-9 rounded-control border border-border px-3 text-xs font-medium text-foreground hover:bg-elevated disabled:cursor-not-allowed disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleRemoveCollaborator}
              disabled={isRemovingCollaborators || selectedRemoveUserIds.length === 0}
              aria-busy={isRemovingCollaborators || undefined}
              className="h-9 rounded-control bg-danger px-3 text-xs font-semibold text-background hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isRemovingCollaborators && <span className="gc-spinner" aria-hidden="true" />}
              {isRemovingCollaborators ? "Removing..." : "Remove selected"}
            </button>
          </div>
        </WorkspaceDialog>
      </main>
    </div>
  );
}

export default ProjectPage;