const express = require('express');
const { buildFolderTree, buildFolderForest } = require('../lib/driveTree');

const router = express.Router();

// GET /api/tree
// GOOGLE_ROOT_FOLDER_ID(쉼표로 구분된 여러 개 가능)부터 시작해
// 전체 하위 구조를 재귀적으로 조회해 반환한다.
//
// - 폴더 ID가 1개면: 그 폴더를 그대로 최상위 루트로 반환 (기존 동작 유지)
// - 폴더 ID가 2개 이상이면: "공유 항목"이라는 가상 루트 아래 각 폴더를 모아서 반환
//   (My Drive 폴더를 서비스 계정에 개별 공유하는 방식이라 실제 공통 부모가 없기 때문)
router.get('/tree', async (req, res) => {
  const raw = process.env.GOOGLE_ROOT_FOLDER_ID;

  if (!raw) {
    return res.status(500).json({ error: 'GOOGLE_ROOT_FOLDER_ID가 설정되지 않았습니다.' });
  }

  const folderIds = raw
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);

  if (folderIds.length === 0) {
    return res.status(500).json({ error: 'GOOGLE_ROOT_FOLDER_ID 값이 비어있습니다.' });
  }

  try {
    const tree =
      folderIds.length === 1 ? await buildFolderTree(folderIds[0]) : await buildFolderForest(folderIds);
    res.json(tree);
  } catch (err) {
    console.error('[GET /api/tree]', err.message);
    const status = err.code === 404 ? 404 : err.code === 403 ? 403 : 500;
    res.status(status).json({ error: '폴더 트리 조회에 실패했습니다.', detail: err.message });
  }
});

module.exports = router;
