import numpy as np, scipy.io.wavfile as w
from scipy.signal import lfilter
SR=44100; DUR=48.5; N=int(SR*DUR); BPM=96; beat=60/BPM
t=np.arange(N)/SR
def note(f): return 440*2**((f-69)/12)
def env(n,a,d,s,r,sr=SR):
    e=np.ones(n); ai=int(a*sr); di=int(d*sr); ri=int(r*sr)
    e[:ai]=np.linspace(0,1,ai,endpoint=False)
    e[ai:ai+di]=np.linspace(1,s,di); e[ai+di:max(ai+di,n-ri)]=s
    e[max(ai+di,n-ri):]=np.linspace(s,0,n-max(ai+di,n-ri)); return e
out=np.zeros(N)
def add(sig,start):
    i=int(start*SR); j=min(N,i+len(sig)); 
    if i<N: out[i:j]+=sig[:j-i]
def pad(freqs,dur,vol=.05):
    n=int(dur*SR); tt=np.arange(n)/SR; s=np.zeros(n)
    for f in freqs:
        for dt in (-.004,0,.004):
            s+=np.sin(2*np.pi*f*(1+dt)*tt)+.3*np.sin(2*np.pi*2*f*(1+dt)*tt)
    s/=len(freqs)*3; return s*env(n,1.2,.5,.8,1.4)*vol
def pluck(f,dur=.9,vol=.12):
    n=int(dur*SR); tt=np.arange(n)/SR
    s=np.sin(2*np.pi*f*tt)+.5*np.sin(2*np.pi*2*f*tt)*np.exp(-6*tt)+.25*np.sin(2*np.pi*3*f*tt)*np.exp(-10*tt)
    return s*np.exp(-3.2*tt)*vol
def bell(f,dur=1.8,vol=.05):
    n=int(dur*SR); tt=np.arange(n)/SR
    s=np.sin(2*np.pi*f*tt)+.4*np.sin(2*np.pi*f*2.76*tt)*np.exp(-4*tt)
    return s*np.exp(-2.2*tt)*vol
def kick(vol=.28):
    n=int(.35*SR); tt=np.arange(n)/SR; f=110*np.exp(-14*tt)+42
    return np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-9*tt)*vol
def hat(vol=.04):
    n=int(.06*SR); r=np.random.RandomState(int(np.random.randint(1e6))).randn(n)
    r=lfilter([1,-1],[1,-.2],r); return r*np.exp(-60*np.arange(n)/SR)*vol
bar=4*beat
# C major-ish pop: C - G/B - Am - F  (MIDI roots)
prog=[([48,55,64,67],[60,64,67,72]),([43,59,62,67],[59,62,67,71]),([45,57,64,69],[57,60,64,69]),([41,57,60,65],[57,60,65,69])]
nb=int(DUR/bar)+1
for b in range(nb):
    s=b*bar; bass,ch=prog[b%4]
    add(pad([note(m) for m in ch],bar+1.0,.06),s)
    # bass
    for k,(off,d) in enumerate([(0,1.5),(1.5,.5),(2,1.5),(3.5,.5)]):
        n=int(d*beat*SR); tt=np.arange(n)/SR; f=note(bass[0]-12 if False else prog[b%4][0][0]-12+12)
        add(np.sin(2*np.pi*note(prog[b%4][0][0]-12)*tt)*env(n,.01,.1,.7,.08)*.16,s+off*beat)
    # arpeggio (enters after bar 1)
    if b>=1:
        arp=[0,1,2,3,2,1,2,3]
        for k,ai in enumerate(arp):
            add(pluck(note(ch[ai]+12),.8,.075),s+k*beat/2)
    # melody bells on bars >=2
    if b>=2 and b%2==0:
        mel=[ch[3]+12,ch[2]+12,ch[3]+12,ch[1]+19] if b%4==0 else [ch[2]+12,ch[3]+12,ch[2]+12,ch[0]+19]
        for k,m in enumerate(mel): add(bell(note(m)),s+k*beat*1.0+ (0.0 if k<2 else .5*beat))
    # drums from bar 3
    if 3<=b<nb-3:
        for k in range(4):
            if k in (0,2): add(kick(),s+k*beat)
        for k in range(8): add(hat(.03 if k%2 else .045),s+k*beat/2)
        add(hat(.07),s+1*beat); add(hat(.07),s+3*beat)
# gentle low-pass for warmth + master fade
out=lfilter([.25],[1,-.75],out)*1.6
fade_in=np.minimum(1,t/1.5); fade_out=np.minimum(1,(DUR-t)/3.0)
out*=fade_in*fade_out
# simple reverb
ir=np.exp(-np.arange(int(.5*SR))/SR*7)*np.random.RandomState(3).randn(int(.5*SR))*.02; ir[0]=1
from scipy.signal import fftconvolve
wet=fftconvolve(out,ir)[:N]; out=.78*out+.35*wet
out=out/np.max(np.abs(out))*.8
w.write('bgm.wav',SR,(out*32767).astype(np.int16))
print('ok',len(out)/SR)
