const express = require('express');
const { getDriveClient } = require('../lib/googleDrive');

const router = express.Router();

// Google 네이티브 문서(Docs/Sheets/Slides)는 alt=media로 받을 수 없으므로
// files.export로 변환해야 한다. 이번 요구사항은 xlsx/docx/pptx/pdf 원본 파일 위주이므로
// 혹시 네이티브 문서가 섞여 있을 경우를 대비해 매핑을 준비해둔다.
const EXPORT_MIME_MAP = {
  'application/vnd.google-apps.document':
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.google-apps.spreadsheet':
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.google-apps.presentation':
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};

// GET /api/download/:fileId
router.get('/download/:fileId', async (req, res) => {
  const { fileId } = req.params;

  try {
    const drive = await getDriveClient();

    const meta = await drive.files.get({
      fileId,
      fields: 'id,name,mimeType,size',
      supportsAllDrives: true,
    });

    const { name, mimeType } = meta.data;
    const isGoogleNative = Object.prototype.hasOwnProperty.call(EXPORT_MIME_MAP, mimeType);

    res.setHeader(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(name)}`,
    );

    if (isGoogleNative) {
      const exportMime = EXPORT_MIME_MAP[mimeType];
      res.setHeader('Content-Type', exportMime);
      const stream = await drive.files.export(
        { fileId, mimeType: exportMime },
        { responseType: 'stream' },
      );
      stream.data.on('error', (err) => handleStreamError(err, res)).pipe(res);
      return;
    }

    res.setHeader('Content-Type', mimeType || 'application/octet-stream');
    const stream = await drive.files.get(
      { fileId, alt: 'media', supportsAllDrives: true },
      { responseType: 'stream' },
    );
    stream.data.on('error', (err) => handleStreamError(err, res)).pipe(res);
  } catch (err) {
    console.error('[GET /api/download/:fileId]', err.message);
    const status = err.code === 404 ? 404 : err.code === 403 ? 403 : 500;
    if (!res.headersSent) {
      res.status(status).json({ error: '파일 다운로드에 실패했습니다.', detail: err.message });
    }
  }
});

function handleStreamError(err, res) {
  console.error('[download stream error]', err.message);
  if (!res.headersSent) {
    res.status(500).json({ error: '스트리밍 중 오류가 발생했습니다.' });
  } else {
    res.destroy();
  }
}

module.exports = router;
