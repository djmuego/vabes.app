"""Extract a large, traceable owl-call gallery from the owner's video.
No source replacement, pitch shift, device playback, or network access occurs.
"""
from pathlib import Path
import argparse, hashlib, json, math
import numpy as np
import soundfile as sf
from scipy import signal, ndimage
ROOT=Path(__file__).resolve().parent
SOUNDS=ROOT.parent/'sounds'
RATE=22050
ROLES=['event','attention','alert','success','flight']
SLUGS=['eagle','fish','snowy','long-eared','short-eared','hawk','boobook','great-grey','tawny','ural','scops','collared','oriental','pallid','little','boreal','pygmy','barn']
BOUNDS=[(12,76),(76,124),(124,170),(172,220),(220,266),(266,314),(314,360),(360,406),(406,454),(454,500),(500,548),(548,594),(594,640),(640,686),(688,734),(734,780),(780,828),(828,874)]
def runs(mask):
    changes=np.diff(np.r_[False,mask,False].astype(np.int8))
    return list(zip(np.where(changes==1)[0],np.where(changes==-1)[0]))
def fingerprint(y):
    return hashlib.sha256(np.asarray(np.clip(y,-1,1)*32767,dtype='<i2').tobytes()).hexdigest()
def meters(y):
    return {'durationSeconds':round(len(y)/RATE,5),'peak':round(float(np.max(np.abs(y))),6),'rms':round(float(np.sqrt(np.mean(y*y))),6),'dc':round(float(np.mean(y)),8)}
