import React, { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Loader2,
  PanelLeft,
  FolderOpen,
  Sparkles,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Sun,
  Moon,
  WrapText,
  ArrowRightCircle,
  X,
  Copy,
  Minus,
  Plus,
  Zap,
  SpellCheck,
  Wand2,
  LayoutTemplate,
  Command,
} from 'lucide-react';

import {
  AgentMessage,
  AiConfig,
  AiProvider,
  CompileResult,
  Diagnostic,
  EditorSelection,
  EngineInfo,
  FileNode,
  LatexPatch,
  SpellIssue,
  SyncHighlight,
  TemplateInfo,
  WritingSkill,
} from './types';
import { applyLatexPatch } from './patchParser';
import { FileTree } from './components/FileTree';
import { LatexEditor } from './components/LatexEditor';
import { PdfViewer } from './components/PdfViewer';
import { AgentPanel } from './components/AgentPanel';
import {
  AiSettingsModal,
  CommandPalette,
  FolderModal,
  ImportArchiveModal,
  SkillsModal,
  TemplateModal,
} from './components/Modals';

function firstSelectableFile(nodes: FileNode[]): string | null {
  for (const n of nodes) {
    if (n.type === 'file' && n.name.toLowerCase().endsWith('.tex')) return n.path;
  }
  for (const n of nodes) {
    if (n.type === 'file') return n.path;
    if (n.children) {
      const found = firstSelectableFile(n.children);
      if (found) return found;
    }
  }
  return null;
}

