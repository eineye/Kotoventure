"""out/NNN.tsv (idx\tvi\tth) → shared/i18n/tl/{vi,th}-all.tsv; reports gaps."""
import sys,glob,os
D=os.path.dirname(os.path.abspath(__file__)); T='/home/user/Kotoventure/shared/i18n/tl'
keys=open(f'{D}/keys.txt').read().split('\n'); N=160
vi,th,gaps=[],[],[]
for f in sorted(glob.glob(f'{D}/in/*.tsv')):
    c=int(os.path.basename(f)[:3]); n=sum(1 for _ in open(f,encoding='utf-8'))
    o=f'{D}/out/{c:03d}.tsv'
    if not os.path.exists(o): gaps.append(f'{c:03d}: not done'); continue
    got={}
    for line in open(o,encoding='utf-8'):
        line=line.rstrip('\n')
        if not line.strip(): continue
        p=line.split('\t')
        if len(p)!=3: gaps.append(f'{c:03d}: bad line {line[:60]}'); continue
        got[int(p[0])]=(p[1],p[2])
    miss=[i for i in range(n) if i not in got]
    if miss: gaps.append(f'{c:03d}: missing {miss[:10]}')
    for i,(v,t) in got.items():
        k=keys[c*N+i]; vi.append(f'{k}\t{v}'); th.append(f'{k}\t{t}')
open(f'{T}/vi-all.tsv','w',encoding='utf-8').write('\n'.join(vi)+'\n')
open(f'{T}/th-all.tsv','w',encoding='utf-8').write('\n'.join(th)+'\n')
print(len(vi),'imported'); print('\n'.join(gaps[:40]))
