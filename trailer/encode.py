from pathlib import Path
import os
import subprocess as sp,time
os.chdir(Path(__file__).resolve().parent / "render")
frames=Path('final')
for n in range(2160):
 with open(frames/('%05d.jpg'%n),'rb') as f:
  f.seek(-2,2)
  if f.read(2)!=b'\xff\xd9':raise ValueError(n)
print('2160 JPEGs verified',flush=True)
out='APEX-RUSH-LIMIT-JP'
base=['ffmpeg','-hide_banner','-y','-loglevel','error','-nostats','-threads','6','-framerate','60','-i','final/%05d.jpg','-i','mixed.wav','-map','0:v','-map','1:a']
def common(width):
 height=int(width*9/16)
 return ['-vf','scale=%d:%d:flags=lanczos+accurate_rnd+full_chroma_int:in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p'%(width,height),'-color_range','tv','-color_primaries','bt709','-colorspace','bt709','-color_trc','bt709','-c:a','aac','-b:a','320k','-ar','48000','-movflags','+faststart','-metadata','title=APEX RUSH | 限界突破 | コンセプトトレーラー','-metadata','comment=Original 3D concept trailer | Music: Zero Margin','-g','90','-profile:v','high']
def go(args,name):
 print('Encoding',name,flush=True)
 start=time.time()
 sp.run(base+args+[name],check=True)
 print(round(time.time()-start,2),Path(name).stat().st_size,flush=True)
go(common(2560)+['-c:v','libx264','-crf','15.8','-preset','fast','-threads','21','-maxrate','78M','-bufsize','145M','-level:v','5.1'],out+'-1440p60.mp4')
try:
 go(common(1920)+['-c:v','h264_nvenc','-preset','p6','-tune','hq','-rc','vbr','-cq','22','-b:v','13M','-maxrate','23M','-bufsize','30M','-spatial-aq','1','-temporal-aq','1','-rc-lookahead','20','-level:v','4.2'],out+'-1080p60.mp4')
except sp.CalledProcessError:
 go(common(1920)+['-c:v','libx264','-crf','20','-preset','fast','-threads','21','-maxrate','16M','-bufsize','30M','-level:v','4.2'],out+'-1080p60.mp4')