export const App: React.FC = () => {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    return (localStorage.getItem('folio-theme') as 'light' | 'dark') || 'light';
  });
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarWidth, setSidebarWidth] = useState(200);
  const [pdfFlexPct, setPdfFlexPct] = useState(50);
  const [agentOpen, setAgentOpen] = useState(true);

  const [workspaceDir, setWorkspaceDir] = useState('');
  const [files, setFiles] = useState<FileNode[]>([]);
  const [bibKeys, setBibKeys] = useState<string[]>([]);
  const [mainFile, setMainFile] = useState<string | null>(null);
  const [activeFile, setActiveFile] = useState<string | null>(null);
  const [activeFileIsText, setActiveFileIsText] = useState(true);
  const [activeBinaryUrl, setActiveBinaryUrl] = useState<string | null>(null);
  const [content, setContent] = useState('');
  const deferredContent = useDeferredValue(content);
  const [dirty, setDirty] = useState(false);

  const [engine, setEngine] = useState('tectonic');
  const [availableEngines, setAvailableEngines] = useState<EngineInfo[]>([]);
  const [autoCompile, setAutoCompile] = useState(true);
  const [fastDraft, setFastDraft] = useState(false);
  const [isCompiling, setIsCompiling] = useState(false);
  const [lastCompile, setLastCompile] = useState<CompileResult | null>(null);
  const [pdfVersion, setPdfVersion] = useState(0);
  const [pageCount, setPageCount] = useState(0);

  const [wordWrap, setWordWrap] = useState(true);
  const [fontSize, setFontSize] = useState(13);
  const [spellCheckEnabled, setSpellCheckEnabled] = useState(true);
  const [spellIssues, setSpellIssues] = useState<SpellIssue[]>([]);
  const [cursor, setCursor] = useState({ line: 1, col: 1 });
  const [selection, setSelection] = useState<EditorSelection | null>(null);
  const [wordCount, setWordCount] = useState(0);
  const [jumpTarget, setJumpTarget] = useState<{ line: number; nonce: number } | null>(null);
  const [syncHighlight, setSyncHighlight] = useState<SyncHighlight | null>(null);

  const [logsOpen, setLogsOpen] = useState(false);
  const [logsTab, setLogsTab] = useState<'issues' | 'typesetting' | 'raw'>('issues');
  const [wsConnected, setWsConnected] = useState(false);

  // Modals
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [aiSettingsOpen, setAiSettingsOpen] = useState(false);
  const [skillsModalOpen, setSkillsModalOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [templates, setTemplates] = useState<TemplateInfo[]>([]);

  // Agent & Skills state
  const [providers, setProviders] = useState<AiProvider[]>([]);
  const [aiConfig, setAiConfig] = useState<AiConfig | null>(null);
  const [skills, setSkills] = useState<WritingSkill[]>([]);
  const [enabledSkillIds, setEnabledSkillIds] = useState<string[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('folio-skills') || 'null');
      if (Array.isArray(saved)) return saved;
    } catch {
      // ignore
    }
    return ['de-ai-academic'];
  });
  const [messages, setMessages] = useState<AgentMessage[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [webSearchEnabled, setWebSearchEnabled] = useState<boolean>(() => {
    const saved = localStorage.getItem('folio-web-search');
    return saved === null ? true : saved === 'true';
  });
  const streamAbortRef = useRef<AbortController | null>(null);

  const [toast, setToast] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const spellTimerRef = useRef<number | null>(null);
  const latestContentRef = useRef(content);
  const activeFileRef = useRef(activeFile);
  const autoCompileRef = useRef(autoCompile);
  const fastDraftRef = useRef(fastDraft);
  const workspaceRef = useRef<HTMLDivElement | null>(null);

  latestContentRef.current = content;
  activeFileRef.current = activeFile;
  autoCompileRef.current = autoCompile;
  fastDraftRef.current = fastDraft;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2600);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('folio-theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('folio-skills', JSON.stringify(enabledSkillIds));
  }, [enabledSkillIds]);

  useEffect(() => {
    localStorage.setItem('folio-web-search', String(webSearchEnabled));
  }, [webSearchEnabled]);

  // Global keyboard shortcuts (Cmd+K palette, Cmd+L AI panel, Escape closes modals)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPaletteOpen(false);
        setFolderModalOpen(false);
        setImportModalOpen(false);
        setTemplateModalOpen(false);
        setAiSettingsOpen(false);
        setSkillsModalOpen(false);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        setAgentOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const openFile = useCallback(async (filePath: string, jumpToLine?: number) => {
    try {
      const res = await fetch(`/api/file?path=${encodeURIComponent(filePath)}`);
      if (!res.ok) return;
      const data = await res.json();
      setActiveFile(filePath);
      setDirty(false);
      setSelection(null);
      if (data.isText) {
        setActiveFileIsText(true);
        setActiveBinaryUrl(null);
        setContent(data.content ?? '');
        setWordCount(data.wordCount ?? 0);
        if (jumpToLine) {
          setTimeout(() => setJumpTarget({ line: jumpToLine, nonce: Date.now() }), 40);
        }
      } else {
        setActiveFileIsText(false);
        setActiveBinaryUrl(data.url);
      }
    } catch {
      // ignore
    }
  }, []);

  const loadInitialState = useCallback(async () => {
    const [stateRes, tplRes, skillsRes, agentRes] = await Promise.all([
      fetch('/api/state'),
      fetch('/api/templates'),
      fetch('/api/skills'),
      fetch('/api/agent/config'),
    ]);

    if (stateRes.ok) {
      const data = await stateRes.json();
      setWorkspaceDir(data.workspaceDir || '');
      setFiles(data.files || []);
      setBibKeys(data.bibKeys || []);
      setMainFile(data.mainFile || null);
      setEngine(data.engine || 'tectonic');
      setFastDraft(Boolean(data.fastDraft));
      setAvailableEngines(data.availableEngines || []);
      setIsCompiling(Boolean(data.isCompiling));
      setPdfVersion(data.pdfVersion || 0);
      setLastCompile(data.lastCompile || null);

      const initialFile = data.mainFile || firstSelectableFile(data.files || []);
      if (initialFile) await openFile(initialFile);
    }
    if (tplRes.ok) {
      const tplData = await tplRes.json();
      setTemplates(tplData.templates || []);
    }
    if (skillsRes.ok) {
      const skData = await skillsRes.json();
      setSkills(skData.skills || []);
    }
    if (agentRes.ok) {
      const agData = await agentRes.json();
      setProviders(agData.providers || []);
      setAiConfig(agData.config || null);
    }
  }, [openFile]);

  useEffect(() => {
    loadInitialState();
  }, [loadInitialState]);

  // Debounced LaTeX-aware native spellcheck
  const runSpellCheck = useCallback(async (text: string) => {
    if (!text) {
      setSpellIssues([]);
      return;
    }
    try {
      const res = await fetch('/api/spellcheck', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: text }),
      });
      if (res.ok) {
        const data = await res.json();
        setSpellIssues(data.issues || []);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!spellCheckEnabled || !activeFileIsText || !activeFile) {
      setSpellIssues([]);
      return;
    }
    if (spellTimerRef.current) clearTimeout(spellTimerRef.current);
    spellTimerRef.current = window.setTimeout(() => {
      runSpellCheck(content);
    }, 650);
    return () => {
      if (spellTimerRef.current) clearTimeout(spellTimerRef.current);
    };
  }, [content, spellCheckEnabled, activeFileIsText, activeFile, runSpellCheck]);

  const handleIgnoreSpellWord = useCallback(
    async (word: string) => {
      const res = await fetch('/api/spellcheck/ignore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ word }),
      });
      if (res.ok) {
        setSpellIssues((prev) => prev.filter((s) => s.word.toLowerCase() !== word.toLowerCase()));
        showToast(`Added "${word}" to project dictionary`);
      }
    },
    [showToast]
  );

  // WebSocket live connection
  useEffect(() => {
    let closed = false;
    let reconnectTimer: number | null = null;

    const connect = () => {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => setWsConnected(true);

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg.type === 'compile:start') {
            setIsCompiling(true);
          } else if (msg.type === 'compile:done') {
            setIsCompiling(false);
            setLastCompile(msg.result);
            if (msg.result.pdfVersion) setPdfVersion(msg.result.pdfVersion);
          } else if (msg.type === 'saved') {
            setDirty(false);
            if (typeof msg.wordCount === 'number') setWordCount(msg.wordCount);
          } else if (msg.type === 'files:changed') {
            setFiles(msg.files || []);
            if (msg.bibKeys) setBibKeys(msg.bibKeys);
          } else if (msg.type === 'file:external-update') {
            if (msg.bibKeys) setBibKeys(msg.bibKeys);
            if (msg.path === activeFileRef.current) {
              setContent(msg.content);
              setDirty(false);
              if (typeof msg.wordCount === 'number') setWordCount(msg.wordCount);
            }
          } else if (msg.type === 'workspace:changed') {
            setWorkspaceDir(msg.workspaceDir);
            setFiles(msg.files || []);
            setBibKeys(msg.bibKeys || []);
            setMainFile(msg.mainFile || null);
            const target = msg.mainFile || firstSelectableFile(msg.files || []);
            if (target) openFile(target);
          }
        } catch {
          // ignore
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (!closed) reconnectTimer = window.setTimeout(connect, 1500);
      };
    };

    connect();
    return () => {
      closed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [openFile]);

  const flushSave = useCallback(async (triggerCompile: boolean, force = false) => {
    const file = activeFileRef.current;
    if (!file) return;
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }

    const body = latestContentRef.current;
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(
        JSON.stringify({
          type: 'save',
          path: file,
          content: body,
          compile: triggerCompile,
          fastDraft: fastDraftRef.current,
          force,
        })
      );
    } else {
      const res = await fetch('/api/file', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          path: file,
          content: body,
          compile: triggerCompile,
          fastDraft: fastDraftRef.current,
          force,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setDirty(false);
        if (typeof data.wordCount === 'number') setWordCount(data.wordCount);
      }
    }
  }, []);

  const handleEditorChange = useCallback(
    (nextVal: string) => {
      setContent(nextVal);
      setDirty(true);
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      // Adaptive debounce: faster for short docs or fastDraft mode
      const delay = fastDraftRef.current || nextVal.length < 8000 ? 320 : 480;
      saveTimerRef.current = window.setTimeout(() => {
        flushSave(autoCompileRef.current, false);
      }, delay);
    },
    [flushSave]
  );

  const handleManualCompile = useCallback(async () => {
    if (activeFileRef.current && activeFileIsText) {
      await flushSave(true, true);
    } else {
      await fetch('/api/compile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mainFile, engine, fastDraft: fastDraftRef.current, force: true }),
      });
    }
  }, [activeFileIsText, flushSave, mainFile, engine]);

  const handleToggleFastDraft = useCallback(async (nextVal: boolean) => {
    setFastDraft(nextVal);
    fastDraftRef.current = nextVal;
    await fetch('/api/compile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mainFile, engine, fastDraft: nextVal, force: true }),
    });
  }, [mainFile, engine]);

  const handleForwardSync = useCallback(
    async (line: number) => {
      const file = activeFileRef.current || mainFile;
      if (!file) return;
      const res = await fetch(`/api/synctex/forward?file=${encodeURIComponent(file)}&line=${line}`);
      if (!res.ok) return;
      const data = await res.json();
      if (data.match) setSyncHighlight({ ...data.match, nonce: Date.now() });
      else showToast('SyncTeX position not found for this line');
    },
    [mainFile, showToast]
  );

  const handleInverseSync = useCallback(
    async (page: number, xPt: number, yPt: number) => {
      const res = await fetch(`/api/synctex/inverse?page=${page}&x=${xPt.toFixed(2)}&y=${yPt.toFixed(2)}`);
      if (!res.ok) return;
      const data = await res.json();
      if (data.match?.file && data.match?.line) {
        if (data.match.file !== activeFileRef.current) {
          await openFile(data.match.file, data.match.line);
        } else {
          setJumpTarget({ line: data.match.line, nonce: Date.now() });
        }
        showToast(`Jumped to ${data.match.file}:${data.match.line}`);
      }
    },
    [openFile, showToast]
  );

  // ================= AI AGENT HANDLERS =================

  const activeProvider = useMemo(
    () => providers.find((p) => p.id === aiConfig?.provider) || providers[0],
    [providers, aiConfig]
  );

  const handleSaveAiConfig = async (payload: {
    provider: string;
    model: string;
    baseUrl: string;
    apiKey?: string;
    apiKeyProvider?: string;
  }) => {
    const res = await fetch('/api/agent/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const data = await res.json();
      setAiConfig(data.config);
      setProviders(data.providers);
      showToast(`Connected to ${data.providers.find((p: AiProvider) => p.id === payload.provider)?.name || payload.provider}`);
    }
  };

  const handleModelChange = useCallback(
    async (nextModel: string) => {
      if (!aiConfig) return;
      const res = await fetch('/api/agent/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: aiConfig.provider,
          model: nextModel,
          baseUrl: aiConfig.baseUrl,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setAiConfig(data.config);
        const label =
          activeProvider?.models.find((m) => m.id === nextModel)?.label || nextModel;
        showToast(`Model set to ${label}`);
      }
    },
    [aiConfig, showToast]
  );

  const handleToggleSkill = useCallback((id: string) => {
    setEnabledSkillIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }, []);

  const handleCreateSkill = async (skill: { name: string; category: string; summary: string; content: string }) => {
    const res = await fetch('/api/skills', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(skill),
    });
    if (res.ok) {
      const data = await res.json();
      setSkills(data.skills || []);
      if (data.skill?.id) {
        setEnabledSkillIds((prev) => (prev.includes(data.skill.id) ? prev : [...prev, data.skill.id]));
      }
      showToast(`Saved custom skill "${skill.name}"`);
    }
  };

  const handlePackageForWebUi = useCallback(
    async (prompt: string, openWebUrl: boolean) => {
      const res = await fetch('/api/agent/package', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: aiConfig?.provider,
          prompt,
          filePath: activeFileRef.current,
          content: latestContentRef.current,
          selection,
          skillIds: enabledSkillIds,
          webSearch: webSearchEnabled,
        }),
      });
      if (!res.ok) return;
      const data = await res.json();
      try {
        await navigator.clipboard.writeText(data.packaged);
      } catch {
        // fallback ignored
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `u-${Date.now()}`,
          role: 'user',
          content: prompt,
          timestamp: Date.now(),
          skills: enabledSkillIds,
        },
        {
          id: `a-${Date.now() + 1}`,
          role: 'assistant',
          provider: `${activeProvider?.name || 'AI'}${aiConfig?.model ? ` · ${aiConfig.model}` : ''}`,
          sources: data.sources || [],
          content:
            activeProvider?.id === 'antigravity-bridge'
              ? `Copied skill-packed context (${enabledSkillIds.length} writing skill${enabledSkillIds.length === 1 ? '' : 's'} + exact file path) to clipboard.\n\nPaste into Antigravity — Antigravity can edit \`${activeFileRef.current}\` directly on disk and Folio will auto-recompile live, or paste any \`latex-patch\` reply below to review a diff.`
              : `Copied skill-packed prompt (${enabledSkillIds.length} writing skill${enabledSkillIds.length === 1 ? '' : 's'} + LaTeX context) to clipboard.\n\nPaste into ${activeProvider?.name}, copy the reply, and click "Paste AI Reply → Review Live Diff" below.`,
          timestamp: Date.now(),
        },
      ]);

      if (openWebUrl && activeProvider?.webUrl) {
        window.open(activeProvider.webUrl, '_blank', 'noopener,noreferrer');
      }
      showToast('Copied skill-packed prompt to clipboard!');
    },
    [aiConfig, activeProvider, selection, enabledSkillIds, webSearchEnabled, showToast]
  );

  const handleIngestPastedReply = useCallback(
    (rawText: string) => {
      setMessages((prev) => [
        ...prev,
        {
          id: `pasted-${Date.now()}`,
          role: 'assistant',
          provider: `${activeProvider?.name || 'AI'} (Pasted)`,
          content: rawText,
          timestamp: Date.now(),
        },
      ]);
      showToast('Parsed AI reply — review diff to apply');
    },
    [activeProvider, showToast]
  );

  const handleSendStreamingPrompt = useCallback(
    async (prompt: string) => {
      if (isStreaming) return;
      const userMsg: AgentMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        content: prompt,
        timestamp: Date.now(),
        skills: enabledSkillIds,
      };
      const assistantId = `a-${Date.now() + 1}`;
      const historySnapshot = messages.slice(-6).map((m) => ({
        role: m.role,
        content: m.content.slice(0, 12000),
      }));

      setMessages((prev) => [
        ...prev,
        userMsg,
        {
          id: assistantId,
          role: 'assistant',
          provider: `${activeProvider?.name || 'Folio AI'}${
            aiConfig?.model
              ? ` · ${activeProvider?.models.find((m) => m.id === aiConfig.model)?.label || aiConfig.model}`
              : ''
          }`,
          content: '',
          timestamp: Date.now(),
        },
      ]);

      const ac = new AbortController();
      streamAbortRef.current = ac;
      setIsStreaming(true);

      try {
        const docPayload =
          latestContentRef.current.length > 250000
            ? latestContentRef.current.slice(0, 250000) + '\n% [truncated for AI context]'
            : latestContentRef.current;

        const res = await fetch('/api/agent/stream', {
          method: 'POST',
          signal: ac.signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt,
            history: historySnapshot,
            filePath: activeFileRef.current,
            content: docPayload,
            selection,
            skillIds: enabledSkillIds,
            provider: aiConfig?.provider,
            model: aiConfig?.model,
            webSearch: webSearchEnabled,
          }),
        });

        if (!res.ok) {
          const errText = await res.text();
          let errMsg = `Server error (${res.status})`;
          try {
            const parsed = JSON.parse(errText);
            if (parsed?.error) errMsg = parsed.error;
          } catch {
            if (errText.trim()) errMsg = errText.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 240);
          }
          throw new Error(errMsg);
        }

        if (!res.body) throw new Error('Empty stream response');
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';
          for (const line of lines) {
            if (!line.trim()) continue;
            let ev: {
              type?: string;
              phase?: 'searching' | 'thinking';
              detail?: string;
              sources?: AgentMessage['sources'];
              text?: string;
              message?: string;
            };
            try {
              ev = JSON.parse(line);
            } catch {
              continue;
            }
            if (ev.type === 'status' && ev.phase) {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? { ...m, phase: ev.phase, statusDetail: ev.detail ?? m.statusDetail }
                    : m
                )
              );
            } else if (ev.type === 'sources' && Array.isArray(ev.sources)) {
              setMessages((prev) =>
                prev.map((m) => (m.id === assistantId ? { ...m, sources: ev.sources } : m))
              );
            } else if (ev.type === 'delta' && ev.text) {
              setMessages((prev) =>
                prev.map((m) => (m.id === assistantId ? { ...m, content: m.content + ev.text } : m))
              );
            } else if (ev.type === 'error') {
              setMessages((prev) =>
                prev.map((m) => (m.id === assistantId ? { ...m, error: ev.message } : m))
              );
            }
          }
        }
      } catch (err) {
        if (!ac.signal.aborted) {
          const msg = err instanceof Error ? err.message : String(err);
          setMessages((prev) => prev.map((m) => (m.id === assistantId ? { ...m, error: msg } : m)));
        }
      } finally {
        setIsStreaming(false);
        streamAbortRef.current = null;
      }
    },
    [isStreaming, enabledSkillIds, messages, activeProvider, selection, aiConfig, webSearchEnabled]
  );

  const handleTriggerAiPrompt = useCallback(
    async (prompt: string) => {
      setAgentOpen(true);
      if (activeProvider?.kind === 'ui-subscription') {
        await handlePackageForWebUi(prompt, Boolean(activeProvider.webUrl));
      } else {
        await handleSendStreamingPrompt(prompt);
      }
    },
    [activeProvider, handlePackageForWebUi, handleSendStreamingPrompt]
  );

  const handleApplyPatch = useCallback(
    (patch: LatexPatch) => {
      const { nextDoc, ok } = applyLatexPatch(latestContentRef.current, patch);
      if (!ok) {
        showToast('Could not locate exact search block — document may have changed');
        return false;
      }
      setContent(nextDoc);
      latestContentRef.current = nextDoc;
      setDirty(true);
      flushSave(true, false);
      showToast('Applied patch & recompiling PDF');
      return true;
    },
    [flushSave, showToast]
  );

  // ================= FILE & WORKSPACE HANDLERS =================

  const handleSetMainFile = useCallback(
    async (path: string) => {
      setMainFile(path);
      await fetch('/api/compile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mainFile: path, engine, fastDraft, force: true }),
      });
      showToast(`Main file set to ${path}`);
    },
    [engine, fastDraft, showToast]
  );

  const handleEngineChange = async (nextEngine: string) => {
    setEngine(nextEngine);
    await fetch('/api/compile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mainFile, engine: nextEngine, fastDraft, force: true }),
    });
  };

  const handleCreateEntry = async (targetPath: string, type: 'file' | 'directory') => {
    const res = await fetch('/api/file/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: targetPath, type }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'Could not create item');
      return;
    }
    setFiles(data.files || []);
    if (data.mainFile) setMainFile(data.mainFile);
    if (type === 'file') await openFile(targetPath);
  };

  const handleRenameEntry = async (oldPath: string, newPath: string) => {
    const res = await fetch('/api/file/rename', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ oldPath, newPath }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'Rename failed');
      return;
    }
    setFiles(data.files || []);
    if (data.mainFile) setMainFile(data.mainFile);
    if (activeFile === oldPath) setActiveFile(newPath);
  };

  const handleDeleteEntry = async (targetPath: string) => {
    const res = await fetch(`/api/file?path=${encodeURIComponent(targetPath)}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) return;
    setFiles(data.files || []);
    setMainFile(data.mainFile || null);
    if (activeFile === targetPath) {
      const next = data.mainFile || firstSelectableFile(data.files || []);
      if (next) await openFile(next);
      else {
        setActiveFile(null);
        setContent('');
      }
    }
  };

  const handleUploadFiles = async (fileList: FileList, folder = '') => {
    const form = new FormData();
    if (folder) form.append('folder', folder);
    Array.from(fileList).forEach((f) => form.append('files', f));
    const res = await fetch('/api/file/upload', { method: 'POST', body: form });
    const data = await res.json();
    if (res.ok) {
      setFiles(data.files || []);
      if (data.mainFile) setMainFile(data.mainFile);
      if (data.extractedCount > 0) {
        showToast(`Extracted ${data.extractedCount} file(s) from archive — compiling…`);
        if (data.mainFile) await openFile(data.mainFile);
      } else {
        showToast(`Uploaded ${data.uploaded?.length || 0} file(s)`);
      }
    } else {
      showToast(data.error || 'Upload failed');
    }
  };

  const handleImportArchive = async (file: File, mode: 'new-folder' | 'current') => {
    const form = new FormData();
    form.append('archive', file);
    form.append('mode', mode);
    const res = await fetch('/api/project/import-archive', { method: 'POST', body: form });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Archive import failed');
    setWorkspaceDir(data.workspaceDir);
    setFiles(data.files || []);
    setBibKeys(data.bibKeys || []);
    setMainFile(data.mainFile || null);
    const next = data.mainFile || firstSelectableFile(data.files || []);
    if (next) await openFile(next);
    showToast(`Imported ${data.extractedCount} file(s) from ${file.name}`);
  };

  const handleOpenFolder = async (dir: string, createIfMissing = false) => {
    const res = await fetch('/api/workspace/open', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dir, createIfMissing }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Could not open folder');
    setWorkspaceDir(data.workspaceDir);
    setFiles(data.files || []);
    setBibKeys(data.bibKeys || []);
    setMainFile(data.mainFile || null);
    const next = data.mainFile || firstSelectableFile(data.files || []);
    if (next) await openFile(next);
    showToast(`Opened ${data.workspaceDir}`);
  };

  const handleApplyTemplate = async (templateId: string, filePath: string) => {
    const res = await fetch('/api/templates/apply', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ templateId, filePath }),
    });
    const data = await res.json();
    if (res.ok) {
      setFiles(data.files || []);
      setMainFile(data.mainFile || null);
      setActiveFile(data.path);
      setActiveFileIsText(true);
      setContent(data.content);
      setWordCount(data.wordCount ?? 0);
      setDirty(false);
      showToast(`Applied template to ${data.path}`);
    }
  };

  // Drag resize handlers
  const startSidebarResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = sidebarWidth;
    const onMove = (ev: MouseEvent) => setSidebarWidth(Math.min(380, Math.max(165, startW + (ev.clientX - startX))));
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const startPdfResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const onMove = (ev: MouseEvent) => {
      const container = workspaceRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const agentW = agentOpen ? 310 : 0;
      const sideW = sidebarOpen ? sidebarWidth : 0;
      const centerWidth = Math.max(320, rect.width - sideW - agentW);
      const fromPdfRight = rect.right - agentW - ev.clientX;
      const pct = (fromPdfRight / centerWidth) * 100;
      setPdfFlexPct(Math.min(70, Math.max(28, pct)));
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const diagnostics: Diagnostic[] = lastCompile?.diagnostics || [];
  const realIssues = useMemo(
    () => diagnostics.filter((d) => d.category !== 'typesetting'),
    [diagnostics]
  );
  const typesettingIssues = useMemo(
    () => diagnostics.filter((d) => d.category === 'typesetting'),
    [diagnostics]
  );
  const errorCount = useMemo(
    () => realIssues.filter((d) => d.severity === 'error').length,
    [realIssues]
  );
  const warningCount = useMemo(
    () => realIssues.filter((d) => d.severity === 'warning').length,
    [realIssues]
  );

  const workspaceShortName = useMemo(() => {
    if (!workspaceDir) return 'workspace';
    const parts = workspaceDir.split('/').filter(Boolean);
    return parts[parts.length - 1] || workspaceDir;
  }, [workspaceDir]);

  const jumpToDiagnostic = async (diag: Diagnostic) => {
    const targetFile = diag.file || mainFile || activeFile;
    if (!targetFile) return;
    const line = diag.line || 1;
    if (targetFile !== activeFile) await openFile(targetFile, line);
    else setJumpTarget({ line, nonce: Date.now() });
  };

  return (
    <div className="app-shell">
      {/* MODERN GLASS TOPBAR */}
      <header className="topbar">
        <div className="topbar-left">
          <button
            className={`icon-btn ${sidebarOpen ? 'active' : ''}`}
            onClick={() => setSidebarOpen((v) => !v)}
            title="Toggle Sidebar"
          >
            <PanelLeft size={16} />
          </button>

          <div className="brand">
            <span className="brand-mark">F</span>
            <span>Folio</span>
          </div>

          <button
            className="workspace-pill"
            onClick={() => setFolderModalOpen(true)}
            title={`Open Local Folder (${workspaceDir})`}
          >
            <FolderOpen size={13} />
            <span>{workspaceShortName}</span>
          </button>

          <button
            className="btn-secondary"
            onClick={() => setTemplateModalOpen(true)}
            title="Academic & Conference Templates"
          >
            <LayoutTemplate size={13} />
            <span>Templates</span>
          </button>

          <button
            className="cmd-k-btn"
            onClick={() => setPaletteOpen(true)}
            title="Open Command Palette & Quick AI (Cmd+K)"
          >
            <Command size={12} />
            <span>Ask / Run</span>
            <kbd className="kbd-hint">⌘K</kbd>
          </button>
        </div>

        <div className="topbar-right">
          <div className="segmented-control" title="Fast Draft = 1-pass (~0.5s); Full = complete BibTeX & cross-refs">
            <button
              className={`seg-btn ${fastDraft ? 'active' : ''}`}
              onClick={() => handleToggleFastDraft(true)}
            >
              <Zap size={11} /> Fast
            </button>
            <button
              className={`seg-btn ${!fastDraft ? 'active' : ''}`}
              onClick={() => handleToggleFastDraft(false)}
            >
              Full
            </button>
          </div>

          <button
            className={`auto-pill ${autoCompile ? 'on' : ''}`}
            onClick={() => setAutoCompile((v) => !v)}
            title="Auto-compile when you pause typing"
          >
            <span className="auto-dot" />
            <span>Auto</span>
          </button>

          <button
            className="btn-primary"
            onClick={handleManualCompile}
            disabled={isCompiling}
            title="Save & Compile (Cmd+S / Cmd+Enter)"
          >
            {isCompiling ? <Loader2 size={13} className="spin" /> : <Play size={12} fill="currentColor" />}
            <span>{isCompiling ? 'Building…' : 'Compile'}</span>
          </button>

          <button
            className={`diag-pill ${
              errorCount > 0 ? 'error' : warningCount > 0 ? 'warn' : lastCompile?.success ? 'ok' : ''
            }`}
            onClick={() => setLogsOpen((v) => !v)}
            title="Toggle Compiler Logs & Diagnostics"
          >
            {errorCount > 0 ? (
              <>
                <AlertCircle size={13} /> {errorCount}
              </>
            ) : warningCount > 0 ? (
              <>
                <AlertTriangle size={13} /> {warningCount}
              </>
            ) : (
              <>
                <CheckCircle2 size={13} /> Logs
              </>
            )}
          </button>

          <button
            className={`btn-ai-toggle ${agentOpen ? 'active' : ''}`}
            onClick={() => setAgentOpen((v) => !v)}
            title="Toggle AI Co-Author Panel (Cmd+L)"
          >
            <Sparkles size={13} />
            <span>AI</span>
          </button>

          <button
            className="icon-btn"
            onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
            title={`Switch to ${theme === 'light' ? 'Dark' : 'Light'} Mode`}
          >
            {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
          </button>
        </div>
      </header>

      {/* MAIN STUDIO WORKSPACE */}
      <div className="workspace-body" ref={workspaceRef}>
        {sidebarOpen && (
          <>
            <div style={{ width: sidebarWidth, flexShrink: 0, height: '100%' }}>
              <FileTree
                files={files}
                activeFile={activeFile}
                mainFile={mainFile}
                editorContent={deferredContent}
                onSelectFile={(p) => openFile(p)}
                onSetMainFile={handleSetMainFile}
                onCreateEntry={handleCreateEntry}
                onRenameEntry={handleRenameEntry}
                onDeleteEntry={handleDeleteEntry}
                onUploadFiles={handleUploadFiles}
                onOpenImportArchive={() => setImportModalOpen(true)}
                onJumpToLine={(line) => setJumpTarget({ line, nonce: Date.now() })}
              />
            </div>
            <div className="resize-handle" onMouseDown={startSidebarResize} />
          </>
        )}

        {/* CENTER EDITOR + PDF SPLIT STAGE */}
        <div className="center-stage">
        <section className="editor-pane" style={{ flex: `1 1 ${100 - pdfFlexPct}%` }}>
          <div className="pane-subheader">
            <div className="editor-file-info">
              <span className="editor-filename">{activeFile || 'No file selected'}</span>
              {activeFile && activeFileIsText && (
                <span className={`save-badge ${dirty ? 'dirty' : ''}`}>
                  {dirty ? '• Unsaved' : 'Saved'}
                </span>
              )}
            </div>

            {activeFileIsText && activeFile && (
              <div className="editor-controls">
                <button
                  className="btn-ghost-sm"
                  onClick={() => handleForwardSync(cursor.line)}
                  title="Jump to matching line in PDF (Cmd+Shift+J)"
                >
                  <ArrowRightCircle size={13} />
                  <span>To PDF</span>
                </button>
                <div className="divider-v" />
                <button
                  className={`icon-btn ${spellCheckEnabled ? 'ai-active' : ''}`}
                  onClick={() => setSpellCheckEnabled((v) => !v)}
                  title={`Native + LaTeX Spellcheck (${spellCheckEnabled ? `${spellIssues.length} suggestions` : 'Off'})`}
                >
                  <SpellCheck size={14} />
                  {spellCheckEnabled && spellIssues.length > 0 && (
                    <span className="tiny-badge">{spellIssues.length > 99 ? '99+' : spellIssues.length}</span>
                  )}
                </button>
                <button
                  className={`icon-btn ${wordWrap ? 'active' : ''}`}
                  onClick={() => setWordWrap((w) => !w)}
                  title="Toggle Word Wrap"
                >
                  <WrapText size={14} />
                </button>
                <button
                  className="icon-btn"
                  onClick={() => setFontSize((s) => Math.max(10, s - 1))}
                  title="Decrease Font Size"
                >
                  <Minus size={13} />
                </button>
                <button
                  className="icon-btn"
                  onClick={() => setFontSize((s) => Math.min(22, s + 1))}
                  title="Increase Font Size"
                >
                  <Plus size={13} />
                </button>
              </div>
            )}
          </div>

          <div className="editor-canvas-wrap">
            {/* Floating Selection AI Action Bar */}
            {selection?.rect && activeFileIsText && (
              <div
                className="selection-float-bar"
                style={{ top: selection.rect.top, left: selection.rect.left }}
                onMouseDown={(e) => e.preventDefault()}
              >
                <button
                  className="float-ai-btn primary"
                  onClick={() =>
                    handleTriggerAiPrompt(
                      `De-AI and humanize lines ${selection.fromLine}–${selection.toLine}. Remove LLM clichés, puffery, and robotic transitions while keeping formal scholarly tone and valid LaTeX.`
                    )
                  }
                >
                  <Wand2 size={12} /> De-AI
                </button>
                <button
                  className="float-ai-btn"
                  onClick={() =>
                    handleTriggerAiPrompt(
                      `Tighten lines ${selection.fromLine}–${selection.toLine} by ~20% without losing technical precision or citations.`
                    )
                  }
                >
                  Tighten
                </button>
                <button
                  className="float-ai-btn"
                  onClick={() =>
                    handleTriggerAiPrompt(
                      `Polish lines ${selection.fromLine}–${selection.toLine} for top-tier peer-reviewed academic clarity and rigor.`
                    )
                  }
                >
                  Academic
                </button>
                <button className="float-ai-btn" onClick={() => setPaletteOpen(true)}>
                  Ask ⌘K
                </button>
              </div>
            )}

            {activeFile && activeFileIsText ? (
              <LatexEditor
                filePath={activeFile}
                value={content}
                theme={theme}
                wordWrap={wordWrap}
                fontSize={fontSize}
                spellCheckEnabled={spellCheckEnabled}
                bibKeys={bibKeys}
                diagnostics={diagnostics}
                spellIssues={spellIssues}
                jumpTarget={jumpTarget}
                onChange={handleEditorChange}
                onSaveAndCompile={handleManualCompile}
                onForwardSync={handleForwardSync}
                onCursorChange={(line, col) => setCursor({ line, col })}
                onSelectionChange={setSelection}
                onOpenCommandPalette={() => setPaletteOpen(true)}
                onIgnoreSpellWord={handleIgnoreSpellWord}
              />
            ) : activeFile && activeBinaryUrl ? (
              <div className="binary-preview">
                {/\.(png|jpe?g|gif|svg|webp)$/i.test(activeFile) ? (
                  <img src={activeBinaryUrl} alt={activeFile} />
                ) : (
                  <p>Binary file: {activeFile}</p>
                )}
                <button
                  className="btn-secondary"
                  onClick={() => {
                    navigator.clipboard.writeText(`\\includegraphics[width=0.8\\textwidth]{${activeFile}}`);
                    showToast('Copied \\includegraphics snippet');
                  }}
                >
                  <Copy size={14} /> Copy \includegraphics snippet
                </button>
              </div>
            ) : (
              <div className="pdf-empty-state">Select or create a .tex file to start writing.</div>
            )}
          </div>

          {/* LOGS & DIAGNOSTICS DRAWER */}
          {logsOpen && (
            <div className="logs-drawer">
              <div className="logs-header">
                <div className="logs-tabs">
                  <button
                    className={`logs-tab-btn ${logsTab === 'issues' ? 'active' : ''}`}
                    onClick={() => setLogsTab('issues')}
                  >
                    Errors & Warnings ({realIssues.length})
                  </button>
                  <button
                    className={`logs-tab-btn ${logsTab === 'typesetting' ? 'active' : ''}`}
                    onClick={() => setLogsTab('typesetting')}
                  >
                    Typesetting ({typesettingIssues.length})
                  </button>
                  <button
                    className={`logs-tab-btn ${logsTab === 'raw' ? 'active' : ''}`}
                    onClick={() => setLogsTab('raw')}
                  >
                    Raw Output
                  </button>
                </div>
                <button className="icon-btn" onClick={() => setLogsOpen(false)} title="Close Logs">
                  <X size={14} />
                </button>
              </div>

              <div className="logs-body">
                {logsTab === 'issues' ? (
                  realIssues.length === 0 ? (
                    <div className="tree-empty">Clean build — zero errors or package warnings.</div>
                  ) : (
                    realIssues.map((d, idx) => (
                      <div key={`${d.file}-${d.line}-${idx}`} className="diag-row-wrap">
                        <button className={`diag-item ${d.severity}`} onClick={() => jumpToDiagnostic(d)}>
                          {d.severity === 'error' ? (
                            <AlertCircle size={14} style={{ color: 'var(--danger)', flexShrink: 0, marginTop: 1 }} />
                          ) : (
                            <AlertTriangle size={14} style={{ color: 'var(--warn)', flexShrink: 0, marginTop: 1 }} />
                          )}
                          <div>
                            <div>{d.message}</div>
                            <div className="diag-meta">
                              {d.file}
                              {d.line ? `:${d.line}` : ''}
                              {d.context ? ` — ${d.context}` : ''}
                            </div>
                          </div>
                        </button>
                        {d.severity === 'error' && (
                          <button
                            className="btn-fix-ai"
                            onClick={() =>
                              handleTriggerAiPrompt(
                                `Fix this LaTeX compilation error at ${d.file}:${d.line || 1}: "${d.message}". Return a minimal surgical latex-patch.`
                              )
                            }
                          >
                            <Sparkles size={12} /> Fix with AI
                          </button>
                        )}
                      </div>
                    ))
                  )
                ) : logsTab === 'typesetting' ? (
                  typesettingIssues.length === 0 ? (
                    <div className="tree-empty">No Overfull/Underfull \hbox notices.</div>
                  ) : (
                    typesettingIssues.map((d, idx) => (
                      <button
                        key={`ts-${d.line}-${idx}`}
                        className="diag-item warning"
                        style={{ marginBottom: 5, width: '100%' }}
                        onClick={() => jumpToDiagnostic(d)}
                      >
                        <div>
                          <div>{d.message}</div>
                          <div className="diag-meta">
                            {d.file}
                            {d.line ? `:${d.line}` : ''}
                          </div>
                        </div>
                      </button>
                    ))
                  )
                ) : (
                  <pre className="raw-log-pre">{lastCompile?.rawLog || 'No compiler output yet.'}</pre>
                )}
              </div>
            </div>
          )}
        </section>

        <div className="resize-handle" onMouseDown={startPdfResize} />

        {/* RIGHT PDF PREVIEW PANE */}
        <div className="pdf-stage-wrap" style={{ flex: `1 1 ${pdfFlexPct}%` }}>
          <PdfViewer
            pdfVersion={pdfVersion}
            hasPdf={Boolean(lastCompile?.hasPdf || pdfVersion > 0)}
            isCompiling={isCompiling}
            highlight={syncHighlight}
            onInverseSync={handleInverseSync}
            onPageCountChange={setPageCount}
          />
        </div>
        </div>

        {/* AGENT-NATIVE CO-AUTHOR PANEL */}
        {agentOpen && (
          <AgentPanel
            providers={providers}
            aiConfig={aiConfig}
            skills={skills}
            enabledSkillIds={enabledSkillIds}
            activeFile={activeFile}
            content={content}
            selection={selection}
            diagnostics={diagnostics}
            bibKeys={bibKeys}
            messages={messages}
            isStreaming={isStreaming}
            webSearchEnabled={webSearchEnabled}
            onToggleWebSearch={() => setWebSearchEnabled((v) => !v)}
            onToggleSkill={handleToggleSkill}
            onModelChange={handleModelChange}
            onOpenSkillsModal={() => setSkillsModalOpen(true)}
            onOpenAiSettings={() => setAiSettingsOpen(true)}
            onSendPrompt={handleSendStreamingPrompt}
            onStopStream={() => streamAbortRef.current?.abort()}
            onClearMessages={() => setMessages([])}
            onPackageForWebUi={handlePackageForWebUi}
            onIngestPastedReply={handleIngestPastedReply}
            onApplyPatch={handleApplyPatch}
            onClose={() => setAgentOpen(false)}
          />
        )}
      </div>

      {/* BOTTOM STATUS BAR */}
      <footer className="statusbar">
        <div className="status-group">
          <span>
            <span className={`status-dot ${wsConnected ? '' : 'offline'}`} />
            {wsConnected ? 'Live' : 'Reconnecting…'}
          </span>
          <span>
            {isCompiling
              ? fastDraft
                ? 'Fast building…'
                : 'Building…'
              : lastCompile
                ? lastCompile.success
                  ? lastCompile.cached
                    ? 'Up to date (cached)'
                    : `Built in ${(lastCompile.durationMs / 1000).toFixed(2)}s${lastCompile.fastDraft ? ' (Fast)' : ''}`
                  : `Build failed (${errorCount} error${errorCount === 1 ? '' : 's'})`
                : 'Ready'}
          </span>
          {pageCount > 0 && (
            <span>
              {pageCount} page{pageCount === 1 ? '' : 's'}
            </span>
          )}
          {wordCount > 0 && <span>{wordCount.toLocaleString()} words</span>}
          {spellCheckEnabled && (
            <span>
              Spellcheck: {spellIssues.length === 0 ? 'Clean' : `${spellIssues.length} flagged`}
            </span>
          )}
        </div>

        <div className="status-group">
          {availableEngines.length > 0 && (
            <select
              className="engine-select"
              value={engine}
              onChange={(e) => handleEngineChange(e.target.value)}
              title="LaTeX Compiler Engine"
            >
              {availableEngines.map((eng) => (
                <option key={eng.id} value={eng.id}>
                  {eng.id}
                </option>
              ))}
            </select>
          )}
          <span>
            Ln {cursor.line}, Col {cursor.col}
          </span>
          <span>Double-click PDF for SyncTeX</span>
        </div>
      </footer>

      {/* MODALS */}
      <FolderModal
        open={folderModalOpen}
        currentWorkspace={workspaceDir}
        onClose={() => setFolderModalOpen(false)}
        onSelectFolder={handleOpenFolder}
      />

      <ImportArchiveModal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        onImport={handleImportArchive}
      />

      <TemplateModal
        open={templateModalOpen}
        templates={templates}
        activeFile={activeFile}
        onClose={() => setTemplateModalOpen(false)}
        onApply={handleApplyTemplate}
      />

      <AiSettingsModal
        open={aiSettingsOpen}
        providers={providers}
        config={aiConfig}
        onClose={() => setAiSettingsOpen(false)}
        onSave={handleSaveAiConfig}
      />

      <SkillsModal
        open={skillsModalOpen}
        skills={skills}
        enabledIds={enabledSkillIds}
        onToggleSkill={handleToggleSkill}
        onCreateSkill={handleCreateSkill}
        onClose={() => setSkillsModalOpen(false)}
      />

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onRunAiPrompt={handleTriggerAiPrompt}
        onOpenTemplates={() => setTemplateModalOpen(true)}
        onOpenFolder={() => setFolderModalOpen(true)}
        onOpenImportArchive={() => setImportModalOpen(true)}
        onOpenAiSettings={() => setAiSettingsOpen(true)}
        onOpenSkills={() => setSkillsModalOpen(true)}
        onToggleFastDraft={() => handleToggleFastDraft(!fastDraft)}
        onToggleSpellCheck={() => setSpellCheckEnabled((v) => !v)}
        fastDraft={fastDraft}
        spellCheckEnabled={spellCheckEnabled}
      />

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
};
