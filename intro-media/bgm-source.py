import numpy as np, scipy.io.wavfile as w
from scipy.signal import lfilter, fftconvolve
SR=44100; DUR=48.5; N=int(SR*DUR); rng=np.random.RandomState(7)
def hz(m): return 440*2**((m-69)/12)
def adsr(n,a,r,hold=1.0):
    e=np.ones(n); ai=min(n,int(a*SR)); ri=min(n,int(r*SR))
    e[:ai]=np.linspace(0,1,ai)**1.5; 
    if ri: e[n-ri:]*=np.linspace(1,0,ri)**1.2
    return e
class Bus:
    def __init__(s): s.L=np.zeros(N); s.R=np.zeros(N)
    def add(s,x,t0,pan=0.0,g=1.0):
        i=int(t0*SR)
        if i>=N or i<0: return
        j=min(N,i+len(x)); x=x[:j-i]*g
        s.L[i:j]+=x*np.sqrt((1-pan)/2+.0001)*1.0; s.R[i:j]+=x*np.sqrt((1+pan)/2+.0001)
dry,wet=Bus(),Bus()
def saw_voice(f,dur,att,rel,bright0=.35,bright1=.9,H=14,detune=(-.004,0,.004)):
    n=int(dur*SR); t=np.arange(n)/SR; s=np.zeros(n)
    b=np.linspace(bright0,bright1,n)
    for d in detune:
        ph=2*np.pi*f*(1+d)*t
        for h in range(1,min(H,int(9000/f))+1):
            s+=np.sin(h*ph+h*.3*d*50)*(1/h)*(b**((h-1)*.45))
    return s/len(detune)*adsr(n,att,rel)
def string_chord(ms,t0,dur,vol=.05,att=1.2,rel=1.6,b0=.3,b1=.8):
    for k,m in enumerate(ms):
        v=saw_voice(hz(m),dur,att,rel,b0,b1)
        wet.add(v,t0,pan=(k-len(ms)/2)*.25,g=vol)
def brass_chord(ms,t0,dur,vol=.05,att=.55,rel=1.4):
    for k,m in enumerate(ms):
        v=saw_voice(hz(m),dur,att,rel,.15,1.0,H=18,detune=(-.002,.002))
        wet.add(v,t0,pan=(k-len(ms)/2)*.18,g=vol)
def piano(m,t0,vol=.1,dur=2.6,pan=0):
    f=hz(m); n=int(dur*SR); t=np.arange(n)/SR; s=np.zeros(n)
    for h,(a,dc) in enumerate([(1,1.4),(.5,2.0),(.28,3),(.16,4),(.1,5),(.06,6)],1):
        s+=a*np.sin(2*np.pi*f*h*(1+.0003*h*h)*t)*np.exp(-dc*t)
    s*=np.minimum(1,t/.004)
    wet.add(s,t0,pan=pan,g=vol)
def timp(t0,vol=.5,f0=78):
    n=int(1.8*SR); t=np.arange(n)/SR; f=f0*(1+.9*np.exp(-30*t)); ph=2*np.pi*np.cumsum(f)/SR
    s=np.sin(ph)*np.exp(-2.8*t)+.35*np.sin(2.01*ph)*np.exp(-6*t)
    nz=lfilter([.3],[1,-.7],rng.randn(n))*np.exp(-60*t)*.5
    dry.add(s+nz,t0,g=vol); wet.add(s*.4,t0,g=vol*.6)
def boom(t0,vol=.6,dur=4.0):
    n=int(dur*SR); t=np.arange(n)/SR
    s=np.sin(2*np.pi*(34+60*np.exp(-5*t))*t)*np.exp(-1.1*t)+.5*np.sin(2*np.pi*51*t)*np.exp(-1.6*t)
    dry.add(s,t0,g=vol)
def crash(t0,vol=.18,dur=3.5):
    n=int(dur*SR); t=np.arange(n)/SR; x=rng.randn(n); x=lfilter([1,-1],[1,-.3],x)
    x=x*(np.exp(-1.5*t)*(.5+.5*np.exp(-8*t)))
    wet.add(x,t0,g=vol)
def riser(t0,dur,vol=.12):
    n=int(dur*SR); x=rng.randn(n); out=np.zeros(n); zi=np.zeros(1); blk=int(.04*SR)
    for i in range(0,n,blk):
        p=i/n; a=.995-.93*p**1.5
        y,zi=lfilter([1-a],[1,-a],x[i:i+blk],zi=zi); out[i:i+blk]=y
    out*= (np.linspace(0,1,n)**2.2)*3
    out=lfilter([1,-.6],[1],out)
    wet.add(out,t0,g=vol)
def snare(t0,vol=.12):
    n=int(.35*SR); t=np.arange(n)/SR; x=lfilter([1,-1],[1,-.2],rng.randn(n))*np.exp(-18*t)+.4*np.sin(2*np.pi*190*t)*np.exp(-25*t)
    dry.add(x,t0,g=vol); wet.add(x*.5,t0,g=vol*.6)
def sub_bass(m,t0,dur,vol=.3):
    n=int(dur*SR); t=np.arange(n)/SR; f=hz(m)
    s=np.sin(2*np.pi*f*t)+.3*np.sin(4*np.pi*f*t)
    dry.add(s*adsr(n,.05,.25),t0,g=vol)
def pluckbass(m,t0,dur=.5,vol=.16):
    n=int(dur*SR); t=np.arange(n)/SR; f=hz(m)
    s=(np.sin(2*np.pi*f*t)+.5*np.sin(4*np.pi*f*t)*np.exp(-6*t)+.3*np.sin(6*np.pi*f*t)*np.exp(-10*t))*np.exp(-5*t)
    dry.add(s,t0,g=vol)
