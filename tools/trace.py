# Turns the top-down map picture into game data: road graph, surface classes, building cells and ground texture.
from citydata import pack, save
import numpy as np, json, base64, sys, math
from PIL import Image, ImageDraw
from skimage.graph import route_through_array
from scipy.ndimage import gaussian_filter1d, distance_transform_edt, median_filter, distance_transform_cdt
SRC=sys.argv[1]; OX,OY,GW,GH=230,2500,672,1776; U=3
im=Image.open(SRC).convert('RGB').crop((OX,OY,OX+GW,OY+GH)); a=np.array(im).astype(int)
def near(c,t=14): return (np.abs(a-np.array(c)).max(2)<=t)
water=near((78,162,199),12); white=near((255,255,255),6); cream=near((250,246,235),7); plaza=near((241,234,214),8)
bridge=near((217,209,189),4); metro=(a[...,2]-a[...,0]>110)&~water | near((138,61,209),20)
green=(a[...,1]>a[...,0]+18)&(a[...,1]>a[...,2]+18); mang=near((62,122,94),12)
rail=near((140,140,130),8)|near((126,126,126),5)
bld=np.zeros(water.shape,int)
for i,c in enumerate([(161,146,125),(174,110,74),(161,77,65),(191,157,66),(203,130,86),(179,122,78),(236,192,76),(173,142,190),(126,126,132),(201,182,157),(220,150,95)]): bld[near(c,9)&~rail]=i+1
cost=np.full(water.shape,5.0); cost[bld>0]=9; cost[green]=6; cost[plaza]=2.4; cost[cream]=1.5; cost[bridge]=2; cost[metro]=1.3; cost[white]=1; cost[water]=25; cost[rail]=7
N=dict(BND=(615,2541),BS=(520,2580),MN=(718,2508),C=(720,2548),MHJ=(735,2578),D=(752,2612),LJ=(758,2648),E=(741,2783),CAD=(722,2650),SHV=(697,2768),PRB=(623,2879),AB=(546,2922),DDR=(770,2833),KC=(815,2862),MTG=(814,2648),LP=(642,2990),MHL=(553,3182),WSF=(476,2955),KOL=(510,2881),CN=(504,2992),WP=(456,3018),WNK=(499,3078),WDB=(468,3132),HAJ=(472,3245),HJ2=(447,3279),PED=(437,3303),SBM=(605,3079),DEL=(642,3083),JCB=(598,3271),TD=(476,3402),MC=(535,3407),CUM=(412,3320),KEMP=(396,3458),GRN=(420,3517),CHOW=(402,3553),NAN=(458,3483),GRB=(500,3483),MCE=(655,3487),NAG=(657,3437),PYD=(653,3527),PRW=(500,3540),GIR=(462,3557),MD1=(553,3676),MLN=(575,3675),CHG=(565,3801),NAR=(548,3846),NPT=(508,3888),MTR=(599,3879),REG=(656,3888),CCG=(608,3806),HUT=(644,3809),CSM=(680,3746),CRW=(681,3630),PDM=(742,3629),BAL=(715,3747),PAR=(747,2980),LAL=(689,3188),CHN=(669,3325),RAY=(783,3325),SEW=(766,3215),GTW=(675,3913),CAU=(604,3971),CUF=(478,4087),AFG=(494,4094),NV=(405,4097),TIP=(420,4240),BRK=(405,4011),CST=(356,4097),RAJ=(253,3724),BRC=(318,3509))
E=[('BND','MN','',[(660,2510)]),('MN','C',''),('C','MHJ',''),('MHJ','D',''),('D','LJ',''),('LJ','E',''),('C','CAD','',[(722,2600)]),('CAD','LJ',''),('LJ','MTG',''),('CAD','SHV','',[(721,2700)]),('SHV','E','',[(715,2788)]),('SHV','PRB','',[(684,2800),(650,2842)]),('PRB','AB',''),
('AB','KOL',''),('AB','CN',''),('AB','DDR','',[(610,2916),(690,2883)]),('E','DDR',''),('DDR','KC',''),('DDR','MTG','',[(800,2760)]),('MTG','MHJ','',[(796,2600),(784,2577)]),('DDR','LP','',[(720,2895)]),
('BND','WSF','S',[(545,2591),(505,2620),(495,2660),(475,2742),(461,2790),(449,2850),(440,2890),(432,2932),(446,2950)]),('KOL','WSF',''),('WSF','WP','W'),('WP','WDB','W',[(437,3040),(436,3080)]),('WP','WNK','',[(485,3044)]),('CN','WNK',''),('CN','LP',''),('LP','SBM',''),('LP','DEL',''),('WNK','SBM',''),('SBM','DEL',''),('SBM','MHL',''),('WNK','WDB',''),('WNK','MHL',''),('MHL','JCB',''),('WDB','HAJ',''),('HAJ','HJ2',''),('HJ2','PED',''),
('WSF','HAJ','W',[(445,2985),(430,3030),(428,3090),(434,3140),(425,3190),(444,3225)]),('HJ2','BRC','W',[(400,3290),(345,3350),(325,3410),(312,3470)]),
('PED','JCB','',[(500,3294),(545,3283)]),('PED','TD','',[(455,3340)]),('PED','CUM',''),('CUM','KEMP',''),('KEMP','GRN',''),('GRN','CHOW',''),('KEMP','NAN',''),('TD','NAN',''),('TD','MC',''),('NAN','GRB',''),('GRB','MCE',''),('GRN','GIR',''),('MC','GRB',''),('MC','NAG',''),('JCB','MC',''),('JCB','CHN',''),('CHN','NAG',''),('NAG','MCE',''),('MCE','PYD',''),('PYD','PRW',''),('PRW','GIR',''),('GRB','PRW',''),('PRW','CSM','',[(560,3605),(600,3660),(660,3725)]),
('CHOW','GIR','M'),('GIR','MD1','M'),('MD1','CHG','M'),('CHG','NAR','M'),('NAR','NPT','M'),('NPT','MTR','',[(535,3905),(565,3912)]),('NAR','MTR',''),('MD1','MLN',''),('MLN','CCG','',[(605,3745)]),('MLN','CRW',''),('CHG','CCG',''),('CCG','HUT',''),('HUT','CSM',''),('HUT','REG',''),('MTR','CCG',''),('MTR','REG',''),
('PYD','CRW',''),('CRW','CSM',''),('CRW','PDM',''),('PDM','BAL',''),('CSM','BAL',''),('BAL','REG','',[(690,3830)]),('KC','PAR',''),('LP','PAR',''),('PAR','LAL',''),('LAL','CHN',''),('LAL','SEW',''),('SEW','RAY',''),('CHN','RAY',''),('RAY','PDM','',[(795,3400),(765,3530)]),
('REG','GTW',''),('GTW','CAU','',[(660,3958)]),('REG','CAU',''),('CAU','AFG',''),('MTR','CUF','',[(590,3945),(560,3990)]),('CUF','AFG',''),('CUF','NV',''),('NV','CST',''),('NV','TIP','',[(404,4150),(436,4170)]),('AFG','TIP','',[(465,4180)]),('TIP','CST','M',[(385,4205),(359,4150)]),('CST','BRK','M'),('BRK','CUF','',[(440,4046)]),
('CHOW','RAJ','',[(330,3620),(290,3650)]),('RAJ','BRC','',[(245,3640),(272,3590)]),('BRC','KEMP','',[(350,3450)])]
RAIL=[(745,2500),(785,2555),(812,2620),(822,2680),(812,2760),(785,2830),(745,2890),(712,2960),(690,2985),(655,3050),(640,3100),(600,3160),(590,3210),(565,3270),(535,3330),(515,3390),(500,3440),(480,3480),(470,3520),(472,3550),(490,3580),(530,3615),(560,3655),(585,3700),(598,3740),(603,3790)]
L=lambda p:(p[0]-OX,p[1]-OY)
def smooth(P,s):
    P=np.array(P,float); d=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))]; n=max(3,int(d[-1]/1.0)); t=np.linspace(0,d[-1],n)
    x=np.interp(t,d,P[:,0]); y=np.interp(t,d,P[:,1])
    ps=min(n-1,int(4*s)); ext=lambda v:np.r_[2*v[0]-v[1:ps+1][::-1],v,2*v[-1]-v[-ps-1:-1][::-1]]
    x=gaussian_filter1d(ext(x),s)[ps:ps+n]; y=gaussian_filter1d(ext(y),s)[ps:ps+n]; k=max(2,int(round(d[-1]/7))); i=np.linspace(0,n-1,k+1).round().astype(int)
    q=np.c_[x,y][i]; q[0]=P[0]; q[-1]=P[-1]; return q
