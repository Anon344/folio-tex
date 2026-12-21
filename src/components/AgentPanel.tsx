import React, { useMemo, useRef, useState } from 'react';
import {
  Sparkles,
  Send,
  Square,
  Settings2,
  Wand2,
  ClipboardCopy,
  ClipboardPaste,
  ExternalLink,
  Check,
  AlertCircle,
  BookOpen,
  Trash2,
  ChevronRight,
  Globe,
} from 'lucide-react';
import {
  AgentMessage,
  AiConfig,
  AiProvider,
  Diagnostic,
  EditorSelection,
  LatexPatch,
  WritingSkill,
} from '../types';
import { computeSimpleDiff, extractLatexPatches } from '../patchParser';

interface AgentPanelProps {
  providers: AiProvider[];
  aiConfig: AiConfig | null;
  skills: WritingSkill[];
  enabledSkillIds: string[];
  activeFile: string | null;
  content: string;
  selection: EditorSelection | null;
  diagnostics: Diagnostic[];
  bibKeys: string[];
  messages: AgentMessage[];
  isStreaming: boolean;
  webSearchEnabled: boolean;
  onToggleWebSearch: () => void;
  onToggleSkill: (id: string) => void;
  onModelChange: (model: string) => void;
  onOpenSkillsModal: () => void;
  onOpenAiSettings: () => void;
  onSendPrompt: (prompt: string) => void;
  onStopStream: () => void;
  onClearMessages: () => void;
  onPackageForWebUi: (prompt: string, openWebUrl: boolean) => Promise<void>;
  onIngestPastedReply: (rawText: string) => void;
  onApplyPatch: (patch: LatexPatch) => boolean;
  onClose: () => void;
}

