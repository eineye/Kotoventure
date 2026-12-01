import sys,re,glob
# flags: thai column with non-Thai scripts other than Latin/Korean/digits/punct; latin letters glued to thai
for f in sys.argv[1:]:
    for line in open(f,encoding='utf-8'):
        p=line.rstrip('\n').split('\t')
        if len(p)!=3: print(f,'COLS',line[:60]); continue
        th=p[2]; vi=p[1]
        bad=[c for c in th if ord(c)>0x2FF and not (0xE00<=ord(c)<=0xE7F or 0xAC00<=ord(c)<=0xD7A3 or 0x3130<=ord(c)<=0x318F or 0x2000<=ord(c)<=0x2BFF or ord(c)>=0x1F000 or c in '₩×°−–—…·“”‘’️')]
        if bad: print(f,p[0],'TH-SCRIPT',''.join(bad))
        if re.search(r'[฀-๿][a-z]{2,}|[a-z]{2,}[฀-๿]',th): print(f,p[0],'TH-MIX',th[:80])
        badv=[c for c in vi if 0x3000<=ord(c)<=0x9FFF or 0xE00<=ord(c)<=0xE7F]
        if badv: print(f,p[0],'VI-SCRIPT',''.join(badv))