edges=[]; names=list(N)
for e in E:
    pts=[L(N[e[0]])]+[L(p) for p in (e[3] if len(e)>3 else [])]+[L(N[e[1]])]; path=[]
    if e[2]=='S': path=pts
    else:
        for p,q in zip(pts,pts[1:]):
            r,_=route_through_array(cost,(p[1],p[0]),(q[1],q[0]),fully_connected=True,geometric=True); path+=[(x,y) for y,x in r]
    path=[p for i,p in enumerate(path) if i==0 or p!=path[i-1]]
    w={'M':22,'W':20,'S':20}.get(e[2],16); q=smooth(path,10 if e[2] in 'SMW' and e[2] else 5); edges.append((names.index(e[0]),names.index(e[1]),w,e[2],q))
# ---- clean the network: merge every traced road into one drawing, thin it to centre lines, and read back a proper graph
from skimage.morphology import skeletonize, remove_small_holes
def draw(lines,w):
    m=Image.new('L',(GW,GH)); d=ImageDraw.Draw(m)
    for q in lines: d.line([tuple(p) for p in q],fill=255,width=w,joint='curve'); [d.ellipse((x-w/2,y-w/2,x+w/2,y+w/2),fill=255) for x,y in q]
    return np.array(m)>0
def rdp(P,e):
    P=np.array(P,float)
    if len(P)<3: return P
    a,b=P[0],P[-1]; n=b-a; l=np.hypot(*n); d=np.hypot(*(P-a).T) if l<1e-6 else np.abs(n[0]*(P[:,1]-a[1])-n[1]*(P[:,0]-a[0]))/l; i=d.argmax()
    return np.vstack([rdp(P[:i+1],e)[:-1],rdp(P[i:],e)]) if d[i]>e else np.array([a,b])
