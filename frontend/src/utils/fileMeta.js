const EXT_ICON = {
  xlsx: '📊',
  xls: '📊',
  docx: '📄',
  doc: '📄',
  pptx: '📽️',
  ppt: '📽️',
  pdf: '📕',
};

const EXT_COLOR = {
  xlsx: '#16a34a',
  xls: '#16a34a',
  docx: '#2563eb',
  doc: '#2563eb',
  pptx: '#ea580c',
  ppt: '#ea580c',
  pdf: '#dc2626',
};

export function getExtension(name) {
  const idx = name.lastIndexOf('.');
  if (idx === -1) return '';
  return name.slice(idx + 1).toLowerCase();
}

export function getFileIcon(name) {
  const ext = getExtension(name);
  return EXT_ICON[ext] || '📁';
}

export function getFileColor(name) {
  const ext = getExtension(name);
  return EXT_COLOR[ext] || '#6b7280';
}

export function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '-';
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = bytes;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value.toFixed(unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
}

export function formatDate(iso) {
  if (!iso) return '-';
  const d = new Date(iso);
  return d.toLocaleDateString('ko-KR', { year: 'numeric', month: '2-digit', day: '2-digit' });
}

/**
 * 트리 구조를 순회하며 폴더 목록(경로 포함)을 평탄화한다.
 * [{ id, name, path, fileCount }]
 */
export function flattenFolders(node, path = []) {
  const currentPath = [...path, node.name];
  const result = [{ id: node.id, name: node.name, path: currentPath, fileCount: node.files.length }];
  for (const child of node.folders) {
    result.push(...flattenFolders(child, currentPath));
  }
  return result;
}

export function findFolderById(node, id) {
  if (node.id === id) return node;
  for (const child of node.folders) {
    const found = findFolderById(child, id);
    if (found) return found;
  }
  return null;
}

export function countAllFiles(node) {
  let count = node.files.length;
  for (const child of node.folders) {
    count += countAllFiles(child);
  }
  return count;
}
