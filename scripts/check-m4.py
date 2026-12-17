"""Verify the fixtures independently, using only Python standard-library operations."""
from pathlib import Path
import json

root=Path(__file__).resolve().parent
if not (root/'individual_growth_input.json').exists():
    root=root.parent/'.local'/'m4'/'fixtures'
def read(name):
    return json.loads((root/(name+'.json')).read_text(encoding='utf-8'))

def values(d,s,l):
    key=s+':'+l
    return (key in d['attendance'],*(d['records'].get(key+':'+p,{}) for p in ['inClass','afterClass']))

sample=read('individual_growth_input')
want=read('individual_growth_expected')
pairs={'higher':[], 'same':[], 'lower':[]}
before,after=[],[]
for lesson in sorted(sample['lessons'],key=lambda l:(l['date'],l['term'],l['number'],l['id'])):
    absent,a,b=values(sample,'student-1',lesson['id'])
    x=None if absent else a['independence']
    y=b['independence']
    before.append(x)
    after.append(y)
    if x is not None and y is not None:
        pairs['higher' if y>x else 'lower' if y<x else 'same'].append(lesson['number'])
total=sum(map(len,pairs.values()))
pairs.update(comparable=total,percent=[len(x)*100/total for x in pairs.values()],inClass=before,afterClass=after)
assert pairs==want
d=read('class_distribution_input')
expected=read('class_distribution_expected')
results={'individual':pairs}
for phase in ['inClass','afterClass']:
    dist={}
    for dimension in ['independence','number','complexity']:
        buckets={i:[] for i in range(1,6)}
        missing,excluded=[],[]
        for student in d['students']:
            sid=student['id']
            absent,a,b=values(d,sid,'5a-lesson-3')
            val=(a if phase=='inClass' else b).get(dimension)
            target=excluded if absent and phase=='inClass' else missing if val is None else buckets[val]
            target.append(sid)
        counts=list(map(len,buckets.values()))
        assert counts==expected[phase][dimension]
        assert sum(counts)+len(missing)+len(excluded)==30
        if phase=='inClass' and dimension=='independence':
            assert buckets[3]==['student-'+str(i) for i in expected['level3']]
        dist[dimension]=dict(ids={str(k):v for k,v in buckets.items()},counts=counts,valid=sum(counts),missing=missing,excluded=excluded,ratios=[n/sum(counts) for n in counts])
    results[phase]=dist
out=root/'independent_calculation_results.json'
if out.exists():
    assert json.loads(out.read_text())==results
else:
    out.write_text(json.dumps(results,indent=2))
print('PASS',pairs,results['inClass']['independence']['counts'])
