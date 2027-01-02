// Interface language. English is the source text everywhere; t() maps it to Korean at the UI layer, so modules keep
// writing plain English. Exact strings come from KO, sentences with numbers or names from PATTERNS.
// The choice is a preference, not progress: stored under its own key, or taken from ?lang=ko|en for one visit.
const KEY = 'devcol-world-lang'
export const LANGS = [{ id: 'en', name: 'English' }, { id: 'ko', name: '한국어' }]

export function pickLang() {
  try {
    const q = new URLSearchParams(location.search).get('lang')
    if (q === 'ko' || q === 'en') return q
  } catch (e) { /* ignore */ }
  try { const v = localStorage.getItem(KEY); if (v === 'ko' || v === 'en') return v } catch (e) { /* ignore */ }
  return 'en'
}

export function storeLang(id) {
  try { localStorage.setItem(KEY, id) } catch (e) { /* ignore */ }
}

const KO = {
  // places, entrances, waypoints
  'Plaza': '광장', 'Harbor': '항구', 'Airfield': '비행장', 'Launch Pad': '발사대', 'Launch': '발사장', 'Village': '마을',
  'Study Isle': '스터디 섬', 'Lighthouse Isle': '등대 섬', 'Sky Isle': '하늘 섬', 'Cloud Rest Stop': '구름 쉼터',
  'Arcade Planet': '아케이드 행성', 'Airstrip': '활주로', 'Garage': '차고', 'Lake': '호수',
  'Harbor Dock': '항구 부두', 'Study Isle Dock': '스터디 섬 부두', 'Lighthouse Dock': '등대 부두',
  'Arcade': '아케이드', 'Projects': '프로젝트', 'Study Notes': '스터디 노트', 'About': '소개', 'Site Stats': '사이트 통계',
  'UE5 action RPG wiki': 'UE5 액션 RPG 위키', 'Step in to visit Arcade Planet': '들어가면 아케이드 행성으로 이동',
  'Build notes': '개발 일지', 'Portfolio': '포트폴리오', 'Feedback and votes': '피드백과 투표',
  'Study Isle library': '스터디 섬 도서관', 'Sky Isle observatory': '하늘 섬 천문대',
  'Waypoint': '웨이포인트', 'Touch to unlock': '닿으면 해금', 'Train station': '기차역', 'Train is here': '기차 도착',
  'Observatory and landing pad': '천문대와 착륙장', 'Rest stop and landing pad': '쉼터와 착륙장',
  'Rocket': '로켓', 'Ready for launch': '발사 준비 완료',
  // in-world game window (engine/play.js)
  'Game page': '게임 페이지', 'Open in a new tab': '새 탭에서 열기', 'Back to the world': '월드로 돌아가기',
  // arcade game subtitles (game titles stay as they are)
  'Endless flying runner': '끝없는 비행 러너', 'Drop and merge fruit': '과일을 떨어뜨려 합치기', 'Whack-a-mole in a terminal': '터미널 두더지 잡기',
  'One-button tower': '버튼 하나로 탑 쌓기', 'Hold to climb': '누르고 있으면 상승', '3D claw machine': '3D 인형뽑기', 'Advance': '어드밴스',
  // unlocks and ranks
  'Car': '자동차', 'Train pass': '기차 탑승권', 'Boat': '배', 'Pilot licence': '조종 면허',
  'Walk to the Garage': '차고까지 걸어가기', 'Reach any station': '아무 기차역에나 도착하기', 'Reach the Harbor Dock': '항구 부두에 도착하기',
  'Stand at all five village entrances, then go to the Airstrip': '마을 입구 다섯 곳을 모두 들른 뒤 활주로로 가기',
  'Collect the three fuel cells (Study Isle, Lighthouse Isle, Sky Isle)': '연료 셀 세 개 모으기 (스터디 섬, 등대 섬, 하늘 섬)',
  'Visitor': '방문자', 'Driver': '운전자', 'Passenger': '승객', 'Sailor': '선원', 'Pilot': '조종사', 'Astronaut': '우주비행사',
  // modes, buttons, HUD
  'On foot': '도보', 'Train': '기차', 'Plane': '비행기',
  'Map': '지도', 'Menu': '메뉴', 'Use': '사용', 'Exit': '나가기', 'Boost': '가속', 'Run': '달리기', 'Up': '상승', 'Down': '하강',
  'Faster': '빨리', 'Get out': '내리기', 'Got it': '확인', 'Close': '닫기', 'Leave vehicle': '탈것에서 내리기', 'Climb': '상승', 'Descend': '하강',
  'WASD / arrows move · Shift run · E use · M map': 'WASD / 방향키 이동 · Shift 달리기 · E 사용 · M 지도',
  'WASD / arrows move · Shift sprint · Space jump · E use · M map': 'WASD / 방향키 이동 · Shift 전력 질주 · Space 점프 · E 사용 · M 지도',
  'WASD / arrows move · Shift sprint · Space jump · E use · C call car · M map': 'WASD / 방향키 이동 · Shift 전력 질주 · Space 점프 · E 사용 · C 자동차 부르기 · M 지도',
  'Settings': '설정', 'On': '켜짐', 'Off': '꺼짐',
  'Move: WASD or arrows. Sprint: Shift. Jump: Space. Use: E or Enter. Leave vehicle: Q. Call car: C. Map: M. Look around: drag with the mouse.': '이동: WASD 또는 방향키. 질주: Shift. 점프: Space. 사용: E 또는 Enter. 탈것에서 내리기: Q. 자동차 부르기: C. 지도: M. 둘러보기: 마우스로 드래그.',
  'Sprint': '질주', 'Jump': '점프', 'Slow': '감속', 'Slow down': '감속',
  'WASD / arrows drive · Shift boost · Q get out': 'WASD / 방향키 운전 · Shift 가속 · Q 내리기',
  'WASD / arrows sail · Shift boost · E dock when near a pier': 'WASD / 방향키 항해 · Shift 가속 · 부두 근처에서 E 정박',
  'A / D or arrows bank · Up arrow or stick up climbs, Down dives · R / F climb or descend · Shift boost': 'A / D 또는 방향키 선회 · 위 방향키나 스틱 위로 상승, 아래로 하강 · R / F 상승·하강 · Shift 가속',
  'Touching down...': '착륙 중...', 'Heading home...': '돌아가는 중...', 'Liftoff!': '발사!',
  // prompts
  'Set sail': '출항하기', 'Take the boat out to sea': '배를 타고 바다로', 'Tie up and step onto the pier': '배를 묶고 부두에 내리기',
  'Board the train': '기차 타기', 'The train waits a few seconds': '기차가 잠시 정차합니다',
  'Fly': '비행하기', 'Automatic approach': '자동 접근', 'Stand here to collect it': '여기 서면 받을 수 있어요',
  'Drive the car': '자동차 운전하기', 'Steer with WASD, Q to get out': 'WASD로 조종, Q로 내리기', 'Your car is parked here': '자동차가 여기 주차되어 있어요',
  'Launch to Arcade Planet': '아케이드 행성으로 발사', 'Blast off to the arcade': '아케이드로 출발',
  'Back to the island': '섬으로 돌아가기', 'Return to the Plaza by the Arcade': '아케이드 옆 광장으로 돌아갑니다',
  'Fly back to the island': '섬으로 날아가기', 'Take the rocket to the launch pad': '로켓을 타고 발사대로',
  // toasts
  'Your boat is here.': '배가 여기 있어요.', 'Sail to a pier and press E to dock.': '부두로 가서 E를 눌러 정박하세요.',
  'Open sea ahead. Heading back.': '먼바다입니다. 돌아갑니다.', 'Shallow water. Steer away.': '얕은 물입니다. 방향을 바꾸세요.',
  'Get off at the next stop': '다음 역에서 내리세요', 'Ring course complete': '링 코스 완주',
  'Turning back: that is the edge of the map': '지도 끝이라 돌아갑니다',
  'Not found yet. Touch its crystal in the world first.': '아직 못 찾았어요. 먼저 월드에서 크리스털에 닿으세요.',
  'Leave your vehicle first': '먼저 탈것에서 내리세요', 'Arcade Planet: coming soon': '아케이드 행성: 준비 중', 'Coming soon': '준비 중',
  'Walk to a glowing ring and press E to enter. Map and Menu are top right.': '빛나는 원으로 걸어가 E를 누르면 들어갈 수 있어요. 지도와 메뉴는 오른쪽 위에 있어요.',
  'Drag on the left side to move, drag on the right to look. Hold Sprint to run. Walk into a glowing ring and tap the button to enter. Map and Menu are top right.': '왼쪽을 드래그해 움직이고, 오른쪽을 드래그해 둘러봅니다. 질주 버튼을 누르고 있으면 달려요. 빛나는 원에 들어가 버튼을 누르면 들어갈 수 있어요. 지도와 메뉴는 오른쪽 위에 있어요.',
  'Demo mode: everything is unlocked. Nothing is saved.': '데모 모드: 모두 해금됐고, 아무것도 저장되지 않아요.',
  // map
  'Top-down map of the island with its roads, rail, docks and sky isles': '도로, 철도, 부두, 하늘 섬이 표시된 섬 지도',
  // menu
  'Rank': '계급', 'Unlocks': '해금', 'Controls': '조작', 'Site': '사이트', 'Continue code': '이어하기 코드', 'Language': '언어',
  'Move: WASD or arrows. Run: Shift. Use: E, Enter or Space. Leave vehicle: Q. Map: M.': '이동: WASD 또는 방향키. 달리기: Shift. 사용: E, Enter, Space. 내리기: Q. 지도: M.',
  'Phone: drag on the left side to move; the further you push, the faster you go. Hold Sprint to run, drag on the right to look. Buttons on the right appear when they do something.': '휴대폰: 왼쪽을 드래그해 움직입니다. 멀리 밀수록 빨라지고, 질주 버튼을 누르고 있으면 달려요. 오른쪽을 드래그하면 둘러볼 수 있어요. 오른쪽 버튼은 쓸 수 있을 때만 나타납니다.',
  'Your progress is saved in this browser. Use a code to carry it to another device.': '진행 상황은 이 브라우저에 저장돼요. 다른 기기로 옮기려면 코드를 쓰세요.',
  'Copy': '복사', 'Use code': '코드 적용', 'Code copied.': '코드를 복사했어요.', 'Select the code and copy it.': '코드를 선택해 복사하세요.',
  'Progress restored.': '진행 상황을 불러왔어요.', 'That code is not valid.': '올바른 코드가 아니에요.',
  'Enter a continue code': '이어하기 코드 입력', 'Erase all progress and start over?': '진행 상황을 모두 지우고 처음부터 할까요?',
  'Yes, reset': '네, 초기화', 'Cancel': '취소', 'Reset progress': '진행 상황 초기화',
  'Demo mode': '데모 모드', 'Everything is unlocked for this visit and nothing is saved. Your own progress in this browser is untouched.': '이번 방문 동안 모두 해금되고 아무것도 저장되지 않아요. 이 브라우저의 원래 진행 상황은 그대로예요.',
  'Leave demo': '데모 끝내기', 'Copy demo link': '데모 링크 복사', 'Link copied.': '링크를 복사했어요.',
  'Starting demo...': '데모를 시작합니다...', 'Changing language...': '언어를 바꾸는 중...',
  'Home': '홈', 'PSEUDO Wiki': 'PSEUDO 위키', 'Study': '스터디',
  'Drag to look around': '드래그해서 둘러보세요',
  'Throttle': '스로틀',
  'W/S drive · A/D steer · Space drift · Shift boost · Q get out': 'W/S 가속·후진 · A/D 핸들 · Space 드리프트 · Shift 부스트 · Q 내리기',
  'Drift': '드리프트', 'Car is here': '자동차가 왔어요', 'No room for the car here': '여기에는 자동차를 놓을 자리가 없어요', 'Call the car': '자동차 부르기'
}

