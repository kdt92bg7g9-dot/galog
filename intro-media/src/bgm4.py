# DATASMITH 소개 영상 배경음악 v4 — 자체 작곡·합성 (외부 음원·샘플 없음)
# 콘셉트: 밝고 가벼운 어쿠스틱 팝풍 — C장조, 칼림바 같은 플럭, 가벼운 리듬, 장면 전환마다 작은 종소리 (무겁고 어두운 저음·상승음 제거).
# 100 BPM(한 박 0.6초), 한 소절 2.4초, 장면 전환(4.8초 간격)이 소절 경계에 맞습니다.
import numpy as np, scipy.io.wavfile as w
from scipy.signal import lfilter, fftconvolve, butter
SR=44100; DUR=59.8; N=int(SR*(DUR+1.5)); rng=np.random.RandomState(11)
BEAT=0.6; G0=2.7
def hz(m): return 440.0*2**((m-69)/12)
NOTE={'C':0,'C#':1,'D':2,'D#':3,'E':4,'F':5,'F#':6,'G':7,'G#':8,'A':9,'A#':10,'B':11}
def m(n,o): return 12*(o+1)+NOTE[n]
dry=[np.zeros(N),np.zeros(N)]; wet=[np.zeros(N),np.zeros(N)]
def put(bus,x,t0,pan=0.0,g=1.0):
    i=int(t0*SR)
    if i<0 or i>=N: return
    j=min(N,i+len(x)); x=x[:j-i]*g
    bus[0][i:j]+=x*np.sqrt((1-pan)/2); bus[1][i:j]+=x*np.sqrt((1+pan)/2)
def env(n,a,r,curve=1.0):
    e=np.ones(n); ai=min(n,int(a*SR)); ri=min(n,int(r*SR))
    if ai: e[:ai]=np.linspace(0,1,ai)**curve
    if ri: e[n-ri:]*=np.linspace(1,0,ri)**curve
    return e
def lp(x,fc,order=2):
    b,a=butter(order,fc/(SR/2),'low'); return lfilter(b,a,x)
def pad(notes,t0,dur,vol=.05):
    n=int((dur+1.8)*SR); t=np.arange(n)/SR
    for k,mm in enumerate(notes):
        f=hz(mm); s=np.zeros(n)
        for d in (-.0035,0,.0035):
            ph=2*np.pi*f*(1+d)*t
            for h,a in ((1,1),(2,.35),(3,.18),(4,.08)): s+=a*np.sin(h*ph+rng.rand()*6.28)
        s=lp(s/3,2200+300*k)
        s*=env(n,1.5,1.8,1.4)*(1+.05*np.sin(2*np.pi*.2*t+k))
        put(wet,s,t0,pan=(k-len(notes)/2)*.18,g=vol)
def piano(mm,t0,vel=.8,dur=3.0,pan=0.0,send=.6):
    f=hz(mm); n=int(dur*SR); t=np.arange(n)/SR; s=np.zeros(n)
    parts=[(1,1,1.5),(2,.55,2.1),(3,.3,3.0),(4,.16,4.2),(5,.1,5.5),(6,.05,7)]
    for h,a,dc in parts: s+=a*np.sin(2*np.pi*f*h*(1+.00025*h*h)*t+.3*h)*np.exp(-dc*t*(0.9 if f<500 else 1.15))
    s*=np.minimum(1,t/.003); s=lp(s,3800+int(vel*3000),1)
    k=int(.012*SR); s[:k]+=rng.randn(k)*.02*np.hanning(2*k)[k:]
    put(dry,s,t0,pan=pan,g=vel*.55*(1-send)); put(wet,s,t0,pan=pan,g=vel*.55*send)
def chime(mm,t0,vol=.12):
    f=hz(mm); n=int(5*SR); t=np.arange(n)/SR
    s=np.sin(2*np.pi*f*t)*np.exp(-1.1*t)+.4*np.sin(2*np.pi*f*2.76*t)*np.exp(-2.4*t)+.2*np.sin(2*np.pi*f*5.4*t)*np.exp(-4*t)
    s*=np.minimum(1,t/.002); put(wet,s,t0,pan=.2,g=vol)
def sub(mm,t0,dur,vol=.14):
    f=hz(mm); n=int((dur+.4)*SR); t=np.arange(n)/SR; s=np.sin(2*np.pi*f*t)+.15*np.sin(4*np.pi*f*t)
    s*=env(n,.25,.5,1.2); put(dry,s,t0,g=vol)
