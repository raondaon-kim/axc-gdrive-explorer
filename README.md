# 팀 드라이브 탐색기 (gdrive-explorer)

서비스 계정에 공유된 Google Drive 폴더들의 하위 구조를 재귀적으로 탐색하고,
엑셀/워드/PPT/PDF 등의 파일을 카드 형태로 보여준 뒤 클릭 시 다운로드할 수 있는 내부용 도구입니다.

> **중요**: 이 프로젝트는 "공유 드라이브(Shared Drive)"가 아니라, 개인 **My Drive의 특정
> 폴더를 서비스 계정에 개별 공유**하는 방식을 사용합니다. 서비스 계정은 공유받은 그 폴더
> 자체만 볼 수 있고, 그 상위 폴더나 다른 폴더는 볼 수 없습니다 — 자세한 배경은
> [SETUP_SERVICE_ACCOUNT.md](./SETUP_SERVICE_ACCOUNT.md)를 참고하세요.

## 구성

```
gdrive/
├── SETUP_SERVICE_ACCOUNT.md   # 서비스 계정 발급 및 폴더 공유 가이드 (최초 1회 필수)
├── backend/                   # Express + googleapis
│   ├── .env / .env.example
│   ├── service-account.json   # 서비스 계정 키 (gitignore 됨, 직접 배치 필요)
│   └── src/
│       ├── server.js
│       ├── routes/
│       │   ├── tree.js        # GET /api/tree              - 폴더 트리 재귀 조회
│       │   └── download.js    # GET /api/download/:fileId  - 다운로드 프록시
│       ├── lib/
│       │   ├── googleDrive.js # 서비스 계정 인증
│       │   └── driveTree.js   # 재귀 트리 빌더 (다중 루트 지원, shortcut/form 처리)
│       └── scripts/
│           └── list-drives.js # (참고용) 공유 드라이브 목록 조회 스크립트
└── frontend/                  # React + Vite
    └── src/
        ├── App.jsx
        ├── components/ (FolderTree, FileCard, Toolbar)
        ├── api/drive.js
        └── utils/fileMeta.js
```

## 처음 설정하기

1. **서비스 계정 준비 및 폴더 공유** — [SETUP_SERVICE_ACCOUNT.md](./SETUP_SERVICE_ACCOUNT.md)를
   따라 GCP 서비스 계정을 만들고, JSON 키를 `backend/service-account.json`에 저장한 뒤,
   탐색하고 싶은 Google Drive 폴더를 서비스 계정 이메일에 공유합니다.

2. **의존성 설치**
   ```bash
   cd backend && npm install
   cd ../frontend && npm install
   ```

3. **공유된 폴더 ID 확인** (서비스 계정에 폴더를 공유한 뒤)
   ```bash
   cd backend
   node -e "
   require('dotenv').config();
   const { google } = require('googleapis');
   const path = require('path');
   (async () => {
     const auth = new google.auth.GoogleAuth({
       keyFile: path.resolve('./service-account.json'),
       scopes: ['https://www.googleapis.com/auth/drive.readonly'],
     });
     const drive = google.drive({ version: 'v3', auth: await auth.getClient() });
     const res = await drive.files.list({
       q: 'sharedWithMe = true and trashed = false',
       fields: 'files(id,name,mimeType)',
     });
     console.log(res.data.files);
   })();
   "
   ```
   출력된 폴더들의 `id` 값을 확인합니다.

4. **`.env` 구성** (`.env.example` 참고)
   ```bash
   cp .env.example .env
   ```
   ```
   GOOGLE_SERVICE_ACCOUNT_KEY_PATH=./service-account.json
   GOOGLE_ROOT_FOLDER_ID=<폴더ID1>,<폴더ID2>,...
   PORT=4100
   FRONTEND_ORIGIN=http://localhost:5100
   ```
   - 폴더가 1개면 그 폴더 자체가 최상위 루트가 됩니다.
   - 폴더가 2개 이상이면 "공유 항목"이라는 가상 루트 아래 각 폴더가 나란히 표시됩니다.

5. **실행**
   ```bash
   # 백엔드
   cd backend
   npm run dev        # http://localhost:4100

   # 프론트엔드 (새 터미널)
   cd frontend
   npm run dev         # http://localhost:5100
   ```

6. 브라우저에서 `http://localhost:5100` 접속 → 좌측 폴더 트리 클릭 → 우측 카드 그리드에서
   파일 클릭 시 자동 다운로드됩니다.

## 동작 방식 요약

- 백엔드는 서버 시작 시가 아니라 **`/api/tree` 요청이 올 때마다** Drive API로 실시간 조회합니다
  (캐시 없음 — 항상 최신 상태 보장, 폴더/파일이 매우 많으면 응답이 다소 걸릴 수 있음).
- `/api/tree`는 `GOOGLE_ROOT_FOLDER_ID`에 지정된 폴더(들)부터 시작해 하위 폴더를 재귀적으로
  전부 순회하여 트리 전체를 한 번에 JSON으로 반환합니다 (동시성 5로 제한하여 API 과다 호출 방지).
- **바로가기(shortcut)** 파일은 원본 파일 정보로 자동 치환되어 원본 그대로 다운로드됩니다.
- **Google Forms/Sites** 등 다운로드가 불가능한 형식은 카드에 🚫로 표시되고 클릭이 비활성화됩니다.
- 다운로드는 브라우저가 Google Drive에 직접 접근하지 않고, **백엔드가 서비스 계정 권한으로
  Drive에서 스트림을 받아 그대로 클라이언트로 흘려주는 프록시 방식**입니다.
  Google Docs/Sheets/Slides 네이티브 문서는 자동으로 docx/xlsx/pptx로 변환되어 내려갑니다.

## 새 폴더를 탐색 대상에 추가하려면

1. Google Drive 웹에서 대상 폴더를 열고 "공유" → 서비스 계정 이메일
   (`backend/service-account.json`의 `client_email` 값)을 뷰어 이상 권한으로 추가
2. 3번 단계의 스크립트로 새 폴더의 `id` 확인
3. `backend/.env`의 `GOOGLE_ROOT_FOLDER_ID`에 쉼표로 이어붙이기
4. 백엔드 재시작 (또는 `nodemon` 사용 중이면 자동 반영)

## 트러블슈팅

| 증상 | 원인 / 조치 |
|---|---|
| `/api/tree` 호출 시 403 | 서비스 계정에 해당 폴더가 공유되지 않음 |
| `/api/tree` 호출 시 404 | `GOOGLE_ROOT_FOLDER_ID` 값이 잘못됨 (오타, 삭제된 폴더 등) |
| 폴더가 비어 보임 | 서비스 계정이 그 폴더 자체는 공유받았지만, 하위 항목에 대한 권한이 상속되지 않은 경우 — 원본 소유자에게 재공유 요청 |
| 다운로드가 빈 파일로 떨어짐 | 네트워크 중간에 프록시/방화벽이 스트림을 끊는 경우 → 백엔드 로그 확인 |
| 응답이 느림 | 폴더/파일 수가 매우 많은 경우. 필요 시 캐싱 전략으로 전환 검토 |

## 배포 시 참고

내부용 도구이므로 사내망/VPN 내에서만 접근 가능하도록 배치하는 것을 권장합니다.
필요하다면 `backend/src/server.js`에 간단한 API 키 검증 미들웨어를 추가할 수 있습니다.
