/**
 * 서비스 계정이 접근 가능한 공유 드라이브(Shared Drive) 목록을 출력한다.
 *
 * 사용법 (backend 디렉토리에서):
 *   node src/scripts/list-drives.js
 *
 * 사전 조건:
 *   - backend/.env 에 GOOGLE_SERVICE_ACCOUNT_KEY_PATH 가 설정되어 있어야 함
 *   - backend/service-account.json 이 실제로 존재해야 함
 *   - 서비스 계정이 최소 1개 이상의 공유 드라이브에 멤버로 초대되어 있어야 함
 *     (초대되지 않으면 목록이 비어있게 나옴 — SETUP_SERVICE_ACCOUNT.md 6단계 확인)
 */
require('dotenv').config();
const { getDriveClient } = require('../lib/googleDrive');

async function main() {
  const drive = await getDriveClient();

  const res = await drive.drives.list({
    pageSize: 100,
    fields: 'drives(id,name)',
  });

  const drives = res.data.drives || [];

  if (drives.length === 0) {
    console.log('접근 가능한 공유 드라이브가 없습니다.');
    console.log('→ 서비스 계정 이메일이 공유 드라이브 멤버로 초대되었는지 확인하세요.');
    return;
  }

  console.log(`접근 가능한 공유 드라이브 ${drives.length}개:\n`);
  for (const d of drives) {
    console.log(`- ${d.name}`);
    console.log(`  driveId      = ${d.id}`);
    console.log(`  (root folder = ${d.id}  ← 공유 드라이브 전체를 루트로 쓸 경우 이 값 그대로 사용)`);
    console.log('');
  }

  console.log('.env 설정 예시:');
  console.log(`GOOGLE_SHARED_DRIVE_ID=${drives[0].id}`);
  console.log(`GOOGLE_ROOT_FOLDER_ID=${drives[0].id}`);
}

main().catch((err) => {
  console.error('조회 실패:', err.message);
  if (err.message && err.message.includes('ENOENT')) {
    console.error('→ service-account.json 파일 경로를 확인하세요.');
  }
  process.exit(1);
});