# ---- chord schedule (start, bass, chord tones) ----
Dm=(38,[50,57,62,65]);Bb=(34,[46,53,58,62]);F=(41,[53,57,60,65]);C=(36,[48,55,60,64]);Gm=(43,[55,58,62,67]);A=(33,[45,52,57,61]);D=(38,[50,57,62,66])
sched=[(0,Dm),(3,Bb),(6,F),(9,C),(12,Dm),(15,Bb),(18,Gm),(21,A),(24,Dm),(27,Bb),(30,F),(33,C),(36,Gm),(39,A),(41.1,D)]
ends=[s[0] for s in sched[1:]]+[DUR]
CUTS=[6.0,10.6,15.5,20.4,25.3,30.2,35.1,41.1]
for (t0,(bm,ch)),te in zip(sched,ends):
    d=te-t0
    sub_bass(bm,t0,d+.3,.26 if t0>=6 else .15)
    if t0<6:   # 도입: 낮은 현 + 느린 피아노
        string_chord([c-12 for c in ch[:3]],t0,d+1.5,.03,att=2,b0=.15,b1=.4)
    elif t0<41.1:
        string_chord(ch,t0,d+1.4,.05,att=1.0,b0=.3,b1=.75)
        string_chord([c+12 for c in ch[1:3]],t0,d+1.4,.022,att=1.3,b0=.25,b1=.6)
    else:
        string_chord(ch+[ch[0]+24,ch[2]+12],t0,d+2.0,.055,att=.5,rel=2.4,b0=.5,b1=.95)
        brass_chord([ch[0],ch[1],ch[2]+0,ch[3]],t0,d+1.0,.045,att=.4,rel=2.2)
# 도입 피아노(성긴 음)
for tt,m,pn in [(.6,62,-.2),(1.8,69,.2),(3.1,65,-.1),(4.3,70,.1),(5.2,74,0)]: piano(m,tt,.11,3.2,pn)
for tt in [.4,1.9,3.4,4.5,5.3]: timp(tt,.16+.06*tt,70)
riser(2.8,3.2,.10)
# 장면 전환 임팩트
for i,c in enumerate(CUTS):
    big = (c in (6.0,41.1))
    riser(c-1.4,1.4,.12 if big else .05)
    boom(c,.6 if big else .26,4.0 if big else 2.2); timp(c,.55 if big else .3,60 if big else 72)
    if big: crash(c,.2,4.0)
    else: crash(c,.05,1.6)
# 본편 리듬(6초~): 4박 심장 박동 + 8분음 현 오스티나토 + 피아노 아르페지오
beat=60/80
t=6.0
while t<41.1-.01:
    bar_i=max(k for k,(s,_) in enumerate(sched) if s<=t+1e-6); bm,ch=sched[bar_i][1]
    bi=int(round((t-sched[bar_i][0])/beat))
    if bi%4==0: timp(t,.3,66)
    if bi%2==0 and t>=10.6: pluckbass(bm+12,t,.45,.11)
    if t>=15.5 and bi%4 in (1,3): snare(t,.05)
    # 피아노 아르페지오 (8분음)
    for k in range(2):
        arp=[ch[1],ch[2],ch[3],ch[2]][( (bi*2+k) )%4]+12
        piano(arp,t+k*beat/2,.06 if t<10.6 else .05,2.0,pan=-.3+.2*k)
    t+=beat
# 35~41초 빌드업: 스네어 롤
for k in range(int(6.0/(beat/4))):
    tt=35.1+k*beat/4
    if tt>=41.05: break
    snare(tt,.02+.1*((tt-35.1)/6.0)**1.5)
# 마지막 클라이맥스 팀파니 롤 + 크래시 + 끝 울림
for k in range(12): timp(41.1+k*beat/2,.35-.02*k,62)
for tt in (44.0,): crash(tt,.07,3)
# ---- 리버브(스테레오) ----
def ir(sec,seed):
    r=np.random.RandomState(seed); n=int(sec*SR); x=r.randn(n)*np.exp(-np.arange(n)/SR*2.3)
    x=lfilter([.35],[1,-.65],x); x[0]=0; return x*.04
irl,irr=ir(2.8,11),ir(2.8,12)
wl=fftconvolve(wet.L,irl)[:N]; wr=fftconvolve(wet.R,irr)[:N]
L=dry.L*.9+wet.L*.55+wl*1.0; R=dry.R*.9+wet.R*.55+wr*1.0
# 마스터: 서서히 커짐/끝 페이드, 소프트 리미터
t=np.arange(N)/SR
g=np.minimum(1,t/1.2)*np.minimum(1,(DUR-t)/2.8)
L*=g;R*=g
# 저역 정리(아주 낮은 잡음 제거) 및 밝기 미세조정
L=lfilter([1,-1],[1,-.998],L);R=lfilter([1,-1],[1,-.998],R)
pk=max(abs(L).max(),abs(R).max()); L/=pk;R/=pk
L=np.tanh(L*1.7)/np.tanh(1.7);R=np.tanh(R*1.7)/np.tanh(1.7)
st=np.stack([L,R],1)*.88
w.write('bgm2.wav',SR,(st*32767).astype(np.int16))
print('ok',DUR,'rms',round(float(np.sqrt((st**2).mean())),3),'peak',round(float(abs(st).max()),3))
for a in range(0,48,6): x=st[a*SR:(a+6)*SR]; print(a,round(float(np.sqrt((x**2).mean())),3),end=' | ')
