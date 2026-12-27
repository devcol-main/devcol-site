export const KO = {
  'Play on other devices': '다른 기기에서 이어 하기', 'Sign in with Discord': 'Discord로 로그인', 'Sign out': '로그아웃', 'Delete my data': '내 데이터 삭제', 'Yes, delete': '네, 삭제할게요',
  'Optional. Sign in to keep your progress and island on every device. Everything works without it.': '선택 사항이에요. 로그인하면 탐험 진행과 내 섬이 모든 기기에서 이어져요. 로그인하지 않아도 전부 할 수 있어요.',
  'Signed in. Syncs automatically.': '로그인했어요. 자동으로 저장돼요.', 'Signed in. Your progress now follows you to other devices.': '로그인했어요. 이제 다른 기기에서도 이어 할 수 있어요.',
  'Two islands are waiting for your choice.': '어느 섬을 남길지 골라 주세요.', 'Choose an island': '섬 고르기', 'Which island do you want to keep?': '어느 섬을 남길까요?', 'Nothing to choose.': '고를 것이 없어요.',
  'Your island was changed on this device and on another one. Only one can stay. Your exploration progress is kept from both.': '이 기기와 다른 기기에서 섬이 따로 바뀌었어요. 하나만 남길 수 있어요. 탐험 진행은 양쪽 모두 합쳐져요.',
  'This device': '이 기기', 'Your account': '내 계정', 'Keep this one': '이 섬 남기기', 'You can close this and decide later. Until then your island is saved on this device only.': '닫고 나중에 정해도 돼요. 그때까지 섬은 이 기기에만 저장돼요.',
  'Delete your progress, island and name from our server and sign out everywhere?': '서버에 있는 진행, 섬, 이름을 삭제하고 모든 기기에서 로그아웃할까요?',
  'Your data on our server is deleted. This device keeps its own copy.': '서버의 데이터를 삭제했어요. 이 기기의 저장은 그대로예요.',
  'We store your Discord user ID, your World progress, your island and the name you choose here. No email, no Discord username.': 'Discord 사용자 ID, World 진행, 내 섬, 여기서 정한 이름을 저장해요. 이메일과 Discord 사용자 이름은 저장하지 않아요.', 'Privacy policy': '개인정보 처리방침',
  'Opening Discord...': 'Discord를 여는 중...', 'Signing in...': '로그인하는 중...', 'Sign-in was cancelled.': '로그인을 취소했어요.', 'Sign-in did not work. Please try again.': '로그인하지 못했어요. 다시 시도해 주세요.',
  'You are offline. Try again when you are connected.': '오프라인이에요. 연결된 뒤 다시 시도해 주세요.', 'Too many requests. Trying again later.': '요청이 너무 많아요. 나중에 다시 시도할게요.',
  'Could not reach the save server. Everything is still saved on this device.': '저장 서버에 연결할 수 없어요. 이 기기에는 그대로 저장돼 있어요.',
  'The save server did not accept this. Reload the page and try again.': '저장 서버가 받지 않았어요. 페이지를 새로고침한 뒤 다시 시도해 주세요.', 'The saved island comes from a newer version. Reload the page.': '저장된 섬이 더 새로운 버전이에요. 페이지를 새로고침해 주세요.',
  'Signed out. Sign in again to keep syncing.': '로그아웃됐어요. 계속 이어 하려면 다시 로그인해 주세요.', 'Signed out. Sign in again to delete your data.': '로그아웃됐어요. 삭제하려면 다시 로그인해 주세요.',
}
export const PATTERNS = [
  [/^(\d+) pieces placed$/, m => '놓은 가구 ' + m[1] + '개'], [/^(\d+) in the collection$/, m => '도감 ' + m[1] + '종'], [/^(\d+) crops growing$/, m => '자라는 작물 ' + m[1] + '칸'],
]
