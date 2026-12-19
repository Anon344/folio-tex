import React, { useEffect, useMemo, useState } from 'react';
import {
  Folder,
  ArrowUp,
  X,
  FileCode2,
  Sparkles,
  Check,
  Cpu,
  Globe,
  Terminal,
  KeyRound,
  BookOpen,
  Plus,
  Search,
  Wand2,
  Zap,
  SpellCheck,
  Archive,
  Upload,
} from 'lucide-react';
import { AiConfig, AiProvider, TemplateInfo, WritingSkill } from '../types';

/* ================= OPEN FOLDER MODAL ================= */

interface FolderModalProps {
  open: boolean;
  currentWorkspace: string;
  onClose: () => void;
  onSelectFolder: (dir: string, createIfMissing?: boolean) => Promise<void>;
}

export const FolderModal: React.FC<FolderModalProps> = ({
  open,
  currentWorkspace,
  onClose,
  onSelectFolder,
}) => {
  const [pathInput, setPathInput] = useState(currentWorkspace);
  const [browsingDir, setBrowsingDir] = useState(currentWorkspace);
  const [parentDir, setParentDir] = useState<string | null>(null);
  const [dirs, setDirs] = useState<{ name: string; path: string }[]>([]);
  const [texCount, setTexCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const loadDir = async (dir: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/workspace/browse?dir=${encodeURIComponent(dir)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not browse folder');
      setBrowsingDir(data.current);
      setPathInput(data.current);
      setParentDir(data.parent);
      setDirs(data.dirs || []);
      setTexCount(data.texCount || 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error reading directory');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) loadDir(currentWorkspace);
  }, [open, currentWorkspace]);

  if (!open) return null;

  const handleOpen = async (createIfMissing = false) => {
    setError(null);
    try {
      await onSelectFolder(pathInput.trim(), createIfMissing);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to open directory');
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-row">
            <Folder size={17} />
            <h3>Open Local Project Folder</h3>
          </div>
          <button className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <form
            className="path-input-row"
            onSubmit={(e) => {
              e.preventDefault();
              loadDir(pathInput);
            }}
          >
            <input
              type="text"
              value={pathInput}
              onChange={(e) => setPathInput(e.target.value)}
              placeholder="/Users/you/Documents/my-paper"
            />
            <button type="submit" className="btn-secondary">
              Go
            </button>
          </form>

          {error && (
            <div className="modal-error">
              <span>{error}</span>
              {error.includes('not') && (
                <button className="btn-tiny-primary" onClick={() => handleOpen(true)}>
                  Create & Open
                </button>
              )}
            </div>
          )}

          <div className="folder-meta-bar">
            <button
              className="btn-ghost-sm"
              disabled={!parentDir || loading}
              onClick={() => parentDir && loadDir(parentDir)}
            >
              <ArrowUp size={13} /> Up
            </button>
            <span className="folder-tex-badge">
              <FileCode2 size={13} /> {texCount} .tex file{texCount === 1 ? '' : 's'} here
            </span>
          </div>

          <div className="folder-browser-list">
            {dirs.map((d) => (
              <button key={d.path} className="folder-browser-item" onClick={() => loadDir(d.path)}>
                <Folder size={15} className="file-icon folder" />
                <span>{d.name}</span>
              </button>
            ))}
            {dirs.length === 0 && !loading && <div className="tree-empty">No subfolders here</div>}
          </div>
        </div>

        <div className="modal-footer">
          <span className="modal-footnote" title={browsingDir}>
            <code>{browsingDir}</code>
          </span>
          <div className="modal-footer-btns">
            <button className="btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button className="btn-primary" onClick={() => handleOpen(false)}>
              <Check size={14} /> Open Folder
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ================= TEMPLATES GALLERY MODAL ================= */

interface TemplateModalProps {
  open: boolean;
  templates: TemplateInfo[];
  activeFile: string | null;
  onClose: () => void;
  onApply: (templateId: string, filePath: string) => Promise<void>;
}

export const TemplateModal: React.FC<TemplateModalProps> = ({
  open,
  templates,
  activeFile,
  onClose,
  onApply,
}) => {
  const [targetFile, setTargetFile] = useState(activeFile || 'main.tex');
  const [selectedCat, setSelectedCat] = useState('All');
  const [applying, setApplying] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTargetFile(activeFile && activeFile.endsWith('.tex') ? activeFile : 'main.tex');
      setSelectedCat('All');
    }
  }, [open, activeFile]);

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(templates.map((t) => t.category)))],
    [templates]
  );

  const filtered = useMemo(
    () => (selectedCat === 'All' ? templates : templates.filter((t) => t.category === selectedCat)),
    [templates, selectedCat]
  );

  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-row">
            <Sparkles size={17} />
            <h3>Academic & Technical Templates ({templates.length})</h3>
          </div>
          <button className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <div className="template-top-row">
            <label className="field-label inline">
              <span>Target file:</span>
              <input
                type="text"
                className="text-input"
                value={targetFile}
                onChange={(e) => setTargetFile(e.target.value)}
              />
            </label>
            <div className="category-pills">
              {categories.map((c) => (
                <button
                  key={c}
                  className={`cat-pill ${selectedCat === c ? 'active' : ''}`}
                  onClick={() => setSelectedCat(c)}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div className="template-grid">
            {filtered.map((tpl) => (
              <button
                key={tpl.id}
                className="template-card"
                disabled={applying !== null}
                onClick={async () => {
                  setApplying(tpl.id);
                  try {
                    await onApply(tpl.id, targetFile.trim() || 'main.tex');
                    onClose();
                  } finally {
                    setApplying(null);
                  }
                }}
              >
                <div className="template-card-head">
                  <span className="template-card-title">{tpl.name}</span>
                  <span className="template-cat-tag">{tpl.category}</span>
                </div>
                <div className="template-card-desc">{tpl.description}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ================= CONNECT AI SUBSCRIPTION MODAL ================= */

interface AiSettingsModalProps {
  open: boolean;
  providers: AiProvider[];
  config: AiConfig | null;
  onClose: () => void;
  onSave: (payload: {
    provider: string;
    model: string;
    baseUrl: string;
    apiKey?: string;
    apiKeyProvider?: string;
  }) => Promise<void>;
}

export const AiSettingsModal: React.FC<AiSettingsModalProps> = ({
  open,
  providers,
  config,
  onClose,
  onSave,
}) => {
  const [selectedId, setSelectedId] = useState(config?.provider || 'antigravity');
  const [model, setModel] = useState(config?.model || '');
  const [baseUrl, setBaseUrl] = useState(config?.baseUrl || '');
  const [apiKey, setApiKey] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open && config) {
      setSelectedId(config.provider);
      setModel(config.model || '');
      setBaseUrl(config.baseUrl || '');
      setApiKey('');
    }
  }, [open, config]);

  const activeProvider = useMemo(
    () => providers.find((p) => p.id === selectedId) || providers[0],
    [providers, selectedId]
  );

  if (!open) return null;

  const groups: { kind: AiProvider['kind']; label: string; icon: React.ReactNode; desc: string }[] = [
    {
      kind: 'subscription-cli',
      label: 'Live Subscriptions (In-App Direct Calls, Zero API Key)',
      icon: <Terminal size={13} />,
      desc: 'Runs live directly inside Folio via Antigravity, Claude CLI, Codex CLI, or Gemini CLI.',
    },
    {
      kind: 'ui-subscription',
      label: 'Web UI Subscription Bridges (Zero API Key)',
      icon: <Globe size={13} />,
      desc: 'Use ChatGPT Plus/Pro, Claude.ai, or Gemini web subscriptions via 1-click skill packaging + Paste-to-Diff.',
    },
    {
      kind: 'local',
      label: 'Local Private Models',
      icon: <Cpu size={13} />,
      desc: '100% offline inference on your own hardware.',
    },
    {
      kind: 'api',
      label: 'Developer API Keys (Optional BYOK)',
      icon: <KeyRound size={13} />,
      desc: 'Stored locally in ~/.config/folio-tex/config.json (chmod 600).',
    },
  ];

  const handleSelectProvider = (p: AiProvider) => {
    setSelectedId(p.id);
    setModel(p.defaultModel || '');
    setBaseUrl(p.defaultBaseUrl || '');
    setApiKey('');
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave({
        provider: selectedId,
        model,
        baseUrl,
        apiKey: apiKey || undefined,
        apiKeyProvider: activeProvider?.requiresApiKey || selectedId === 'openai-compatible' ? selectedId : undefined,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-row">
            <Sparkles size={17} />
            <h3>Connect Your AI Subscription</h3>
          </div>
          <button className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-body ai-modal-layout">
          <div className="ai-provider-groups">
            {groups.map((grp) => {
              const items = providers.filter((p) => p.kind === grp.kind);
              if (items.length === 0) return null;
              return (
                <div key={grp.kind} className="provider-group">
                  <div className="provider-group-label">
                    {grp.icon} <span>{grp.label}</span>
                  </div>
                  <div className="provider-cards-grid">
                    {items.map((p) => (
                      <button
                        key={p.id}
                        className={`provider-choice ${selectedId === p.id ? 'selected' : ''}`}
                        onClick={() => handleSelectProvider(p)}
                      >
                        <div className="provider-choice-top">
                          <span className="provider-choice-name">{p.name}</span>
                          {p.kind === 'subscription-cli' && (
                            <span className={`avail-pill ${p.available ? 'on' : ''}`}>
                              {p.available ? 'Live' : 'Not installed'}
                            </span>
                          )}
                          {p.kind === 'ui-subscription' && <span className="avail-pill on">Ready</span>}
                          {p.id === 'ollama' && (
                            <span className={`avail-pill ${p.available ? 'on' : ''}`}>
                              {p.available ? 'Running' : 'Offline'}
                            </span>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {activeProvider && (
            <div className="provider-detail-box">
              <div className="provider-hint">{activeProvider.setupHint}</div>

              {activeProvider.kind !== 'ui-subscription' && (
                <div className="provider-fields">
                  <label className="field-label">
                    Model
                    <input
                      className="text-input"
                      value={model}
                      onChange={(e) => setModel(e.target.value)}
                      placeholder={activeProvider.defaultModel || 'Model ID'}
                      list="folio-model-suggestions"
                    />
                    <datalist id="folio-model-suggestions">
                      {activeProvider.models.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </datalist>
                  </label>

                  {(activeProvider.id === 'ollama' || activeProvider.id === 'openai-compatible') && (
                    <label className="field-label">
                      Base URL
                      <input
                        className="text-input"
                        value={baseUrl}
                        onChange={(e) => setBaseUrl(e.target.value)}
                        placeholder={activeProvider.defaultBaseUrl || 'http://127.0.0.1:1234/v1'}
                      />
                    </label>
                  )}

                  {(activeProvider.requiresApiKey || activeProvider.id === 'openai-compatible') && (
                    <label className="field-label">
                      API Key{' '}
                      {config?.savedKeys?.[activeProvider.id]
                        ? `(Saved: ${config.savedKeys[activeProvider.id]})`
                        : activeProvider.hasEnvKey
                          ? '(Using environment variable)'
                          : ''}
                      <input
                        type="password"
                        className="text-input"
                        value={apiKey}
                        onChange={(e) => setApiKey(e.target.value)}
                        placeholder={
                          config?.savedKeys?.[activeProvider.id]
                            ? 'Leave blank to keep saved key'
                            : 'sk-...'
                        }
                      />
                    </label>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="modal-footer">
          <span className="modal-footnote">Config saved locally only · Never uploaded or committed</span>
          <div className="modal-footer-btns">
            <button className="btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button className="btn-primary" onClick={handleSave} disabled={saving}>
              <Check size={14} /> Use {activeProvider?.name.split(' (')[0]}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ================= WRITING SKILLS MODAL ================= */

interface SkillsModalProps {
  open: boolean;
  skills: WritingSkill[];
  enabledIds: string[];
  onToggleSkill: (id: string) => void;
  onCreateSkill: (skill: { name: string; category: string; summary: string; content: string }) => Promise<void>;
  onClose: () => void;
}

export const SkillsModal: React.FC<SkillsModalProps> = ({
  open,
  skills,
  enabledIds,
  onToggleSkill,
  onCreateSkill,
  onClose,
}) => {
  const [inspectId, setInspectId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [summary, setSummary] = useState('');
  const [content, setContent] = useState('');

  const inspected = useMemo(
    () => skills.find((s) => s.id === inspectId) || skills[0],
    [skills, inspectId]
  );

  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card xwide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-row">
            <BookOpen size={17} />
            <h3>Academic Writing Skills Library</h3>
          </div>
          <div className="modal-footer-btns">
            <button className="btn-secondary" onClick={() => setCreating((v) => !v)}>
              <Plus size={14} /> {creating ? 'Back to Library' : 'New Custom Skill'}
            </button>
            <button className="icon-btn" onClick={onClose}>
              <X size={16} />
            </button>
          </div>
        </div>

        {creating ? (
          <div className="modal-body">
            <label className="field-label">
              Skill Name
              <input
                className="text-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Lab Group House Style"
              />
            </label>
            <label className="field-label">
              One-line Summary
              <input
                className="text-input"
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Saved into .folio/skills/ for this workspace"
              />
            </label>
            <label className="field-label">
              Skill Instructions (Markdown)
              <textarea
                rows={8}
                className="skill-textarea"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Write explicit rules, banned phrases, or venue conventions..."
              />
            </label>
            <div className="modal-footer-btns" style={{ justifyContent: 'flex-end' }}>
              <button
                className="btn-primary"
                disabled={!name.trim() || !content.trim()}
                onClick={async () => {
                  await onCreateSkill({ name, category: 'Custom', summary, content });
                  setName('');
                  setSummary('');
                  setContent('');
                  setCreating(false);
                }}
              >
                <Check size={14} /> Save Workspace Skill
              </button>
            </div>
          </div>
        ) : (
          <div className="skills-split">
            <div className="skills-list-col">
              {skills.map((sk) => {
                const on = enabledIds.includes(sk.id);
                return (
                  <div
                    key={sk.id}
                    className={`skill-list-item ${inspected?.id === sk.id ? 'viewing' : ''}`}
                    onClick={() => setInspectId(sk.id)}
                  >
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={(e) => {
                        e.stopPropagation();
                        onToggleSkill(sk.id);
                      }}
                    />
                    <div className="skill-item-meta">
                      <div className="skill-item-name">
                        {sk.name}
                        {sk.source === 'workspace' && <span className="template-cat-tag">Custom</span>}
                      </div>
                      <div className="skill-item-summary">{sk.summary}</div>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="skill-preview-col">
              {inspected && (
                <>
                  <div className="skill-preview-head">
                    <div>
                      <h4>{inspected.name}</h4>
                      <span className="template-cat-tag">{inspected.category}</span>
                    </div>
                    <button
                      className={enabledIds.includes(inspected.id) ? 'btn-primary' : 'btn-secondary'}
                      onClick={() => onToggleSkill(inspected.id)}
                    >
                      {enabledIds.includes(inspected.id) ? 'Enabled' : 'Enable Skill'}
                    </button>
                  </div>
                  <pre className="skill-markdown-preview">{inspected.content}</pre>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

/* ================= IMPORT ARCHIVE MODAL (.zip / .tar / .tar.gz) ================= */

interface ImportArchiveModalProps {
  open: boolean;
  onClose: () => void;
  onImport: (file: File, mode: 'new-folder' | 'current') => Promise<void>;
}

export const ImportArchiveModal: React.FC<ImportArchiveModalProps> = ({
  open,
  onClose,
  onImport,
}) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [mode, setMode] = useState<'new-folder' | 'current'>('new-folder');
  const [dragOver, setDragOver] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setSelectedFile(null);
      setError(null);
      setImporting(false);
    }
  }, [open]);

  if (!open) return null;

  const pickFile = (file: File | undefined | null) => {
    if (!file) return;
    if (!/\.(zip|tar|tar\.gz|tgz)$/i.test(file.name)) {
      setError('Please choose a .zip, .tar, .tar.gz, or .tgz Overleaf/LaTeX archive.');
      return;
    }
    setError(null);
    setSelectedFile(file);
  };

  const handleSubmit = async () => {
    if (!selectedFile) return;
    setImporting(true);
    setError(null);
    try {
      await onImport(selectedFile, mode);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Archive import failed');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-row">
            <Archive size={17} />
            <h3>Import LaTeX Archive (.zip / .tar / .tar.gz)</h3>
          </div>
          <button className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <label
            className={`archive-dropzone ${dragOver ? 'over' : ''} ${selectedFile ? 'has-file' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              pickFile(e.dataTransfer.files?.[0]);
            }}
          >
            <input
              type="file"
              accept=".zip,.tar,.gz,.tgz,.tar.gz"
              style={{ display: 'none' }}
              onChange={(e) => pickFile(e.target.files?.[0])}
            />
            <Upload size={22} className="muted-icon" />
            {selectedFile ? (
              <div className="archive-picked">
                <strong>{selectedFile.name}</strong>
                <span>{(selectedFile.size / 1024).toFixed(1)} KB · Click to replace</span>
              </div>
            ) : (
              <div className="archive-picked">
                <strong>Drop an Overleaf .zip or .tar.gz archive here</strong>
                <span>or click to browse · automatically unwraps single root folder</span>
              </div>
            )}
          </label>

          <div className="archive-mode-row">
            <label className={`archive-mode-opt ${mode === 'new-folder' ? 'selected' : ''}`}>
              <input
                type="radio"
                name="archive-mode"
                checked={mode === 'new-folder'}
                onChange={() => setMode('new-folder')}
              />
              <div>
                <strong>New Project Folder (Recommended)</strong>
                <span>Extracts cleanly into a new local project and switches to it.</span>
              </div>
            </label>

            <label className={`archive-mode-opt ${mode === 'current' ? 'selected' : ''}`}>
              <input
                type="radio"
                name="archive-mode"
                checked={mode === 'current'}
                onChange={() => setMode('current')}
              />
              <div>
                <strong>Extract into Current Workspace</strong>
                <span>Merges archive files directly into the open folder.</span>
              </div>
            </label>
          </div>

          {error && <div className="modal-error">{error}</div>}
        </div>

        <div className="modal-footer">
          <span className="modal-footnote">Zip-Slip protected · Skips __MACOSX & .DS_Store</span>
          <div className="modal-footer-btns">
            <button className="btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button
              className="btn-primary"
              disabled={!selectedFile || importing}
              onClick={handleSubmit}
            >
              <Check size={14} /> {importing ? 'Importing…' : 'Import & Compile'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ================= COMMAND PALETTE (Cmd+K) ================= */

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onRunAiPrompt: (prompt: string) => void;
  onOpenTemplates: () => void;
  onOpenFolder: () => void;
  onOpenImportArchive: () => void;
  onOpenAiSettings: () => void;
  onOpenSkills: () => void;
  onToggleFastDraft: () => void;
  onToggleSpellCheck: () => void;
  fastDraft: boolean;
  spellCheckEnabled: boolean;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  onRunAiPrompt,
  onOpenTemplates,
  onOpenFolder,
  onOpenImportArchive,
  onOpenAiSettings,
  onOpenSkills,
  onToggleFastDraft,
  onToggleSpellCheck,
  fastDraft,
  spellCheckEnabled,
}) => {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (open) setQuery('');
  }, [open]);

  const commands = useMemo(
    () => [
      {
        id: 'de-ai',
        icon: <Wand2 size={14} />,
        label: 'AI: De-AI & Humanize Selection / Manuscript',
        run: () =>
          onRunAiPrompt(
            'Rewrite the selected text (or main prose) to eliminate AI clichés, puffery, and robotic transitions while maintaining strict scholarly rigor and valid LaTeX.'
          ),
      },
      {
        id: 'tighten',
        icon: <Wand2 size={14} />,
        label: 'AI: Tighten Prose by 20% for Page Limit',
        run: () =>
          onRunAiPrompt(
            'Condense the selected section by ~20% to recover vertical space without losing technical claims, notation, or citations.'
          ),
      },
      {
        id: 'rev2',
        icon: <Sparkles size={14} />,
        label: 'AI: Run Reviewer #2 Technical Audit',
        run: () =>
          onRunAiPrompt(
            'Perform a rigorous Reviewer #2 technical audit of this manuscript. Flag unsupported claims, notation collisions, and missing baselines with exact line references.'
          ),
      },
      {
        id: 'fast',
        icon: <Zap size={14} />,
        label: `Toggle Fast Draft Compile (Currently ${fastDraft ? 'Fast' : 'Full'})`,
        run: onToggleFastDraft,
      },
      {
        id: 'spell',
        icon: <SpellCheck size={14} />,
        label: `Toggle Native LaTeX Spellcheck (Currently ${spellCheckEnabled ? 'On' : 'Off'})`,
        run: onToggleSpellCheck,
      },
      {
        id: 'skills',
        icon: <BookOpen size={14} />,
        label: 'Manage Preloaded Academic Writing Skills',
        run: onOpenSkills,
      },
      {
        id: 'connect',
        icon: <Globe size={14} />,
        label: 'Connect AI Subscription (Antigravity, ChatGPT, Claude, Gemini, Ollama)',
        run: onOpenAiSettings,
      },
      {
        id: 'templates',
        icon: <FileCode2 size={14} />,
        label: 'Browse Academic & Conference Templates',
        run: onOpenTemplates,
      },
      {
        id: 'import-archive',
        icon: <Archive size={14} />,
        label: 'Import Overleaf / LaTeX Project Archive (.zip / .tar.gz)…',
        run: onOpenImportArchive,
      },
      {
        id: 'folder',
        icon: <Folder size={14} />,
        label: 'Open Local Project Folder…',
        run: onOpenFolder,
      },
    ],
    [
      fastDraft,
      spellCheckEnabled,
      onRunAiPrompt,
      onToggleFastDraft,
      onToggleSpellCheck,
      onOpenSkills,
      onOpenAiSettings,
      onOpenTemplates,
      onOpenImportArchive,
      onOpenFolder,
    ]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter((c) => c.label.toLowerCase().includes(q));
  }, [commands, query]);

  if (!open) return null;

  return (
    <div className="modal-backdrop palette-backdrop" onClick={onClose}>
      <div className="palette-card" onClick={(e) => e.stopPropagation()}>
        <div className="palette-input-row">
          <Search size={15} className="muted-icon" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ask AI anything, or search Folio commands…"
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              if (e.key === 'Enter') {
                e.preventDefault();
                if (filtered.length > 0 && !query.includes(' ')) {
                  filtered[0].run();
                } else if (query.trim()) {
                  onRunAiPrompt(query.trim());
                } else if (filtered.length > 0) {
                  filtered[0].run();
                }
                onClose();
              }
            }}
          />
          <kbd className="kbd-hint">ESC</kbd>
        </div>

        <div className="palette-list">
          {query.trim() && (
            <button
              className="palette-item primary-ask"
              onClick={() => {
                onRunAiPrompt(query.trim());
                onClose();
              }}
            >
              <Sparkles size={14} />
              <span>Ask AI Co-Author: “{query.trim()}”</span>
            </button>
          )}

          {filtered.map((cmd) => (
            <button
              key={cmd.id}
              className="palette-item"
              onClick={() => {
                cmd.run();
                onClose();
              }}
            >
              {cmd.icon}
              <span>{cmd.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
