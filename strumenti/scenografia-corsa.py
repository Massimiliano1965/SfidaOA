# Ritaglia le immagini della Corsa di Reparto: python3 scenografia-corsa.py corridoi.jpg oggetti.jpg
import sys, json, numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd
A=np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(float); D='www/corsa/'
r=A.mean(axis=1).min(axis=1); bianche=np.where(r>246)[0]; print('righe bianche',bianche)
giri={}
seg=[]; s=0
for y in range(757):
    if y==756 or y in bianche:
        if y-s>100: seg.append((s,y))
        s=y+1
for (a,b),nome in zip(seg,('pomeriggio','mattino','master')):
    a+=2; b-=3; S=A[a:b]; g=S.mean(axis=2)
    # il giro perfetto: distanza che fa combaciare di piu' il muro con se stesso, partendo a destra della prima colonna
    x0=118; f=14; gx=np.diff(g,axis=1)
    # taglio sul bordo sinistro della colonna 1, che torna identico alla colonna 3 (meta' strada) o 4: vince la luce piu' simile
    cand=[]
    for lo,hi in ((680,698),(1016,1036)):
        d=min(range(lo,hi),key=lambda d:np.abs(gx[:,x0:x0+75]-gx[:,x0+d:x0+d+75]).mean()); cand.append((np.abs(g[:,x0:x0+f]-g[:,x0+d:x0+d+f]).mean(),d))
    print(cand); best=(cand[1] if cand[1][0]<cand[0][0]+3 else cand[0])[1]
    S=S.copy(); R=nd.gaussian_filter1d((S[:,x0+best:x0+best+f].mean(axis=(1,2))+12)/(S[:,x0:x0+f].mean(axis=(1,2))+12),14)[:,None].clip(.75,1.3)   # stessa luce ai due capi
    S[:,x0:x0+best+f]*=R[:,None,:]**(-np.arange(best+f)/best)[None,:,None]
    T=S[:,x0:x0+best].copy(); w=np.linspace(0,1,f)[None,:,None]
    T[:,:f]=S[:,x0:x0+f]*w+S[:,x0+best:x0+best+f]*(1-w)
    print(nome,a,b,'giro',best,'scarto',round(np.abs(g[:,x0:x0+40]-g[:,x0+best:x0+best+40]).mean(),1))
    T*={'pomeriggio':1.04,'mattino':1.12,'master':1.08}[nome]
    im=Image.fromarray(T.clip(0,255).astype('uint8')); h=540; im=im.resize((round(im.width*h/im.height),h),Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.6,60,2)); im.save(D+nome+'.webp',quality=80,method=6); sc=360/(b-a); giri[nome]=[round(best*sc,1)]+[round((q-118)*sc,1) for q in ((326,670) if best<800 else (326,670,1014))]; print(im.size)
B=np.asarray(Image.open(sys.argv[2]).convert('RGB')).astype(float)
m=np.minimum(B[...,0],B[...,2])-B[...,1]; forte=m>150; banda=nd.binary_dilation(forte,iterations=3)
al=np.where(banda,np.clip(1-(m-20)/215,0,1),1.0); al[m>225]=0
for a,b,c,d in ((700,285,860,455),(915,555,1105,735)):   # pianta e carrozzina: il viola resta anche tra foglie e raggi
    z=al[b:d,a:c]; z[:]=np.where(m[b:d,a:c]>28,np.clip(1-(m[b:d,a:c]-28)/70,0,1),z); banda[b:d,a:c]=True
al=np.minimum(al,nd.minimum_filter(al,3)*.75+al*.25); al=np.where(al<.12,0,al)
# bordi: il colore si prende dal punto pulito piu' vicino dentro l'oggetto, cosi' niente aloni
pulito=(~nd.binary_dilation(forte,iterations=3))|((m<14)&(al>.98)); pulito&=~nd.binary_dilation(m>110,iterations=1)
_,ix=nd.distance_transform_edt(~pulito,return_indices=True); C=B[ix[0],ix[1]].copy(); vic=nd.binary_dilation(forte,iterations=9); ecc=np.where(vic,np.maximum(0,np.minimum(C[...,0],C[...,2])-C[...,1]-4),0); C[...,0]-=ecc; C[...,2]-=ecc
O=Image.fromarray(np.dstack([C,al*255]).clip(0,255).astype('uint8'),'RGBA')
lab,n=nd.label(nd.binary_dilation(al>.5,iterations=3)); bx=[]
for i,s in enumerate(nd.find_objects(lab)):
    y,x=s
    if (y.stop-y.start)*(x.stop-x.start)>2500: bx.append((x.start,y.start,x.stop,y.stop,i+1))
bx.sort(key=lambda t:((t[1]+t[3])//2>350,(t[1]+t[3])//2>600,t[0])); print(len(bx),bx)

nomi=['porta_pomeriggio','porta_mattino','porta_master','fin_pomeriggio','fin_mattino','fin_master','atl','traguardo','pianta','panca','bagnato','scatola','carrello','sedia','secchio']
Z=1.5; W=1024; x=y=hr=0; G=[]; mappa={}
for n,(a,b,c,d,num) in sorted(zip(nomi,bx),key=lambda t:-(t[1][3]-t[1][1])):
    o=O.copy(); o.putalpha(Image.fromarray(np.where(lab==num,np.asarray(O)[...,3],0).astype('uint8'))); o=o.crop((a,b,c,d)); o=o.crop(o.getchannel('A').point(lambda v:255 if v>40 else 0).getbbox()); o=o.resize((round(o.width*Z),round(o.height*Z)),Image.LANCZOS)
    if x+o.width>W: x=0; y+=hr+4; hr=0
    G.append((o,x,y)); mappa[n]=[x,y,o.width,o.height]; x+=o.width+4; hr=max(hr,o.height)
F=Image.new('RGBA',(W,y+hr)); [F.paste(o,(u,v)) for o,u,v in G]; F.save(D+'oggetti.webp',quality=88,method=6); print(F.size)
print('MAPPA',json.dumps(mappa).replace(' ','')); print('GIRI',json.dumps(giri))