const list = (s, t) => s.split(', ').map(t).join(', ')
const PATTERNS = [
  [/^Enter (.+)$/, (m, t) => `${t(m[1])} 들어가기`],
  [/^Visited (.+) \((\d+) of (\d+) village places\)$/, (m, t) => `${t(m[1])} 방문 (마을 ${m[2]}/${m[3]}곳)`],
  [/^Waypoint (\d+) found: (.+)$/, (m, t) => `웨이포인트 ${m[1]} 발견: ${t(m[2])}`],
  [/^Waypoint (\d+), (.+?)(, locked)?$/, (m, t) => `웨이포인트 ${m[1]}, ${t(m[2])}${m[3] ? ', 잠김' : ''}`],
  [/^(\d+) of (\d+) waypoints found\. .*$/, m => `웨이포인트 ${m[2]}개 중 ${m[1]}개 발견. 월드에서 보라색 크리스털에 닿으면 해금되고, 여기서 골라 순간이동할 수 있어요. 순간이동은 걸을 때만 됩니다. 빨간 화살표가 나예요.`],
  [/^(.+) \((\d+) m\)$/, (m, t) => `${t(m[1])} (${m[2]} m)`],
  [/^Dock at (.+)$/, (m, t) => `${t(m[1])}에 정박하기`],
  [/^Your boat is at (.+)\. Call it here\?$/, (m, t) => `배가 ${t(m[1])}에 있어요. 여기로 부를까요?`],
  [/^Next stop: (.+) · hold Shift to go faster$/, (m, t) => `다음 역: ${t(m[1])} · Shift를 누르면 더 빨라요`],
  [/^Next stop: (.+)$/, (m, t) => `다음 역: ${t(m[1])}`],
  [/^At (.+) · E or Q to get off$/, (m, t) => `${t(m[1])} 도착 · E 또는 Q로 내리기`],
  [/^At (.+) · leaving soon$/, (m, t) => `${t(m[1])} · 곧 출발`],
  [/^Get off at (.+)$/, (m, t) => `${t(m[1])}에서 내리기`],
  [/^Train arrives in (\d+) s$/, m => `기차 도착까지 ${m[1]}초`],
  [/^Ring (\d+) \/ (\d+)$/, m => `링 ${m[1]} / ${m[2]}`],
  [/^Landed at (.+)$/, (m, t) => `${t(m[1])} 착륙`],
  [/^Pilot licence: visit (\d+) more village entrances?$/, m => `조종 면허: 마을 입구 ${m[1]}곳 더 방문`],
  [/^Still to visit: (.+)$/, (m, t) => `남은 곳: ${list(m[1], t)}`],
  [/^Take off from (.+)$/, (m, t) => `${t(m[1])}에서 이륙`],
  [/^Land at (.+)$/, (m, t) => `${t(m[1])}에 착륙`],
  [/^Fuel cells? (\d+) \/ (\d+)$/, m => `연료 셀 ${m[1]} / ${m[2]}`],
  [/^Rocket needs (\d+) fuel cells \((\d+) \/ (\d+)\)$/, m => `로켓에 연료 셀 ${m[1]}개 필요 (${m[2]} / ${m[3]})`],
  [/^Missing: (.+)$/, (m, t) => `남은 연료 셀: ${list(m[1], t)}`],
  [/^Find the other fuel cells first: (.+)$/, (m, t) => `남은 연료 셀부터 찾으세요: ${list(m[1], t)}`],
  [/^Unlocked: (.+) \(rank (.+)\)$/, (m, t) => `해금: ${t(m[1])} (계급 ${t(m[2])})`],
  [/^Rank: (.+)$/, (m, t) => `계급: ${t(m[1])}`],
  [/^Play (.+)$/, m => `${m[1]} 플레이`],
  [/^Alt (\d+) m · (\d+) m\/s$/, m => `고도 ${m[1]} m · ${m[2]} m/s`],
  [/^Places visited (\d+)\/(\d+) · Waypoints (\d+)\/(\d+) · Fuel cells (\d+)\/(\d+)$/, m => `방문한 곳 ${m[1]}/${m[2]} · 웨이포인트 ${m[3]}/${m[4]} · 연료 셀 ${m[5]}/${m[6]}`],
  [/^(.+) (\d+) m$/, (m, t) => `${t(m[1])} ${m[2]} m`],  [/^Departing in (\d+)$/, m => `출발까지 ${m[1]}초`],
  [/^Riding to (.+) · drag to look around · hold Shift to go faster$/, (m, t) => `${t(m[1])}행 · 드래그로 둘러보기 · Shift를 누르면 더 빨라요`],
  [/^Riding to (.+) · drag to look around$/, (m, t) => `${t(m[1])}행 · 드래그로 둘러보기`],
]

