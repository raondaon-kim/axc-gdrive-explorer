const { getDriveClient } = require('./googleDrive');

const FOLDER_MIME = 'application/vnd.google-apps.folder';
const SHORTCUT_MIME = 'application/vnd.google-apps.shortcut';

// Drive에서 실제로 내려받을 수 있는(원본 바이트 또는 export 변환 가능) MIME 타입.
// Forms, Sites, My Maps 등은 export/alt=media를 지원하지 않아 다운로드가 불가능하다.
const DOWNLOADABLE_EXPORTABLE_MIMES = new Set([
  'application/vnd.google-apps.document',
  'application/vnd.google-apps.spreadsheet',
  'application/vnd.google-apps.presentation',
]);

const FILE_FIELDS =
  'files(id,name,mimeType,modifiedTime,size,iconLink,thumbnailLink,webViewLink,parents,shortcutDetails),nextPageToken';

// 재귀 탐색 시 무한 루프/과도한 깊이를 막기 위한 안전장치
const MAX_DEPTH = 15;

/**
 * 특정 폴더의 직계 자식(파일+폴더) 전체를 페이지네이션 처리하며 가져온다.
 *
 * 이 프로젝트는 "공유 드라이브(Shared Drive)"가 아니라 서비스 계정에
 * My Drive 폴더가 개별 공유된 형태(sharedWithMe)를 사용한다.
 * 그래서 corpora/driveId 파라미터는 지정하지 않는다 — 지정하면 오히려
 * 해당 driveId 범위 밖의 일반 공유 폴더가 조회되지 않을 수 있다.
 * supportsAllDrives/includeItemsFromAllDrives는 혹시 하위에 공유 드라이브가
 * 섞여 있는 예외 상황에도 대비하기 위해 유지한다.
 */
async function listChildren(drive, folderId) {
  const items = [];
  let pageToken;

  do {
    const res = await drive.files.list({
      q: `'${folderId}' in parents and trashed = false`,
      fields: FILE_FIELDS,
      pageSize: 1000,
      pageToken,
      supportsAllDrives: true,
      includeItemsFromAllDrives: true,
      orderBy: 'folder,name_natural',
    });
    items.push(...(res.data.files || []));
    pageToken = res.data.nextPageToken;
  } while (pageToken);

  return items;
}

/**
 * rootFolderId부터 시작해 전체 하위 폴더 구조를 재귀적으로 조회하여
 * 트리 형태(JSON)로 반환한다.
 *
 * 반환 형태:
 * {
 *   id, name, mimeType: 'folder',
 *   folders: [...동일 구조 재귀...],
 *   files: [{ id, name, mimeType, modifiedTime, size, iconLink, thumbnailLink, webViewLink }]
 * }
 */
async function buildFolderTree(rootFolderId, depth = 0) {
  const drive = await getDriveClient();
  return buildNode(drive, rootFolderId, depth);
}

/**
 * 서비스 계정에 개별로 공유된 여러 개의 최상위 폴더를 각각 재귀 조회한 뒤,
 * "공유 항목" 이라는 가상의 루트 노드 아래에 모아서 하나의 트리로 합쳐 반환한다.
 * (My Drive 폴더를 개별 공유하는 방식이라 실제 공통 부모 폴더가 없기 때문)
 */
async function buildFolderForest(rootFolderIds) {
  const drive = await getDriveClient();
  const folders = await mapWithConcurrency(rootFolderIds, 5, (folderId) =>
    buildNode(drive, folderId, 0),
  );

  return {
    id: 'root',
    name: '공유 항목',
    mimeType: 'folder',
    folders,
    files: [],
  };
}

async function buildNode(drive, folderId, depth) {
  const meta = await drive.files.get({
    fileId: folderId,
    fields: 'id,name,mimeType',
    supportsAllDrives: true,
  });

  const node = {
    id: meta.data.id,
    name: meta.data.name,
    mimeType: 'folder',
    folders: [],
    files: [],
  };

  if (depth >= MAX_DEPTH) {
    node.truncated = true;
    return node;
  }

  const children = await listChildren(drive, folderId);
  const subFolders = children.filter((c) => c.mimeType === FOLDER_MIME);
  const subFiles = children.filter((c) => c.mimeType !== FOLDER_MIME);

  node.files = subFiles.map(toFileEntry);

  // 하위 폴더는 동시에(재귀) 조회 — 너무 많은 동시 요청을 막기 위해 간단한 동시성 제한 적용
  node.folders = await mapWithConcurrency(subFolders, 5, (folder) =>
    buildNode(drive, folder.id, depth + 1),
  );

  return node;
}

/**
 * Drive API 응답 파일 항목을 프론트에서 쓰기 편한 형태로 정규화한다.
 * - shortcut(바로가기)이면 실제 원본 파일의 mimeType으로 표시하고, 다운로드는
 *   원본 파일 ID(shortcutDetails.targetId)를 사용하도록 downloadId를 분리한다.
 * - Forms/Sites 등 export/alt=media를 지원하지 않는 타입은 downloadable=false로 표시한다.
 */
function toFileEntry(f) {
  const isShortcut = f.mimeType === SHORTCUT_MIME;
  const effectiveMimeType = isShortcut ? f.shortcutDetails?.targetMimeType || f.mimeType : f.mimeType;
  const downloadId = isShortcut ? f.shortcutDetails?.targetId || f.id : f.id;

  const isGoogleNative = effectiveMimeType?.startsWith('application/vnd.google-apps.');
  const downloadable = !isGoogleNative || DOWNLOADABLE_EXPORTABLE_MIMES.has(effectiveMimeType);

  return {
    id: f.id,
    downloadId,
    name: f.name,
    mimeType: effectiveMimeType,
    isShortcut,
    downloadable,
    modifiedTime: f.modifiedTime,
    size: f.size ? Number(f.size) : null,
    iconLink: f.iconLink,
    thumbnailLink: f.thumbnailLink,
    webViewLink: f.webViewLink,
  };
}

async function mapWithConcurrency(items, limit, fn) {
  const results = new Array(items.length);
  let index = 0;

  async function worker() {
    while (index < items.length) {
      const current = index++;
      results[current] = await fn(items[current]);
    }
  }

  const workers = Array.from({ length: Math.min(limit, items.length) }, () => worker());
  await Promise.all(workers);
  return results;
}

module.exports = { buildFolderTree, buildFolderForest, FOLDER_MIME };
