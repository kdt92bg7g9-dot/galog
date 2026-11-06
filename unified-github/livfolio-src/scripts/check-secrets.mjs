// 빌드 결과물에 "절대 들어가면 안 되는 값"이 섞였는지 검사합니다.
// 통과하면 exit 0, 발견하면 exit 1 로 배포를 멈춥니다.
// 주의: 주석에 나오는 "service_role" 같은 낱말은 잡지 않고, 실제 비밀 값의 형태만 잡습니다.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const TARGETS = ['out', 'app', 'components', 'lib', '.env.local'];

const BANNED = [
  { name: 'DB 비밀번호가 들어간 연결 문자열', re: /postgres(?:ql)?:\/\/[^\s"'`/]+:[^\s"'`@/]+@[^\s"'`]+/i },
  { name: 'sb_secret_ 키', re: /sb_secret_[A-Za-z0-9_-]{10,}/ },
  { name: 'service_role JWT (헤더+본문)', re: /eyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{20,}/ },
  { name: 'SERVICE_ROLE_KEY 에 값이 들어감', re: /SERVICE_ROLE_KEY\s*=\s*["']?[A-Za-z0-9._-]{12,}/ },
  { name: 'SUPABASE_JWT_SECRET 에 값이 들어감', re: /JWT_SECRET\s*=\s*["']?[A-Za-z0-9._-]{12,}/ },
];

function walk(dir, out = []) {
  let items;
  try {
    items = readdirSync(dir);
  } catch {
    return out;
  }
  for (const name of items) {
    const full = join(dir, name);
    let st;
    try {
      st = statSync(full);
    } catch {
      continue;
    }
    if (st.isDirectory()) walk(full, out);
    else if (/\.(?:js|mjs|cjs|ts|tsx|json|html|txt|css|map)$/.test(name) || name === '.env.local') out.push(full);
  }
  return out;
}

const files = TARGETS.flatMap((t) => {
  try {
    return statSync(t).isDirectory() ? walk(t) : [t];
  } catch {
    return [];
  }
});

const hits = [];
let scanned = 0;
for (const f of files) {
  let text;
  try {
    text = readFileSync(f, 'utf8');
  } catch {
    continue;
  }
  scanned += 1;
  for (const b of BANNED) {
    if (b.re.test(text)) hits.push(`${f} → ${b.name}`);
  }
}

// 공개 키가 빌드 결과물에 실제로 들어갔는지도 확인합니다(비밀은 아니지만 "연결됐는지" 증거).
let publicKeyBundled = false;
for (const f of files.filter((x) => x.startsWith('out/'))) {
  try {
    if (readFileSync(f, 'utf8').includes('sb_publishable_')) publicKeyBundled = true;
  } catch {
    /* skip */
  }
}

if (hits.length > 0) {
  console.error('❌ 위험한 값이 코드/빌드 결과물에 들어 있습니다:');
  hits.forEach((h) => console.error('  - ' + h));
  process.exit(1);
}

console.log(`✅ 위험한 비밀 값 없음 (검사한 파일 ${scanned}개)`);
console.log(publicKeyBundled ? '✅ 공개 키는 빌드 결과물에 포함됨(정상)' : 'ℹ️ 공개 키가 빌드 결과물에서 발견되지 않음(설정 없이 빌드된 상태)');
