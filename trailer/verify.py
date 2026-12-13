import subprocess as sp,json,os,numpy as np
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
os.chdir(Path(__file__).resolve().parent / "render")
def check(f):
 p=Path('APEX-RUSH-LIMIT-JP-'+str(f)+'p60.mp4')
 data=json.loads(sp.check_output(['ffprobe','-v','error','-show_format','-show_streams','-of','json',str(p)]))
 v,a=data['streams']
 print(f,p.stat().st_size,[(s['codec_name'],s['duration'],s['nb_frames']) for s in [v,a]],v['r_frame_rate'],v['width'],v['height'],v['pix_fmt'],a['sample_rate'],a['channels'],v['color_space'])
 assert int(v['nb_frames'])==2160 and v['height']==f and v['r_frame_rate']=='60/1' and a['channels']==2
 assert v['width']==f*16//9 and v['codec_name']=='h264' and v['pix_fmt']=='yuv420p'
 assert a['sample_rate']=='48000' and a['codec_name']=='aac'
 assert abs(float(v['duration'])-36)<.001 and abs(float(a['duration'])-36)<.023
 sp.run(['ffmpeg','-v','error','-xerror','-i',str(p),'-f','null','-'],check=True)
 data=np.frombuffer(sp.check_output(['ffmpeg','-v','error','-i',str(p),'-vn','-ac','2','-ar','48000','-f','f32le','-']),dtype='float32').reshape(-1,2)
 print('headroom',round(float(20*np.log10(np.max(np.abs(data)))),2),'quiet',float(np.abs(data[round(48000*26.32):round(48000*26.92)]).max()),'landing',float(np.abs(data[27*48000:round(27.22*48000)]).max()))
 sp.run(['ffmpeg','-v','error','-y','-i',str(p),'-vf','fps=1/3:start_time=0.08,scale=432:-2,tile=3x4','-frames:v','1','-q:v','2','encoded'+str(f)+'.jpg'],check=True)
 print('passed',f,flush=True)
with ThreadPoolExecutor(2) as pool:
 list(pool.map(check,[1440,1080]))
