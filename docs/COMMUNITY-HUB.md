# 공용 커뮤니티 (SQL 1054)

이용자가 닉네임으로 글·댓글·좋아요를 나누는 공용 커뮤니티의 DB와 관리자 화면이에요.
화면(이용자용)은 이 문서 범위가 아니고, 아래 함수를 호출해서 만들어요.

## 구조

| 이름 | 설명 |
|---|---|
| community_profiles | 닉네임(2~12자, 대소문자 무시 유일)·소개·사진 경로·동의 버전. 이메일·실명은 없어요 |
| community_categories | 글 분류. 쓰기는 최고관리자만 |
| community_threads / community_comments / community_likes | 글 · 댓글 · 좋아요. 글·댓글 상태는 ok / hidden / deleted |
| community_hub_reports | 글·댓글·프로필 신고와 처리 기록 |
| 버킷 community-avatars | 프로필 사진. 공개 읽기, 1MB 이하, jpeg·png·webp, 경로 `<내 uid>/<파일명>` |

- 표는 RLS를 켜고 직접 접근을 모두 막았어요. 아래 함수로만 읽고 써요. 함수는 로그인한 사용자(authenticated)만 실행할 수 있어요.
- 목록·상세에는 계정 ID와 이메일이 내려가지 않아요. 닉네임과 사진 경로만 보여요.
- 닉네임은 Workout 커뮤니티(wk_community)와도 겹치지 않아요. 내 Workout 닉네임은 `community_my_profile()`의 `suggest_nick`으로 제안해요.
- 글·댓글은 1034의 검사(cm_screen)를 거쳐요. 욕설이면 BAD_BODY, 전화번호 등은 가려서 저장해요. 1034 제재(cm_restricted) 중이면 RESTRICTED예요.
- 도배 제한: 글 1분에 5개, 댓글 1분에 10개, 신고 1시간에 10건(RATE_LIMITED).

## 함수

이용자용
- `community_my_profile()` · `community_profile_save(p_nick, p_bio, p_avatar_path, p_consent_ver)`
- `community_categories()`
- `community_feed(p_category, p_before, p_limit)` · `community_thread(p_id)`
- `community_thread_add(p_category, p_body)` · `community_thread_delete(p_id)`
- `community_comment_add(p_thread, p_body)` · `community_comment_delete(p_id)` · `community_like_toggle(p_thread)`
- `community_report(p_kind, p_id, p_code, p_reason)` — 프로필 신고는 p_id에 그 사람의 글 또는 댓글 id를 넘겨요(화면에 계정 ID가 없어서예요)

최고관리자용
- `community_admin_categories()` · `community_admin_category_save(p_id, p_name, p_sort, p_active)` · `community_admin_category_delete(p_id)`
- `community_hub_admin_reports(p_status)` · `community_hub_admin_act(p_id, p_action, p_note)`

오류 코드: NEED_LOGIN · NEED_PROFILE · NICK_INVALID · NICK_TAKEN · CONSENT_REQUIRED · RESTRICTED · BAD_BODY · NOT_FOUND · NO_PERMISSION · RATE_LIMITED

## SQL 순서

1. (이미 적용) 1018 Workout 커뮤니티 — 있으면 닉네임을 함께 검사해요. 없어도 돼요
2. 1034 커뮤니티 정책 시행(제재·글 검사·처리 이력) — 필수
3. **1054-community-hub.sql** — Supabase SQL Editor에서 전체 실행. 다시 실행해도 안전해요
4. 1040-complete-backup.sql — 다시 실행해요. community_categories가 제외 목록(운영자 설정)에 들어 있어서, 실행해야 통합 백업에 반영돼요

## 롤백

`sql/1054-community-hub-rollback.sql`을 실행해요. 프로필·글·댓글·좋아요·신고가 모두 지워지고 되돌릴 수 없어요. 필요한 기록은 먼저 백업해 주세요.
사진 버킷은 파일이 남아 있으면 지울 수 없어서, Storage에서 `community-avatars`를 비운 뒤 롤백 파일의 주석 줄을 풀어 실행해요.

## 운영 방법

- 관리자 화면: `admin-community.html`의 「공용 커뮤니티」 구역(최고관리자만).
  - 분류: 추가 · 이름/순서 수정 · 숨김/보이기 · 삭제. 글이 있는 분류는 삭제하지 않고 숨김으로 바꿔요.
  - 신고: 대상 내용 일부·사유·상태를 보고 「숨기기 / 삭제 / 기각」을 눌러요. 같은 대상의 미처리 신고는 함께 처리돼요.
  - 프로필 신고의 「숨기기」는 소개와 사진 경로를 비워요. 프로필 삭제는 없어요.
- 처리 기록은 1034의 처리 이력(community_audit)에 `hub_` 로 시작하는 이름으로 남고, 관리자 화면 위쪽 「처리 이력」에서 볼 수 있어요.
- 제재(경고·글쓰기 제한·이용 정지)는 기존 1034 방식 그대로예요. 제한 중인 이용자는 글·댓글을 쓸 수 없어요.
- 이용자가 지운 글·댓글은 status만 deleted로 바뀌고 내용은 DB에 남아요. 완전히 지워야 하면 운영자가 DB에서 직접 지워요.

## 회원 탈퇴와 사진 파일

회원이 탈퇴하면 프로필·글·댓글·좋아요는 함께 지워지지만, Storage의 사진 파일(`community-avatars/<uid>/`)은 자동으로 지워지지 않아요. 탈퇴 처리 때 별도로 삭제해야 해요.