sea=[e for e in edges if e[3]=='S'][0]; land=[e for e in edges if e[3]!='S']
fat=remove_small_holes(draw([e[4] for e in land],13),max_size=650); sk=skeletonize(fat)
pts={(int(x),int(y)) for y,x in zip(*np.nonzero(sk))}; N8=[(1,0),(-1,0),(0,1),(0,-1),(1,1),(1,-1),(-1,1),(-1,-1)]
def nb(p):
    o=[(p[0]+a,p[1]+b) for a,b in N8 if (p[0]+a,p[1]+b) in pts]; f=[q for q in o if q[0]==p[0] or q[1]==p[1]]
    return f+[q for q in o if q not in f and not any(abs(q[0]-k[0])+abs(q[1]-k[1])==1 for k in f)]
nodes_=[p for p in pts if len(nb(p))!=2]; cid={}; cen=[]
for p in nodes_: # touching junction pixels are one junction
    if p in cid: continue
    st=[p]; cid[p]=len(cen); mem=[]
    while st:
        q=st.pop(); mem.append(q)
        for k in [(q[0]+a,q[1]+b) for a,b in N8]:
            if k in pts and len(nb(k))!=2 and k not in cid: cid[k]=len(cen); st.append(k)
    cen.append(np.mean(mem,0))
G=[]; seen=set()
for p in nodes_:
    for q in nb(p):
        if cid.get(q)==cid[p] or (p,q) in seen: continue
        path=[p,q]
        while path[-1] not in cid:
            k=[t for t in nb(path[-1]) if t!=path[-2] and t not in path[-4:]]
            if not k: break
            path.append(k[0])
        seen.add((p,q)); seen.add((path[-1],path[-2]))
        if path[-1] in cid: G.append([cid[p],cid[path[-1]],[tuple(map(float,t)) for t in path]])
