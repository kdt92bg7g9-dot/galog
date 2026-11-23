// @ts-nocheck
// DATASMITH 가입·로그인 메일 문구 미리 받기(2026-11-15 대표 지시)
// · Supabase 인증 메일 6종(가입 확인·초대·로그인 링크·이메일 변경·비밀번호 재설정·본인 확인)을 우리 메일(SMTP)로 「미리보기」 발송합니다.
// · 링크는 실제 인증 링크가 아니라 홈 주소입니다(눌러도 아무 것도 바뀌지 않음). 번호도 예시 값입니다.
// · 부르는 곳: 데이터베이스(net.http_post)가 notify-run 과 같은 비밀 머리글(x-cron-secret)로만 부릅니다. 그 밖의 호출은 거절합니다.
// · 배포: verify_jwt=false (비밀 머리글로 확인)
import nodemailer from 'npm:nodemailer@6.9.13';
import { createClient } from 'npm:@supabase/supabase-js@2';
const SB_URL = Deno.env.get('SUPABASE_URL') || '', SB_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const HOST = Deno.env.get('SMTP_HOST') || 'smtppro.zoho.com', PORT = Number(Deno.env.get('SMTP_PORT') || 465);
const USER = Deno.env.get('SMTP_USER') || '', PASS = Deno.env.get('SMTP_PASS') || '';
const FROM_ADDR = Deno.env.get('SMTP_FROM') || USER; /* 보내는 주소(2026-11-23 Zoho → 보내기 전용 서비스): SMTP_USER 가 메일 주소가 아닐 수 있어(예: resend) 보내는 주소는 SMTP_FROM 으로 따로 둠 */
const EM = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// 메일 글은 scripts/build-mail-templates.js 가 만든 templates.ts(한국어·영어 함께, 2026-11-17 대표 지시) — Supabase 양식 화면에 붙여 넣는 글과 같습니다.
import { T } from './templates.ts';
Deno.serve(async (req: Request) => {
  const reply = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  if (req.method !== 'POST') return reply({ error: 'POST only' }, 405);
  if (!SB_URL || !SB_KEY) return reply({ error: 'no server config' }, 500);
  const sb = createClient(SB_URL, SB_KEY, { auth: { persistSession: false } });
  const sec = await sb.rpc('ds_notify_secrets'); const want = sec && !sec.error && sec.data ? String(sec.data.cron || '') : '';
  const got = req.headers.get('x-cron-secret') || '';
  if (!want || got.length !== want.length || got !== want) return reply({ error: 'forbidden' }, 403);
  if (!USER || !PASS) return reply({ error: 'SMTP 비밀값이 없습니다' }, 503);
  const b = await req.json().catch(() => ({}));
  const to = String(b.to || ''); if (!EM.test(to)) return reply({ error: 'to' }, 400);
  const tr = nodemailer.createTransport({ host: HOST, port: PORT, secure: PORT === 465, auth: { user: USER, pass: PASS } });
  const out = [];
  for (const [name, subj, body] of T) {
    const html = body.replaceAll('{{ .ConfirmationURL }}', 'https://datasmith.co.kr/').replaceAll('{{ .Email }}', to).replaceAll('{{ .Token }}', '123456');
    try { await tr.sendMail({ from: { name: 'DATASMITH', address: FROM_ADDR }, to, subject: '[미리보기 · ' + name + '] ' + subj, html }); out.push({ name, ok: true }); }
    catch (e) { out.push({ name, ok: false, err: String((e && e.message) || e).slice(0, 120) }); }
  }
  return reply({ sent: out });
});
