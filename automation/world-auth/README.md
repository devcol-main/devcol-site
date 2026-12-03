# World 로그인·클라우드 저장 (준비만 해 둔 상태)

DevCol World(`devcol.net/world/`)의 **선택형** Discord 로그인과 클라우드 저장을 나중에 켤 수 있게 준비해 둔 것이다. **지금은 꺼져 있다.** 로그인은 절대 필수가 아니다. 진행도는 지금처럼 브라우저(localStorage)에 저장되고, 다른 기기로는 "continue code"로 옮긴다.

> 이 폴더는 사이트에 게시되지 않는다(`automation/`). `worker-routes.js`는 **실제 백엔드 코드(devcol-main/devcol-analytics) 없이 쓴 초안이며 한 번도 실행해 보지 않았다.** `node --check`와 continue code 변환 로직(클라이언트 `save.js`와의 왕복 일치) 정도만 확인했다. Discord·D1·Workers와는 한 번도 통신해 본 적이 없다.

## 구성

| 파일 | 역할 |
|---|---|
| `docs/public/world/js/engine/account.js` | 클라이언트. 맨 위 `ACCOUNT_ENABLED = false`면 화면에 아무것도 안 만들고 네트워크 요청도 0건 |
| `worker-routes.js` | 서버 초안(Cloudflare Workers, 의존성 없음). devcol-analytics로 옮길 것 |
| `privacy-policy-section.md` | 로그인을 켤 때 `docs/privacy-policy.md`에 넣을 영문 문구 |
| (이 파일) | 켜는 순서·테스트·롤백·위험 |

지금 라이브 개인정보 처리방침에는 "World는 브라우저에만 저장하고 서버로 보내지 않는다"는 절이 이미 들어가 있다. 로그인을 켤 때 그 절을 `privacy-policy-section.md` 내용으로 **교체**한다.

## 무엇을 저장하나 (서버)

- Discord 사용자 ID(숫자). 이메일·사용자명·아바타·서버 목록은 받지도 저장하지도 않는다. 스코프는 `identify`만 쓴다.
- 진행도 32비트(continue code와 같은 데이터. 위치·탈것 위치는 올리지 않는다)와 갱신 시각.
- Discord 액세스 토큰은 저장하지 않는다(ID를 읽은 직후 폐기 요청).
- 브라우저에는 세션 토큰이 `localStorage`의 `devcol-world-session`에 저장된다. 로그인 도중 몇 분만 `dcw_tx` 쿠키(HttpOnly)를 쓴다.

## 켜는 순서

1. **Discord 애플리케이션 만들기**: Discord Developer Portal → New Application → OAuth2.
   - Redirects에 정확히 `https://a.devcol.net/world/auth/callback` 추가.
   - Client ID와 Client Secret 확인. 스코프는 코드에서 `identify`만 요청한다.
2. **시크릿 설정**(devcol-analytics 리포에서, 값은 채팅·커밋에 남기지 말 것):
   ```
   npx wrangler secret put DISCORD_CLIENT_ID
   npx wrangler secret put DISCORD_CLIENT_SECRET
   openssl rand -base64 48 | npx wrangler secret put SESSION_SECRET
   ```
   `SESSION_SECRET`을 바꾸면 모든 기존 세션이 무효가 된다(전체 로그아웃 스위치로도 쓸 수 있다).
3. **D1 테이블**(기존 analytics D1에 마이그레이션으로 추가. 파일명은 그 리포의 규칙을 따를 것):
   ```sql
   CREATE TABLE IF NOT EXISTS world_saves (
     discord_id TEXT PRIMARY KEY,
     bits       INTEGER NOT NULL,
     updated_at INTEGER NOT NULL
   );
   CREATE TABLE IF NOT EXISTS world_login_codes (
     code_hash  TEXT PRIMARY KEY,
     discord_id TEXT NOT NULL,
     expires_at INTEGER NOT NULL
   );
   CREATE INDEX IF NOT EXISTS idx_world_saves_updated ON world_saves(updated_at);
   ```
   KV로 하려면 `save:<id>`, `login:<hash>`(TTL 60초)를 쓰면 되지만 **D1을 권장**한다. KV는 원자적 OR 병합과 "한 번만 쓰는 코드" 삭제가 안 되기 때문이다(초안 상단 주석 참고).