# the Sea Link joins at the nearest point of the network at each end
def attach(pt):
    best=min(((np.hypot(x-pt[0],y-pt[1]),i,j) for i,(a,b,P) in enumerate(G) for j,(x,y) in enumerate(P)))
    _,i,j=best; a,b,P=G[i]
    if j<14: return a
    if j>len(P)-15: return b
    cen.append(np.array(P[j])); n=len(cen)-1; G[i]=[a,n,P[:j+1]]; G.append([n,b,P[j:]]); return n
sa,sb=attach(sea[4][0]),attach(sea[4][-1])
plen=lambda P:sum(np.hypot(P[i+1][0]-P[i][0],P[i+1][1]-P[i][1]) for i in range(len(P)-1))
while True: # junctions closer than a road or two apart become one
    deg=np.zeros(len(cen),int)
    for a,b,_ in G: deg[a]+=1; deg[b]+=1
    deg[sa]+=1; deg[sb]+=1
    sh=[(plen(P),i) for i,(a,b,P) in enumerate(G) if a!=b and ((plen(P)<17) or ((deg[a]==1 or deg[b]==1) and plen(P)<48))]; lp=[i for i,(a,b,P) in enumerate(G) if a==b and plen(P)<120]
    if lp: G.pop(lp[0]); continue
    if not sh: break
    _,i=min(sh); a,b,P=G.pop(i)
    if min(deg[a],deg[b])==1: # stub
        continue
    wa,wb=int(deg[a]>2),int(deg[b]>2); cen[a]=(cen[a]*wa+cen[b]*wb)/(wa+wb) if wa+wb else (cen[a]+cen[b])/2
    for e in G: e[0]=a if e[0]==b else e[0]; e[1]=a if e[1]==b else e[1]
    sa=a if sa==b else sa; sb=a if sb==b else sb
i=0
while i<len(cen): # a node with exactly two roads is just a bend
    inc=[k for k,(a,b,_) in enumerate(G) if i in (a,b)]
    if len(inc)==2 and i not in (sa,sb) and inc[0]!=inc[1] and G[inc[0]][0]!=G[inc[0]][1]:
        e,f=G[inc[0]],G[inc[1]]; P=e[2] if e[1]==i else e[2][::-1]; Q=f[2] if f[0]==i else f[2][::-1]; a=e[0] if e[1]==i else e[1]; b=f[1] if f[0]==i else f[0]
        if a!=b: G=[g for k,g in enumerate(G) if k not in inc]+[[a,b,P+Q]]
    i+=1
OP=np.vstack([e[4] for e in land]); OT=np.concatenate([[k]*len(e[4]) for k,e in enumerate(land)])
new=[]
for a,b,P in G:
    A,B=cen[a],cen[b]; P=[p for p in P if np.hypot(p[0]-A[0],p[1]-A[1])>11 and np.hypot(p[0]-B[0],p[1]-B[1])>11]; q=smooth(rdp([A]+P+[B],1.7),6.5)
    mid=q[1:-1] if len(q)>3 else q; k=OT[[np.hypot(*(OP-p).T).argmin() for p in mid]]; t=[land[i][3] for i in k]; t=max(set(t),key=t.count); new.append([a,b,{'M':22,'W':20}.get(t,16),t,q])
