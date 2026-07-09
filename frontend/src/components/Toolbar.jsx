import React from 'react';

const EXT_OPTIONS = [
  { key: 'all', label: '전체' },
  { key: 'xlsx', label: 'Excel' },
  { key: 'docx', label: 'Word' },
  { key: 'pptx', label: 'PPT' },
  { key: 'pdf', label: 'PDF' },
];

export default function Toolbar({ query, onQueryChange, activeExt, onExtChange, allFolders, includeSubfolders, onIncludeSubfoldersChange }) {
  return (
    <div className="toolbar">
      <input
        className="search-input"
        type="text"
        placeholder="파일명 검색..."
        value={query}
        onChange={(e) => onQueryChange(e.target.value)}
      />
      <div className="ext-filters">
        {EXT_OPTIONS.map((opt) => (
          <button
            key={opt.key}
            className={`ext-chip ${activeExt === opt.key ? 'active' : ''}`}
            onClick={() => onExtChange(opt.key)}
          >
            {opt.label}
          </button>
        ))}
      </div>
      <label className="subfolder-toggle">
        <input
          type="checkbox"
          checked={includeSubfolders}
          onChange={(e) => onIncludeSubfoldersChange(e.target.checked)}
        />
        하위 폴더 포함
      </label>
    </div>
  );
}
