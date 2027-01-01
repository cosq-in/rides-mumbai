# Cleans the traced coast, run once after tools/trace.py: drops stray islets and thin hooks in the sea,
# and gives the dargah a rounded rock with its walkway to the shore.   python3 tools/tidy.py
import re, json, numpy as np
from citydata import pack, unpack, save
from PIL import Image
from scipy import ndimage as nd
F='public/shared/city-data.js'; src=open(F).read(); D=json.loads(src[src.index('{'):src.rindex('}')+1]); W,H,S,U,cw,ch=(D[k] for k in ('W','H','S','U','cw','ch'))
cls=unpack(D['cls'],(H,W),5); cells=unpack(D['cells'],(ch,cw),4); g=np.array(Image.open('public/ground.webp').convert('RGBA'))
land=cls>0; road=nd.binary_dilation(cls==1,iterations=4); disk=lambda r: np.hypot(*np.mgrid[-r:r+1,-r:r+1])<=r+.3
pad=np.pad(land,8,mode='edge'); core=nd.binary_dilation(nd.binary_erosion(pad,disk(3)),disk(4))[8:-8,8:-8]; keep=land&(core|road)
lab,n=nd.label(keep); size=nd.sum(keep,lab,range(1,n+1)); keep=lab==1+int(np.argmax(size)); gone=land&~keep
dx,dz=D['marks']['dargah'][0]/U,D['marks']['dargah'][1]/U; Y,X=np.mgrid[0:H,0:W]; a=np.arctan2(Y+.5-dz,X+.5-dx); rock=np.hypot(X+.5-dx,Y+.5-dz)<9.6+1.1*np.sin(3*a+.6)+.7*np.sin(5*a)
near=np.argwhere(keep&(np.hypot(X-dx,Y-dz)<90)&(X>dx+12)); q=near[np.argmin(np.hypot(near[:,1]-dx,near[:,0]-dz))]; t=np.array([q[1]+3-dx,q[0]+1-dz]); L=np.hypot(*t); t/=L; u=(X+.5-dx)*t[0]+(Y+.5-dz)*t[1]; v=-(X+.5-dx)*t[1]+(Y+.5-dz)*t[0]
path=(u>0)&(u<L)&(np.abs(v+1.6*np.sin(u/L*np.pi))<1.7); new=(rock|path)&~keep
cls[gone]=0; cls[new]=3; g[gone]=0; g[new]=[235,220,185,255]; g[new&path]=[250,240,214,255]
solid=np.zeros((H,W),bool); r0,r1,c0,c1=int(dz-2.5),int(dz+3),int(dx-3),int(dx+3); solid[r0:r1,c0:c1]=True; cls[solid&(rock)]=2
for y in range(ch):
    for x in range(cw):
        if cells[y,x] and (cls[y*S:y*S+S,x*S:x*S+S]==0).any(): cells[y,x]=0; b=cls[y*S:y*S+S,x*S:x*S+S]; b[b==2]=3
        if cells[y,x] and rock[y*S+2,x*S+2]: cells[y,x]=0
src=re.sub(r'"cls":"[^"]*"',lambda m:'"cls":"'+pack(cls,5)+'"',src); src=re.sub(r'"cells":"[^"]*"',lambda m:'"cells":"'+pack(cells,4)+'"',src); open(F,'w').write(src)
save(Image.fromarray(g).quantize(48,method=Image.Quantize.FASTOCTREE).convert('RGBA'),'public/ground.webp'); print('removed',int(gone.sum()),'stray bits of land in',nd.label(gone)[1],'places; walkway',round(L*U),'units; rock at',round(dx),round(dz))
p=np.full((H,W,3),(31,169,214),np.uint8); p[cls>0]=(225,205,160); p[cls==1]=(70,70,80); p[cls==2]=(200,120,90); p[gone]=(255,0,0); p[new]=(255,0,255); Image.fromarray(p).save('/tmp/shots/tidy.png')
