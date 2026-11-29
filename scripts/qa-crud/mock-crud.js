/* 촬영용 가짜 서버 — 예시 데이터만 */
(function(){
  var UID='u-demo', now=new Date(), pad=function(n){return('0'+n).slice(-2)}, dk=function(d){return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
  var day=function(n){var d=new Date(now);d.setDate(d.getDate()-n);return dk(d)}, fwd=function(n){var d=new Date(now);d.setDate(d.getDate()+n);return dk(d)};
  var ym=dk(now).slice(0,7);
  var book=[], i=0, E=function(k,dd,a,c,m){book.push({id:'bk'+(i++),type:'entry',kind:k,date:day(dd),amount:a,category:c,memo:m})};
  E('expense',0,12000,'food','점심');E('expense',1,4500,'cafe','커피');E('expense',2,56000,'living','생활용품');E('expense',3,23000,'transport','교통카드 충전');
  E('expense',5,38000,'food','장보기');E('expense',6,15000,'leisure','영화');E('expense',8,64000,'beauty','미용실');E('expense',10,27000,'health','약국');
  E('income',4,2800000,'salary','월급');E('expense',12,42000,'food','외식');E('expense',15,120000,'education','학원');
  E('expense',8,300000,'living','가게 임대료');E('expense',35,51000,'food','장보기');E('expense',40,90000,'living','생활용품');E('expense',65,70000,'food','외식');
  var entries={}; book.forEach(function(b){entries['book/'+b.id]={revision:1,value:b}});
  /* 시험이 미리 넣어 두는 계정 설정 줄(qa.ent — 예: prefs/ledger-famwho) */
  try { var QE = JSON.parse(localStorage.getItem('qa.ent') || 'null'); if (QE) Object.keys(QE).forEach(function (k) { entries[k] = { revision: 1, value: QE[k] }; }); } catch (eQ) {}
  entries['assets/a1']={revision:1,value:{id:'a1',name:'(예시) 휴대폰 요금',category:'fixedcost',purchasePrice:55000,billingCycle:'monthly',status:'in_use',purchaseDate:day(200)}};
  entries['assets/a3']={revision:1,value:{id:'a3',name:'(예시) 양문형 냉장고',model:'(예시) RF-901',usefulLifeYears:8,category:'appliance',purchasePrice:1890000,quantity:1,status:'in_use',purchaseDate:day(400)}};
  entries['assets/a4']={revision:1,value:{id:'a4',name:'(예시) 거실 소파',category:'furniture',purchasePrice:980000,quantity:1,status:'in_use',purchaseDate:day(260)}};
  entries['assets/a5']={revision:1,value:{id:'a5',name:'(예시) 출퇴근 자전거',category:'other',purchasePrice:350000,quantity:1,status:'in_use',purchaseDate:day(90)}};
  entries['assets/a2']={revision:1,value:{id:'a2',name:'(예시) 노트북',category:'electronics',purchasePrice:1300000,quantity:1,status:'in_use',purchaseDate:day(120)}};
  [[1180000,40],[1250000,18],[1120000,6]].forEach(function(m,j){entries['market/m'+j]={revision:1,value:{id:'m'+j,assetId:'a3',price:m[0],sourceLabel:'중고 앱',collectedAt:day(m[1])}}});
  entries['assets/a6']={revision:1,value:{id:'a6',name:'(예시) 유아 카시트',category:'other',purchasePrice:320000,quantity:1,status:'sold',purchaseDate:day(900)}};
  entries['disposals/d1']={revision:1,value:{id:'d1',assetId:'a6',method:'sell',stage:'complete',completedAt:day(4),createdAt:day(4)}};
  entries['tx/t1']={revision:1,value:{id:'t1',assetId:'a6',disposalId:'d1',realizedKind:'gain',realizedAmount:45000,net:150000}};
  var fam=[{id:'f1',type:'entry',kind:'expense',date:day(1),amount:68000,category:'food',memo:'장보기'},{id:'f2',type:'entry',kind:'expense',date:day(4),amount:32000,category:'living',memo:'세제'},{id:'f3',type:'entry',kind:'expense',date:day(9),amount:150000,category:'education',memo:'학원비'}];
  var T={
    biz_profiles:[{id:'p1',name:'하루 꽃방 (예시)',user_id:UID}],
    biz_categories:[{id:'c1',kind:'revenue',name:'카드 매출',sort:1},{id:'c2',kind:'cogs',name:'꽃 사입',sort:2},{id:'c3',kind:'expense',name:'임대료',sort:3}],
    biz_entries:[{id:'b1',category_id:'c1',entry_date:day(1),amount:420000,memo:''},{id:'b2',category_id:'c1',entry_date:day(6),amount:610000,memo:''},{id:'b3',category_id:'c2',entry_date:day(3),amount:230000,memo:''},{id:'b4',category_id:'c3',entry_date:day(8),amount:300000,memo:''},{id:'b5',category_id:'c1',entry_date:day(12),amount:380000,memo:''}],
    biz_members:[{id:'m1',user_id:UID,display_name:'나',perms:{}},{id:'m2',user_id:'u-biz',display_name:'(예시) 동업자',perms:{}}],
    ds_space_share:[{id:'ss1',profile_id:'p1',owner_id:'u-biz',kind:'draw',ref_id:'bk_x',data:{a:200000,d:day(0)},updated_at:'2026-01-01T00:00:00Z'}],
    envelope_entries:[{id:'e1',person:'(예시) 김민수',direction:'out',amount:100000,event_date:day(7),kind:'wedding',kind_label:null,memo:''},{id:'e2',person:'(예시) 이서연',direction:'in',amount:50000,event_date:day(20),kind:'birthday',kind_label:null,memo:''},{id:'e3',person:'(예시) 박지훈',direction:'out',amount:100000,event_date:fwd(3),kind:'wedding',kind_label:null,memo:''},{id:'e4',person:'(예시) 친구',direction:'in',amount:300000,event_date:day(25),kind:'etc',kind_label:'빌린 돈',memo:''},{id:'e5',person:'(예시) 친구',direction:'out',amount:100000,event_date:day(5),kind:'etc',kind_label:'빌린 돈',memo:''}],
    ds_proj:[{id:'pj1',title:'(예시) 가족 여행',status:'on',due_on:fwd(40),budget:1500000,user_id:UID,created_at:day(10)}],
    ds_proj_items:[{id:'it1',proj_id:'pj1',type:'cost',title:'숙소',amount:480000,paid:true,sort:1},{id:'it2',proj_id:'pj1',type:'task',title:'기차표 예매',done:true,sort:2},{id:'it3',proj_id:'pj1',type:'cost',title:'기차표',amount:236000,paid:true,sort:3},{id:'it4',proj_id:'pj1',type:'task',title:'렌터카 알아보기',done:false,sort:4},{id:'it5',proj_id:'pj1',type:'task',title:'여행자 보험',done:false,sort:5}],
    ds_calendar_items:[{id:'ci1',day:fwd(6),at_time:'19:00',title:'(예시) 가족 저녁',kind:'event',done:false},{id:'ci2',day:fwd(10),at_time:null,title:'관리비 내는 날',kind:'event',done:false}]
  };
  /* 가족 가계부 흉내(2026-11-29 — 구성원별 보는 범위 시험): qa.famled=own(내가 만든 가족 · 구성원 1명) | nov(남이 만든 가족 · 내 가계부 보기 꺼짐) */
  try { var FL = localStorage.getItem('qa.famled'); if (FL) { T.biz_profiles = [{ id: 'p1', name: '(예시) 우리 집', user_id: FL === 'own' ? UID : 'u-own', template_key: 'family' }];
    T.biz_members = FL === 'own' ? [{ id: 'm2', profile_id: 'p1', user_id: 'u-fam', display_name: '(예시) 동생', perms: { entry: 'edit', report: 'view' } }] : [{ id: 'm1', user_id: UID, display_name: '나', perms: {} }];
    if (FL === 'nov') T.biz_entries = []; } } catch (e) {}
  /* 가족 프로필 목록을 구성원에게도(2026-11-29): qa.famwhosh=1 — 만든 사람(u-own)이 올린 목록 한 줄 */
  try { if (localStorage.getItem('qa.famwhosh') === '1') T.ds_space_share.push({ id: 'ssw', profile_id: 'p1', owner_id: 'u-own', kind: 'who', ref_id: 'famwho', data: { list: [{ k: 'pet:zz-other-id', n: '(예시) 콩이' }, { k: 'pet:none', n: '(예시) 없는 아이' }], me: '(예시) 만든이', ppl: [{ id: '', n: '(예시) 할머니' }] }, updated_at: '2026-01-01T00:00:00Z' }); } catch (e) {}
  /* 중복으로 보이는 기록 흉내(2026-11-29): qa.dup=1 — 같은 날 · 같은 금액 · 같은 분류를 두 사람이 한 번씩 */
  try { if (localStorage.getItem('qa.dup') === '1') { T.biz_entries.push({ id: 'dp1', category_id: 'c1', entry_date: day(2), amount: 38500, memo: '(예시) 장보기', created_by: UID }, { id: 'dp2', category_id: 'c1', entry_date: day(2), amount: 38500, memo: '(예시) 마트', created_by: 'u-fam' }); } } catch (e) {}
  /* 사업 공간이 없는 새 회원 흉내(2026-11-27 — 「사업 공간 새 회원에게 숨김」 시험): localStorage qa.nobiz=1 */
  /* 시험 계정 흉내(2026-11-27 — 부모님 계정 저장 시험): localStorage qa.early=1 */
  try { if (localStorage.getItem('qa.nobiz') === '1') { T.biz_profiles = []; T.biz_entries = []; T.biz_members = []; T.ds_space_share = []; } } catch (e) {}
  var NOTES=[];   /* 말풍선(메신저) 시험용(2026-11-28) */
  var RPC={biz_join_links_mine:function(){var d=function(n){return new Date(Date.now()+n*864e5).toISOString()};return [{id:'L1',at:d(-1),until:d(6),uses:1,perms:{entry:'edit',entry_del:'no'},also:{pet:true,pet_hide:['walks']},live:!window.__fjx,revoked:!!window.__fjx},{id:'L0',at:d(-9),until:d(-2),uses:0,perms:{entry:'view'},also:{},live:false,revoked:false}]},biz_join_link_revoke_one:function(a){window.__fjx=a.p_id;return true},biz_join_link_make:function(a){window.__fjl=(window.__fjl||[]).concat([a]);return 'qa'+'0123456789abcdef0123456789abcdef'},biz_join_link_create:function(a){window.__fjl=(window.__fjl||[]).concat([a]);return 'qa'+'0123456789abcdef0123456789abcdef'},biz_join_link_info:function(a){return /^qa/.test(a.p_token)?{ok:true,name:'(예시) 리즈네',by:'(예시) 가족',edit:true}:{ok:false,why:'INVALID'}},biz_join_link_accept:function(a){window.__fja=(window.__fja||0)+1;return {ok:true,name:'(예시) 리즈네',profile:'p-none'}},biz_join_link_revoke:function(){window.__fjr=1;return 1},ds_note_counts:function(){var o={};NOTES.forEach(function(n){if(!/^pin:/.test(n.rec))return;var c=o[n.rec]=o[n.rec]||{all:0,open:0};c.all++;if(!n.parent&&!n.resolved_at)c.open++});return o},ds_note_people:function(){return [{id:'u-demo',me:true,label:'나'},{id:'u-fam',me:false,label:'(예시) 가족'}]},
    ds_note_list:function(a){return NOTES.filter(function(n){return n.rec===a.p_record})},
    ds_note_add:function(a){var n={id:'n'+(NOTES.length+1),rec:a.p_record,parent:a.p_parent||null,body:a.p_body,author:'u-demo',author_label:'나',mine:true,mentions:a.p_mentions||[],resolved_at:null,created_at:new Date(Date.now()+NOTES.length*1000).toISOString()};NOTES.push(n);return {id:n.id}},
    ds_note_resolve:function(a){NOTES.forEach(function(n){if(n.id===a.p_id)n.resolved_at=a.p_done?new Date().toISOString():null});return true},
ds_link_invite_create:'tok-demo',ds_proj_members_list:{me:'owner',owner:'(예시) 나',members:[{id:'pm1',uid:'u-fam',name:'(예시) 가족',role:'edit',status:'accepted'},{id:'pm2',uid:'u-x',name:'(예시) 친구',role:'view',status:'pending'}]},ds_link_list:[{status:'accepted',other_id:'u-fam',name:'(예시) 가족'},{status:'accepted',other_id:'u-y',name:'(예시) 동생'}],my_service_access:[{service_key:'asset',allowed:true},{service_key:'business',allowed:true},{service_key:'envelope',allowed:true},{service_key:'project',allowed:true}],
    book_shared_snapshot:[{owner_id:'u-fam',owner_email:'sujin@example.com',rows:fam}],
    household_list:{members:[{member_id:'u-fam',email:'sujin@example.com'}],joined:[]},book_share_get:[],my_unread_count:0,
    sync_account_changes:{ok:true,revision:2},has_service_access:true,ds_touch:{status:'in_use'},site_controls_get:null,datasmith_my_role:'super_admin',my_membership:null,tier_info:null,biz_is_member:true,household_invite:{token:'demo'},biz_invite_email_create:'inv1',ds_give_people:[{uid:'u-fam',name:'(예시) 수진',rel:'가족'}],ds_give_requests:[{id:'gr1',owner_name:'(예시) 수진',kind:'etc',kind_label:'빌린 돈',direction:'in',amount:300000,event_date:day(1),memo:null}],ds_give_shared:[{link_id:'l1',entry_id:'x1',owner_id:'u-fam',owner_name:'(예시) 수진',kind:'etc',kind_label:'빌려준 돈',direction:'out',amount:50000,event_date:day(3),memo:null}],ds_give_my_links:[]};
  try { if (localStorage.getItem('qa.early') === '1') { RPC.ds_early_tester = true; RPC.ds_parent_partner_states = []; } } catch (e) {}
  try { if (localStorage.getItem('qa.care') === '1') { RPC.ds_care_me = [{ id: 'cc1', name: '(예시) 하늘 돌봄센터', kinds: ['baby', 'parent'], status: 'ready', usable: true, perms: { baby: { v: true, a: true, e: false }, parent: { v: true, a: false, e: false } } }]; RPC.ds_care_people = [{ id: 'cp1', name: '(예시) 봄이', note: '오후 4시 하원' }]; RPC.ds_care_logs = [{ id: 'cl1', person_id: 'cp1', k: 'meal', body: '(예시) 점심을 다 먹음' }]; RPC.ds_care_log_save = 'cl2'; } } catch (e) {}
  function Q(table,isRpc,name){this.t=table;this.rpc=isRpc;this.n=name;this.one=false;this.ins=null}
  ['select','neq','gte','lte','order','limit','is','not','gt','lt','or','match','range','filter','ilike','like','contains'].forEach(function(m){Q.prototype[m]=function(){return this}});
  Q.prototype.eq=function(c,v){(this.f=this.f||[]).push([c,function(x){return String(x)===String(v)}]);return this};
  Q.prototype.neq=function(c,v){(this.f=this.f||[]).push([c,function(x){return String(x)!==String(v)}]);return this};
  Q.prototype.in=function(c,arr){(this.f=this.f||[]).push([c,function(x){return arr.map(String).indexOf(String(x))>=0}]);return this};
  function hit(q,r){return !(q.f||[]).some(function(p){return r[p[0]]!==undefined && !p[1](r[p[0]])})}
  window.__OPS=[];window.__ENT=entries;window.__T=T;
  Q.prototype.insert=function(v){this.ins=Array.isArray(v)?v:[v];return this};Q.prototype.upsert=Q.prototype.insert;
  /* 내 프로필 사진 가족에게 보이기(qa.meav — sql/1269) */
  try { if (localStorage.getItem('qa.meav') === '1') { var MAV = {}; window.__MAV = MAV; RPC.ds_me_avatars = function () { return { open: true, list: Object.keys(MAV).map(function (k) { return { id: k, img: MAV[k] }; }) }; }; RPC.ds_me_avatar_set = function (a) { MAV[UID] = a.p_img; return true; }; RPC.ds_me_avatar_del = function () { delete MAV[UID]; return true; }; } } catch (eM) {}
  /* 가족관(qa.fam): 방 · 글 · 말풍선을 메모리에 */
  try { if (localStorage.getItem('qa.fam') === '1') { var FR = [], FP = [], FC = [], fid = function (p) { return p + Math.random().toString(36).slice(2, 8); };
    var room = function (r) { return { id: r.id, name: r.name, owner: true, status: r.st, role: 'owner', invited_by: '(예시) 가족', members: r.mem, posts: FP.filter(function (p) { return p.room === r.id; }).length }; };
    RPC.ds_fam_my_rooms = function () { return { open: true, rooms: FR.map(room) }; };
    RPC.ds_fam_room_create = function (a) { var r = { id: fid('r'), name: a.p_name, st: 'active', mem: [{ id: UID, name: '(예시) 나', role: 'owner', status: 'active', me: true }] }; FR.push(r); return r.id; };
    RPC.ds_fam_invite = function (a) { var r = FR.filter(function (x) { return x.id === a.p_room; })[0]; r.mem.push({ id: a.p_user, name: '(예시) 가족', role: 'member', status: 'invited', me: false }); return null; };
    RPC.ds_fam_posts = function (a) { return FP.filter(function (p) { return p.room === a.p_room && (!a.p_svc || p.svc === a.p_svc); }).slice().reverse().map(function (p) { return Object.assign({}, p, { comments: FC.filter(function (c) { return c.post === p.id; }).length }); }); };
    var SENS = false;
    RPC.ds_fam_post_add2 = function (a) { var fl = a.p_flags || [], c = a.p_card, ph = a.p_photos || [];   /* 서버(sql/1260)와 같은 규칙 */
      if (ph.length && fl.indexOf('photo_ok') < 0) throw Error('NEED_CONFIRM');
      if (c && (c.health || c.svc === 'baby' || c.svc === 'senior') && !SENS) throw Error('NEED_SENS');
      if (c && c.svc === 'senior' && fl.indexOf('parent_ok') < 0) throw Error('NEED_CONFIRM');
      if (c && c.svc === 'baby' && fl.indexOf('child_ok') < 0) throw Error('NEED_CONFIRM');
      var p = { id: fid('p'), room: a.p_room, svc: a.p_svc, body: a.p_body, photos: ph, card: c || null, flags: fl, at: new Date().toISOString(), author: '(예시) 나', mine: true, can_del: true }; FP.push(p); return p.id; };
    RPC.ds_fam_post_add = function (a) { return RPC.ds_fam_post_add2(Object.assign({ p_card: null, p_flags: [] }, a)); };
    RPC.ds_fam_me = function () { return { sens: SENS }; };
    RPC.ds_fam_sens_set = function (a) { SENS = !!a.p_on; return null; };
    RPC.ds_fam_post_hide = function (a) { FP.forEach(function (p) { if (p.id === a.p_post) { p.hidden = true; p.hide_reason = a.p_reason; p.hidden_by = '(예시) 나'; p.can_unhide = true; } }); return null; };
    RPC.ds_fam_post_unhide = function (a) { FP.forEach(function (p) { if (p.id === a.p_post) p.hidden = false; }); return null; };
    RPC.ds_fam_purge_mine = function (a) { var ph = []; FP = FP.filter(function (p) { if (p.room === a.p_room && p.mine) { ph = ph.concat(p.photos); return false; } return true; }); return ph; };
    RPC.ds_fam_post_edit = function (a) { FP.forEach(function (p) { if (p.id === a.p_post) p.body = a.p_body; }); return null; };
    RPC.ds_fam_post_del = function (a) { var p = FP.filter(function (x) { return x.id === a.p_post; })[0]; FP = FP.filter(function (x) { return x.id !== a.p_post; }); return p ? p.photos : []; };
    RPC.ds_fam_comments = function (a) { return FC.filter(function (c) { return c.post === a.p_post; }); };
    RPC.ds_fam_comment_add = function (a) { FC.push({ id: fid('c'), post: a.p_post, body: a.p_body, at: new Date().toISOString(), author: '(예시) 나', mine: true, can_del: true }); return 'c'; };
    /* @부르기(sql/1267): 부른 사람을 __MEN 에 남김 · qa.fam.nofn 이면 새 함수가 아직 없는 서버처럼 */
    var NOFN = localStorage.getItem('qa.fam.nofn') === '1', men = function (k, a) { (window.__MEN = window.__MEN || []).push([k, (a.p_mentions || []).slice()]); };
    RPC.ds_fam_post_add3 = function (a) { if (NOFN) throw Error('PGRST202 Could not find the function'); men('post', a); return RPC.ds_fam_post_add2(a); };
    RPC.ds_fam_comment_add2 = function (a) { if (NOFN) throw Error('PGRST202 Could not find the function'); men('cmt', a); return RPC.ds_fam_comment_add(a); };
    RPC.ds_fam_comment_del = function (a) { FC = FC.filter(function (c) { return c.id !== a.p_comment; }); return null; };
    RPC.ds_fam_room_photos = function () { return []; }; RPC.ds_fam_room_delete = function (a) { FR = FR.filter(function (x) { return x.id !== a.p_room; }); return []; };
    window.__FAM = { FR: FR, FP: function () { return FP; }, add: function (p) { FP.push(p); }, sens: function () { return SENS; } }; } } catch (e) {}
  Q.prototype.update=function(v){this.upd=v;return this};Q.prototype.delete=function(){this.del=1;return this};
  Q.prototype.single=function(){this.one=true;return this};Q.prototype.maybeSingle=Q.prototype.single;
  Q.prototype.then=function(res,rej){var d,q=this;
    if(this.rpc&&this.n==='sync_account_changes'){var out={};(this.args&&this.args.ops||[]).forEach(function(o){var k=o.collection+'/'+o.id,old=entries[k];entries[k]={revision:(old?old.revision:0)+1,value:o.deleted?null:o.value,deleted:!!o.deleted};out[k]=entries[k];window.__OPS.push(o)});d={entries:out,conflicts:[]}}
    else if(this.rpc&&this.n==='biz_entry_vis_get'){d={on:!!(window.__VIS||{})[this.args.p_entry],users:((window.__VIS||{})[this.args.p_entry]||[]),people:[{id:'u-mom',name:'(예시) 어머니'},{id:'u-dad',name:'(예시) 아버지'}]}}
    else if(this.rpc&&this.n==='biz_entry_vis_set'){window.__VIS=window.__VIS||{};if(this.args.p_on)window.__VIS[this.args.p_entry]=this.args.p_users;else delete window.__VIS[this.args.p_entry];(window.__VISCALL=window.__VISCALL||[]).push(this.args);d={on:!!this.args.p_on,users:this.args.p_users}}
    else if(this.rpc&&this.n==='biz_entry_vis_mine'){d={}}
    else if(this.rpc&&this.n==='biz_entry_add_vis'){(window.__NV=window.__NV||[]).push(this.args);d={id:'nv'+(window.__NV.length),category_id:this.args.p_category,entry_date:this.args.p_date,amount:this.args.p_amount,memo:this.args.p_memo||null,created_by:UID,source_ref:null}}
    else if(this.rpc&&this.n==='ds_early_tester'&&localStorage.getItem('qa.bbscope')==='1'){d=true}
    else if(this.rpc&&this.n==='ds_link_list'&&localStorage.getItem('qa.bbscope')==='1'){window.__BBSC=window.__BBSC||{mode:'view'};d=[{id:'lk1',status:'accepted',other_id:'u-fam',name:'(예시) 가족',my:{baby:true},my_scope:{baby:window.__BBSC}}]}
    else if(this.rpc&&this.n==='ds_link_set_share'&&localStorage.getItem('qa.bbscope')==='1'){window.__BBSC=this.args.p_scope||window.__BBSC;(window.__BBCALL=window.__BBCALL||[]).push(this.args);d=null}
    else if(this.rpc&&this.n==='ds_share_kinds_get'){d={partner:true,view:true,hide:(window.__PK||[]),hide_pets:(window.__PP||[])}}
    else if(this.rpc&&this.n==='ds_share_pets_set'){window.__PP=this.args.p_pets;(window.__PPCALL=window.__PPCALL||[]).push(this.args);d={hide_pets:this.args.p_pets}}
    else if(this.rpc&&this.n==='ds_share_kinds_set'){window.__PK=this.args.p_hide;(window.__PKCALL=window.__PKCALL||[]).push(this.args);d={hide:this.args.p_hide}}
    else if(this.rpc&&this.n==='biz_member_set_perms'){(window.__PERMS=window.__PERMS||[]).push(this.args);d=null}
    else if(this.rpc){d=RPC[this.n];if(typeof d==='function'){try{d=d(this.args||{})}catch(x){return Promise.resolve({data:null,error:{message:String(x&&x.message||x)}}).then(res,rej)}}if(d===undefined)d=null}
    else if(this.del){var keep=[],gone=[];(T[this.t]||[]).forEach(function(r){(hit(q,r)?gone:keep).push(r)});T[this.t]=keep;d=gone;window.__OPS.push({t:this.t,del:gone.length})}
    else if(this.t==='account_sync_state'){var live={};Object.keys(entries).forEach(function(k){if(!entries[k].deleted)live[k]=entries[k]});d={entries:live}}
    else if(this.ins){var DEF={ds_proj:{status:'on',user_id:UID}};var rows=this.ins.map(function(r){return Object.assign({id:'n'+Math.random().toString(36).slice(2)},DEF[q.t]||{},r)});(T[this.t]=T[this.t]||[]).push.apply(T[this.t],rows);d=this.one?rows[0]:rows}
    else if(this.upd){var ch=[];(T[this.t]||[]).forEach(function(r){if(hit(q,r)){Object.assign(r,q.upd);ch.push(r)}});d=this.one?(ch[0]||null):ch;window.__OPS.push({t:this.t,upd:ch.length})}
    else {d=(T[this.t]||[]).filter(function(r){return hit(q,r)});if(this.one)d=d[0]||null}
    return Promise.resolve({data:d,error:null}).then(res,rej)};
  var user={id:UID,email:'demo@example.com',user_metadata:{display_name:'하나'},email_confirmed_at:'2026-01-01T00:00:00Z',created_at:'2026-01-01T00:00:00Z'};
  var client={auth:{getSession:function(){return Promise.resolve({data:{session:{user:user,access_token:'x'}},error:null})},getUser:function(){return Promise.resolve({data:{user:user},error:null})},onAuthStateChange:function(){return{data:{subscription:{unsubscribe:function(){}}}}},signOut:function(){return Promise.resolve({})},updateUser:function(){return Promise.resolve({data:{user:user},error:null})},refreshSession:function(){return Promise.resolve({data:{session:{user:user}},error:null})}},
    from:function(t){return new Q(t)},rpc:function(n,args){var q=new Q(null,true,n);q.args=args;return q},schema:function(){return client},
    functions:{invoke:function(){return Promise.resolve({data:{ok:true},error:null})}},
    channel:function(){var c={on:function(){return c},subscribe:function(){return c}};return c},removeChannel:function(){},
    storage:{from:function(){return{getPublicUrl:function(){return{data:{publicUrl:''}}},upload:function(p){(window.__UP=window.__UP||[]).push(p);return Promise.resolve({data:{path:p},error:null})},createSignedUrls:function(ps){return Promise.resolve({data:ps.map(function(p){return{path:p,signedUrl:'data:image/gif;base64,R0lGODlhAQABAAAAACw='}}),error:null})},remove:function(ps){(window.__RM=window.__RM||[]).push.apply(window.__RM,ps);return Promise.resolve({data:[],error:null})}}}}};
  window.supabase={createClient:function(){return client}};
  window.__DEMO_SB=client;
})();