// For modules that are loaded later and bring their own strings (js/online).
export function addWords(words, patterns) { Object.assign(KO, words); if (patterns) PATTERNS.unshift(...patterns) }

export function createT(lang) {
  if (lang !== 'ko') return s => s
  const cache = new Map()
  const t = s => {
    if (typeof s !== 'string' || !s) return s
    const hit = cache.get(s)
    if (hit !== undefined) return hit
    let out = KO[s]
    if (out === undefined) {
      out = s
      for (const [re, fn] of PATTERNS) { const m = s.match(re); if (m) { out = fn(m, t); break } }
    }
    if (cache.size > 500) cache.clear() // HUD numbers change every frame; keep the cache bounded
    cache.set(s, out)
    return out
  }
  return t
}

// Personal map marker (world/waypoints.js)
Object.assign(KO, {
  'Marker': '마커', 'Marker reached': '마커에 도착했어요', 'Clear marker': '마커 지우기',
  'Click or tap the map to place a marker. Keyboard: focus the map, move the cross with the arrow keys (Shift = bigger steps), press Enter to place.': '지도를 클릭하거나 탭하면 마커를 놓을 수 있어요. 키보드: 지도에 포커스를 두고 방향키로 십자를 옮기세요 (Shift = 큰 보폭). Enter로 놓습니다.',
  'Press Enter to place a marker at the cross.': 'Enter를 누르면 십자 위치에 마커를 놓습니다.',
})
PATTERNS.unshift([/^Marker · (\d+) m$/, m => `마커 · ${m[1]} m`])