const PatchDiffCard: React.FC<{
  patch: LatexPatch;
  applied: boolean;
  onApply: () => void;
}> = ({ patch, applied, onApply }) => {
  const diffLines = useMemo(() => computeSimpleDiff(patch.search, patch.replace), [patch.search, patch.replace]);

  return (
    <div className={`diff-card ${applied ? 'applied' : ''}`}>
      <div className="diff-card-header">
        <span className="diff-card-title">Proposed LaTeX Edit</span>
        <button className={`btn-diff-apply ${applied ? 'done' : ''}`} onClick={onApply} disabled={applied}>
          {applied ? (
            <>
              <Check size={12} /> Applied
            </>
          ) : (
            <>Apply & Recompile</>
          )}
        </button>
      </div>
      <div className="diff-lines">
        {diffLines.map((line, i) => (
          <div key={i} className={`diff-line ${line.kind}`}>
            <span className="diff-gutter">{line.kind === 'removed' ? '−' : line.kind === 'added' ? '+' : ' '}</span>
            <span className="diff-text">{line.text || ' '}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const AgentPanel: React.FC<AgentPanelProps> = ({
  providers,
  aiConfig,
  skills,
  enabledSkillIds,
  activeFile,
  selection,
  diagnostics,
  bibKeys,
  messages,
  isStreaming,
  webSearchEnabled,
  onToggleWebSearch,
  onToggleSkill,
  onModelChange,
  onOpenSkillsModal,
  onOpenAiSettings,
  onSendPrompt,
  onStopStream,
  onClearMessages,
  onPackageForWebUi,
  onIngestPastedReply,
  onApplyPatch,
  onClose,
}) => {
  const [input, setInput] = useState('');
  const [pasteBoxOpen, setPasteBoxOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [appliedKeys, setAppliedKeys] = useState<Record<string, boolean>>({});
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const activeProvider = useMemo(
    () => providers.find((p) => p.id === aiConfig?.provider) || providers[0],
    [providers, aiConfig]
  );

  const availableModels = useMemo(() => {
    const list = activeProvider?.models ? [...activeProvider.models] : [];
    const current = aiConfig?.model?.trim();
    if (current && !list.some((m) => m.id === current)) {
      list.unshift({ id: current, label: current });
    }
    if (list.length === 0 && activeProvider?.defaultModel) {
      list.push({ id: activeProvider.defaultModel, label: activeProvider.defaultModel });
    }
    return list;
  }, [activeProvider, aiConfig?.model]);

  const currentModel = aiConfig?.model || activeProvider?.defaultModel || '';
  const currentModelLabel =
    availableModels.find((m) => m.id === currentModel)?.label || currentModel;

  const isUiBridge = activeProvider?.kind === 'ui-subscription';
  const errorCount = diagnostics.filter((d) => d.severity === 'error').length;

  const quickActions = useMemo(() => {
    const scope = selection ? `lines ${selection.fromLine}–${selection.toLine}` : 'the manuscript';
    const actions = [
      {
        label: selection ? 'De-AI Selection' : 'De-AI Prose',
        prompt: `Rewrite ${scope} to sound naturally human and publication-grade. Remove all AI clichés, puffery, negative parallelisms, and repetitive transitions while preserving every LaTeX command, equation, and citation.`,
      },
      {
        label: 'Tighten 20%',
        prompt: `Tighten ${scope} by ~20% to save vertical space and eliminate wordiness without removing technical claims, equations, or citations.`,
      },
      {
        label: 'Reviewer #2',
        prompt: `Give a rigorous Reviewer #2 technical critique of ${scope}. Flag unsupported claims, notation collisions, missing baselines, or weak arguments with exact line numbers and concrete fixes.`,
      },
      {
        label: 'Check Math',
        prompt: `Audit the mathematical notation, quantifiers, and derivations in ${scope} for rigor, consistency, and clean LaTeX formatting.`,
      },
    ];
    if (errorCount > 0) {
      actions.unshift({
        label: `Fix ${errorCount} Error${errorCount === 1 ? '' : 's'}`,
        prompt: `Diagnose and fix the current LaTeX compilation error(s) with minimal surgical latex-patch edits.`,
      });
    }
    return actions;
  }, [selection, errorCount]);

  const handleSubmit = async (customPrompt?: string) => {
    const text = (customPrompt ?? input).trim();
    if (!text) return;
    if (!customPrompt) setInput('');

    if (isUiBridge) {
      await onPackageForWebUi(text, Boolean(activeProvider?.webUrl));
      setPasteBoxOpen(true);
    } else {
      onSendPrompt(text);
    }
  };

  const handlePasteFromClipboard = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip && clip.trim()) {
        onIngestPastedReply(clip);
        setPasteBoxOpen(false);
        setPasteText('');
      } else {
        setPasteBoxOpen(true);
      }
    } catch {
      setPasteBoxOpen(true);
    }
  };

  const pinnedSkills = skills.slice(0, 5);

  return (
    <aside className="agent-pane">
      <div className="agent-header">
        <div className="agent-header-title">
          <Sparkles size={15} className="agent-sparkle" />
          <span>AI Co-Author</span>
        </div>
        <div className="agent-header-actions">
          {messages.length > 0 && (
            <button className="icon-btn" onClick={onClearMessages} title="Clear Thread">
              <Trash2 size={13} />
            </button>
          )}
          <button className="icon-btn" onClick={onOpenAiSettings} title="Connect AI Subscription / Provider">
            <Settings2 size={14} />
          </button>
          <button className="icon-btn" onClick={onClose} title="Hide AI Panel">
            <ChevronRight size={15} />
          </button>
        </div>
      </div>

      {/* Connected Provider Pill */}
      <button className="provider-banner" onClick={onOpenAiSettings}>
        <div className="provider-banner-left">
          <span className={`provider-dot ${activeProvider?.available ? 'ready' : 'warn'}`} />
          <div className="provider-banner-text">
            <span className="provider-name">{activeProvider?.name || 'Connect AI Subscription'}</span>
            <span className="provider-sub">
              {isUiBridge
                ? 'Web UI Subscription Bridge · Zero API key'
                : `${currentModelLabel} · Live in-app`}
            </span>
          </div>
        </div>
        <span className="provider-switch-tag">Switch</span>
      </button>

      {/* Active Writing Skills Strip */}
      <div className="skills-strip">
        <div className="skills-strip-header">
          <span className="skills-label">
            <BookOpen size={12} /> Writing Skills ({enabledSkillIds.length} active)
          </span>
          <button className="text-link-btn" onClick={onOpenSkillsModal}>
            Manage all ({skills.length})
          </button>
        </div>
        <div className="skill-pills-row">
          {pinnedSkills.map((sk) => {
            const on = enabledSkillIds.includes(sk.id);
            return (
              <button
                key={sk.id}
                className={`skill-pill ${on ? 'on' : ''}`}
                onClick={() => onToggleSkill(sk.id)}
                title={sk.summary}
              >
                {on && <Check size={10} />}
                <span>{sk.name.replace(' / Humanize Academic Prose', '').replace(' & CS Rigor', '')}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Messages Thread */}
      <div className="agent-messages" ref={scrollRef}>
        {messages.length === 0 ? (
          <div className="agent-empty">
            <Wand2 size={22} className="agent-empty-icon" />
            <h4>Academic Co-Author Ready</h4>
            <p>
              {isUiBridge
                ? `Connected to ${activeProvider?.name}. Pick an action or type a request — Folio packages your active writing skills + LaTeX context for 1-click use with your existing subscription.`
                : `Highlight text or ask below. Active writing skills keep output rigorous and human, with interactive Red/Green diffs before touching your paper.`}
            </p>
            <div className="quick-actions-grid">
              {quickActions.map((qa) => (
                <button key={qa.label} className="quick-action-chip" onClick={() => handleSubmit(qa.prompt)}>
                  {qa.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            const patches =
              msg.role === 'assistant'
                ? extractLatexPatches(msg.content, selection?.text)
                : [];
            const cleanProse =
              patches.length > 0
                ? msg.content
                    .replace(/```latex-patch[\s\S]*?```/g, '')
                    .replace(/<<<<<<< SEARCH[\s\S]*?>>>>>>> REPLACE/g, '')
                    .trim()
                : msg.content;

            return (
              <div key={msg.id} className={`agent-msg ${msg.role}`}>
                <div className="agent-msg-meta">
                  <span>{msg.role === 'user' ? 'You' : msg.provider || 'Folio AI'}</span>
                  {msg.skills && msg.skills.length > 0 && (
                    <span className="msg-skill-badge">{msg.skills.length} skill{msg.skills.length === 1 ? '' : 's'}</span>
                  )}
                </div>

                {msg.sources && msg.sources.length > 0 && (
                  <div className="msg-sources">
                    {msg.sources.map((src, si) => (
                      <a
                        key={`${src.url}-${si}`}
                        className="source-chip"
                        href={src.url}
                        target="_blank"
                        rel="noreferrer"
                        title={`${src.title}${src.authors ? ` — ${src.authors}` : ''}`}
                      >
                        <Globe size={10} />
                        <span className="source-kind">{src.kind.toUpperCase()}</span>
                        <span className="source-title">{src.title}</span>
                      </a>
                    ))}
                  </div>
                )}

                {msg.error ? (
                  <div className="agent-msg-error">
                    <AlertCircle size={14} />
                    <span>{msg.error}</span>
                  </div>
                ) : !cleanProse && patches.length === 0 && isStreaming ? (
                  <div className="agent-msg-body" style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>
                    {msg.statusDetail
                      ? msg.statusDetail
                      : msg.phase === 'searching'
                        ? 'Searching web & arXiv / OpenAlex…'
                        : `Thinking with ${currentModelLabel}…`}
                  </div>
                ) : (
                  <>
                    {cleanProse && <div className="agent-msg-body">{cleanProse}</div>}
                    {patches.map((patch) => {
                      const key = `${msg.id}:${patch.id}`;
                      return (
                        <PatchDiffCard
                          key={key}
                          patch={patch}
                          applied={Boolean(appliedKeys[key])}
                          onApply={() => {
                            const ok = onApplyPatch(patch);
                            if (ok) {
                              setAppliedKeys((prev) => ({ ...prev, [key]: true }));
                            }
                          }}
                        />
                      );
                    })}
                  </>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Web UI Paste-Back Diff Bar (for ChatGPT Web / Claude.ai / Gemini Web / Antigravity) */}
      {isUiBridge && (
        <div className="bridge-paste-bar">
          {!pasteBoxOpen ? (
            <button className="btn-bridge-paste" onClick={handlePasteFromClipboard}>
              <ClipboardPaste size={13} />
              <span>Paste AI Reply → Review Live Diff</span>
            </button>
          ) : (
            <div className="bridge-paste-box">
              <textarea
                rows={3}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder="Paste the reply from ChatGPT / Claude / Gemini / Antigravity here to preview & apply diffs…"
              />
              <div className="bridge-paste-actions">
                <button className="btn-ghost-sm" onClick={() => setPasteBoxOpen(false)}>
                  Cancel
                </button>
                <button
                  className="btn-tiny-primary"
                  onClick={() => {
                    if (pasteText.trim()) {
                      onIngestPastedReply(pasteText);
                      setPasteText('');
                      setPasteBoxOpen(false);
                    }
                  }}
                >
                  Parse & Review Diff
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Composer */}
      <div className="agent-composer">
        <div className="composer-meta-row">
          <div className="context-chips">
            {activeFile && <span className="ctx-chip">{activeFile}</span>}
            {selection && (
              <span className="ctx-chip accent">
                Ln {selection.fromLine}–{selection.toLine}
              </span>
            )}
            {bibKeys.length > 0 && <span className="ctx-chip">{bibKeys.length} refs</span>}
            {errorCount > 0 && <span className="ctx-chip danger">{errorCount} err</span>}
          </div>

          <div className="composer-right-controls">
            <button
              type="button"
              className={`web-toggle-btn ${webSearchEnabled ? 'on' : ''}`}
              onClick={onToggleWebSearch}
              title={
                webSearchEnabled
                  ? 'Web & arXiv/OpenAlex Internet Access: ON (click to disable)'
                  : 'Web Access: OFF (click to allow live internet search & URL reading)'
              }
            >
              <Globe size={11} />
              <span>Web</span>
            </button>

            <select
              className="chat-model-select"
              aria-label="Select AI Model"
              title={`Model for ${activeProvider?.name || 'AI'}`}
              value={currentModel}
              onChange={(e) => {
                const val = e.target.value;
                if (val === '__custom__') {
                  const entered = window.prompt('Enter custom model name / ID:', currentModel);
                  if (entered && entered.trim()) {
                    onModelChange(entered.trim());
                  }
                } else {
                  onModelChange(val);
                }
              }}
            >
              {availableModels.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
              <option value="__custom__">Custom model…</option>
            </select>
          </div>
        </div>

        <div className="composer-input-wrap">
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              isUiBridge
                ? `Ask ${activeProvider?.name.split(' ')[0]} (uses active skills)…`
                : 'Ask Folio AI to refine, tighten, verify math, or fix LaTeX…'
            }
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSubmit();
              }
            }}
          />
          {isStreaming ? (
            <button className="composer-send-btn stop" onClick={onStopStream} title="Stop generating">
              <Square size={12} fill="currentColor" />
            </button>
          ) : isUiBridge ? (
            <button
              className="composer-send-btn"
              onClick={() => handleSubmit()}
              disabled={!input.trim()}
              title={activeProvider?.webUrl ? `Copy prompt & open ${activeProvider.name}` : 'Copy skill-packed prompt'}
            >
              {activeProvider?.webUrl ? <ExternalLink size={13} /> : <ClipboardCopy size={13} />}
            </button>
          ) : (
            <button
              className="composer-send-btn"
              onClick={() => handleSubmit()}
              disabled={!input.trim()}
              title="Send (Enter)"
            >
              <Send size={13} />
            </button>
          )}
        </div>
      </div>
    </aside>
  );
};
