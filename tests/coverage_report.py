"""Summarize Chromium V8 precise coverage snapshots without external dependencies.

V8 ranges are UTF-16 offsets; nested ranges override enclosing ranges. This is
source-range/function coverage, NOT Istanbul statement or branch coverage.
"""
import argparse
import bisect
import json
from pathlib import Path
from quality_support import JS


def report(directory):
    source=JS.read_text(); units=source.encode('utf-16-le'); n=len(units)//2
    active=bytearray(n); functions={}; samples=0
    for path in sorted(Path(directory).glob('*.json')):
        for script in json.loads(path.read_text()):
            samples+=1; runs=bytearray(n); ranges=[]
            for f in script['functions']:
                root=f['ranges'][0]; key=(root['startOffset'],root['endOffset'],f['functionName'])
                functions[key]=functions.get(key,False) or root['count']>0
                ranges.extend(f['ranges'])
            # Set enclosing spans first so that unexecuted inner blocks/functions
            # are not accidentally counted as executed by their parent.
            for r in sorted(ranges,key=lambda r:r['endOffset']-r['startOffset'],reverse=True):
                a,b=max(0,r['startOffset']),min(n,r['endOffset'])
                if a<b: runs[a:b]=bytes([int(r['count']>0)])*(b-a)
            for i,v in enumerate(runs):
                if v: active[i]=1
    if not samples: raise SystemExit('No coverage snapshots found')
    chars=[i for i in range(n) if not chr(int.from_bytes(units[i*2:i*2+2],'little')).isspace()]
    starts=[0];offset=0
    for line in source.splitlines(keepends=True):
        offset+=len(line.encode('utf-16-le'))//2;starts.append(offset)
    hits=sum(active[i] for i in chars)
    missed=[{'name':name or '(anonymous)','line':bisect.bisect_right(starts,a)} for (a,b,name),v in sorted(functions.items()) if not v]
    return {'snapshots':samples,'non_whitespace_source_units_executed':hits,'non_whitespace_source_units_total':len(chars),'source_range_percent':round(100*hits/len(chars),2),'functions_executed':sum(functions.values()),'functions_reported':len(functions),'function_percent':round(100*sum(functions.values())/len(functions),2),'unexecuted_functions':missed,'note':'V8-reported functions and non-whitespace UTF-16 source-range coverage; includes syntax/comments, not statement or branch coverage. Unreported lazy functions may be absent from the denominator.'}

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('directory');p.add_argument('--output');args=p.parse_args();result=report(args.directory);text=json.dumps(result,indent=2);print(text)
    if args.output: Path(args.output).write_text(text+'\n')
