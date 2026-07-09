import React from 'react';

function FolderNode({ node, depth, selectedId, onSelect, expanded, onToggle }) {
  const isExpanded = expanded.has(node.id);
  const isSelected = selectedId === node.id;
  const hasChildren = node.folders.length > 0;

  return (
    <div>
      <div
        className={`folder-row ${isSelected ? 'selected' : ''}`}
        style={{ paddingLeft: `${depth * 16 + 8}px` }}
        onClick={() => onSelect(node.id)}
      >
        {hasChildren ? (
          <span
            className="folder-caret"
            onClick={(e) => {
              e.stopPropagation();
              onToggle(node.id);
            }}
          >
            {isExpanded ? '▾' : '▸'}
          </span>
        ) : (
          <span className="folder-caret placeholder" />
        )}
        <span className="folder-icon">📁</span>
        <span className="folder-name">{node.name}</span>
        <span className="folder-count">{node.files.length}</span>
      </div>
      {hasChildren && isExpanded && (
        <div>
          {node.folders.map((child) => (
            <FolderNode
              key={child.id}
              node={child}
              depth={depth + 1}
              selectedId={selectedId}
              onSelect={onSelect}
              expanded={expanded}
              onToggle={onToggle}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function FolderTree({ root, selectedId, onSelect, expanded, onToggle }) {
  if (!root) return null;
  return (
    <div className="folder-tree">
      <FolderNode
        node={root}
        depth={0}
        selectedId={selectedId}
        onSelect={onSelect}
        expanded={expanded}
        onToggle={onToggle}
      />
    </div>
  );
}
