let navigating=false;
export function safeReturnPath(raw:string|null|undefined){
 return raw&&raw.startsWith('/')&&!raw.startsWith('//')&&!raw.includes('\\')&&!/[\u0000-\u001f]/.test(raw)&&!/^\/(auth-login(?:\.html)?|login|reset)(\/|\?|$)/.test(raw)?raw:((process.env.NEXT_PUBLIC_BASE_PATH||'')+'/');
}
/** AuthGate and logout may both react to the same sign-out; send one navigation only. */
export function goToLogin(reason:'login_required'|'logged_out'|'account_deleted',next?:string){
 if(navigating||typeof window==='undefined')return;
 const query=new URLSearchParams({reason});if(next)query.set('next',safeReturnPath(next));
 navigating=true;try{const base=process.env.NEXT_PUBLIC_BASE_PATH||'';let nx=safeReturnPath(next);if(nx==='/'||!nx.startsWith(base+'/'))nx=base+nx;query.set('next',nx);window.location.replace('/login.html?'+query.toString());}catch(e){navigating=false;throw e;}
}