4. **12개월 정리 작업**: 처리방침 문구가 "12개월간 갱신이 없으면 삭제"라고 약속한다. 기존 정리용 cron(리더보드 12개월 삭제와 같은 곳)에 추가한다.
   ```sql
   DELETE FROM world_saves WHERE updated_at < strftime('%s','now') - 365*24*3600;
   DELETE FROM world_login_codes WHERE expires_at < strftime('%s','now');
   ```
   이 작업을 넣지 않을 거면 처리방침의 Retention 줄을 고친다.
5. **라우트 연결**: `worker-routes.js`의 `handleWorld(request, env, ctx)`를 devcol-analytics의 라우터에서 `/world/` 경로로 호출한다(null이면 그 리포의 다음 처리). D1 바인딩 이름이 `DB`가 아니면 바꾼다. 그 리포의 전역 CORS 처리가 먼저 돌아 `/world/*`에 다른 Origin 정책을 붙이지 않는지 확인한다(우리 정책은 `https://devcol.net` 한 곳뿐).
6. **배포**: `npx wrangler deploy`. 이 단계 후에도 사이트는 그대로다(클라이언트가 아직 꺼져 있음).
7. **서버만 먼저 확인**(아래 "테스트" 참고).
8. **클라이언트 켜기**: `account.js` 맨 위 `ACCOUNT_ENABLED`를 `true`로. 같은 커밋에서 처리방침을 `privacy-policy-section.md` 지침대로 고치고 날짜를 갱신한다. **처리방침 없이 켜지 말 것.**
9. 푸시 후 배포가 끝나면 실제로 한 번 로그인→진행→다른 브라우저에서 불러오기→삭제까지 해 본다.

## 테스트

- 클라이언트 단독: `ACCOUNT_ENABLED = true`로 바꾸고, 로컬에서 `docs/public`을 서빙한 뒤 작은 목 서버를 `API` 주소 대신 쓰는 방식으로 이미 확인했다(목 서버는 리포에 없음). 서버 초안으로 같은 시나리오를 다시 돌려야 한다.
- 서버 로컬: devcol-analytics에서 `npx wrangler dev --local`(로컬 D1에 마이그레이션 먼저). Discord 단계는 로컬에서 시험하기 어렵다. Redirect URI에 `http://localhost:8787/world/auth/callback`을 Discord 앱에 추가하고 `WORLD_ORIGIN`·`WORLD_CALLBACK` 변수를 로컬 값으로 덮어쓴 임시 설정이 필요하다. 단, 코드의 쿠키는 `Secure`라 `http://localhost`에서는 브라우저에 따라 거부될 수 있다(Chrome은 localhost 예외로 허용하는 경우가 많다. 확인 필요).
- 서버 API 직접 확인(로그인 후 얻은 토큰으로): `curl -H "Authorization: Bearer $T" https://a.devcol.net/world/save`. 다른 Origin으로 `OPTIONS`/`PUT`을 보내 403이 나는지, 잘못된 형식·체크섬의 코드가 400인지, 만료/조작된 토큰이 401인지, 로그인 코드를 두 번 쓰면 두 번째가 400인지 본다.
- 확인해야 할 것: Discord `prompt=none`이 처음 로그인하는 사람에게도 동의 화면으로 정상 대체되는지(안 되면 `prompt` 줄 삭제).

## 롤백

- 클라이언트: `ACCOUNT_ENABLED = false`로 되돌려 푸시하면 메뉴 섹션과 네트워크 요청이 모두 사라진다. 방문자 브라우저에 남은 `devcol-world-session` 키는 무해하지만 쓰이지 않는다.
- 서버: `/world/*` 라우트 연결을 제거하거나 `SESSION_SECRET`을 교체(모든 세션 무효화). 저장된 데이터를 지우려면 `DELETE FROM world_saves;`.
- 처리방침은 다시 "브라우저에만 저장" 절로 되돌린다.

