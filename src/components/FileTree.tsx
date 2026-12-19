import React, { useMemo, useRef, useState } from 'react';
import {
  FileCode2,
  FileText,
  Folder,
  FolderOpen,
  Image as ImageIcon,
  FilePlus,
  FolderPlus,
  Upload,
  Archive,
  Trash2,
  Star,
  Pencil,
  ChevronRight,
  ChevronDown,
  ListTree,
  Files,
} from 'lucide-react';
import { FileNode } from '../types';

interface FileTreeProps {
  files: FileNode[];
  activeFile: string | null;
  mainFile: string | null;
  editorContent: string;
  onSelectFile: (path: string) => void;
  onSetMainFile: (path: string) => void;
  onCreateEntry: (path: string, type: 'file' | 'directory') => Promise<void>;
  onRenameEntry: (oldPath: string, newPath: string) => Promise<void>;
  onDeleteEntry: (path: string) => Promise<void>;
  onUploadFiles: (files: FileList, folder?: string) => Promise<void>;
  onOpenImportArchive: () => void;
  onJumpToLine: (line: number) => void;
}

interface OutlineItem {
  level: number;
  title: string;
  line: number;
}

function getFileIcon(name: string) {
  const lower = name.toLowerCase();
  if (lower.endsWith('.tex') || lower.endsWith('.ltx')) return <FileCode2 size={15} className="file-icon tex" />;
  if (lower.endsWith('.bib') || lower.endsWith('.sty') || lower.endsWith('.cls'))
    return <FileText size={15} className="file-icon bib" />;
  if (/\.(png|jpe?g|gif|svg|webp|pdf)$/.test(lower)) return <ImageIcon size={15} className="file-icon img" />;
  return <FileText size={15} className="file-icon" />;
}

