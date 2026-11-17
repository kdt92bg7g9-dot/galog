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
const EM = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const F = "max-width:480px;margin:0 auto;padding:32px 24px;font-family:-apple-system,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;color:#1C1B22;line-height:1.7";
// 공식 글자 로고 그림(brand/datasmith-on-light.png)을 그대로 씁니다 — 글자로 흉내 내지 않음(2026-11-17 대표 지시 「공식 로고로 통일」)
const LOGO = '<p style="margin:0 0 28px"><img src="https://datasmith.co.kr/brand/datasmith-on-light.png" alt="DATASMITH" width="101" height="22" style="display:block;height:22px;width:auto;border:0"></p>';
const BTN = (t: string) => '<p style="margin:0 0 28px"><a href="{{ .ConfirmationURL }}" style="display:inline-block;padding:14px 28px;border-radius:999px;background:#8B73E0;color:#FFFFFF;font-weight:700;text-decoration:none">' + t + '</a></p>';
const RAW = '<p style="margin:0 0 8px;font-size:13px;color:#6B6878">단추가 눌리지 않으면 아래 주소를 복사해 열어 주시길 바랍니다.</p><p style="margin:0 0 28px;font-size:12px;color:#6B6878;word-break:break-all">{{ .ConfirmationURL }}</p>';
const FOOT = (t: string) => '<p style="margin:0;font-size:12px;color:#9A97A3">' + t + '</p>';
const H2 = (t: string) => '<h2 style="margin:0 0 12px;font-size:20px">' + t + '</h2>';
const P = (t: string) => '<p style="margin:0 0 24px;font-size:15px">' + t + '</p>';
const T = [
  ['Confirm sign up', '[DATASMITH] 이메일 주소를 확인해 주시길 바랍니다', H2('이메일 주소를 확인해 주시길 바랍니다') + P('DATASMITH에 가입해 주셔서 감사합니다. 아래 단추를 누르면 이메일 확인이 끝나고 바로 시작할 수 있습니다.') + BTN('이메일 확인하고 시작하기') + RAW + FOOT('직접 가입하지 않으셨다면 이 메일은 무시하셔도 됩니다.<br>흩어진 일상의 기록을, 더욱 즐겁게. 단 한 줄로. — DATASMITH')],
  ['Invite user', '[DATASMITH] DATASMITH에 초대받으셨습니다', H2('DATASMITH에 초대받으셨습니다') + P('아래 단추를 누르면 계정을 만들고 바로 시작할 수 있습니다. 흩어진 일상의 기록을 한 줄로 적어 보시길 바랍니다.') + BTN('초대 받고 시작하기') + RAW + FOOT('초대받을 일이 없으셨다면 이 메일은 무시하셔도 됩니다.<br>— DATASMITH')],
  ['Magic link or OTP', '[DATASMITH] 로그인 링크', H2('아래 단추로 로그인할 수 있습니다') + BTN('로그인하기') + FOOT('직접 요청하지 않으셨다면 이 메일은 무시하셔도 됩니다.<br>— DATASMITH')],
  ['Change email address', '[DATASMITH] 이메일 주소 변경을 확인해 주시길 바랍니다', H2('이메일 주소 변경 확인') + P('{{ .Email }} 계정의 로그인 이메일을 바꾸는 요청을 받았습니다. 아래 단추를 누르면 변경이 끝납니다.') + BTN('이메일 변경 확인') + FOOT('직접 요청하지 않으셨다면 이 메일은 무시하시고, 비밀번호를 바꿔 주시길 바랍니다.<br>— DATASMITH')],
  ['Reset password', '[DATASMITH] 비밀번호 재설정 안내', H2('비밀번호를 새로 정해 주시길 바랍니다') + P('비밀번호 재설정 요청을 받았습니다. 아래 단추를 눌러 새 비밀번호를 정할 수 있습니다.') + BTN('새 비밀번호 정하기') + FOOT('직접 요청하지 않으셨다면 이 메일은 무시하셔도 됩니다. 비밀번호는 바뀌지 않습니다.<br>— DATASMITH')],
  ['Reauthentication', '[DATASMITH] 본인 확인 번호', H2('본인 확인 번호') + '<p style="margin:0 0 16px;font-size:15px">아래 번호를 화면에 입력해 주시길 바랍니다.</p><p style="margin:0 0 28px;font-size:30px;font-weight:800;letter-spacing:.3em">{{ .Token }}</p>' + FOOT('직접 요청하지 않으셨다면 이 메일은 무시하시고, 비밀번호를 바꿔 주시길 바랍니다.<br>— DATASMITH')],
];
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
    const html = ('<div style="' + F + '">' + LOGO + body + '</div>').replaceAll('{{ .ConfirmationURL }}', 'https://datasmith.co.kr/').replaceAll('{{ .Email }}', to).replaceAll('{{ .Token }}', '123456');
    try { await tr.sendMail({ from: { name: 'DATASMITH', address: USER }, to, subject: '[미리보기 · ' + name + '] ' + subj, html }); out.push({ name, ok: true }); }
    catch (e) { out.push({ name, ok: false, err: String((e && e.message) || e).slice(0, 120) }); }
  }
  return reply({ sent: out });
});