// Plane thrust / brake controls (modes/plane.js)
Object.assign(KO, {
  'Thrust': '추력', 'Brake': '브레이크',
  'W / S nose down / up · A / D bank · hold Shift thrust · Space or X brake · R / F climb / descend · 1 2 3 view (2 / 3: drag to steer)': 'W / S 기수 내리기·올리기 · A / D 선회 · Shift 누르면 추력 · Space 또는 X 브레이크 · R / F 상승·하강 · 1 2 3 시점 (2 / 3: 드래그로 조종)',
})

// Character panel (world/character.js)
Object.assign(KO, {
  'Owner mode': '주인장 모드', 'Owner mode is on. Switch it off under Settings.': '주인장 모드를 켰어요. 설정에서 끌 수 있어요.',
  'Character': '캐릭터', 'Looks': '외형', 'Random': '랜덤', 'Skin': '피부', 'Hair colour': '머리 색', 'Hair style': '머리 모양', 'Shirt': '상의', 'Pants': '하의', 'Shoes': '신발', 'Hat': '모자', 'Hat colour': '모자 색', 'Backpack': '배낭', 'Pet': '반려동물', 'Short': '짧은 머리', 'Bob': '단발', 'Ponytail': '묶은 머리', 'Curly': '곱슬머리', 'Outfit': '옷차림', 'Coat': '코트', 'Overalls': '멜빵바지', 'Skirt': '치마', 'Hoodie': '후드티', 'Top colour': '상의 색', 'Trousers and skirt': '바지·치마 색', 'Face': '표정', 'Calm': '기본', 'Logo': '로고', 'Rascal': '장난꾸러기', 'Happy': '방긋', 'Aloof': '새침', 'Bold': '씩씩', 'Surprised': '깜짝', 'Shy': '수줍', 'Wink': '윙크', 'Long': '긴 머리', 'Bun': '올림머리', 'Bald': '민머리', 'No hat': '모자 없음', 'Cap': '캡모자', 'Beanie': '비니', 'Straw hat': '밀짚모자', 'Crown': '왕관', 'No backpack': '배낭 없음', 'Small': '작은 배낭', 'Big': '큰 배낭', 'Dog': '강아지', 'Cat': '고양이', 'Fox': '여우', 'None': '없음', 'Explorer': '탐험가', 'Farmer': '농부', 'Royal': '왕족', 'Ninja': '닌자', 'Sunny': '써니',
  'Sailor': '선원',
})

