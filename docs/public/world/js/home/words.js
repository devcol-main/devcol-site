// Korean for js/home (see engine/i18n.js). Item names live in data.js.
import { ALL } from './data.js'
export const KO = {
  'Bag': '가방', 'Collection': '도감', 'Coins': '코인', 'coins': '코인', 'Shop': '상점', 'Buy': '사기', 'Sell': '팔기', 'Seeds': '씨앗', 'Furniture': '가구', 'Only today': '오늘만 파는 물건',
  'Fish': '물고기', 'Shells': '조개', 'Fruit': '과일', 'Flowers': '꽃', 'Sea': '바다', 'Beach': '해변', 'Island': '섬', 'All day': '하루 종일', 'Daytime': '낮', ' days': '일',
  'Indoors': '실내용', 'Outdoors': '야외용', 'Anywhere': '어디나',
  'Your bag is empty. Pick up shells, fruit and flowers, or fish by the water.': '가방이 비어 있어요. 조개와 과일, 꽃을 줍거나 물가에서 낚시해 보세요.',
  'Saved in this browser only. Clearing browser data also erases your island.': '이 브라우저에만 저장돼요. 브라우저 데이터를 지우면 내 섬도 사라져요.',
  'Demo mode: nothing here is saved.': '데모 모드: 여기 있는 것은 저장되지 않아요.',
  'Your island is saved in this browser only. Clearing browser data erases it.': '내 섬은 이 브라우저에만 저장돼요. 브라우저 데이터를 지우면 사라져요.',
  'This island was saved by a newer version. Reload the page.': '더 새로운 버전에서 저장한 섬이에요. 페이지를 새로고침해 주세요.',
  'Page complete.': '이 쪽을 다 모았어요.', 'Complete the page:': '다 모으면:',
  'Not enough coins.': '코인이 모자라요.', 'Your bag cannot hold more of these.': '이건 더 담을 수 없어요.', 'Bought:': '샀어요:', 'Sold:': '팔았어요:',
  'Sell everything gathered': '모은 것 모두 팔기', 'Everything you gathered is sold.': '모은 것을 모두 팔았어요.', 'You have nothing to sell yet.': '아직 팔 것이 없어요.',
  'Request of the day': '오늘의 부탁', 'Could you bring me this today?': '오늘 이것 좀 가져다줄래요?', 'Hand over': '건네기',
  'Thank you! That was exactly what I needed. Come back tomorrow.': '고마워요! 딱 필요했던 거예요. 내일 또 와 주세요.', 'A new day starts at 00:00 UTC.': '새 하루는 오전 9시(한국 시간)에 시작돼요.',
  'It lives in the sea.': '바다에 살아요.', 'It lives in the lake.': '호수에 살아요.', 'Look along the beach.': '해변을 둘러보세요.', 'Look around the island.': '섬을 둘러보세요.',
  'Seeds, furniture, and a fair price': '씨앗과 가구를 팔고, 모은 것도 사요', 'Open shop': '상점 열기',
  'Cast a line': '낚싯대 던지기', 'Pull!': '당기기!', 'Reel in': '거두기', 'Wait until the float goes under': '찌가 물에 잠길 때까지 기다리세요', 'It got away. Pull when the float goes under.': '놓쳤어요. 찌가 잠기면 당기세요.',
  'Rowing boat': '나룻배', 'To your own island': '내 섬으로 가는 배', 'Row to my island': '내 섬으로 가기', 'Row back': '돌아가기', 'Go inside': '집에 들어가기', 'Go outside': '밖으로 나가기',
  'Go to my island': '내 섬으로 가기', 'Back to the main island': '공용 섬으로 돌아가기', 'Plant': '심기', 'You have no seeds. The shop on the plaza sells them.': '씨앗이 없어요. 광장 상점에서 팔아요.', 'Buy this plot': '이 밭 사기',
  'This island is yours. Plant seeds in the field, water them once a day, and press Decorate to place furniture.': '이 섬은 내 섬이에요. 밭에 씨앗을 심고 하루에 한 번 물을 주세요. 꾸미기를 누르면 가구를 놓을 수 있어요.',
  'Decorate': '꾸미기', 'Done': '끝내기', 'Rotate': '돌리기', 'Place': '놓기', 'Cancel': '취소', 'Move': '옮기기', 'Put away': '치우기', 'Roof colour': '지붕 색',
  'It does not fit here': '여기에는 놓을 수 없어요', 'This place is full. Put something away first.': '더 놓을 수 없어요. 먼저 하나를 치워 주세요.',
  'No outdoor furniture in your bag. The shop on the plaza sells some.': '가방에 야외용 가구가 없어요. 광장 상점에서 팔아요.', 'No indoor furniture in your bag. The shop on the plaza sells some.': '가방에 실내용 가구가 없어요. 광장 상점에서 팔아요.',
  'Erase my island': '내 섬 지우기', 'Erase your island, bag, coins and collection for good?': '내 섬, 가방, 코인, 도감을 완전히 지울까요?', 'Yes, erase': '네, 지울게요', 'Your island was erased. A new one is ready.': '섬을 지웠어요. 새 섬이 준비됐어요.',
}
const ko = Object.fromEntries(ALL.map(i => [i.name, i.ko]))
export const PATTERNS = [
  [/^Pick up (.+)$/, m => (ko[m[1]] || m[1]) + ' 줍기'],
  [/^New in your collection: (.+)$/, m => '도감에 새로 기록: ' + (ko[m[1]] || m[1])],
  [/^Got: (.+) ×(\d+)$/, m => '얻었어요: ' + (ko[m[1]] || m[1]) + ' ×' + m[2]],
  [/^Water (.+)$/, m => (ko[m[1]] || m[1]) + ' 물주기'], [/^Harvest (.+)$/, m => (ko[m[1]] || m[1]) + ' 수확'], [/^(\d+) coins$/, m => m[1] + ' 코인'],
  [/^Got: (.+)$/, m => '얻었어요: ' + (ko[m[1]] || m[1])],
  [/^Collection page complete! You got: (.+)$/, m => '도감 한 쪽 완성! 받은 것: ' + (ko[m[1]] || m[1])],
]