def kick(t0,vol=.22):
    n=int(.35*SR); t=np.arange(n)/SR; f=48+60*np.exp(-t*28); ph=2*np.pi*np.cumsum(f)/SR
    s=np.sin(ph)*np.exp(-t*11); s*=np.minimum(1,t/.002); put(dry,lp(s,260),t0,g=vol)
def hat(t0,vol=.018,open_=False):
    n=int((.18 if open_ else .05)*SR); x=rng.randn(n); b,a=butter(2,[6500/(SR/2),12500/(SR/2)],'band'); x=lfilter(b,a,x)
    x*=np.exp(-np.linspace(0,1,n)*(5 if open_ else 12)); put(dry,x,t0,pan=.25,g=vol)
def riser(t0,dur,vol=.06):
    n=int(dur*SR); t=np.arange(n)/SR; x=rng.randn(n)
    out=np.zeros(n); seg=int(.05*SR)
    for i in range(0,n,seg):
        fc=400+7000*(i/n)**2; b,a=butter(2,min(.95,fc/(SR/2)),'low'); out[i:i+seg]=lfilter(b,a,x[max(0,i-seg):i+seg])[-min(seg,n-i):][:min(seg,n-i)] if False else 0
    b,a=butter(2,[1200/(SR/2),9000/(SR/2)],'band'); y=lfilter(b,a,x)
    amp=(t/dur)**2.2; y*=amp
    ch=np.sin(2*np.pi*np.cumsum(220+1500*(t/dur)**2)/SR)*amp*.35
    put(wet,y+ch,t0,g=vol); 
def boom(t0,vol=.35):
    n=int(2.2*SR); t=np.arange(n)/SR; f=70*np.exp(-t*1.2)+34; s=np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t*1.6); put(dry,lp(s,200),t0,g=vol)


# ---- 밝은 플럭(칼림바/뮤직박스 느낌)
def pluck(mm,t0,vel=.7,dur=1.6,pan=0.0,send=.35):
    f=hz(mm); n=int(dur*SR); t=np.arange(n)/SR
    s=np.sin(2*np.pi*f*t)*np.exp(-4.2*t)+.35*np.sin(2*np.pi*f*2*t)*np.exp(-6*t)+.18*np.sin(2*np.pi*f*4.02*t)*np.exp(-12*t)
    s*=np.minimum(1,t/.002); s=lp(s,6500,1)
    put(dry,s,t0,pan=pan,g=vel*.5*(1-send)); put(wet,s,t0,pan=pan,g=vel*.5*send)
def bass(mm,t0,dur=.5,vol=.11):
    f=hz(mm); n=int(dur*SR); t=np.arange(n)/SR; s=np.sin(2*np.pi*f*t)+.2*np.sin(4*np.pi*f*t)
    s*=np.exp(-3.2*t)*np.minimum(1,t/.004); put(dry,lp(s,500),t0,g=vol)
def softkick(t0,vol=.10):
    n=int(.25*SR); t=np.arange(n)/SR; f=55+40*np.exp(-t*30); ph=2*np.pi*np.cumsum(f)/SR
    s=np.sin(ph)*np.exp(-t*14); put(dry,lp(s,220),t0,g=vol)
def shaker(t0,vol=.012):
    hat(t0,vol,False)
def snap(t0,vol=.03):
    n=int(.09*SR); x=rng.randn(n); b,a=butter(2,[1800/(SR/2),6000/(SR/2)],'band'); x=lfilter(b,a,x)*np.exp(-np.linspace(0,1,n)*9); put(dry,x,t0,pan=-.1,g=vol)
# ---- 화성: C - G - Am - F (밝은 4코드), 소절 2.4초, 서비스 장면 시작(12.3초)이 C
BAR=2.4; B0=0.3
CHD={'C':(m('C',2),[m('C',4),m('E',4),m('G',4)],[m('E',5),m('G',5),m('C',6),m('G',5)]),
     'G':(m('G',1),[m('B',3),m('D',4),m('G',4)],[m('D',5),m('G',5),m('B',5),m('G',5)]),
     'Am':(m('A',1),[m('C',4),m('E',4),m('A',4)],[m('C',5),m('E',5),m('A',5),m('E',5)]),
     'F':(m('F',1),[m('C',4),m('F',4),m('A',4)],[m('C',5),m('F',5),m('A',5),m('F',5)])}
