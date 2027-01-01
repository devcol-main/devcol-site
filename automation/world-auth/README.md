# DevCol World 로그인 켜기

코드는 다 있고 꺼져 있다. 서버는 `devcol-world-server`(`src/account.ts`), 화면은 `docs/public/world/js/account/`. 로그인은 선택이고, 켜지 않아도 섬과 온라인은 동작한다. 서버 배포 순서는 `automation/world-online/RELEASE.md`를 따른다.

## 저장하는 것

- Discord 사용자 ID(숫자), 탐험 진행 32비트, 내 섬 저장본, 마지막 저장 시각, 직접 정한 닉네임. 스코프는 `identify`만 쓴다.
- 세션 토큰과 한 번 쓰는 로그인 코드는 해시만 저장한다. Discord 액세스 토큰은 ID를 읽자마자 폐기를 요청한다.

## 직접 할 일

1. Discord Developer Portal에서 New Application을 만들고, OAuth2의 Redirects에 `https://w.devcol.net/auth/callback`을 넣는다.
2. `devcol-world-server` 폴더에서 두 값을 넣는다. 값은 채팅이나 커밋에 남기지 않는다.
   ```bash
   npx wrangler secret put DISCORD_CLIENT_ID
   ```
   ```bash
   npx wrangler secret put DISCORD_CLIENT_SECRET
   ```
3. 켤 때는 같은 커밋에서 `main.js`의 `ACCOUNT_ENABLED`를 `true`로 바꾸고 `privacy-policy-section.md`대로 처리방침을 고친다. **처리방침 없이 켜지 않는다.**
4. 배포 뒤 실제로 로그인, 다른 브라우저에서 이어하기, 삭제까지 한 번 해 본다. 처음 로그인하는 사람에게 동의 화면이 나오는지도 본다.

## 끄기와 삭제 요청

- 끄기: `ACCOUNT_ENABLED = false`로 되돌린다. 메뉴와 요청이 모두 사라진다. 브라우저 저장은 그대로다.
- 모두 로그아웃: `npx wrangler d1 execute devcol-world --remote --command "DELETE FROM sessions"`
- 메뉴를 쓸 수 없는 사람이 삭제를 요청하면 Discord ID로 `saves`, `sessions`, `logins`, `nicknames`에서 지운다(받은 신고는 다음 날 정리 작업이 지운다). 요청이 그 Discord 계정에서 왔는지 먼저 확인한다(예: Discord 메시지).

## 남은 위험

- World 페이지에 외부 스크립트를 넣지 않는다. 세션 토큰이 localStorage에 있어서 스크립트가 읽을 수 있다.
