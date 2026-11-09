# DATASMITH 소개 영상 배경음악 v3 — 자체 작곡·합성 (외부 음원·샘플 없음)
# 콘셉트: 절제된 현대적 앰비언트 피아노 — 부드러운 패드, 느린 아르페지오, 낮은 맥박, 장면 전환마다 작은 종소리.
# 100 BPM(한 박 0.6초), 한 소절 2.4초, 장면 전환(4.8초 간격)이 소절 경계에 맞습니다.
import numpy as np, scipy.io.wavfile as w
from scipy.signal import lfilter, fftconvolve, butter
SR=44100; DUR=55.0; N=int(SR*(DUR+1.5)); rng=np.random.RandomState(11)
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

# ---- 화성 (장면 경계에 맞춤)
D=lambda n,o: m(n,o)
CH={ # name: (root bass, pad notes, arp tones low->high)
 'Bm9':(m('B',1),[m('B',2),m('F#',3),m('A',3),m('C#',4),m('D',4)],[m('B',3),m('D',4),m('F#',4),m('A',4),m('C#',5),m('D',5),m('F#',5)]),
 'Dmaj9':(m('D',2),[m('D',3),m('A',3),m('C#',4),m('E',4),m('F#',4)],[m('D',4),m('F#',4),m('A',4),m('C#',5),m('E',5),m('A',5),m('F#',5)]),
 'Gmaj7':(m('G',1),[m('G',2),m('D',3),m('F#',3),m('B',3),m('D',4)],[m('G',3),m('B',3),m('D',4),m('F#',4),m('B',4),m('D',5),m('F#',5)]),
 'A69':(m('A',1),[m('A',2),m('E',3),m('F#',3),m('B',3),m('C#',4)],[m('A',3),m('C#',4),m('E',4),m('F#',4),m('B',4),m('C#',5),m('E',5)]),
 'Bm7':(m('B',1),[m('B',2),m('F#',3),m('A',3),m('D',4)],[m('B',3),m('D',4),m('F#',4),m('A',4),m('D',5),m('F#',5),m('A',5)]),
 'Asus':(m('A',1),[m('A',2),m('E',3),m('B',3),m('D',4)],[m('A',3),m('D',4),m('E',4),m('A',4),m('B',4),m('D',5),m('E',5)]),
}
SEQ=[(0.0,7.5,'Bm9'),(7.5,12.3,'Dmaj9'),(12.3,17.1,'Gmaj7'),(17.1,21.9,'A69'),(21.9,26.7,'Bm7'),(26.7,31.5,'Gmaj7'),(31.5,36.3,'A69'),(36.3,41.1,'Dmaj9'),(41.1,45.9,'Gmaj7'),(45.9,48.3,'Asus'),(48.3,56.0,'Dmaj9')]
PAT8=[0,2,4,2,5,4,2,1, 0,2,3,5,6,5,3,2]   # 8분음표 아르페지오 (16개 = 2소절)
PAT4=[0,3,5,4]
for (a,b,name) in SEQ:
    root,padn,arp=CH[name]; dur=b-a
    pad(padn,a,dur,vol=.05 if a<7.5 else .058)
    if a>=7.5 and name!='Asus': sub(root,a,dur,vol=.12)
# 도입부(문제 장면): 성긴 피아노 — 풀리지 않은 느낌
sparse=[(1.2,m('F#',5)),(2.4,m('D',5)),(3.9,m('A',4)),(5.1,m('C#',5)),(6.3,m('F#',5))]
for t,nn in sparse: piano(nn,t,vel=.5,dur=3.5,pan=-.2+.4*(t%2<1),send=.75)
sub(m('B',1),0.8,6.5,vol=.09)
riser(4.9,2.6,vol=.05)
# 로고 등장
boom(7.5,.32); 
for k,nn in enumerate(CH['Dmaj9'][2][:4]): piano(nn,7.5+k*.02,vel=.7,dur=4.5,pan=-.3+k*.2,send=.7)
chime(m('D',6),7.5,.1)
# 아르페지오 구간
def arps(a,b,name,eighth=True,vel=.55):
    arp=CH[name][2]; t=a; i=0; pat=PAT8 if eighth else PAT4; step=.3 if eighth else .6
    while t<b-.01:
        idx=pat[i%len(pat)]; nn=arp[idx%len(arp)]
        accent=1.0 if (i%4==0) else .72
        piano(nn,t,vel=vel*accent*(.9+.2*rng.rand()),dur=2.6,pan=-.4+.8*((i*3)%7)/6,send=.55)
        t+=step; i+=1
arps(7.5,12.3,'Dmaj9',eighth=False,vel=.62)
for (a,b,name) in SEQ[2:9]:
    arps(a,b,name,True,.5+.04*min(4,int((a-12.3)/4.8)))
    chime(CH[name][2][-1]+12,a,.09)
# 맥박(부드러운 킥·하이햇) — 첫 서비스부터 클라이맥스 전까지
for (a,b,name) in SEQ[2:9]:
    t=a
    while t<b-.01:
        bt=round((t-a)/BEAT)
        if bt%4 in (0,2): kick(t,.17 if bt%4==0 else .11)
        t+=BEAT
    t=a
    while t<b-.01:
        hat(t+.3,.014); 
        if int(round((t-a)/BEAT))%4==3: hat(t+.45,.016,True)
        t+=BEAT
# 마무리 상승
riser(45.4,2.9,vol=.07)
# 최종 등장(48.3) — 장면 로고 공개
boom(48.3,.36); chime(m('D',6),48.3,.12)
for k,nn in enumerate([m('D',4),m('A',4),m('C#',5),m('F#',5),m('A',5)]): piano(nn,48.3+k*.035,vel=.7,dur=6.0,pan=-.3+k*.15,send=.7)
arps(48.3,51.0,'Dmaj9',False,.5)
piano(m('D',6),52.2,vel=.45,dur=4,send=.8); piano(m('A',5),53.4,vel=.35,dur=4,send=.8)
# ---- 리버브
def ir(sec=3.4):
    n=int(sec*SR); t=np.arange(n)/SR; L=[]
    for ch in range(2):
        x=rng.randn(n)*np.exp(-t/0.95); x=lp(x,5200,1); x[:int(.02*SR)]*=np.linspace(0,1,int(.02*SR))
        for dly,g in ((.021,.5),(.037,.4),(.053,.3),(.071,.22)): x[int(dly*SR):]+=g*x[:n-int(dly*SR)]*0.3
        L.append(x/np.sqrt((x**2).sum()))
    return L
irs=ir(); R=[fftconvolve(wet[0],irs[0])[:N],fftconvolve(wet[1],irs[1])[:N]]
mix=[dry[0]*.9+wet[0]*.25+R[0]*1.9, dry[1]*.9+wet[1]*.25+R[1]*1.9]
y=np.stack(mix,1)[:int(SR*DUR)]
b,a=butter(2,32/(SR/2),'high'); y=lfilter(b,a,y,axis=0)
fi=int(.6*SR); fo=int(3.0*SR); y[:fi]*=np.linspace(0,1,fi)[:,None]; y[-fo:]*=np.linspace(1,0,fo)[:,None]**1.4
y=np.tanh(y*1.15); y/=np.abs(y).max()/0.89
w.write('bgm3.wav',SR,(y*32767).astype(np.int16)); print('ok',y.shape,float(np.sqrt((y**2).mean())))
