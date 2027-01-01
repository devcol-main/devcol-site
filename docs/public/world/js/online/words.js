// Everything players can say to each other. Only indexes travel over the network, so each reader sees their own language
// and nobody can send text of their own. The one exception is a nickname, which only the server hands out, after its checks. The lists are part of the protocol: append or reword, never reorder or shorten.
export const EMOTES = [ // [icon, name]
  ['👋', 'Wave'], ['😄', 'Laugh'], ['❤️', 'Love'], ['👏', 'Clap'], ['😮', 'Surprise'], ['😢', 'Sad'], ['💃', 'Dance'], ['🎉', 'Cheer'],
]
export const PHRASES = [
  'Hello!', 'Nice to meet you!', 'Follow me!', 'Over here!', 'Wait for me!', 'Shall we go together?',
  'Want to race?', 'Well done!', 'Thank you!', 'Sorry!', 'Just a moment.', 'I have to go. See you!',
]
const ADJ = ['Brave', 'Sunny', 'Quiet', 'Happy', 'Swift', 'Sleepy', 'Clever', 'Gentle', 'Lucky', 'Curious', 'Cozy', 'Bouncy', 'Merry', 'Bright', 'Calm', 'Jolly', 'Tiny', 'Bold', 'Kind', 'Dreamy', 'Speedy', 'Snowy', 'Golden', 'Minty']
const ADJ_KO = ['용감한', '햇살 같은', '조용한', '행복한', '날쌘', '졸린', '똑똑한', '다정한', '운 좋은', '호기심 많은', '포근한', '통통 튀는', '즐거운', '반짝이는', '차분한', '유쾌한', '자그마한', '대담한', '친절한', '꿈꾸는', '재빠른', '눈처럼 흰', '황금빛', '민트색']
const ANIMAL = ['Otter', 'Heron', 'Squirrel', 'Turtle', 'Panda', 'Seal', 'Owl', 'Rabbit', 'Hedgehog', 'Dolphin', 'Penguin', 'Koala', 'Deer', 'Beaver', 'Sparrow', 'Badger', 'Lynx', 'Crab', 'Whale', 'Puffin', 'Alpaca', 'Gecko', 'Robin', 'Moose']
const ANIMAL_KO = ['수달', '왜가리', '다람쥐', '거북이', '판다', '물범', '부엉이', '토끼', '고슴도치', '돌고래', '펭귄', '코알라', '사슴', '비버', '참새', '오소리', '스라소니', '꽃게', '고래', '퍼핀', '알파카', '도마뱀붙이', '울새', '말코손바닥사슴']

export const isName = n => Array.isArray(n) && n.length === 3 && n.every(Number.isInteger) && !!ADJ[n[0]] && !!ANIMAL[n[1]] && n[2] >= 0 && n[2] < 100
export const newName = () => [Math.floor(Math.random() * ADJ.length), Math.floor(Math.random() * ANIMAL.length), Math.floor(Math.random() * 100)]
export const nameText = (n, lang) => (lang === 'ko' ? ADJ_KO[n[0]] + ' ' + ANIMAL_KO[n[1]] : ADJ[n[0]] + ' ' + ANIMAL[n[1]]) + ' ' + n[2]

// The leaderboard's format, as in src/moderation.ts of devcol-world-server. The word check is on the server only.
export const cleanNick = s => String(s).normalize('NFKC').replace(/\s+/g, ' ').trim()
export const isNick = s => typeof s === 'string' && s.length >= 2 && s.length <= 12 && /^[A-Za-z0-9가-힣]+( [A-Za-z0-9가-힣]+)*$/.test(s)