def clean(y):
    y=np.asarray(y,dtype=np.float64);y-=np.mean(y)
    if len(y)>1024:
        _,_,z=signal.stft(y,RATE,nperseg=512,noverlap=384)
        power=np.abs(z)**2;noise=np.quantile(power,.12,axis=1,keepdims=True)
        gain=np.sqrt(np.maximum(.35,1-.55*noise/np.maximum(power,1e-14)))
        _,denoised=signal.istft(z*gain,RATE,nperseg=512,noverlap=384)
        y=denoised[:len(y)]
    peak=np.max(np.abs(y));rms=np.sqrt(np.mean(y*y))
    if peak<1e-7:return None
    y*=min(.56/peak,.12/max(rms,1e-9))
    a=min(round(.018*RATE),len(y)//4);b=min(round(.045*RATE),len(y)//4)
    y[:a]*=np.sin(np.linspace(0,np.pi/2,a))**2
    y[-b:]*=np.sin(np.linspace(np.pi/2,0,b))**2
    y=np.pad(y,(round(.025*RATE),round(.04*RATE)))
    return y
def main():
    parser=argparse.ArgumentParser();parser.add_argument('--source',required=True);parser.add_argument('--mono',required=True);parser.add_argument('--max-per-species',type=int,default=32);args=parser.parse_args()
    source=Path(args.source);mono=Path(args.mono)
    x,rate=sf.read(mono,dtype='float32');assert rate==RATE and x.ndim==1
    review=ROOT/'owl-video-20261101'/'review'
    titles=json.loads((review/'title-classification-2s.json').read_text(encoding='utf-8'))['references']
    verified=json.loads((review/'bird-sections.json').read_text(encoding='utf-8'))['sections']
    output=SOUNDS/'gallery';output.mkdir(parents=True,exist_ok=True)
    entries=[];summary=[];seen=set();source_hash=hashlib.sha256(source.read_bytes()).hexdigest()
    for index,(bounds,title,slug) in enumerate(zip(BOUNDS,titles,SLUGS)):
        # Keep a conservative transition margin; title intervals are sampled, not claimed sample exact.
        begin,end=verified[index]['safeInteriorStartSeconds']+0.35,verified[index]['safeInteriorEndSeconds']-0.35
        raw=x[round(begin*RATE):round(end*RATE)].astype(np.float64)
        band=signal.sosfiltfilt(signal.butter(3,[80,7000],fs=RATE,btype='bandpass',output='sos'),raw)
        hop=round(.01*RATE);count=len(band)//hop
        rms=np.sqrt(np.mean(band[:count*hop].reshape(count,hop)**2,axis=1))
        floor=float(np.quantile(rms,.1));loud=float(np.quantile(rms,.95))
        threshold=max(.0005,min(loud*.65,max(floor*2.3,loud*.18)))
        active=ndimage.binary_closing(rms>threshold,structure=np.ones(12))
        candidate=[]
        for a,b in runs(active):
            # Split sustained songs at a nearby low-energy valley, never time-stretch them.
            while (b-a)*.01>7.2:
                lo=a+150;hi=min(a+480,b-80)
                cut=lo+int(np.argmin(ndimage.uniform_filter1d(rms[lo:hi],size=9)))
                candidate.append((a,cut));a=cut
            candidate.append((a,b))
        records=[]
        for a,b in candidate:
            duration=(b-a)*.01
            if not .07<=duration<=7.25:continue
            start=max(0,a*hop-round(.045*RATE));stop=min(len(band),b*hop+round(.075*RATE))
            y=band[start:stop]
            power=float(np.mean(y*y));peak=float(np.max(np.abs(y)))
            snr=20*math.log10(max(math.sqrt(power),1e-9)/max(floor,1e-6))
            if peak<.002 or snr<4.5 or peak/max(math.sqrt(power),1e-9)>22:continue
            freq,spec=signal.welch(y,RATE,nperseg=min(2048,len(y)))
            centroid=float(np.sum(freq*spec)/max(np.sum(spec),1e-12))
            score=snr+min(duration,2)*2-min(abs(centroid-1200)/2000,3)
            records.append({'start':start,'stop':stop,'duration':duration,'snr':snr,'centroid':centroid,'score':score})
        # Select high quality distinct takes; keep source order in stable filenames.
        selected=sorted(sorted(records,key=lambda v:v['score'],reverse=True)[:max(1,min(32,args.max_per_species))],key=lambda v:v['start'])
        species_count=0
        for n,record in enumerate(selected,1):
            y=clean(band[record['start']:record['stop']])
            if y is None:continue
            pcmhash=fingerprint(y)
            if pcmhash in seen:continue
            seen.add(pcmhash);species_count+=1
            duration=len(y)/RATE;centroid=record['centroid']
            primary='flight' if duration>=2.5 else 'event' if duration<.65 else 'attention' if centroid<1500 else 'success' if centroid<3000 else 'alert'
            quiet=duration<=2.2 and centroid<1900 and slug not in ['barn','snowy']
            tags=['natural','single-call' if duration<1.5 else 'phrase']
            if quiet:tags+=['quiet','idle']
            if primary=='flight':tags+=['flight']
            ident=f'bird-{slug}-{species_count:02d}'
            name={'ru':title['ru']+' · '+('короткий голос' if duration<1.5 else 'фраза')+' '+f'{species_count:02d}','en':title['latin'].split(' / ')[0]+' · '+('short call' if duration<1.5 else 'phrase')+' '+f'{species_count:02d}'}
            file=output/(ident+'.wav');sf.write(file,y,RATE,subtype='PCM_16')
            actual,_=sf.read(file,dtype='float64')
            entry={'id':ident,'family':'bird','role':primary,'roles':(['event','success'] if primary=='event' else [primary]),'species':{'ru':title['ru'],'en':title['latin'].split(' / ')[0],'latin':title['latin']},'name':name,'file':'gallery/'+ident+'.wav','loop':False,'tags':tags,'recommendedVolume':.14 if quiet else .45,'source':{'startSeconds':round(begin+record['start']/RATE,4),'endSeconds':round(begin+record['stop']/RATE,4),'speciesTitleVerified':True,'verifiedInteriorExtraMarginSeconds':.35},'signal':{'snrEstimateDb':round(record['snr'],2),'spectralCentroidHz':round(centroid,1)},'pcmSha256':hashlib.sha256(np.asarray(actual*32768,dtype='<i2').tobytes()).hexdigest(),**meters(actual)}
            entries.append(entry)
        summary.append({'slug':slug,'name':title['ru'],'titleStartSeconds':bounds[0],'titleEndSeconds':bounds[1],'safeStartSeconds':begin,'safeEndSeconds':end,'candidates':len(records),'exported':species_count,'noiseRms':round(floor,7)})
    catalog={'version':1,'source':{'name':source.name,'sha256':source_hash,'durationSeconds':len(x)/RATE,'videoTitlesVerified':True,'auditoryReview':'not-performed','rights':'User-supplied source; no external publication performed.'},'roles':ROLES,'entries':entries}
    (SOUNDS/'gallery-catalog.json').write_text(json.dumps(catalog,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    recipe={'version':1,'rate':RATE,'channels':1,'format':'PCM16 WAV','pitchShiftSemitones':0,'bandpassHz':[80,7000],'noiseAttenuationFloor':.35,'targetPeakMax':.56,'targetRmsMax':.12,'attackSeconds':.018,'releaseSeconds':.045,'paddingSeconds':[.025,.04],'defaultIdleEnabled':False,'perSpecies':summary,'sourceSha256':source_hash,'noPlaybackPerformed':True,'limitations':['Species labels follow visible source titles, not acoustic identification.','Automated signal checks do not replace perceptual review for residual background sounds.']}
    (ROOT/'owl-video-20261101'/'processing-recipe.json').write_text(json.dumps(recipe,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(json.dumps({'total':len(entries),'species':summary,'quiet':sum('idle'in e['tags'] for e in entries),'seconds':round(sum(e['durationSeconds']for e in entries),2)},ensure_ascii=False))
if __name__=='__main__':main()