## 남은 위험

- **삭제 요청**: 처리방침이 "메뉴에서 못 지우면 연락 주면 삭제"를 약속한다. 요청이 오면 Discord ID로 `DELETE FROM world_saves WHERE discord_id = ?`. 사용자는 자기 Discord ID를 모를 수 있어(개발자 모드로 복사 가능) 본인 확인 절차를 정해 둘 것. 현재 메뉴의 삭제는 서버 행만 지운다.
- **토큰 탈취**: 세션 토큰은 30일짜리 서명 토큰이고 서버에 세션 목록이 없어 개별 폐기가 안 된다(전체 폐기는 `SESSION_SECRET` 교체뿐). 훔치면 그 사람의 저장본을 읽고 **더할** 수는 있어도(OR 병합이라 줄이지는 못함) 삭제는 할 수 있다. 저장되는 것이 게임 진행 비트뿐이라 영향은 작다. XSS가 생기면 localStorage 토큰이 노출되므로 World 페이지에 외부 스크립트를 넣지 말 것(지금도 없음). 삭제 직후 같은 토큰으로 PUT하면 행이 다시 생긴다(토큰이 만료될 때까지).
- **Safari/사파리 저장소 제한**: Safari(ITP)는 오래 방문하지 않은 사이트의 localStorage를 7일 뒤 지울 수 있다. 이 경우 진행도와 세션 토큰이 같이 사라진다. 로그인해 두면 서버 저장본으로 복구되므로 이 기능의 실제 이점이지만, 토큰이 지워지면 다시 로그인해야 한다. 사생활 보호 모드·저장소 차단 시 토큰은 메모리에만 있어 새로고침하면 로그아웃된다(게임 자체는 정상).
- **남용**: 로그인 없이 쓸 수 있는 엔드포인트는 `/auth/start`, `/auth/callback`, `/auth/session`뿐이다. 모두 Discord 왕복 또는 한 번만 쓰는 코드를 요구하지만 Worker/D1 요청 수는 소비한다. Cloudflare 대시보드의 Rate limiting 규칙(예: `/world/*`에 IP당 분당 30회)을 걸고, 가능하면 Workers Rate Limiting 바인딩 `WORLD_RL`을 연결한다(코드가 있으면 쓴다). 로그인 계정은 Discord 계정당 행 1개(32비트)라 저장소 남용 여지는 작다. 무료 한도(D1 쓰기, Workers 요청) 안에서 도는지 켠 뒤 며칠 지켜본다.
- **continue code 형식 결합**: 서버가 코드 형식과 체크섬을 알고 있다. `save.js`의 비트 수(현재 32)가 늘면 코드 길이가 바뀌므로 `worker-routes.js`와 D1 `bits` 해석을 같은 변경에서 고쳐야 한다. 안 그러면 새 진행도가 서버에서 거부된다(클라이언트는 조용히 오류 한 줄만 표시).
- **로그 위생**: `/world/auth/callback` URL에는 Discord `code`가 쿼리로 들어 있다(일회용·단시간). Logpush·observability가 URL을 기록하는지 확인한다. 초안은 토큰·ID·URL을 로그에 남기지 않는다.
- **오프라인에서 "Sign in" 클릭**: 전체 페이지 이동이라 오프라인이면 브라우저 오류 화면이 뜬다. `navigator.onLine`이 false일 때만 막고 있어, 연결은 있어도 `a.devcol.net`만 막힌 경우는 막지 못한다.
- **Discord 앱 승인/정책**: 소규모 앱은 `identify` 스코프에 별도 심사가 필요 없는 것으로 알고 있으나 개발자 정책과 약관은 켜기 전에 직접 확인할 것(이 초안을 쓰며 확인하지 못했다).
