import csv,re,json,sys,hashlib,collections
from pathlib import Path as P
r=P(sys.argv[1] if len(sys.argv)>1 else '../work')/'src'
refs=json.loads(P('tests/sources.json').read_text())
lock=json.loads(P('tests/lock.json').read_text())
def read(k):
 b=(r/k).read_bytes()
 assert hashlib.sha256(b).hexdigest()==lock['src/'+k]['hash']
 return b.decode()
books={refs[k].split('/')[-1]:read(k) for k in ('g1','g2','g3','g4','g5','g6')}
rows=[];ids=[];worlds=collections.Counter()
for t,vol,id,world in re.findall(r'\| \[(\d+)　[^\]]+\]\(群像事件/([^#]+)#event-(\d+)\) \| ([^|]*?) \|',read('ev')):
 assert t==id and books[vol].count('name="event-'+id+'"')==1,(vol,id)
 ids.append(int(id));worlds[world]+=1
 rows.append([id,vol[:2],world,'条件样例' if int(id) in (54,60,61,79) else '仅校索引',refs['ev'].rsplit('/',1)[0]+'/群像事件/'+vol+'#event-'+id])
assert sorted(ids)==list(range(1,185))
P('report').mkdir(exist_ok=True)
with open('report/184.csv','w',encoding='utf-8-sig',newline='') as out:
 w=csv.writer(out);w.writerow(['编号','卷','世界','本次范围','作者原文']);w.writerows(rows)
print(worlds)