// Minimap and compass (world/minimap.js)
Object.assign(KO, {
  'Minimap': '미니맵', 'Compass': '나침반', 'Minimap. Tap to open the map.': '미니맵. 누르면 지도가 열려요.',
})

// Day and night cycle (world/daynight.js)
Object.assign(KO, { 'Day and night cycle': '낮과 밤 주기' })

// Villagers (world/npcs.js). Names stay as names.
Object.assign(KO, {
  'Welcome to devcol World! The golden rings are doors to the site. Stand in one and press E.': 'devcol World에 오신 걸 환영해요! 금빛 링은 사이트로 들어가는 문이에요. 링 안에 서서 E를 누르세요.',
  'Press M for the map. Click anywhere on it to drop your own marker, then follow the arrow.': 'M을 누르면 지도가 열려요. 아무 곳이나 눌러 나만의 마커를 놓아 보세요.',
  'You can jump with Space. It does nothing, but it is fun.': 'Space로 점프할 수 있어요. 별 쓸모는 없지만 재밌답니다.',
  'That building to the west is the Garage. Step into its ring and a car is yours.': '서쪽의 저 건물이 차고예요. 링 안에 들어가면 차가 생겨요.',
  'Press C anywhere on foot and your car drives over to you.': '걷는 중에 C를 누르면 내 차가 달려와요.',
  'Hold Shift to sprint. Handy on the long roads.': 'Shift를 누르고 있으면 달려요. 긴 길에서 편해요.',
  'The cabinet east of the plaza is a portal to Arcade Planet. Gravity is different up there.': '광장 동쪽의 오락기는 아케이드 행성으로 가는 문이에요. 거기선 중력이 조금 달라요.',
  'Seven games live on the planet. Every building is a game you can really play.': '행성에는 게임이 일곱 개 있어요. 건물마다 진짜로 플레이할 수 있는 게임이에요.',
  'The glowing portal on the planet brings you straight back to the plaza.': '행성의 빛나는 포털을 타면 곧바로 광장으로 돌아와요.',
  'The train circles the whole island. Reach any station and the pass is yours.': '기차는 섬을 한 바퀴 돌아요. 아무 역에나 도착하면 승차권이 생겨요.',
  'The Village station is just south of here. Stand on the platform ring to get on.': '마을 역은 바로 남쪽이에요. 승강장 링에 서면 탈 수 있어요.',
  'The tunnels under the hill hide the train. It comes out the other side, promise.': '언덕 아래 터널 속으로 기차가 숨어요. 반대편으로 꼭 나오니까 걱정 마세요.',
  'Boats leave from the end of this pier. Reach the Harbor Dock and a boat is waiting.': '배는 이 부두 끝에서 출발해요. 항구 부두에 도착하면 배가 기다리고 있어요.',
  'Two small isles lie out east. Someone left a fuel cell on each, I hear.': '동쪽 바다에 작은 섬이 두 개 있어요. 섬마다 연료 전지가 놓여 있다더군요.',
  'Three fuel cells power the rocket on the Launch Pad. Study Isle, Lighthouse Isle and Sky Isle.': '연료 전지 세 개면 발사대의 로켓이 움직여요. 스터디 섬, 등대 섬, 하늘 섬에 있어요.',
  'Pilots need a licence. Visit all five village signs, then go to the Airstrip in the west.': '조종사는 면허가 필요해요. 마을 표지 다섯 곳을 모두 들른 다음 서쪽 활주로로 가세요.',
  'Fuel cells glow green. Find three and the rocket is yours.': '연료 전지는 초록색으로 빛나요. 세 개를 모으면 로켓이 당신 거예요.',
  'The Sky Isle is high up in the north-west. Land on the pad to find a cell and the observatory.': '하늘 섬은 북서쪽 높은 곳에 있어요. 착륙장에 내리면 연료 전지와 천문대가 있어요.',
  'Nice pet! Pets follow you around, and sit when you stop.': '귀여운 친구네요! 펫은 따라다니다가 멈추면 얌전히 앉아요.',
  'Say hi on Discord. The beacon is south-east of the plaza. Feedback is very welcome.': 'Discord에 인사하러 오세요. 광장 남동쪽의 신호탑이에요. 피드백은 언제나 환영이에요.',
  'The PSEUDO obelisk is to the west. It opens the wiki for my favourite game.': '서쪽의 PSEUDO 오벨리스크는 제가 제일 좋아하는 게임의 위키로 이어져요.',
  'DevLog and Projects are the two buildings up north. Worth a visit.': '북쪽의 두 건물이 DevLog와 Projects예요. 들러 볼 만해요.',
  'Purple crystals are waypoints. Touch one and it joins your map for fast travel.': '보라색 수정은 웨이포인트예요. 닿으면 지도에 추가되고 빠른 이동을 할 수 있어요.',
  'The lake in the middle has a few ducks. Okay, no ducks yet.': '가운데 호수에는 오리가 몇 마리 있어요. 아, 아직은 없네요.',
})
PATTERNS.unshift([/^Talk to (.+)$/, (m, t) => `${t(m[1])}에게 말 걸기`])

