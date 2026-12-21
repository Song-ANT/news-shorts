# 신문쇼츠 (News Shorts) — 미니PC 서버 배포 및 운영 가이드 (AGY 전달용)

## 0. 미니PC AGY 확인 질문 답변 (필수/선택 설정값)

미니PC AGY가 요청한 4가지 항목에 대한 확정 답변입니다. 아래 값대로 바로 진행해 주세요.

1. **GitHub 리포지토리 URL (필수)**
   * **URL**: `https://github.com/Song-ANT/news-shorts.git` (브랜치: `master`, 계정: `Song-ANT`, **Private 레포**)
   * **인증 방식**: 미니PC에 `gh` CLI 또는 `Song-ANT` Git/SSH 인증이 이미 되어 있다면 `gh repo clone Song-ANT/news-shorts`로 바로 클론해 주세요. (미인증 상태라면 클론 전 사용자에게 PAT 또는 `gh auth login` 1회 요청)
2. **개인 PIN 잠금 (`APP_ACCESS_PIN`)**
   * **설정**: `미적용` *(※ 적용을 원하면 이 줄을 `적용 (PIN: 0000)` 형태로 원하는 4~6자리 숫자로 바꿔서 보내세요)*
3. **API 키 입력 여부 (선택)**
   * **현재 설정**: **비워두고 0토큰 무료 원문 요약 모드로 먼저 배포**
   * `GEMINI_API_KEY=` *(추후 필요 시 `.env.local`에 직접 추가)*
   * `NAVER_CLIENT_ID=` *(미입력 — 무료 Bing/Google News RSS로 자동 동작)*
   * `NAVER_CLIENT_SECRET=` *(미입력)*
4. **외부 접속 연결 방식**
   * **제안대로 진행 승인**: `kr-gatekeeper(한국 IP 허용) + 6863 포트 + UFW/UPnP 포트포워딩`
   * 최종 접속 주소: `http://songant.duckdns.org:6863` (안드로이드 APK 런처 기본값과 동일)
   * 기존 `songant.duckdns.org:6862` 서비스는 절대 건드리지 말고 유지

---

이 문서는 **집에 있는 미니PC(`songant.duckdns.org`)**에서 `신문쇼츠(News Shorts)`를 24시간 운영하여, **밖(버스 등)에서 스마트폰으로 접속해도 집 PC와 스크랩·설정이 100% 실시간 동기화**되도록 미니PC 측 Antigravity(AGY)가 그대로 실행할 수 있게 정리한 작업 지시서입니다.

---

## 1. 아키텍처 개요

* **배포 방식**: GitHub 리포지토리로 코드 동기화 (`git clone` / `git pull`)
* **호스팅 서버**: 홈 미니PC (`songant.duckdns.org`)
  * ⚠️ **주의**: `6862` 포트는 이미 다른 미니서버 저장소 서비스가 사용 중이므로 건드리지 말고, **별도 포트(예: `6863`)** 또는 기존 리버스 프록시(Caddy/Nginx)의 별도 경로/서브도메인으로 연결할 것.
* **데이터 동기화**:
  * 별도 외부 DB 없이 미니PC 로컬 디스크의 `data/store.json`(스크랩 폴더, 관심 기업/카테고리, 읽은 기록)과 `data/ai-cache.json`(AI 요약 캐시)에 자동 저장됨.
  * 스마트폰과 PC가 모두 이 미니PC 주소로 접속하므로 **스크랩 및 읽은 내역이 자동으로 완전 동기화**됨.
* **토큰 절약 하이브리드 모드 (이미 구현됨)**:
  * 쇼츠 피드를 넘길 때는 기본적으로 **AI 토큰 0원(무료 원문 추출 요약)**으로 동작.
  * 사용자가 중요한 기사에서 **`✨ AI 심층 요약`** 버튼을 눌렀을 때만 `/api/news/ai-summarize`가 호출되며, 한 번 요약된 URL은 `data/ai-cache.json`에 영구 캐싱되어 재호출 시 0토큰으로 응답.

---

## 2. 이미 레포에 구현 완료된 항목 (재구현 불필요)

* Next.js App Router 모바일 퍼스트 PWA (`public/manifest.json`, `public/icon.svg`)
* 실제 뉴스 수집 + HTTP 200 출처 실접속 검증 (`/api/news/candidates`, `/api/news/verify`)
* 온디맨드 AI 심층 요약 + 파일/메모리 캐싱 (`/api/news/ai-summarize`, `src/lib/cache.ts`)
* 서버 영속 저장소 (`/api/scraps`, `/api/preferences`, `data/store.json`)
* 헬스체크 API (`/api/health`)

---

## 3. 미니PC AGY 수행 작업 목록 (Step-by-Step)

### Step 1. 프로젝트 클론 및 환경변수 설정
1. 미니PC의 적절한 서비스 디렉터리(예: `~/apps/news-shorts` 또는 `C:\apps\news-shorts`)에 GitHub 레포를 `git clone` 한다.
2. Node.js 20+ 설치 여부를 확인한다 (`node -v`).
3. `.env.example`을 복사해 `.env.local`을 생성하고 값을 채운다:
   ```env
   PORT=6863
   GEMINI_API_KEY=          # (선택) 사용자가 제공 시 입력
   GEMINI_MODEL=gemini-2.5-flash
   AUTO_AI_SUMMARY=false    # 토큰 절약 하이브리드 모드 유지
   NAVER_CLIENT_ID=         # (선택)
   NAVER_CLIENT_SECRET=     # (선택)
   ```