q=np.array(sea[4]); A,B=cen[sa],cen[sb]; q=[p for p in q if np.hypot(*(p-A))>14 and np.hypot(*(p-B))>14]; new.append([sa,sb,20,'S',smooth(np.vstack([A,q,B]),9)])
use=sorted({k for e in new for k in e[:2]}); ix={k:i for i,k in enumerate(use)}
edges=[(ix[a],ix[b],w,t,q) for a,b,w,t,q in new]; NODES=[cen[k] for k in use]; NR=[max(e[2] for e in edges if i in e[:2])*.5*(1.22 if sum((e[0]==i)+(e[1]==i) for e in edges)>2 else 1) for i in range(len(use))]
# railway: follow the real line but keep off the streets, crossing them squarely; it runs on a viaduct
from scipy.ndimage import distance_transform_edt as edt
rm=Image.new('L',(GW,GH)); d0=ImageDraw.Draw(rm)
for *_,w,_,q in edges: d0.line([tuple(p) for p in q],fill=255,width=round(w/U))
rdd=edt(np.array(rm)==0); g0=Image.new('L',(GW,GH)); ImageDraw.Draw(g0).line([L(p) for p in RAIL],fill=255,width=1); gd=edt(np.array(g0)==0)
rc=1+gd*.12+np.where(rdd<9,(9-rdd)*1.5,0)+water*4; path=[]
wp=[L(RAIL[0]),L(RAIL[13]),L(RAIL[-1])]; wp=[wp[0],wp[-1]]
rr_,_=route_through_array(rc,(int(wp[0][1]),int(wp[0][0])),(int(wp[1][1]),int(wp[1][0])),fully_connected=True,geometric=True)
rl=smooth(rdp([(x,y) for y,x in rr_],2),15)
# distance to roads / rail in px
S=4
def mask(lines):
    m=Image.new('L',(GW*2,GH*2)); d=ImageDraw.Draw(m)
    for q,w in lines:
        w2=w*2/U; P=[(x*2,y*2) for x,y in q]; d.line(P,fill=255,width=max(1,round(w2)))
        for x,y in P: d.ellipse((x-w2/2,y-w2/2,x+w2/2,y+w2/2),fill=255)
    return np.array(m.resize((GW,GH),Image.BOX))>127
road=mask([(q,w) for *_,w,_,q in edges]+[(np.array([c,c+.01]),2*n) for c,n in zip(NODES,NR)]); railm=mask([(rl,13)])
rd=distance_transform_edt(~road); rr=distance_transform_edt(~railm)
# landmarks: nudge each to the nearest spot that keeps clear of roads and rails
yy,xx=np.mgrid[0:GH,0:GW]; marks={}; taken=np.zeros((GH,GW),bool)
for name,x,y,r,wet in [('gateway',684,3913,4,1),('taj',667,3926,6,0),('csmt',692,3734,8,0),('clock',637,3845,3,0),('stadium',586,3738,11,0),('exchange',672,3850,4,0),('redtop',541,3866,4,0),('dargah',407,3252,6,1),('planetarium',461,3182,6,0),('drum',478,3168,4,0),('tvtower',525,3040,5,0),('temple',612,2886,4,0),('twins',592,3035,7,0),('stack',398,3395,5,0),('bluebox',572,2972,8,0),('dome',484,3212,8,0),('station',606,3796,4,1),('church',548,2560,4,0),('museum',650,3899,6,0),('eros',603,3815,4,0),('regal',664,3897,3,0),('brabourne',575,3814,10,0),('darktower',522,3104,4,0),('science',507,3140,7,0),('atria',470,3160,5,0),('palladium',588,3072,7,0),('bmc',668,3752,6,0),('crawford',672,3702,6,0),('fountain',655,3858,2,0),('dhobighat',590,3222,9,0),('kabutar',752,2792,3,0),('gopuram',797,2652,4,0),('wfort',492,2812,5,0),('bfort',556,2572,5,0),('minaret',622,3618,4,0),('talkies',700,3345,5,0),('dadarstn',778,2802,5,0),('mandir',720,2715,4,0)]:
    ok=(rd>r+1.2)&((rr>r+1)|(name=='station'))&~taken
    if not wet: ok&=distance_transform_edt(~water)>r*.8
    d=np.hypot(xx-(x-OX),yy-(y-OY)); d[~ok]=1e9; i=np.unravel_index(d.argmin(),d.shape); marks[name]=(int(i[1]),int(i[0]),r); taken|=np.hypot(xx-i[1],yy-i[0])<r*2; print(name,round(d.min(),1))