export const FileTree: React.FC<FileTreeProps> = ({
  files,
  activeFile,
  mainFile,
  editorContent,
  onSelectFile,
  onSetMainFile,
  onCreateEntry,
  onRenameEntry,
  onDeleteEntry,
  onUploadFiles,
  onOpenImportArchive,
  onJumpToLine,
}) => {
  const [tab, setTab] = useState<'files' | 'outline'>('files');
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [creating, setCreating] = useState<{ type: 'file' | 'directory'; parent: string } | null>(null);
  const [newName, setNewName] = useState('');
  const [renamingPath, setRenamingPath] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);

  const outline = useMemo<OutlineItem[]>(() => {
    if (!editorContent) return [];
    const lines = editorContent.split(/\r?\n/);
    const items: OutlineItem[] = [];
    const re = /\\(part|chapter|section|subsection|subsubsection)\*?\{([^}]*)\}/;
    const levelMap: Record<string, number> = {
      part: 0,
      chapter: 0,
      section: 1,
      subsection: 2,
      subsubsection: 3,
    };
    lines.forEach((l, idx) => {
      if (l.trimStart().startsWith('%')) return;
      const m = l.match(re);
      if (m) {
        items.push({
          level: levelMap[m[1]] ?? 1,
          title: m[2].trim() || '(untitled)',
          line: idx + 1,
        });
      }
    });
    return items;
  }, [editorContent]);

  const toggleDir = (p: string) => {
    setExpanded((prev) => ({ ...prev, [p]: prev[p] === false ? true : !prev[p] }));
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!creating) return;
    const trimmed = newName.trim().replace(/^\/+|\/+$/g, '');
    if (!trimmed) {
      setCreating(null);
      return;
    }
    const target = creating.parent ? `${creating.parent}/${trimmed}` : trimmed;
    await onCreateEntry(target, creating.type);
    setCreating(null);
    setNewName('');
  };

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renamingPath) return;
    const trimmed = renameValue.trim();
    if (!trimmed) {
      setRenamingPath(null);
      return;
    }
    const parent = renamingPath.includes('/') ? renamingPath.slice(0, renamingPath.lastIndexOf('/')) : '';
    const nextPath = parent ? `${parent}/${trimmed}` : trimmed;
    if (nextPath !== renamingPath) {
      await onRenameEntry(renamingPath, nextPath);
    }
    setRenamingPath(null);
  };

  const renderNodes = (nodes: FileNode[], depth = 0) => {
    return nodes.map((node) => {
      const isDir = node.type === 'directory';
      const isOpen = expanded[node.path] !== false;
      const isActive = node.path === activeFile;
      const isMain = node.path === mainFile;
      const isRenaming = renamingPath === node.path;

      return (
        <div key={node.path}>
          <div
            className={`tree-row ${isActive ? 'active' : ''}`}
            style={{ paddingLeft: 10 + depth * 14 }}
            onClick={() => (isDir ? toggleDir(node.path) : onSelectFile(node.path))}
          >
            {isDir ? (
              <span className="tree-chevron">
                {isOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
              </span>
            ) : (
              <span className="tree-chevron-spacer" />
            )}

            {isDir ? (
              isOpen ? (
                <FolderOpen size={15} className="file-icon folder" />
              ) : (
                <Folder size={15} className="file-icon folder" />
              )
            ) : (
              getFileIcon(node.name)
            )}

            {isRenaming ? (
              <form className="inline-rename-form" onSubmit={handleRenameSubmit} onClick={(e) => e.stopPropagation()}>
                <input
                  autoFocus
                  value={renameValue}
                  onChange={(e) => setRenameValue(e.target.value)}
                  onBlur={() => setRenamingPath(null)}
                  onKeyDown={(e) => e.key === 'Escape' && setRenamingPath(null)}
                />
              </form>
            ) : (
              <span className="tree-name" title={node.path}>
                {node.name}
              </span>
            )}

            {isMain && (
              <span className="main-badge" title="Main document compiled to PDF">
                MAIN
              </span>
            )}

            {!isRenaming && (
              <div className="tree-actions" onClick={(e) => e.stopPropagation()}>
                {!isDir && node.name.toLowerCase().endsWith('.tex') && !isMain && (
                  <button
                    className="mini-action-btn"
                    title="Set as Main .tex file"
                    onClick={() => onSetMainFile(node.path)}
                  >
                    <Star size={12} />
                  </button>
                )}
                <button
                  className="mini-action-btn"
                  title="Rename"
                  onClick={() => {
                    setRenamingPath(node.path);
                    setRenameValue(node.name);
                  }}
                >
                  <Pencil size={12} />
                </button>
                <button
                  className="mini-action-btn danger"
                  title="Delete"
                  onClick={() => {
                    if (window.confirm(`Delete "${node.path}"?`)) {
                      onDeleteEntry(node.path);
                    }
                  }}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            )}
          </div>

          {isDir && isOpen && node.children && renderNodes(node.children, depth + 1)}
        </div>
      );
    });
  };

  return (
    <div
      className={`sidebar-pane ${dragOver ? 'drag-over' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        if (e.dataTransfer.files?.length) {
          onUploadFiles(e.dataTransfer.files);
        }
      }}
    >
      <div className="sidebar-tabs">
        <button className={`sidebar-tab ${tab === 'files' ? 'active' : ''}`} onClick={() => setTab('files')}>
          <Files size={13} /> Files
        </button>
        <button className={`sidebar-tab ${tab === 'outline' ? 'active' : ''}`} onClick={() => setTab('outline')}>
          <ListTree size={13} /> Outline
        </button>
      </div>

      {tab === 'files' ? (
        <>
          <div className="sidebar-toolbar">
            <button
              className="icon-btn"
              title="New File"
              onClick={() => {
                setCreating({ type: 'file', parent: '' });
                setNewName('');
              }}
            >
              <FilePlus size={15} />
            </button>
            <button
              className="icon-btn"
              title="New Folder"
              onClick={() => {
                setCreating({ type: 'directory', parent: '' });
                setNewName('');
              }}
            >
              <FolderPlus size={15} />
            </button>
            <button
              className="icon-btn"
              title="Upload Files / Images (or Drop .zip/.tar.gz)"
              onClick={() => uploadInputRef.current?.click()}
            >
              <Upload size={15} />
            </button>
            <button
              className="icon-btn"
              title="Import Project Archive (.zip, .tar, .tar.gz, .tgz)"
              onClick={onOpenImportArchive}
            >
              <Archive size={15} />
            </button>
            <input
              ref={uploadInputRef}
              type="file"
              multiple
              style={{ display: 'none' }}
              onChange={(e) => {
                if (e.target.files?.length) {
                  onUploadFiles(e.target.files);
                  e.target.value = '';
                }
              }}
            />
          </div>

          {creating && (
            <form className="new-entry-form" onSubmit={handleCreateSubmit}>
              <input
                autoFocus
                placeholder={creating.type === 'file' ? 'e.g. sections/intro.tex' : 'e.g. figures'}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => e.key === 'Escape' && setCreating(null)}
              />
              <button type="submit" className="btn-tiny-primary">
                Add
              </button>
            </form>
          )}

          <div className="tree-scroll">
            {renderNodes(files)}
            {files.length === 0 && <div className="tree-empty">Folder is empty</div>}
          </div>

          <div className="sidebar-drop-hint">Drop .tex, .bib, images, or .zip / .tar.gz</div>
        </>
      ) : (
        <div className="tree-scroll outline-list">
          {outline.length === 0 ? (
            <div className="tree-empty">No \section headings in current file.</div>
          ) : (
            outline.map((item, idx) => (
              <button
                key={`${item.line}-${idx}`}
                className="outline-row"
                style={{ paddingLeft: 10 + item.level * 12 }}
                onClick={() => onJumpToLine(item.line)}
              >
                <span className="outline-title">{item.title}</span>
                <span className="outline-line">:{item.line}</span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
};
