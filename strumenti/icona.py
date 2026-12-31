# Rifà tutte le misure dell'icona da un quadrato pieno (res/icona-origine.png)
from PIL import Image, ImageDraw, ImageFilter, ImageOps
o=Image.open('res/icona-origine.png').convert('RGB')
a=o.resize((1024,1024),Image.LANCZOS)
a.save('res/icon.png')
for n in (512,192,180): a.resize((n,n),Image.LANCZOS).save('www/icon-%d.png'%n)
# adattiva: il telefono mostra solo i 2/3 centrali; fuori, bordo specchiato e sfocato (si intravede solo nei movimenti)
b=ImageOps.expand(a,0); g=Image.new('RGB',(1536,1536)); big=Image.new('RGB',(3072,3072))
for i in range(3):
    for j in range(3):
        t=a
        if i!=1: t=ImageOps.mirror(t)
        if j!=1: t=ImageOps.flip(t)
        big.paste(t,(i*1024,j*1024))
c=big.crop((768,768,2304,2304)); s=c.filter(ImageFilter.GaussianBlur(26))
m=Image.new('L',(1536,1536),0); ImageDraw.Draw(m).rectangle((262,262,1274,1274),fill=255); m=m.filter(ImageFilter.GaussianBlur(5))
s.paste(c,(0,0),m)
for n,k in (('mdpi',108),('hdpi',162),('xhdpi',216),('xxhdpi',324),('xxxhdpi',432)): s.resize((k,k),Image.LANCZOS).save('res/adattiva/bg-%s.png'%n)
# apertura: tondo al centro, su trasparente
z=Image.new('RGBA',(1024,1024),(0,0,0,0)); d=640; q=a.resize((d,d),Image.LANCZOS); m=Image.new('L',(d*4,d*4),0); ImageDraw.Draw(m).ellipse((0,0,d*4-1,d*4-1),fill=255)
z.paste(q,(192,192),m.resize((d,d),Image.LANCZOS)); z.save('res/splash-icon.png')