4. 의존성 설치 및 프로덕션 빌드:
   ```bash
   npm ci
   npm run build
   ```

### Step 2. 24시간 상시 실행 (재부팅 자동 복구)
미니PC OS에 맞춰 아래 중 하나로 데몬 등록한다 (기존 `6862` 서비스 운영 방식을 먼저 확인해 동일하게 맞추는 것을 권장):
* **Linux (PM2 권장)**:
  ```bash
  pm2 start npm --name "news-shorts" -- start -- -p 6863 -H 0.0.0.0
  pm2 save
  pm2 startup
  ```
* **Linux (systemd)** 또는 **Docker Compose**:
  * 실행 명령: `npm run start -- -p 6863 -H 0.0.0.0`
  * Docker 사용 시 반드시 `./data:/app/data` 볼륨 마운트 설정 (컨테이너 재시작 시 스크랩 유지).
* **Windows 미니PC**:
  * PM2(`pm2-windows-startup`) 또는 작업 스케줄러(Task Scheduler)에 부팅 시 `npm run start -- -p 6863 -H 0.0.0.0` 실행 등록.

### Step 3. 외부 접속 연결 (`songant.duckdns.org`)
1. 미니PC에 이미 Nginx / Caddy / NPM(Nginx Proxy Manager) 등 리버스 프록시가 설치되어 있는지 먼저 확인한다.
   * **리버스 프록시 + HTTPS가 있는 경우 (최적)**:
     * 별도 서브도메인(예: `news.songant.duckdns.org` 또는 DuckDNS 포트 포워딩 + TLS)으로 `http://127.0.0.1:6863`을 프록시한다.
     * 💡 **HTTPS로 연결되면** 스마트폰에서 **PWA "홈 화면에 추가"** 시 주소창 없는 완전한 네이티브 앱처럼 동작한다.
   * **단순 포트 오픈 방식인 경우**:
     * 미니PC 방화벽에서 TCP `6863` 인바운드 허용 (`ufw allow 6863/tcp` 또는 Windows 방화벽 규칙 추가).
     * 사용자에게 공유기 관리자 페이지에서 외부 포트 `6863` → 미니PC 내부 IP `6863` 포트포워딩 추가를 안내한다.
     * 접속 주소: `http://songant.duckdns.org:6863`

### Step 4. (권장) 외부 공개 보안 — 개인 PIN 잠금 추가
`songant.duckdns.org`는 외부 인터넷에서 접근 가능하므로, 타인이 스크랩을 보거나 삭제하거나 `GEMINI_API_KEY`를 소모하는 것을 막기 위해 아래 간단한 잠금 기능을 미니PC 측에서 추가 구현한다:
1. `.env.local`에 `APP_ACCESS_PIN=원하는비밀번호` 추가.
2. `src/proxy.ts` (또는 Next.js 미들웨어)에서 `APP_ACCESS_PIN`이 설정된 경우:
   * `/api/health`, `/login`, `/manifest.json`, `/icon.svg`, `/_next/*`를 제외한 모든 요청에 대해 인증 쿠키(`ns_auth`)를 검사.
   * 쿠키가 없으면 간단한 4~6자리 PIN 입력 페이지(`/login`)로 리다이렉트.
   * PIN 일치 시 `HttpOnly`, `SameSite=Lax`, 유효기간 30일 쿠키 발급 (스마트폰에서 한 번만 입력하면 한 달간 자동 로그인).

### Step 5. 스크랩 데이터 자동 백업 (선택)
* `data/store.json`은 `.gitignore`에 포함되어 있어 `git pull` 시 덮어쓰이지 않는다.
* 주 1회 또는 일 1회 `data/store.json`을 별도 백업 폴더(`~/backups/news-shorts/`)로 복사하는 간단한 크론/스케줄을 등록하면 안전하다.

---

## 4. 완료 검증 체크리스트 (미니PC AGY 확인용)

- [ ] `curl http://127.0.0.1:6863/api/health` → `{"ok":true,...}` 응답 확인
- [ ] `curl "http://127.0.0.1:6863/api/news/candidates?q=삼성전자&limit=5"` → 실제 기사 후보 반환 확인
- [ ] 스크랩 생성 후 프로세스 재시작(`pm2 restart news-shorts`) → `data/store.json`에 데이터 유지 확인
- [ ] 외부 주소(`songant.duckdns.org:6863` 또는 HTTPS 주소)로 스마트폰 LTE/5G에서 접속 확인
- [ ] 기존 `songant.duckdns.org:6862` 서비스 정상 동작 여부 확인

---

## 5. 향후 코드 업데이트 방법 (GitHub 연동)

PC에서 기능 수정 후 GitHub에 `git push` 하면, 미니PC에서는 아래 3줄로 무중단 반영:
```bash
git pull
npm ci && npm run build
pm2 restart news-shorts
```