rl=np.vstack([rl[:-2],[marks['station'][:2]]]) if np.hypot(rl[-1][0]-marks['station'][0],rl[-1][1]-marks['station'][1])<45 else rl
lm=np.zeros((GH,GW),bool); lz=np.zeros((GH,GW),bool)
for n,(x,y,r) in marks.items(): lm|=(abs(xx-x)<=r*.8)&(abs(yy-y)<=r*.8); lz|=(abs(xx-x)<=r+2)&(abs(yy-y)<=r+2)
# building cells
cw,ch=GW//S,GH//S; cells=np.zeros((ch,cw),np.uint8)
landm=~water; 
for y in range(ch):
    for x in range(cw):
        s=(slice(y*S,y*S+S),slice(x*S,x*S+S)); 
        if lz[s].any() or rd[s].min()<1.5 or rr[s].min()<1.2 or water[s].mean()>.12 or mang[s].any(): continue
        b=bld[s]; f=(b>0).mean(); g=green[s].mean(); m=rd[s].min()
        if f>.3 or (m<9 and f>.1 and g<.55) :
            v=b[b>0]; cells[y,x]=np.bincount(v).argmax()
big=np.kron(cells>0,np.ones((S,S),bool))
# fill road over water, piers thin noise
w2=median_filter(water.astype(np.uint8),5)>0
cls=np.full((GH,GW),3,np.uint8); cls[green|mang]=4; cls[plaza&~cream]=5; cls[w2]=0; cls[(cells.repeat(S,0).repeat(S,1))>0]=2; cls[railm&(cls!=0)]=6; cls[road]=1
piers=[]
for i in range(3,len(rl)-2):
    x,y=rl[i]
    if rd[int(y),int(x)]>1.6 and (not piers or np.hypot(x-piers[-1][0],y-piers[-1][1])>8): piers.append((x,y))
pm=np.zeros((GH,GW),bool)
for x,y in piers: pm[int(round(y))-0:int(round(y))+1,int(round(x))-0:int(round(x))+1]=True
cls=np.where((cls==3)|(cls==4)|(cls==5),median_filter(cls,3),cls); cls[(road)]=1
cls=np.where((cls==2)&~big,3,cls)
cls[pm&~road]=2; cls[lm&~road]=2; cls[lz&~lm&(cls==0)]=3
# ground texture
pal={'lot':(226,208,160),'lane':(250,238,206),'green':(104,196,72),'dgreen':(52,150,66),'sand':(250,226,160),'rail':(150,140,128)}
g=np.array(im).copy(); g[...]=pal['lot']; g[cream|white|metro|bridge]=pal['lane']; g[plaza]=pal['sand']; g[rail]=(176,168,152); dk=np.array(im).astype(int)[...,1]<135
g[green&~dk]=pal['green']; g[green&dk]=pal['dgreen']; g[mang]=(40,128,104)
chk=(np.indices((GH,GW)).sum(0)//2%2)*2-1; g=np.clip(g.astype(int)+chk[...,None]*3,0,255).astype(np.uint8)
al=np.where(cls==0,0,255).astype(np.uint8)
save(Image.fromarray(np.dstack([g,al]),'RGBA').quantize(32,method=Image.Quantize.FASTOCTREE).convert('RGBA'),'public/ground.webp')
R=lambda q:[round(float(v)*U,1) for p in q for v in p]
D=dict(U=U,W=GW,H=GH,S=S,cw=cw,ch=ch,nodes={'n%d'%i:[round(float(c[0])*U,1),round(float(c[1])*U,1),round(n,2)] for i,(c,n) in enumerate(zip(NODES,NR))},piers=[[round(float(v)*U,1) for v in p] for p in piers],edges=[[i,j,w,t,R(q)] for i,j,w,t,q in edges],rail=R(rl),marks={k:[v[0]*U+1.5,v[1]*U+1.5,v[2]*U] for k,v in marks.items()},cls=pack(cls,5),cells=pack(cells,4))
open('public/shared/city-data.js','w').write('// Traced from the map picture by tools/trace.py\nexport default '+json.dumps(D,separators=(',',':'))+';\n')
prev=np.array([(70,160,205),(60,60,70),(190,90,60),(226,208,160),(104,196,72),(250,226,160),(130,120,110)],np.uint8)[cls]
Image.fromarray(prev).save('/home/claude/thumbs/cls.png'); print('buildings',(cells>0).sum(),'roads',len(edges),'junctions',len(NODES))
