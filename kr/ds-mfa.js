/* DATASMITH 최고관리자 2단계 인증(TOTP) 도우미 — admin-*.html, account.html 에서 사용.
   · DSMFA.ensure(sb): 최고관리자가 인증 앱을 등록했는데 이번 로그인이 2단계 인증 전이면 코드 입력창을 띄웁니다. 통과/불필요면 true.
   · DSMFA.mount(sb, el): 내 계정에서 인증 앱 등록·해제 화면을 그립니다. */
(function(){
  var CSS='.dsmfa-ov{position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.82);display:flex;align-items:center;justify-content:center;padding:16px}'
   +'.dsmfa-box{width:100%;max-width:380px;background:#121214;color:#F4F3EF;border:1px solid rgba(244,243,239,.3);padding:26px 22px;font:14px/1.7 inherit}'
   +'.dsmfa-box h2{font-size:16px;font-weight:700;margin:0 0 6px}.dsmfa-box p{font-size:12.5px;color:#8E8D8A;margin:0 0 12px}'
   +'.dsmfa-box input{width:100%;font:inherit;font-size:20px;letter-spacing:.4em;text-align:center;padding:12px;background:transparent;color:#F4F3EF;border:1px solid rgba(244,243,239,.3);border-radius:0}'
   +'.dsmfa-row{display:flex;gap:8px;margin-top:14px}.dsmfa-row button{flex:1;font:inherit;font-size:13px;font-weight:600;padding:12px;border:1px solid rgba(244,243,239,.3);background:transparent;color:#F4F3EF;cursor:pointer;border-radius:0}'
   +'.dsmfa-row button.p{background:#F4F3EF;color:#0A0A0B;border-color:#F4F3EF}.dsmfa-msg{font-size:12px;min-height:1.4em;margin-top:10px;color:#FF9B8F}.dsmfa-msg.ok{color:#8FE3B0}'
   +'.dsmfa-qr{background:#fff;padding:8px;display:inline-block}.dsmfa-qr img{display:block;width:176px;height:176px}.dsmfa-sec{font-size:11px;word-break:break-all;color:#8E8D8A;margin:8px 0}';
  function css(){if(document.getElementById('dsmfa-css'))return;var s=document.createElement('style');s.id='dsmfa-css';s.textContent=CSS;document.head.appendChild(s)}
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  async function status(sb){try{var r=await sb.rpc('datasmith_mfa_status');return (r&&r.data)||null}catch(e){return null}}
  async function factor(sb){var f=await sb.auth.mfa.listFactors();var l=(f&&f.data&&f.data.totp)||[];return l.filter(function(x){return x.status==='verified'})[0]||null}
  async function verify(sb,factorId,code){
    var ch=await sb.auth.mfa.challenge({factorId:factorId});if(ch.error)return ch.error.message;
    var v=await sb.auth.mfa.verify({factorId:factorId,challengeId:ch.data.id,code:String(code).replace(/\s/g,'')});
    return v.error?v.error.message:null;
  }
  function askCode(sb){
    css();
    return new Promise(function(done){
      var ov=document.createElement('div');ov.className='dsmfa-ov';ov.setAttribute('role','dialog');ov.setAttribute('aria-modal','true');
      ov.innerHTML='<div class="dsmfa-box"><h2>2단계 인증</h2><p>인증 앱(Google Authenticator 등)에 표시된 6자리 숫자를 입력해 주시길 바랍니다.</p>'
        +'<input inputmode="numeric" autocomplete="one-time-code" maxlength="6" aria-label="인증 코드 6자리" id="dsmfa-code"><div class="dsmfa-msg" id="dsmfa-msg" role="alert"></div>'
        +'<div class="dsmfa-row"><button type="button" id="dsmfa-no">취소</button><button type="button" class="p" id="dsmfa-ok">확인</button></div></div>';
      document.body.appendChild(ov);var inp=ov.querySelector('#dsmfa-code'),msg=ov.querySelector('#dsmfa-msg');inp.focus();
      async function go(){
        var c=inp.value.replace(/\D/g,'');if(c.length!==6){msg.textContent='6자리 숫자를 입력해 주시길 바랍니다.';return}
        msg.className='dsmfa-msg';msg.textContent='확인하는 중입니다';
        var f=await factor(sb);if(!f){msg.textContent='등록된 인증 앱을 찾지 못했습니다.';return}
        var e=await verify(sb,f.id,c);
        if(e){msg.textContent='코드가 맞지 않습니다. 다시 입력해 주시길 바랍니다.';inp.value='';inp.focus();return}
        ov.remove();done(true);
      }
      ov.querySelector('#dsmfa-ok').onclick=go;inp.onkeydown=function(e){if(e.key==='Enter')go()};
      ov.querySelector('#dsmfa-no').onclick=function(){ov.remove();done(false)};
    });
  }
  async function ensure(sb){
    var st=await status(sb);
    if(!st||st.role!=='super_admin'||!st.enrolled||st.aal2)return true;
    return askCode(sb);
  }
  /* 내 계정의 2단계 인증 상태(모든 회원, 2026-11-13 대표 지시): 등록 여부와 이번 로그인의 인증 여부를 계정 정보에서 직접 읽습니다 */
  async function myState(sb){
    var en=false,a2=false;
    try{en=!!(await factor(sb))}catch(e){}
    try{var r=await sb.auth.mfa.getAuthenticatorAssuranceLevel();a2=!!(r&&r.data&&r.data.currentLevel==='aal2')}catch(e){}
    return {enrolled:en,aal2:a2};
  }
  async function mount(sb,el){
    css();
    async function draw(){
      var st=await myState(sb);
      el.style.display='';
      if(st.enrolled){
        el.querySelector('[data-b]').innerHTML='<p class="sub">사용 중입니다. 로그인할 때마다 인증 앱의 6자리 코드를 입력해야 화면을 쓸 수 있습니다. 인증 앱을 쓸 수 없게 되면 로그인하지 못할 수 있으니, 휴대폰을 바꾸기 전에 먼저 해제해 주시길 바랍니다.</p>'
          +'<div class="row"><button id="dsmfa-off" type="button">2단계 인증 해제</button></div><p class="sub" id="dsmfa-m" role="alert"></p>';
        el.querySelector('#dsmfa-off').onclick=async function(){
          var m=el.querySelector('#dsmfa-m');
          if(!st.aal2){var okc=await askCode(sb);if(!okc){m.textContent='해제하려면 인증 코드를 먼저 입력해야 합니다.';return}}
          if(!confirm('2단계 인증을 해제하시겠습니까? 해제하면 비밀번호(또는 소셜 로그인)만으로 로그인됩니다.'))return;
          var f=await factor(sb);if(!f)return;var r=await sb.auth.mfa.unenroll({factorId:f.id});
          m.textContent=r.error?('해제하지 못했습니다 — '+r.error.message):'해제했습니다.';draw();
        };
      }else{
        el.querySelector('[data-b]').innerHTML='<p class="sub">비밀번호가 새어 나가도 다른 사람이 로그인하지 못하게 한 번 더 막습니다. 인증 앱(Google Authenticator, Microsoft Authenticator 등)이 필요하고, 켜면 로그인할 때마다 앱의 6자리 코드를 입력합니다. 선택 기능입니다.</p>'
          +'<div class="row"><button class="primary" id="dsmfa-on" type="button">인증 앱 등록</button></div><div id="dsmfa-w"></div>';
        el.querySelector('#dsmfa-on').onclick=async function(){
          var w=el.querySelector('#dsmfa-w');w.innerHTML='<p class="sub">준비하는 중입니다</p>';
          try{var old=await sb.auth.mfa.listFactors();((old&&old.data&&old.data.all)||[]).filter(function(x){return x.factor_type==='totp'&&x.status!=='verified'}).forEach(function(x){sb.auth.mfa.unenroll({factorId:x.id})})}catch(e0){}   /* 끝내지 못한 예전 등록은 정리합니다 */
          var r=await sb.auth.mfa.enroll({factorType:'totp',friendlyName:'DATASMITH '+Date.now()});
          if(r.error){w.innerHTML='<p class="sub" style="color:#FF9B8F">시작하지 못했습니다 — '+esc(r.error.message)+'</p>';return}
          var t=r.data.totp||{};
          w.innerHTML='<p class="sub" style="margin-top:12px">1) 인증 앱에서 QR 을 찍습니다(안 되면 아래 키를 직접 입력).</p>'
            +'<div class="dsmfa-qr"><img alt="인증 앱 등록 QR 코드" src="'+esc(t.qr_code)+'"></div><div class="dsmfa-sec">키: '+esc(t.secret)+'</div>'
            +'<p class="sub">2) 앱에 표시된 6자리 숫자를 입력하면 등록이 끝납니다.</p>'
            +'<div style="max-width:240px"><input id="dsmfa-c2" inputmode="numeric" maxlength="6" aria-label="인증 코드 6자리" style="width:100%;font:inherit;font-size:18px;letter-spacing:.35em;text-align:center;padding:10px;background:transparent;color:inherit;border:1px solid rgba(244,243,239,.3);border-radius:0"></div>'
            +'<div class="row"><button class="primary" id="dsmfa-c2b" type="button">등록 완료</button></div><p class="sub" id="dsmfa-m" role="alert"></p>';
          w.querySelector('#dsmfa-c2b').onclick=async function(){
            var m=w.querySelector('#dsmfa-m'),c=w.querySelector('#dsmfa-c2').value.replace(/\D/g,'');
            if(c.length!==6){m.textContent='6자리 숫자를 입력해 주시길 바랍니다.';return}
            var e=await verify(sb,r.data.id,c);
            if(e){m.textContent='코드가 맞지 않습니다.';return}
            draw();
          };
        };
      }
    }
    el.innerHTML='<h2 style="font-size:15px;font-weight:600;margin-bottom:6px" data-ds-new="2026-11-13">2단계 인증 (선택)</h2><div data-b></div>';
    draw();
  }
  window.DSMFA={ensure:ensure,mount:mount,status:status};
})();
