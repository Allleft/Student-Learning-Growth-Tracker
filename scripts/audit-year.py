"""Independent standard-library audit of a generated V4 snapshot and observed report IDs."""
import csv
import hashlib
import json
from collections import Counter
from datetime import date
from pathlib import Path

root = Path(__file__).resolve().parent
if not (root/'full_year_sample.json').exists():
    root = root.parent/'.local/rc2/dataset'


def unique(pairs):
    assert len(dict(pairs)) == len(pairs), 'duplicate JSON key'
    return dict(pairs)


def read(name):
    return json.loads((root/(name+'.json')).read_text(encoding='utf8'), object_pairs_hook=unique)


def units(text):
    return len(text.encode('utf-16-le'))//2


def percent(n, total):
    return round(n*100/total, 2) if total else None


def export(name, rows):
    with (root/(name+'.csv')).open('w', encoding='utf-8-sig', newline='') as stream:
        writer = csv.DictWriter(stream, fieldnames=rows[0])
        writer.writeheader()
        writer.writerows(rows)


data = read('full_year_sample')
raw = (root/'full_year_sample.json').read_bytes()
params = read('generation_parameters')
assert params['hashes'] == [hashlib.sha256(raw).hexdigest()]*2
assert params['seed'] == 20261218 and data['version'] == 4
dims = ['independence', 'number', 'complexity']
phases = ['inClass','afterClass']
classes, pupils, lessons, records, absences = [data[k] for k in ('classrooms','students','lessons','records','attendance')]
assert [len(classes),len(pupils),len(lessons)] == [3,85,96]
assert Counter(p['classroomId'] for p in pupils) == {'5a':30,'5b':28,'5c':27}
assert all(c['academicYear']==2026 for c in classes)
ids = [row['id'] for row in classes+pupils+lessons]
assert len(ids)==len(set(ids))
assert len({p['name'] for p in pupils})==85
calendar = {}
topics = 'Greetings|Numbers|Animals|Colours|My Family|Food and Drinks|My School|Daily Routine|Hobbies|Sports|Weather|Shopping|Telling the Time|Transport|Directions|Clothing|Holidays|Travel|At the Restaurant|Health|Festivals|Japanese Culture|My Weekend|Making Plans|Past Experiences|Future Plans|Giving Opinions|Invitations|Interviews|Storytelling|Group Discussion|Final Presentation'.split('|')
for c in classes:
    cid=c['id']
    items=sorted((l for l in lessons if l['classroomId']==cid),key=lambda l:l['date'])
    assert [l['topic'] for l in items]==topics
    assert [l['number'] for l in items]==list(range(1,33))
    assert all(l['term']==i//8+1 and date.fromisoformat(l['date']).weekday()<5 and l['date'][:4]=='2026' for i,l in enumerate(items))
    assert len(set(params['profiles'][s['id']]['kind'] for s in pupils if s['classroomId']==cid))==12
    calendar[cid]=items
assert len({tuple(l['date'] for l in a) for a in calendar.values()})==3
valid_keys={s['id']+':'+l['id'] for s in pupils for l in calendar[s['classroomId']]}
assert len(valid_keys)==2720
for k,a in absences.items():
    assert k in valid_keys and k==a['studentId']+':'+a['lessonId'] and a['status']=='absent'
    assert k+':inClass' not in records
assert set(records)<={k+':'+phase for k in valid_keys for phase in phases}
fields=['nextStep','growth','newNextStep','teacherNotes','sentenceExample']
texts={f:Counter() for f in fields}
actual=set()
for k,r in records.items():
    assert all(r[d] is None or type(r[d]) is int and 1<=r[d]<=5 for d in dims)
    n=r['actualNumber']
    if n is not None:
        assert type(n) is int and 1<=n<=100 and r['number']==1+sum(n>v for v in (3,10,20,50))
        actual.add(n)
    for f in fields:
        assert ' i ' not in r[f]
        assert units(r[f]) <= (4000 if f=='teacherNotes' else 2000)
        if r[f]:
            texts[f][r[f]]+=1
    assert any(r[f] for f in fields+dims)
assert {1,3,4,10,11,20,21,50,51}<=actual
answers={}
pairs=[]
profiles=[]
terms=[]
class_rows=[]
curves=set()
jumps=Counter()
def values(k,phase):
    return records.get(k+':'+phase,{})


def summary(keys):
    result={'opportunities':len(keys),'absent':len(keys & absences.keys()),
            'makeup':sum(bool(values(k,'afterClass')) for k in keys if k in absences),
            'in_only':sum(bool(values(k,'inClass')) and not values(k,'afterClass') for k in keys),
            'after_only':sum(bool(values(k,'afterClass')) and not values(k,'inClass') for k in keys)}
    rows=[]
    for phase in phases:
        selected=[values(k,phase) for k in keys if values(k,phase)]
        rows+=selected
        available=[sum(r[d]!=None for d in dims) for r in selected]
        result[phase+'_complete']=available.count(3)
        result[phase+'_partial']=sum(0<n<3 for n in available)
        result[phase+'_text_only']=available.count(0)
        result[phase+'_missing']=len(keys)-len(selected)-(result['absent'] if phase=='inClass' else 0)
        for d in dims:
            levels=Counter(r[d] for r in selected)
            for n in range(1,6):
                result[f'{phase}_{d}_{n}']=levels[n]
    result['records']=len(rows)
    result['number_valid']=sum(bool(r['number']) for r in rows)
    result['actual']=sum(r['actualNumber'] is not None for r in rows)
    result['reflection']=sum(any(r[f] for f in fields[:3]) for r in rows)
    result['notes']=sum(bool(r['teacherNotes']) for r in rows)
    result['examples']=sum(bool(r['sentenceExample']) for r in rows)
    for f in ['actual','reflection','notes','examples']:
        result[f+'_pct']=percent(result[f],result['number_valid'] if f=='actual' else len(rows))
    result['in_complete_pct']=percent(result['inClass_complete'],len(keys)-result['absent'])
    result['after_complete_pct']=percent(result['afterClass_complete'],len(keys))
    return result


def pair_row(label,keys,d):
    change=Counter()
    for k in keys:
        x,y=[values(k,p).get(d) for p in phases]
        if k not in absences and x and y:
            change[y-x]+=1
    assert all(abs(n)<=2 for n in change)
    n=sum(change.values())
    result={'id':label,'dimension':d,'comparable':n,'higher':change[2]+change[1],'same':change[0],'lower':change[-1]+change[-2]}
    assert result['higher']+result['same']+result['lower']==n
    for step in range(2,-3,-1):
        result[str(step)]=change[step]
        result[str(step)+'_pct']=percent(change[step],n)
    pairs.append(result)
    return result


for c in classes:
    cid=c['id']
    roster=[s for s in pupils if s['classroomId']==cid]
    keys={s['id']+':'+l['id'] for s in roster for l in calendar[cid]}
    class_rows.append(dict(id=cid,students=len(roster),**summary(keys)))
    for d in dims:
        pair_row(cid,keys,d)
    for lesson in calendar[cid]:
        for phase in phases:
            for d in dims:
                buckets={str(n):[] for n in range(1,6)}
                for s in roster:
                    v=values(s['id']+':'+lesson['id'],phase).get(d)
                    if v:buckets[str(v)].append(s['id'])
                answers[lesson['id']+':'+phase+':'+d]=buckets
    for s in roster:
        sid=s['id']
        ordered=[sid+':'+l['id'] for l in calendar[cid]]
        row=dict(id=sid,name=s['name'],classroom=cid,**summary(set(ordered)))
        row['lessons_with_data']=sum(any(values(k,p) for p in phases) for k in ordered)
        curve=[]
        for term in range(1,5):
            terms.append(dict(id=sid,name=s['name'],classroom=cid,term=term,**summary(set(ordered[8*(term-1):8*term]))))
        for d in dims:
            for phase in phases:
                line=[values(k,phase).get(d) for k in ordered]
                valid=list(filter(None,line))
                row[phase+'_'+d+'_start']=valid[0] if valid else None
                row[phase+'_'+d+'_end']=valid[-1] if valid else None
                if phase=='inClass':
                    curve.extend(line)
                    jumps.update(abs(y-x) for x,y in zip(line,line[1:]) if x and y)
            paired=pair_row(sid,ordered,d)
            for f in ['higher','same','lower','comparable']:row[d+'_'+f]=paired[f]
            ids={'Higher':[],'Same':[],'Lower':[]}
            for k in ordered:
                x,y=[values(k,p).get(d) for p in phases]
                if x and y and k not in absences:ids['Higher' if y>x else 'Lower' if y<x else 'Same'].append(k.split(':')[1])
            answers[sid+':'+d]=ids
        if any(curve):curves.add(tuple(curve))
        profiles.append(row)
assert answers==read('analytics_observed') and len(answers)==831
assert len(curves)==sum(bool(row['records']) for row in profiles)
assert len(set(row['absent'] for row in class_rows))>1
assert not jumps[4]
total=summary(valid_keys)
paired=[pair_row('all',valid_keys,d) for d in dims]
assert all(total[f'{p}_{d}_{i}'] for d in dims for p in phases for i in range(1,6))
assert 4<=percent(total['absent'],2720)<=8 and 90<=total['in_complete_pct']<=97 and 78<=total['after_complete_pct']<=92
assert 40<=total['actual_pct']<=65 and 25<=total['notes_pct']<=45
quality=dict(summary=total,paired=paired,analytics_combinations=len(answers),distinct_nonempty_curves=len(curves),
             classroom_steps=dict(jumps),bytes=len(raw),code_units=units(raw.decode('utf8')),
             boundaries=sorted(actual),text={f:dict(filled=sum(v.values()),unique=len(v),most_common=v.most_common(3)) for f,v in texts.items()})
for k,v in [('student_summary',profiles),('class_summary',class_rows),('term_summary',terms),('paired_changes',pairs)]:
    export(k,v)
(root/'data_quality_checks.json').write_text(json.dumps(quality,ensure_ascii=False,indent=2),encoding='utf8')
print('PASS',len(answers),'independent checks',len(raw),'bytes',len(records),'records')
print({k:v for k,v in total.items() if not k[-1].isdigit()})
print(paired)
print(quality['text'])