export const KO = {
  'Wave': '손 흔들기', 'Laugh': '웃기', 'Love': '하트', 'Clap': '박수', 'Surprise': '놀람', 'Sad': '슬픔', 'Dance': '춤', 'Cheer': '환호',
  'Hello!': '안녕하세요!', 'Nice to meet you!': '만나서 반가워요!', 'Follow me!': '따라오세요!', 'Over here!': '여기예요!',
  'Wait for me!': '기다려 주세요!', 'Shall we go together?': '같이 갈래요?', 'Want to race?': '경주할래요?', 'Well done!': '잘했어요!',
  'Thank you!': '고마워요!', 'Sorry!': '미안해요!', 'Just a moment.': '잠깐만요.', 'I have to go. See you!': '이만 갈게요. 또 만나요!',
  'Your name': '내 이름 정하기', 'Choose a name': '이름 정하기', 'Save': '저장', 'Use a generated name': '자동 이름 쓰기', '2 to 12 characters': '2~12자',
  'Everyone you play with online sees this name. Do not use your real name.': '온라인에서 함께 노는 모두에게 보이는 이름이에요. 실명은 쓰지 마세요.',
  'Use 2 to 12 letters, Korean syllables or numbers, with single spaces between words.': '한글, 영문, 숫자로 2~12자. 단어 사이는 한 칸만 띄울 수 있어요.',
  'That name cannot be used. Please try another one.': '쓸 수 없는 이름이에요. 다른 이름을 넣어 주세요.',
  'Other players reported your name. A generated name is shown until it has been reviewed.': '다른 사람들이 이름을 신고했어요. 확인이 끝날 때까지 자동 이름으로 보여요.',
  'Your last name was removed. Please choose another one.': '쓰던 이름이 삭제됐어요. 다른 이름을 정해 주세요.',
  'You tried many names today. Please try again tomorrow.': '오늘은 이름을 여러 번 바꿨어요. 내일 다시 시도해 주세요.',
  'Too many requests. Try again in a minute.': '요청이 너무 많아요. 1분 뒤 다시 시도해 주세요.', 'Could not reach the server. Please try again.': '서버에 연결할 수 없어요. 다시 시도해 주세요.',
  'Sign in again to change your name.': '이름을 바꾸려면 다시 로그인해 주세요.', 'Sign in from the menu to choose your own name.': '메뉴에서 로그인하면 이름을 직접 정할 수 있어요.',
  'You play under a generated name again.': '다시 자동 이름을 써요.',
  'Report name': '이름 신고', 'Reported': '신고함', 'Thank you. Names with several reports are hidden and reviewed.': '고마워요. 여러 번 신고된 이름은 숨기고 확인해요.', 'Could not send the report. Try again in a minute.': '신고하지 못했어요. 1분 뒤 다시 시도해 주세요.',
  'Online': '온라인', 'Emotes and phrases': '이모트와 문구', 'Solo': '혼자', 'Solo play': '혼자 플레이', 'Connecting...': '연결 중...',
  'You are on your own right now. Trying to reconnect.': '지금은 혼자 플레이 중이에요. 다시 연결하고 있어요.',
  'Solo play is on. Nobody sees you and nothing is sent.': '혼자 플레이가 켜져 있어요. 다른 사람에게 보이지 않고 아무것도 보내지 않아요.',
  'You appear as': '내 이름', 'Another name': '다른 이름', 'Players here': '함께 있는 사람', 'Nobody else is here yet. Send a friend the invite link.': '아직 아무도 없어요. 친구에게 초대 링크를 보내 보세요.',
  'Copy invite link': '초대 링크 복사', 'Invite link copied.': '초대 링크를 복사했어요.', 'Select the link and copy it.': '링크를 선택해서 복사하세요.',
  'Friends who open the link join this room while it has space.': '자리가 있으면 링크를 연 친구가 이 방으로 들어와요.',
  'Hide': '숨기기', 'Show': '보이기', 'Hidden players disappear only for you, until you reload the page.': '숨긴 사람은 나에게만 안 보이고, 페이지를 새로 열면 다시 보여요.',
  'Cannot reach other players. You can keep playing solo.': '다른 플레이어와 연결할 수 없어요. 혼자 계속 플레이할 수 있어요.',
  'Connected again.': '다시 연결됐어요.', 'Every room is full. You can keep playing solo.': '모든 방이 가득 찼어요. 혼자 계속 플레이할 수 있어요.',
  'The World was updated. Reload the page to play online.': 'World가 업데이트됐어요. 온라인으로 플레이하려면 페이지를 새로 여세요.',
  'That room is full or empty now, so you joined another one.': '초대받은 방이 가득 찼거나 비어 있어서 다른 방에 들어왔어요.',
  'Solo play is on. Turn it off under Online to join your friend.': '혼자 플레이가 켜져 있어요. 친구와 만나려면 온라인 메뉴에서 끄세요.',
}
export const PATTERNS = [
  [/^Saved\. Others see you as (.+)\.$/, m => `저장했어요. 다른 사람에게 ${m[1]}(으)로 보여요.`],
  [/^Players here (\d+)\/(\d+)$/, m => `함께 있는 사람 ${m[1]}/${m[2]}`],
]
