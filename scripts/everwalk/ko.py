# -*- coding: utf-8 -*-
"""everwalk.app 을 한국어로 내보낼 때(LANG = 'kr', 2026-11-17 대표 결정: 국내용 · 반려동물 전용) 이 저장소에만 있는 영어 화면(로그인 · 탈퇴 · 첫 화면 · 돌봄 기록 겉)을 한국어로 바꿉니다.
영어 원본은 그대로 두었습니다 — build.py 의 LANG 을 'en' 으로 돌리면 예전 영어판이 다시 만들어집니다."""
import re
KO = {
 # 로그인
 '6-digit code': '6자리 코드', 'An account with this email already exists. Try signing in.': '이 이메일로 만든 계정이 이미 있습니다. 로그인해 보시길 바랍니다.',
 'Check your email and open the link we sent to finish signing up.': '보내 드린 메일의 링크를 열면 가입이 끝납니다.', 'Choose a new password': '새 비밀번호 정하기',
 'Choose your year of birth.': '태어난 해를 골라 주시길 바랍니다.', 'Choose…': '고르기', 'Continue': '계속', 'Continue with Google': 'Google 로 계속하기', 'Create account': '계정 만들기',
 'Create an account': '계정 만들기', 'Create your account': '계정 만들기', 'Creating your account': '계정을 만들고 있습니다', 'Email': '이메일', 'Email me a reset link': '재설정 링크 받기',
 'Enter the 6-digit code from your authenticator app.': '인증 앱에 보이는 6자리 코드를 입력해 주시길 바랍니다.', 'Enter the 6-digit code.': '6자리 코드를 입력해 주시길 바랍니다.',
 'Enter your email and a password of 8 or more characters.': '이메일과 8자 이상의 비밀번호를 입력해 주시길 바랍니다.', 'Enter your email and password.': '이메일과 비밀번호를 입력해 주시길 바랍니다.',
 "Enter your email and we'll send you a link to choose a new password.": '이메일을 입력하시면 새 비밀번호를 정하는 링크를 보내 드립니다.', 'Enter your email.': '이메일을 입력해 주시길 바랍니다.',
 'Forgot your password?': '비밀번호를 잊으셨나요?', "If an account exists for that email, we've sent a reset link.": '그 이메일로 만든 계정이 있으면 재설정 링크를 보내 드렸습니다.',
 "New accounts aren't open yet. You can still walk without signing in.": '아직 새 계정을 받지 않습니다. 로그인하지 않고도 걸을 수 있습니다.', 'One more step': '한 단계만 더', 'Password': '비밀번호', 'Password (8 or more characters)': '비밀번호 (8자 이상)', 'New password (8 or more characters)': '새 비밀번호 (8자 이상)',
 'Please agree to the Terms of Service and Privacy Policy.': '이용약관과 개인정보 처리방침에 동의해 주시길 바랍니다.', 'Please confirm your email first.': '먼저 이메일 확인을 마쳐 주시길 바랍니다.',
 'Reset your password': '비밀번호 다시 정하기', 'Save new password': '새 비밀번호 저장', 'Save your companion and pick up where you left off on any device.': '아이를 저장해 두면 어느 기기에서든 이어서 만날 수 있습니다.',
 'Sign in': '로그인', 'Sign in to bring back your saved companion, star pieces, and items.': '로그인하면 저장한 아이와 별조각, 아이템을 다시 불러옵니다.', 'Sign in · Everwalk': '로그인 · Everwalk',
 "Sorry, you can't create an Everwalk account right now.": '죄송합니다. 지금은 Everwalk 계정을 만들 수 없습니다.', 'Taking you to the meadow': '들판으로 가고 있습니다',
 'Tell us a little about you to finish setting up your account.': '계정을 만들려면 아래 내용을 확인해 주시길 바랍니다.', "That code didn't match. Try the newest code.": '코드가 맞지 않습니다. 가장 새로 나온 코드를 입력해 주시길 바랍니다.',
 "That email or password doesn't match.": '이메일이나 비밀번호가 맞지 않습니다.', 'Two-step verification': '2단계 인증', 'Use 8 or more characters.': '8자 이상으로 정해 주시길 바랍니다.',
 'Walk without signing in': '로그인하지 않고 걷기', "We couldn't connect. Please try again in a moment.": '연결하지 못했습니다. 잠시 뒤에 다시 해 보시길 바랍니다.',
 "We couldn't create your account. Please try again in a moment.": '계정을 만들지 못했습니다. 잠시 뒤에 다시 해 보시길 바랍니다.', "We couldn't save that password. Try a different one.": '그 비밀번호를 저장하지 못했습니다. 다른 비밀번호로 해 보시길 바랍니다.',
 # 탈퇴
 'A feature I need is missing': '필요한 기능이 없습니다', 'Account deleted': '계정을 지웠습니다', "Anything you'd like us to know?": '남기고 싶은 말씀이 있으면 적어 주시길 바랍니다', 'Back to Everwalk': 'Everwalk 로 돌아가기',
 'Checking your sign-in': '로그인 상태를 확인하고 있습니다', 'Delete account · Everwalk': '탈퇴 · Everwalk', 'Delete my account': '탈퇴하기', 'Delete your account': '탈퇴', 'Errors or slowness': '오류가 나거나 느립니다',
 "I don't use it much anymore": '잘 쓰지 않게 되었습니다', 'I keep my records another way': '다른 방법으로 기록합니다', "It's hard to use": '쓰기 어렵습니다', 'Optional — choose any that apply': '선택 · 해당하는 것을 골라 주시길 바랍니다',
 'Privacy concerns': '개인정보가 걱정됩니다', 'Sign in first, then you can delete your account here.': '먼저 로그인하시면 여기에서 탈퇴할 수 있습니다.', 'Sign in to continue': '로그인하고 계속하기', 'Something else': '그 밖의 이유',
 "To prevent abuse, the same email address can't sign up again for 7 days.": '악용을 막기 위해 같은 이메일로는 7일 동안 다시 가입할 수 없습니다.', 'Too many notifications': '알림이 너무 많습니다',
 "We couldn't delete the account. Please try again, or email admin@datasmith.co.kr.": '계정을 지우지 못했습니다. 다시 해 보시거나 admin@datasmith.co.kr 로 메일을 보내 주시길 바랍니다.', 'Why are you leaving?': '떠나시는 이유를 알려 주시겠습니까?',
 'Your account and records have been deleted. Thank you for walking with us.': '계정과 기록을 모두 지웠습니다. 함께 걸어 주셔서 고맙습니다.', 'Your answer is kept without your name or email, and is only used to improve Everwalk.': '답변은 이름·이메일 없이 보관하며 Everwalk 를 고치는 데에만 씁니다.',
 'your account': '내 계정',
 # 첫 화면
 'A quiet meadow to walk side by side again, and a run across Tailstar.': '다시 나란히 걷는 조용한 들판, 그리고 댕댕별 달리기.', 'Back': '뒤로', 'Care for the pet beside you': '곁에 있는 아이 돌보기',
 'Care records are free during the open beta, and this may change.': 'Everwalk Care 는 BETA 기간 동안 무료이며, 바뀔 수 있습니다.', 'Choose where to go': '갈 곳 고르기', 'How would you like to spend time together?': '어떻게 함께 시간을 보내시겠습니까?',
 'NEW': 'NEW', 'OPEN BETA': 'BETA', 'Run through the First Meeting Forest and gather memory stars to open the Reunion Gate.': '첫 만남의 숲을 달리며 추억의 별을 모아 만남의 문을 엽니다.',
 'The Meadow': '들판에서 함께 걷기', 'Walk side by side with your pet in a quiet 3D meadow, and meet others there.': '조용한 들판에서 아이와 나란히 걷고, 다른 보호자도 만납니다.', 'Walk with a pet who became a star': '별이 된 아이와 걷기',
 'Walks, meals, vaccines, weight and medication in one place.': '산책 · 식사 · 접종 · 체중 · 투약을 한곳에서 기록합니다.', 'Where would you like to go today?': '오늘은 어디로 가시겠습니까?', 'About Everwalk': 'Everwalk 소개', 'Terms': '이용약관', 'Privacy': '개인정보 처리방침',
 # 돌봄 기록 겉
 'Care records are for accounts that have agreed to the Everwalk Terms and Privacy Policy. Please sign in again to finish that step.': 'Everwalk Care 는 이용약관과 개인정보 처리방침에 동의한 계정으로 쓸 수 있습니다. 다시 로그인해 그 단계를 마쳐 주시길 바랍니다.',
 'Care records are not open yet': 'Everwalk Care 가 아직 열리지 않았습니다', 'Everwalk · Care': 'Everwalk Care', 'Please try again in a moment.': '잠시 뒤에 다시 해 보시길 바랍니다.',
 'This account uses two-step verification. Please sign in again and enter your code.': '이 계정은 2단계 인증을 씁니다. 다시 로그인해 코드를 입력해 주시길 바랍니다.', 'Try again': '다시 하기', 'Go to sign-in': '로그인하러 가기', 'Optional': '선택', 'Two-step verification needed': '2단계 인증이 필요합니다',
 'We are getting care records ready. Please check back soon.': 'Everwalk Care 를 준비하고 있습니다. 조금 뒤에 다시 와 주시길 바랍니다.', 'We could not reach the server': '서버에 닿지 못했습니다',
 'Your connection may be unstable, or the server is not answering right now. Please try again in a moment.': '연결이 불안정하거나 서버가 지금 답하지 않습니다. 잠시 뒤에 다시 해 보시길 바랍니다.', 'Your connection may be unstable. Please try again in a moment.': '연결이 불안정할 수 있습니다. 잠시 뒤에 다시 해 보시길 바랍니다.',
 'Units: metric + lb · mi (tap for metric only)': '단위: 미터법 + lb · mi (누르면 미터법만)', 'Units: metric only (tap to also show lb · mi)': '단위: 미터법만 (누르면 lb · mi 도 함께)',
 'Care records · Everwalk': 'Everwalk Care', 'Delete account': '탈퇴', 'Meadow': '별이 된 아이와 걷기', 'Sign out': '로그아웃', 'Menu': '메뉴',
 'Walks, meals, vaccines, weight and medication for the pet beside you, in one place.': '곁에 있는 아이의 산책 · 식사 · 접종 · 체중 · 투약을 한곳에서 기록합니다.',
}
def ko(s):
    for k in sorted(KO, key=len, reverse=True):
        v = KO[k]
        s = re.sub(r'>(\s*)' + re.escape(k) + r'(\s*)<', lambda m: '>' + m.group(1) + v + m.group(2) + '<', s)
        for a, b in (("'", "'"), ('"', '"')):
            if a == "'" and "'" in k: continue
            s = s.replace(a + k + b, a + (v.replace("'", "\\'") if a == "'" else v) + b)
    return s
def left(s):
    """한국어로 바꾼 뒤에도 남은 영어 문장(눈에 보일 만한 것)을 찾아 돌려줍니다 — 만들기를 멈추지는 않고 알려 주기만 합니다."""
    s = re.sub(r'<script[\s\S]*?</script>|<style[\s\S]*?</style>|<!--[\s\S]*?-->', '', s)
    return [t.strip() for t in re.findall(r'>([^<>]*[A-Za-z]{4,} [A-Za-z]{3,}[^<>]*)<', s)]
