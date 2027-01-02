# DevCol World 회원가입과 로그인 켜기

이메일로 받은 숫자 6자리 또는 Google로 가입과 로그인을 한 번에 한다. 비밀번호는 없다. 2027-01-02에 Discord 방식을 대체했다. 화면은 `docs/public/world/js/account/`(꺼져 있음), 서버는 `devcol-world-server`의 `src/signin.ts`. **서버 모듈은 아직 나머지 서버(세션, 저장)와 합치지 않았다.** 합칠 때 할 일은 그 리포의 `README.md`.

## 직접 할 일

값은 채팅이나 커밋에 남기지 않는다.

1. **Resend**: 가입하고 도메인 `devcol.net`을 추가한다. 화면에 나오는 DNS 기록을 Cloudflare DNS에 넣고, 확인되면 API 키를 만든다.
2. **Google Cloud Console**: 프로젝트를 만들고 OAuth 동의 화면(외부, 범위는 `openid`, `email`)과 웹 애플리케이션용 OAuth 클라이언트를 만든다. 승인된 리디렉션 URI는 `https://w.devcol.net/auth/google/back`. 동의 화면을 "테스트"에서 "프로덕션"으로 바꿔야 누구나 쓸 수 있다.
3. 비밀값 네 개를 `devcol-world-server` 폴더에서 넣는다. `SIGNIN_SECRET`은 `openssl rand -base64 48`로 만든다.
   ```bash
   npx wrangler secret put SIGNIN_SECRET
   ```
   ```bash
   npx wrangler secret put RESEND_API_KEY
   ```
   ```bash
   npx wrangler secret put GOOGLE_CLIENT_ID
   ```
   ```bash
   npx wrangler secret put GOOGLE_CLIENT_SECRET
   ```
4. 같은 커밋에서 `main.js`의 `ACCOUNT_ENABLED`를 `true`로 바꾸고 `privacy-policy-section.md`대로 처리방침을 고친다. **처리방침 없이 켜지 않는다.**
5. 진짜 메일과 진짜 Google로 가입, 다른 브라우저에서 이어하기, 삭제까지 해 본다.

## 소식 메일

가입할 때 따로 체크한 사람만 대상이다(`accounts.news_at`). **보내는 기능은 아직 없다.** 만들 때 지킬 것: 제목 맨 앞의 (광고) 표시, 보내는 사람 정보, 로그인 없이 되는 수신거부 링크, 2년마다 동의 확인. 보내기 전에 현행 법령을 다시 확인한다.

## 한도

인증 메일은 하루 90통에서 멈춘다(Resend 무료 한도 100통). 한 주소에 1분에 1통, 하루 8통. 한 접속 주소에서 한 시간에 10통. 코드는 10분, 5번까지.

## 끄기

`ACCOUNT_ENABLED = false`. 브라우저 저장은 그대로다.

## 남은 위험

World 페이지에 외부 스크립트를 넣지 않는다. 세션 토큰이 localStorage에 있어서 스크립트가 읽을 수 있다.
