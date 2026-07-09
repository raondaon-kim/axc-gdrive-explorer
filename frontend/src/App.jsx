import React, { useEffect, useMemo, useState } from 'react';
import { fetchTree } from './api/drive';
import FolderTree from './components/FolderTree';
import FileCard from './components/FileCard';
import Toolbar from './components/Toolbar';
import { findFolderById, getExtension, countAllFiles } from './utils/fileMeta';

function collectFilesRecursive(node) {
  let files = node.files.map((f) => ({ ...f, folderPath: node.name }));
  for (const child of node.folders) {
    files = files.concat(collectFilesRecursive(child));
  }
  return files;
}

export default function App() {
  const [tree, setTree] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [selectedId, setSelectedId] = useState(null);
  const [expanded, setExpanded] = useState(new Set());

  const [query, setQuery] = useState('');
  const [activeExt, setActiveExt] = useState('all');
  const [includeSubfolders, setIncludeSubfolders] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchTree()
      .then((data) => {
        if (cancelled) return;
        setTree(data);
        setSelectedId(data.id);
        setExpanded(new Set([data.id]));
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedNode = useMemo(() => {
    if (!tree || !selectedId) return null;
    return findFolderById(tree, selectedId);
  }, [tree, selectedId]);

  const visibleFiles = useMemo(() => {
    if (!selectedNode) return [];
    const baseFiles = includeSubfolders
      ? collectFilesRecursive(selectedNode)
      : selectedNode.files.map((f) => ({ ...f, folderPath: selectedNode.name }));

    return baseFiles.filter((f) => {
      const matchesQuery = query.trim() === '' || f.name.toLowerCase().includes(query.trim().toLowerCase());
      const matchesExt = activeExt === 'all' || getExtension(f.name) === activeExt;
      return matchesQuery && matchesExt;
    });
  }, [selectedNode, includeSubfolders, query, activeExt]);

  const handleToggle = (id) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  if (loading) {
    return <div className="center-message">드라이브를 불러오는 중입니다...</div>;
  }

  if (error) {
    return (
      <div className="center-message error">
        <p>드라이브를 불러오지 못했습니다.</p>
        <p className="error-detail">{error}</p>
        <p>서비스 계정 설정과 .env 값을 확인해주세요. (SETUP_SERVICE_ACCOUNT.md 참고)</p>
      </div>
    );
  }

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="sidebar-header">📂 팀 드라이브</div>
        <FolderTree
          root={tree}
          selectedId={selectedId}
          onSelect={setSelectedId}
          expanded={expanded}
          onToggle={handleToggle}
        />
      </aside>
      <main className="main-content">
        <div className="main-header">
          <h1>{selectedNode ? selectedNode.name : ''}</h1>
          <span className="file-total">
            전체 {selectedNode ? countAllFiles(selectedNode) : 0}개 파일 (하위 폴더 포함)
          </span>
        </div>
        <Toolbar
          query={query}
          onQueryChange={setQuery}
          activeExt={activeExt}
          onExtChange={setActiveExt}
          includeSubfolders={includeSubfolders}
          onIncludeSubfoldersChange={setIncludeSubfolders}
        />
        {visibleFiles.length === 0 ? (
          <div className="empty-state">이 폴더에 조건에 맞는 파일이 없습니다.</div>
        ) : (
          <div className="file-grid">
            {visibleFiles.map((file) => (
              <FileCard key={file.id} file={file} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
