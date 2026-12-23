"""Generate original LinguaFlow starter video (FFmpeg + local Flite kal16).
No third-party video, music or online request. Captions are authored, not ASR.
"""
from pathlib import Path
import sys, subprocess, tempfile, wave, math
out=Path(sys.argv[1]).resolve(); out.mkdir(parents=True,exist_ok=True)
sentences=[
 ("Give each account only the permissions it needs.", "Chỉ cấp cho mỗi tài khoản những quyền cần thiết.", "01  /  Limit permissions", "Only what the task needs"),
 ("If someone only reads reports, give them read access, not admin access.", "Nếu một người chỉ đọc báo cáo, hãy cấp quyền đọc, không cấp quyền quản trị.", "02  /  Choose read access", "Read reports  |  No admin"),
 ("Remove temporary access when the task is done.", "Thu hồi quyền truy cập tạm thời khi công việc hoàn tất.", "03  /  Remove temporary access", "Task complete  |  Access removed"),
]
def run(*args):
 subprocess.run(["ffmpeg","-hide_banner","-loglevel","error","-y",*map(str,args)],check=True)
def stamp(s):
 ms=round(s*1000); return f"{ms//3600000:02}:{ms//60000%60:02}:{ms//1000%60:02},{ms%1000:03}"
fps=12
timings=[];cursor=0
with tempfile.TemporaryDirectory() as temp:
 tmp=Path(temp)
 for i,(en,vi,heading,detail) in enumerate(sentences):
  txt=tmp/f"speech{i}.txt"; txt.write_text(en)
  wav=tmp/f"speech{i}.wav"
  run("-f","lavfi","-i",f"flite=textfile={txt}:voice=kal16","-ar","24000","-ac","1",wav)
  with wave.open(str(wav)) as a:
   speech=a.getnframes()/a.getframerate()
  duration=math.ceil((speech+1.3)*fps)/fps
  timings.append((cursor,cursor+speech));cursor+=duration
  font="/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
  # Original simple instructional cards; fixed footage, no external assets.
  filters=f"drawbox=x=38:y=42:w=564:h=276:color=0x1D3045:t=fill,drawbox=x=38:y=42:w=7:h=276:color=0x50E3B5:t=fill,drawtext=fontfile={font}:text='LEAST PRIVILEGE':fontcolor=0x50E3B5:fontsize=22:x=60:y=68,drawtext=fontfile={font}:text='{heading}':fontcolor=white:fontsize=27:x=60:y=140,drawtext=fontfile={font}:text='{detail}':fontcolor=0xC9D8E8:fontsize=22:x=60:y=206"
  run("-f","lavfi","-i","color=c=0x0C1828:s=640x360:r=12","-i",wav,"-vf",filters,"-af","apad","-t",f"{duration:.6f}","-c:v","libx264","-pix_fmt","yuv420p","-crf","29","-c:a","aac","-b:a","40k",tmp/f"part{i}.mp4")
 (tmp/"list.txt").write_text("".join(f"file 'part{i}.mp4'\n" for i in range(3)))
 run("-f","concat","-safe","0","-i",tmp/"list.txt","-c","copy","-movflags","+faststart",out/"builtin-least-privilege-v1.mp4")
for ix,lang in enumerate(("en","vi")):
 (out/f"builtin-least-privilege-v1-{lang}.srt").write_text("\n\n".join(f"{i+1}\n{stamp(start)} --> {stamp(end)}\n{sentences[i][ix]}" for i,(start,end) in enumerate(timings))+"\n",encoding="utf-8")
print("STARTER",timings,"video nominal seconds",cursor)
