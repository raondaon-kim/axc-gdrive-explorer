import React from 'react';
import { getFileIcon, getFileColor, formatBytes, formatDate } from '../utils/fileMeta';
import { downloadUrl } from '../api/drive';

export default function FileCard({ file }) {
  const handleClick = () => {
    if (!file.downloadable) return;
    window.location.href = downloadUrl(file.downloadId || file.id);
  };

  return (
    <div
      className={`file-card ${!file.downloadable ? 'file-card-disabled' : ''}`}
      onClick={handleClick}
      title={file.downloadable ? `${file.name} 다운로드` : `${file.name} (다운로드 지원 안 됨)`}
    >
      {file.thumbnailLink ? (
        <div className="file-thumb">
          <img src={file.thumbnailLink} alt={file.name} loading="lazy" />
        </div>
      ) : (
        <div className="file-thumb file-thumb-icon" style={{ color: getFileColor(file.name) }}>
          {getFileIcon(file.name)}
        </div>
      )}
      <div className="file-info">
        <div className="file-name" title={file.name}>
          {file.isShortcut ? '🔗 ' : ''}
          {file.name}
        </div>
        <div className="file-sub">
          <span>{formatDate(file.modifiedTime)}</span>
          <span>·</span>
          <span>{formatBytes(file.size)}</span>
        </div>
      </div>
      {file.downloadable ? (
        <div className="file-download-hint">⬇</div>
      ) : (
        <div className="file-download-hint file-download-disabled" title="다운로드를 지원하지 않는 형식입니다">
          🚫
        </div>
      )}
    </div>
  );
}