PROG=['C','G','Am','F']
def chord_at(j): return PROG[(j-5)%4]
TOT=59.8; nb=int((TOT-B0)/BAR)+1
SVC0=12.3; SVC1=12.3+6*4.8; END0=52.2
for j in range(nb):
    a=B0+j*BAR
    if a>=TOT: break
    name='C' if a>=END0 else chord_at(j)
    root,padn,arp=CHD[name]
    # 패드: 항상 얕게, 장면 B 이후 조금 더
    pad(padn,a,BAR,vol=.022 if a<SVC0 else .03)
    if a<6.5:   # 도입: 성긴 플럭(밝게 시작)
        for k,idx in enumerate([0,2]): pluck(arp[idx],a+k*1.2,vel=.45,dur=2.2,pan=-.3+.6*k,send=.5)
    elif a<SVC0:  # 로고 장면: 느린 플럭 아르페지오
        for k in range(4): pluck(arp[k%4],a+k*.6,vel=.5,dur=1.8,pan=-.3+.2*k,send=.45)
    elif a<END0:
        # 8분음표 플럭 아르페지오 + 가벼운 리듬 + 베이스
        for k in range(8):
            idx=[0,1,2,1,2,3,2,1][k]; acc=1.0 if k%4==0 else .7
            pluck(arp[idx],a+k*.3,vel=.55*acc*(.92+.16*rng.rand()),dur=1.3,pan=-.35+.7*((k*3)%7)/6,send=.3)
        for k in (0,2): bass(root+12 if k else root+12,a+k*BEAT*1.0,dur=.9,vol=.09)
        bass(root+12,a+1.5*BEAT*1.0+.0,dur=.4,vol=.05)
        for k in range(4): softkick(a+k*BEAT,.07 if k in (0,2) else .0); shaker(a+k*BEAT+.3,.012)
        snap(a+BEAT,.022); snap(a+3*BEAT,.022)
        # 멜로디(소절 첫 박에 얹는 밝은 선율)
        mel={'C':[m('G',5),m('E',5),m('G',5)],'G':[m('B',5),m('G',5),m('D',6)],'Am':[m('A',5),m('E',5),m('C',6)],'F':[m('A',5),m('C',6),m('F',5)]}[name]
        for k,nn in enumerate(mel): pluck(nn,a+k*.8+.05,vel=.5,dur=1.8,pan=.25,send=.5)
    else:      # 마무리: 부드러운 마지막 화음
        for k in range(4): pluck(arp[k%4],a+k*.6,vel=.5,dur=2.2,pan=-.3+.2*k,send=.55)
# 장면 전환 종소리 (밝은 높은음)
for t,nn in [(6.5,m('G',6)),(12.3,m('C',7)),(17.1,m('E',6)),(21.9,m('G',6)),(26.7,m('E',6)),(31.5,m('G',6)),(36.3,m('C',7)),(41.1,m('E',6)),(47.5,m('G',6)),(52.2,m('C',7))]:
    chime(nn,t,.07)
# 마지막 여운
for k,nn in enumerate([m('C',5),m('E',5),m('G',5),m('C',6)]): pluck(nn,52.2+k*.06,vel=.6,dur=5.0,pan=-.3+.2*k,send=.6)
chime(m('C',7),55.8,.06)
# ---- 리버브
def ir(sec=3.4):
    n=int(sec*SR); t=np.arange(n)/SR; L=[]
    for ch in range(2):
        x=rng.randn(n)*np.exp(-t/0.95); x=lp(x,5200,1); x[:int(.02*SR)]*=np.linspace(0,1,int(.02*SR))
        for dly,g in ((.021,.5),(.037,.4),(.053,.3),(.071,.22)): x[int(dly*SR):]+=g*x[:n-int(dly*SR)]*0.3
        L.append(x/np.sqrt((x**2).sum()))
    return L
irs=ir(); R=[fftconvolve(wet[0],irs[0])[:N],fftconvolve(wet[1],irs[1])[:N]]
mix=[dry[0]*1.0+wet[0]*.25+R[0]*1.4, dry[1]*1.0+wet[1]*.25+R[1]*1.4]
y=np.stack(mix,1)[:int(SR*DUR)]
b,a=butter(2,32/(SR/2),'high'); y=lfilter(b,a,y,axis=0)
fi=int(.6*SR); fo=int(3.2*SR); y[:fi]*=np.linspace(0,1,fi)[:,None]; y[-fo:]*=np.linspace(1,0,fo)[:,None]**1.4
y=np.tanh(y*1.15); y/=np.abs(y).max()/0.89
w.write('bgm4.wav',SR,(y*32767).astype(np.int16)); print('ok',y.shape,float(np.sqrt((y**2).mean())))
