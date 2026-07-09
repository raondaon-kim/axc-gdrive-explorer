# Google 서비스 계정(Service Account) 셋업 가이드

이 문서는 Google Drive 폴더에 접근하기 위한 서비스 계정을 만들고, 원하는 폴더를
서비스 계정에 공유하는 절차입니다. 이미 GCP 프로젝트/서비스 계정이 있다면 1~4단계는
건너뛰어도 됩니다.

## 방식 안내: My Drive 폴더 개별 공유

처음에는 "팀 공유 드라이브(Shared Drive)"를 가정하고 설계했지만, 실제로는
**개인 My Drive의 특정 폴더를 서비스 계정에 개별 공유**하는 방식으로 운영합니다.

이 방식의 핵심 제약을 알아두어야 합니다:

- 서비스 계정은 **공유받은 폴더 자체만** 볼 수 있습니다.
- 그 폴더의 **상위 폴더나 형제 폴더는 전혀 볼 수 없습니다** (Drive 권한 모델상 당연한 제약이며,
  우회 방법이 없습니다 — Google Workspace 도메인 관리자의 domain-wide delegation 설정이
  있다면 가능하지만 개인 Gmail 계정은 해당 없음).
- 따라서 **탐색하고 싶은 폴더를 하나하나 서비스 계정에 공유**해야 합니다. 여러 개를 공유하면
  이 도구는 그것들을 "공유 항목"이라는 가상 루트 아래 나란히 보여줍니다.

## 1. GCP 프로젝트 생성

1. https://console.cloud.google.com/ 접속
2. 상단 프로젝트 선택 드롭다운 → "새 프로젝트"
3. 프로젝트 이름 입력 (예: `gdrive-explorer`) → 만들기
4. 생성된 프로젝트를 선택 상태로 전환

## 2. Google Drive API 활성화

1. 좌측 메뉴 → "API 및 서비스" → "라이브러리"
2. "Google Drive API" 검색 → 클릭 → "사용" 버튼 클릭

## 3. 서비스 계정 생성

1. 좌측 메뉴 → "API 및 서비스" → "사용자 인증 정보"
2. 상단 "+ 사용자 인증 정보 만들기" → "서비스 계정" 선택
3. 서비스 계정 이름 입력 (예: `gdrive-explorer-bot`) → "만들고 계속하기"
4. 역할(Role)은 비워두고 "완료" (Drive 접근 권한은 폴더 공유로 별도 부여함)

## 4. 서비스 계정 JSON 키 발급

1. 방금 만든 서비스 계정 클릭 → "키(Keys)" 탭
2. "키 추가" → "새 키 만들기" → JSON 선택 → "만들기"
3. JSON 파일이 다운로드됨
4. **이 파일은 비밀키이므로 절대 git에 커밋하지 마세요.**
   프로젝트의 `backend/service-account.json` 경로에 복사해서 사용합니다
   (이 경로는 `.gitignore`에 이미 등록되어 있음).

## 5. 서비스 계정 이메일 확인

JSON 키 파일을 열어보면 `client_email` 필드가 있습니다. 형식:

```
gdrive-explorer-bot@<프로젝트ID>.iam.gserviceaccount.com
```

터미널에서 바로 확인할 수도 있습니다 (backend 디렉토리에서):

```bash
node -e "console.log(require('./service-account.json').client_email)"
```

이 이메일을 다음 단계에서 사용합니다.

## 6. 탐색하고 싶은 폴더를 서비스 계정에 공유 ⚠️ 중요

1. Google Drive 웹(https://drive.google.com)에서 탐색 대상 폴더를 엽니다
   (내 드라이브의 어떤 폴더든 가능 — 폴더 전체를 조회 대상으로 하려면 그 폴더 자체를 공유)
2. 폴더 우클릭 → "공유" (또는 폴더를 선택한 상태에서 상단 사람 아이콘 클릭)
3. "사용자, 그룹, 스페이스, 캘린더 일정 추가"에 5단계에서 확인한 서비스 계정 이메일 입력
4. 권한은 **"뷰어"** 이상으로 설정 (다운로드만 필요하면 뷰어로 충분, 편집자余도 무방)
5. 알림 이메일은 꺼도 무방 → "공유" 또는 "완료"
6. **탐색하고 싶은 폴더가 여러 개**라면 각각 이 과정을 반복합니다. 하위 폴더는 상위
   폴더 권한을 그대로 상속하므로, 최상위 폴더 하나만 공유하면 그 아래 하위 폴더/파일은
   전부 자동으로 접근 가능합니다.

> 주의: "공유 드라이브"의 "멤버 관리"와는 다른 화면입니다. My Drive의 일반 폴더는
> "공유" 버튼으로 개별 사용자(또는 서비스 계정)를 초대하는 방식을 사용합니다.

## 7. 공유된 폴더의 ID 확인 (스크립트 사용, 권장)

폴더를 공유한 뒤, 서비스 계정이 실제로 접근 가능한 폴더 목록과 각 폴더의 ID를
스크립트로 확인합니다.

1. 4~6단계(JSON 키 배치, 폴더 공유)를 먼저 완료
2. `backend/.env`에 최소 `GOOGLE_SERVICE_ACCOUNT_KEY_PATH`만 채워둔 상태에서:
   ```bash
   cd backend
   npm install
   node src/scripts/list-drives.js
   ```
   > 이 스크립트 이름은 `list-drives`이지만 실제로는 서비스 계정에 **공유된 폴더 목록**을
   > 확인하는 용도로도 함께 사용합니다. 공유 드라이브가 없으면 "접근 가능한 공유
   > 드라이브가 없습니다"라고 나오는데, 이는 정상입니다 (My Drive 폴더 공유 방식이므로).

   대신 아래 한 줄 명령으로 공유된 폴더 목록을 바로 확인할 수 있습니다:
   ```bash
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
3. 출력 예시:
   ```
   [
     { id: '<folder-id-1>', name: 'team-docs', mimeType: 'application/vnd.google-apps.folder' },
     { id: '<folder-id-2>', name: 'project-x', mimeType: 'application/vnd.google-apps.folder' }
   ]
   ```
4. 목록이 비어있게 나오면 → 아직 폴더가 공유되지 않았거나, 공유가 서비스 계정이 아닌
   다른 이메일로 잘못 들어간 경우입니다. 6단계로 돌아가 다시 확인하세요.

## 8. .env 파일 구성

`backend/.env` 파일을 다음과 같이 구성합니다 (`.env.example` 참고):

```
GOOGLE_SERVICE_ACCOUNT_KEY_PATH=./service-account.json
GOOGLE_ROOT_FOLDER_ID=<7단계에서 확인한 폴더ID들을 쉼표로 나열>
PORT=4100
FRONTEND_ORIGIN=http://localhost:5100
```

예시 (폴더 2개인 경우):
```
GOOGLE_ROOT_FOLDER_ID=<folder-id-1>,<folder-id-2>
```

## 체크리스트

- [ ] GCP 프로젝트 생성
- [ ] Google Drive API 활성화
- [ ] 서비스 계정 생성 및 JSON 키 발급
- [ ] JSON 키를 `backend/service-account.json`에 배치
- [ ] 탐색하고 싶은 폴더를 서비스 계정 이메일에 공유 (뷰어 이상)
- [ ] 7단계 스크립트로 공유된 폴더 ID 확인
- [ ] `GOOGLE_ROOT_FOLDER_ID`를 `.env`에 기록 (여러 개면 쉼표로 구분)
- [ ] `npm run dev` (backend) 실행 후 `/api/tree` 호출로 접근 확인
