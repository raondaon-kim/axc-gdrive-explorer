export async function fetchTree() {
  const res = await fetch('/api/tree');
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `트리 조회 실패 (status ${res.status})`);
  }
  return res.json();
}

export function downloadUrl(fileId) {
  return `/api/download/${fileId}`;
}
