import { ALL } from '../home/data.js'
const item = n => (ALL.find(i => i.name === n) || {}).ko || n

export const KO = {
  'A friend': '친구', 'Your island': '내 섬', 'Send home': '내보내기', 'Leave this island': '이 섬에서 나가기', 'Invite friends': '친구 초대', 'Friends on your island': '내 섬에 온 친구',
  'Your gate is open in another tab.': '다른 탭에서 문을 열어 두었어요.', 'Your island gate is closed.': '내 섬의 문을 닫았어요.', 'You left, so your island gate is closed.': '섬을 떠나서 문이 닫혔어요.',
  'Sign in again to open your island.': '섬을 열려면 다시 로그인해 주세요.', 'Could not open the gate. Please try again.': '문을 열지 못했어요. 다시 시도해 주세요.',
  "You are visiting a friend's island. Look around, and water their crops: each one you water gives them one more to harvest.": '친구의 섬에 왔어요. 구경하면서 작물에 물을 주세요. 물을 준 작물은 친구가 하나 더 수확해요.',
  'The owner is back.': '섬 주인이 돌아왔어요.', 'The owner lost the connection. The island closes in a minute unless they return.': '섬 주인의 연결이 끊겼어요. 돌아오지 않으면 1분 뒤에 문이 닫혀요.',
  'That island is full right now.': '지금 그 섬은 자리가 없어요.', 'The owner sent you home. You can visit again when they open a new gate.': '섬 주인이 내보냈어요. 주인이 문을 다시 열면 갈 수 있어요.',
  'The island gate was closed.': '섬의 문이 닫혔어요.', 'That island is closed. Ask your friend for a new link.': '닫힌 섬이에요. 친구에게 새 링크를 받아 주세요.',
  'Your gate is open. It closes when you leave the island.': '문이 열려 있어요. 섬을 떠나면 닫혀요.', 'Close the gate': '문 닫기', 'Open the gate': '문 열기', 'Opening...': '여는 중...',
  'Turn solo play off to invite friends.': '친구를 초대하려면 혼자 플레이를 끄세요.', 'Opening your island is not available here.': '여기서는 섬을 열 수 없어요.',
  'Sign in to open your island to friends. They do not need an account.': '친구에게 섬을 열려면 로그인하세요. 친구는 계정이 없어도 돼요.', 'Sign in with Discord': 'Discord로 로그인',
  'Open the gate and share the link. Up to 7 friends can look around and water your crops. They cannot move or take anything.': '문을 열고 링크를 보내세요. 친구 7명까지 구경하고 물을 줄 수 있어요. 물건을 옮기거나 가져갈 수는 없어요.',
  'Friends who open the link visit this island while its gate is open.': '문이 열려 있는 동안 링크를 연 친구가 이 섬에 와요.',
  'Solo play is on. Turn it off under Online and open the link again.': '혼자 플레이가 켜져 있어요. 온라인 메뉴에서 끄고 링크를 다시 여세요.',
}
export const PATTERNS = [
  [/^(.+) watered your (.+): one more to harvest!$/, m => m[1] + '님이 ' + item(m[2]) + '에 물을 줬어요. 하나 더 수확해요!'],
]
