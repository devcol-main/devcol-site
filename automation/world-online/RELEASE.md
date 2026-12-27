# DevCol World 온라인: 공개 순서

2026-12-25 기준 모든 기능이 사이트에 들어 있고 스위치 네 개가 꺼져 있다(`docs/public/world/js/main.js`). 서버는 배포하지 않았다.

| 스위치 | 기능 | 서버가 필요한가 |
|---|---|---|
| `SOUND_ENABLED` | 음악과 효과음 | 아니요 |
| `HOME_ENABLED` | 채집, 상점, 내 섬 | 아니요 |
| `ONLINE_ENABLED` | 같이 놀기, 경주, 술래잡기 | 예. 섬 방문에는 `HOME_ENABLED`도 필요 |
| `ACCOUNT_ENABLED` | Discord 로그인, 기기 간 저장, 내 섬 열기 | 예. Discord 앱도 필요 |

**서버 없이 소리와 내 섬부터 켤 수 있다.** 비용과 장애 위험이 없으므로 이 둘을 먼저 공개하는 순서를 권한다.

## 1. 로컬에서 해 보기

터미널 두 개를 쓴다. 둘 다 `devcol-world-server` 폴더에서 실행한다.

```bash
npm run dev
```

```bash
node scripts/static.mjs ../devcol-site/world-stage-1/docs/public
```

`http://localhost:4180/world/?online=1&home=1&sound=1`을 창 두 개(하나는 시크릿 창)로 연다. 로그인은 Discord 앱을 만들기 전에는 시험할 수 없다.

## 2. 서버 배포

1. Cloudflare에 로그인한다.
   ```bash
   npx wrangler login
   ```
2. 데이터베이스를 만들고, 나온 `database_id`를 `wrangler.toml`에 넣는다.
   ```bash
   npx wrangler d1 create devcol-world
   ```
3. 배포한다. 시험, 테이블 만들기, 배포를 차례로 하고 `w.devcol.net` 주소도 만든다.
   ```bash
   npm run release
   ```
4. `https://w.devcol.net/`이 `Not found`라고 답하면 된 것이다. 이때까지 사이트는 그대로다.
   닉네임 검사는 Workers AI를 쓴다. 따로 만들 것은 없고 배포할 때 연결된다. 무료 한도는 리더보드와 함께 쓴다.
5. 로그인까지 켤 때만: `automation/world-auth/README.md`의 Discord 앱과 비밀값.

## 3. 켜기

1. `main.js`의 스위치를 `true`로 바꾸고, 같은 커밋에서 `automation/world-auth/privacy-policy-section.md`대로 처리방침을 고친다.
2. 배포 뒤 실제 휴대폰과 컴퓨터로 확인한다. 특히 서로 보이는지, 서버가 끊겼을 때 혼자 플레이가 되는지 본다.
3. Cloudflare 대시보드에서 Durable Objects 사용량을 며칠 본다. 무료 한도는 `PLAN.md` 9번. 한도를 넘으면 접속만 안 되고 혼자 플레이로 이어진다.

## 신고된 이름 확인하기

알림은 오지 않는다. 공개한 뒤에는 며칠에 한 번 본다. `devcol-world-server` 폴더에서 실행하고, Cloudflare에 로그인되어 있어야 한다.

```bash
npm run names
```

`waiting`은 신고 3건으로 숨겨진 이름, `shown`은 신고가 있지만 아직 보이는 이름이다.

| 할 일 | 명령 |
|---|---|
| 괜찮은 이름이라 되살리기(다시 신고해도 숨겨지지 않음) | `npm run names -- restore 이름` |
| 막기(누구도 못 쓰고, 쓰던 사람은 다른 이름을 고름) | `npm run names -- block 이름` |
| 그 단어가 들어간 이름을 모두 막기 | `npm run names -- word 단어` |
| 단어 막기 취소 | `npm run names -- unword 단어` |
| 쓰고 있는 이름 모두 보기 | `npm run names -- all` |

되살리거나 막은 결과는 그 사람이 다시 접속할 때 보인다. `word`는 새 이름에 바로, 이미 쓰는 이름에는 하루 안에 적용된다.

## 끄기

스위치를 `false`로 되돌려 배포한다. 방문자의 저장본은 브라우저에 남고, 다시 켜면 이어진다. 서버는 그대로 두어도 된다. 급하면 Cloudflare 대시보드에서 Worker의 `w.devcol.net` 경로를 지운다.

## 나중에 고칠 때

- `home/data.js`나 `online/games.js`를 고치면 `npm run rules`로 복사하고 **서버를 먼저** 배포한다.
- 주고받는 메시지 형식을 바꾸면 `src/protocol.ts`와 `online/net.js`의 버전을 함께 올린다. 옛 페이지에는 새로고침 안내가 뜬다.
- 시험은 서버 리포의 `README.md`에 있다. 공개 직전에는 `node scripts/release.mjs`(스위치를 모두 켠 사본으로 리허설)를 돌린다.
