# devcol autopost (클라우드 예약 작업)

claude.ai 클라우드 예약 작업 **"devcol autopost"**가 매일 08:45(KST)에 돈다. 맥이 꺼져 있거나 잠자기여도 실행된다(2026-11-04부터). 하는 일:

- PSEUDO의 `Documents/Debugging/DBG-*.md`와 TumbleTeams의 `Documents/Devlogs/`·새 커밋을 확인한다.
- PSEUDO의 `Documents/Issues/ISS-*.md`(기능·시스템 작업 기록)도 번호순으로 빌드 로그 글로 쓴다. 잡무 기록(일괄 수정·정리·빌드 수정 등)과 DBG 글로 이미 다룬 것은 건너뛰고, 이슈 번호·브랜치·작업 모드·overnight 기록 같은 내부 정보는 뺀다.
- 새 노트를 영어 DevLog 글로 써서 `publishAt` 큐(이슈 글은 프로젝트당 하루 3개, 디버깅 글과 다른 프로젝트 글은 개수 제한 없이 다음 날 공개)에 넣고, `docs:build` 통과 후 main에 push한다.
- 사이트 공개는 기존 GitHub Actions 일일 빌드가 날짜에 맞춰 처리한다.
- 글을 쓴 뒤 문체 다듬기 1회: 영어 글은 `humanizer`, 한글 글은 `humanize-korean`(im-not-ai) 스킬을 본문 언어로 자동 선택한다(`prompt.md` 2a). 두 스킬은 `.claude/skills/`에 프로젝트 단위로 설치돼 있다.
- **실제 스크린샷·영상 우선 (2026-12-03)**: 노트의 이미지 폴더(`Documents/Issues/Images/ISS-NNN/` 등, Git LFS)에서 `scripts/lfs-get.mjs`로 필요한 파일만 받아 `scripts/media.sh`로 변환해 넣는다. 스틸은 jpg(최대 1600px), 영상·GIF는 소리 없는 MP4(최대 1280px, 10초, 3MB). 공개하면 안 되는 텍스트(경로·이슈 번호 등)가 보이는 캡처는 뺀다(`prompt.md` 2b).
- 실제 캡처가 있으면 그중 하나를 커버로 쓰고, 없을 때만 `scripts/cover.mjs`로 텍스트 커버(라이트/다크 jpg)를 만든다(Playwright 필요, 실패하면 이미지 없이 올리고 요약에 적는다).
- **기존 글 백필**: 매 실행마다 사진 없는 옛 PSEUDO 글 최대 3개에 원본 캡처를 채운다. `ledger.md`의 "Screenshots wanted"(캡처가 이미 있는 줄) 먼저, 그다음 오래된 글 순. 처리 기록은 "Media backfill done".
- 새 글이 생기면 휴대폰 푸시 알림, 새 노트가 없으면 조용히 끝난다.

| 파일 | 역할 |
|---|---|
| `prompt.md` | 글 작성·스케줄·사이드바 연결 규칙. main에서 매번 새로 읽으므로 고치면 바로 반영된다 |
| `ledger.md` | 이미 처리한 소스 노트. 여기 없는 노트만 새 글 대상 |
| `cloud-task-prompt.md` | **클라우드 예약 작업의 지시문 사본** (작업 설정을 바꾸면 여기도 맞춰 둔다) |
| `task-prompt.md` | (구) 맥 Claude 앱 예약 작업용 지시문. 지금은 쓰지 않음 |
| `run.sh`, `setup.sh` | (구) 터미널·launchd용 대안. 지금은 쓰지 않음 |

## 설치된 문체 스킬 (2026-11-12)

| 스킬 | 출처 | 위치 | 언어 |
|---|---|---|---|
| humanizer | github.com/blader/humanizer (MIT, b48c832) | `.claude/skills/humanizer/` | 영어 |
| humanize-korean (+ `/humanize`, `/humanize-scan`, `/humanize-redo`) | github.com/epoko77-ai/im-not-ai (MIT, b37e020) | `.claude/skills/humanize-*`, `.claude/agents/humanize-*.md`, `korean-ai-tell-taxonomist.md` | 한국어 |

**업데이트**: `.github/workflows/update-skills.yml`이 매주 월요일 03:17(KST)에 두 원본 저장소를 확인한다. 바뀌었으면 `scripts/update-skills.sh`로 다시 설치하고 샘플로 동작을 점검한 뒤, `bot/update-skills` 브랜치로 **PR을 연다**(main에 직접 넣지 않음). 머지하면 다음 자동 포스팅부터 반영된다. 설치된 커밋은 `.claude/skills/UPSTREAM.lock`에 기록된다. 수동 실행: Actions 탭 → "Update writing skills" → Run workflow, 또는 로컬에서 `bash scripts/update-skills.sh`.

작업 폴더 `_workspace/`는 `.gitignore`에 있다.

## 확인·관리

- 실행 기록: claude.ai 예약 작업 목록의 "devcol autopost" → 실행 기록(History). 각 실행은 새 세션에서 시작한다.
- 저장소 접근: GitHub `devcol-main/devcol-site`(push), `pseudo`·`tumbleteams`(읽기). 접근이 끊기면 작업이 오류를 그대로 보고하고 멈춘다.
- 하루 한 번만 돈다. 놓친 날은 없지만, 실행이 실패하면 다음 날 실행이 밀린 노트를 한꺼번에 처리한다.
- **맥 Claude 앱의 예전 예약 작업(09·21시)은 꺼 둔다.** 같이 돌아도 `ledger.md` 덕분에 대개 "새 노트 없음"으로 끝나지만, 같은 시간대에 겹치면 push 충돌이 날 수 있다.

## 안전장치

- `docs:build`가 실패하면 push하지 않는다. push는 빌드가 통과한 뒤 마지막 단계에서만 한다.
- 이슈 글만 프로젝트당 하루 3개로 센다. 디버깅 글·TumbleTeams 등은 세지 않고 있는 대로 올린다. 한 실행이 8개 안팎을 넘기면 나머지는 다음 실행으로 넘긴다. 글 구조는 노트에 맞춰 매번 다르게 쓴다(고정 소제목 금지). 아직 Fixed가 아닌 DBG 노트는 다음 실행으로 넘긴다.
- `date`는 공개일(`publishAt`과 같은 날), 노트 날짜는 `workedOn`.
- 글 안에서는 AI·자동화 언급 금지(사이트 전체 고지는 `/about`에 있음), 내부 이슈 번호·로컬 경로·미공개 일정 제외(`prompt.md`).
- 같은 원인·같은 시스템의 디버깅 노트는 한 글로 묶고, 프로젝트 밖 UE5 개발자가 얻을 게 없는 노트는 글로 쓰지 않는다(`skipped: no general lesson`).
- 매 실행마다 유지보수 1건: 위키 정정, 새 글 내부 링크, 허브 페이지 정리, (새 글 없는 날) 옛 글 개정 중 하나. `ledger.md`의 "Maintenance log"에 기록.
- 스크린샷이 있으면 좋을 글은 `ledger.md`의 "Screenshots wanted"에 적힌다.

## (구) 맥에서 돌리기

예전 방식(맥 Claude 앱 예약 작업에 `task-prompt.md`를 붙여 넣거나, `./setup.sh --launchd`로 `run.sh`를 매일 실행)은 클라우드 작업으로 대체됐다. 클라우드 작업을 끄고 맥으로 돌아갈 때만 쓴다. launchd 제거: `./setup.sh --remove-launchd`
