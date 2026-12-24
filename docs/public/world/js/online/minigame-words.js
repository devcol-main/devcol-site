export const KO = {
  'You': '나', 'Everyone else left.': '다른 사람이 모두 나갔어요.', 'Car race': '자동차 경주', 'Game of tag': '술래잡기', 'Tag': '술래잡기', 'Go!': '출발!', 'Leave': '나가기', 'Join': '참가', 'Close': '닫기',
  'Race alone': '혼자 달리기', 'Race with others': '같이 달리기', 'Start a game': '게임 시작', 'Join the game': '게임 참가',
  'Two laps of the ring road, through the yellow rings. Up to 6 drivers.': '순환도로를 두 바퀴 돌며 노란 고리를 지나요. 최대 6명.',
  'You need the car first. Walk to the Garage nearby to get it.': '먼저 자동차가 있어야 해요. 가까운 차고까지 걸어가면 받을 수 있어요.',
  'Games give a few coins, up to 200 a day.': '게임을 하면 코인을 조금 받아요. 하루 200개까지예요.',
  'One player is it and tags the others by touching them. After 3 minutes, whoever was it for the shortest time wins.': '술래가 다른 사람을 건드리면 술래가 바뀌어요. 3분 뒤 술래였던 시간이 가장 짧은 사람이 이겨요.',
  '3 to 8 players. Stay inside the red ring: leaving it makes you it.': '3명에서 8명까지. 빨간 원 안에 있으세요. 밖으로 나가면 술래가 돼요.',
  'You are not connected to other players right now.': '지금은 다른 사람과 연결되어 있지 않아요.', 'A game is on right now. Wait for the next one.': '지금 게임이 진행 중이에요. 다음 게임을 기다려 주세요.',
  'You left the race.': '경주에서 나왔어요.', 'The game started without you.': '참가하지 못한 채 게임이 시작됐어요.', 'Tag needs at least 3 players.': '술래잡기는 3명부터 할 수 있어요.',
  'You are it! Tag someone.': '내가 술래예요! 다른 사람을 잡으세요.', 'You are it!': '내가 술래!', 'Tagged! Now run.': '잡았어요! 이제 도망치세요.', 'Stay inside the ring': '원 안에 있으세요',
  'New best time!': '최고 기록!', 'Least time being it wins.': '술래였던 시간이 짧은 순서예요.', 'Waiting for the others': '다른 사람을 기다리는 중',
  'You earned all game coins for today. You can keep playing.': '오늘 받을 수 있는 게임 코인을 모두 받았어요. 계속 놀 수는 있어요.',
  'The connection was lost, so the game ended for you.': '연결이 끊겨서 게임에서 나왔어요.',
}
export const PATTERNS = [
  [/^Race starts in (\d+)$/, m => '경주 시작까지 ' + m[1] + '초'], [/^Tag starts in (\d+)$/, m => '술래잡기 시작까지 ' + m[1] + '초'],
  [/^(\d+) players?(, 3 needed)?$/, m => m[1] + '명' + (m[2] ? ', 3명부터 시작' : '')], [/^Lap (\d)\/(\d)(.*)$/, m => m[1] + '/' + m[2] + '바퀴' + m[3]],
  [/^Your best: (.+)$/, m => '내 최고 기록: ' + m[1]], [/^Finished: (.+)$/, m => '완주: ' + m[1]], [/^You came (\d+)\/(\d+)$/, m => m[2] + '명 중 ' + m[1] + '등'],
  [/^(.+) is it!?$/, m => m[1] + ' 님이 술래예요'], [/^\+(\d+) coins$/, m => '코인 +' + m[1]],
]
