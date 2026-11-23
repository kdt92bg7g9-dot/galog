import json, re
STATE={'payload':None}
USER={'id':'u-demo','email':'demo@example.com','email_confirmed_at':'2026-01-01T00:00:00Z','confirmed_at':'2026-01-01T00:00:00Z','user_metadata':{'display_name':'하나'},'created_at':'2026-01-01T00:00:00Z'}
PETS=[]
def rest(route):
    req=route.request; u=req.url; m=req.method
    path=u.split('.supabase.co',1)[1]
    J=lambda d,s=200: route.fulfill(status=s,body=json.dumps(d,ensure_ascii=False),content_type='application/json',headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'})
    if m=='OPTIONS': return J({})
    if path.startswith('/auth/v1/user'): return J(USER)
    if path.startswith('/auth/v1/token'): return J({'access_token':'x','refresh_token':'y','expires_in':3600,'user':USER})
    if path.startswith('/rest/v1/profiles'): return J([{'id':'u-demo','display_name':'하나','invite_code':'DS-DEMO'}])
    if path.startswith('/rest/v1/pets'):
        if m=='POST':
            b=json.loads(req.post_data or '[]'); r=[dict(id='pet-%d'%(len(PETS)+1),**x) for x in (b if isinstance(b,list) else [b])]; PETS.extend(r); return J(r,201)
        return J(PETS)
    if path.startswith('/rest/v1/user_state') or path.startswith('/rest/v1/pet_state'):
        if m=='POST':
            b=json.loads(req.post_data or '[]'); STATE['payload']=b[0]['payload'] if b else None; return route.fulfill(status=201,body='',headers={'access-control-allow-origin':'*'})
        return J([{'payload':STATE['payload'],'updated_at':'2026-11-19T00:00:00Z'}] if STATE['payload'] else [])
    mm=re.match(r'/rest/v1/rpc/([a-z_0-9]+)',path)
    if mm:
        n=mm.group(1)
        D={'has_service_access':True,'my_service_access':[{'service_key':k,'allowed':True} for k in ['asset','pet','business','envelope','project']],'my_unread_count':0,'household_links':[],'household_partner_states':[],'household_owner_state':None}
        return J(D.get(n,None))
    if path.startswith('/functions/v1/'): return J({'ok':True})
    return J([])