// Crash, God mode (world/crash.js, ui.js)
Object.assign(KO, {
  'Crashed! Back to the Plaza.': '충돌! 광장으로 돌아갑니다.',
  'God mode': '신 모드',
  'God mode is on. Switch it off under Settings.': '신 모드가 켜졌어요. 설정에서 끌 수 있어요.',
})

// Vehicle camera views (engine/views.js). The hints of all four vehicles end in " · 1 2 3 view": one pattern covers them.
Object.assign(KO, {
  'First person view': '1인칭 시점', 'Top view': '탑뷰 시점', 'Free camera': '자유 시점', 'View': '시점', 'Change camera view': '시점 바꾸기',
})
PATTERNS.unshift([/^(.+) · 1 2 3 view$/, (m, t) => `${t(m[1])} · 1 2 3 시점`])

// Cosmetic quests, rotation and time control (world/quests.js, character.js)
Object.assign(KO, {
  'Quest complete: Good Neighbour': '퀘스트 완료: 좋은 이웃',
  'Good Neighbour': '좋은 이웃',
  'Quest complete: Fuel Finder': '퀘스트 완료: 연료 수집가',
  'Fuel Finder': '연료 수집가',
  'Quest complete: Globetrotter': '퀘스트 완료: 세계 여행자',
  'Globetrotter': '세계 여행자',
  'Quest complete: Road Tripper': '퀘스트 완료: 로드 트리퍼',
  'Road Tripper': '로드 트리퍼',
  'Quest complete: Pathfinder': '퀘스트 완료: 길잡이',
  'Pathfinder': '길잡이',
  'Quest complete: Striker': '퀘스트 완료: 스트라이커',
  'Striker': '스트라이커',
  'Quest complete: Crate Crusher': '퀘스트 완료: 상자 파괴자',
  'Crate Crusher': '상자 파괴자',
  'Quest complete: Night Owl': '퀘스트 완료: 올빼미',
  'Night Owl': '올빼미',
  'Talk to every villager': '마을 사람 모두와 이야기하기',
  'Talk to every villager to unlock': '마을 사람 모두와 이야기하기 하면 해금',
  'Collect all three fuel cells': '연료 전지 세 개 모두 모으기',
  'Collect all three fuel cells to unlock': '연료 전지 세 개 모두 모으기 하면 해금',
  'Visit every place on the island': '섬의 모든 장소 방문하기',
  'Visit every place on the island to unlock': '섬의 모든 장소 방문하기 하면 해금',
  'Ride the car, train, boat and plane once each': '자동차, 기차, 배, 비행기를 한 번씩 타기',
  'Ride the car, train, boat and plane once each to unlock': '자동차, 기차, 배, 비행기를 한 번씩 타기 하면 해금',
  'Find every waypoint': '모든 웨이포인트 찾기',
  'Find every waypoint to unlock': '모든 웨이포인트 찾기 하면 해금',
  'Kick the football 20 m from where it started': '축구공을 처음 위치에서 20 m 차기',
  'Kick the football 20 m from where it started to unlock': '축구공을 처음 위치에서 20 m 차기 하면 해금',
  'Smash 10 crates, barrels or fences with the car': '자동차로 상자·통·울타리 10개 부수기',
  'Smash 10 crates, barrels or fences with the car to unlock': '자동차로 상자·통·울타리 10개 부수기 하면 해금',
  'Be out on the island after 22:00': '22:00 이후 섬 밖에 나와 있기',
  'Be out on the island after 22:00 to unlock': '22:00 이후 섬 밖에 나와 있기 하면 해금',
  'New pet: Cat': '새 펫: 고양이',
  'New pet: Fox': '새 펫: 여우',
  'New hat: Crown': '새 모자: 왕관',
  'New hat: Cap': '새 모자: 캡',
  'New hat: Straw hat': '새 모자: 밀짚모자',
  'New hat: Beanie': '새 모자: 비니',
  'New backpack: Big': '새 배낭: 큰 배낭',
  'New colours: Night set': '새 색상: 밤 색상 세트',
  'Quests': '퀘스트',
  'Finish small quests to unlock outfit options and pets.': '작은 퀘스트를 끝내면 옷차림 옵션과 펫이 해금돼요.',
  'Cheats are on: everything is unlocked.': '치트가 켜져 있어요: 모든 것이 해금되었습니다.',
  'Rotate': '돌리기',
  'Rotate left': '왼쪽으로 돌리기',
  'Rotate right': '오른쪽으로 돌리기',
  'Drag the view to rotate': '화면을 끌어서 돌려요',
  'Time of day': '시간대',
  'Morning': '아침',
  'Noon': '낮',
  'Sunset': '해 질 녘',
  'Night': '밤',
  'Pause time': '시간 멈춤',
  'Resume time': '시간 재개',
})
