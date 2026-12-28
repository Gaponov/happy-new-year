"""Пересведение отклика мостика из звуков Kenney, уже поставленных в 06."""
import argparse, audioop, math, wave
from array import array
from pathlib import Path
p=argparse.ArgumentParser()
p.add_argument('old_frozen',type=Path)
p.add_argument('bakery',type=Path)
p.add_argument('output',type=Path)
a=p.parse_args()
rate=44100
def read(path):
 with wave.open(str(path),'rb') as w:
  assert (w.getnchannels(),w.getsampwidth(),w.getframerate())==(1,2,rate)
  return w.readframes(w.getnframes())
old=read(a.old_frozen)
bakery=read(a.bakery)
# Чуть более яркий металлический удар: на два полутона выше пекарни.
bell,_=audioop.ratecv(bakery,2,1,round(rate*2**(2/12)),rate,None)
b=array('h');b.frombytes(bell)
ice=array('h');ice.frombytes(old[:round(.085*rate)*2])
# Ледяной призвук не должен маскировать сам колокольчик.
offset=round(.055*rate)
out=[0.0]*(len(b)+offset)
peak=max(abs(v) for v in b)
for i,v in enumerate(b):
 fade=min(1,i/(.004*rate),(len(b)-1-i)/(.035*rate))
 out[i+offset]+=v/peak*.50*fade
ice_peak=max(abs(v) for v in ice)
for i,v in enumerate(ice):
 fade=min(1,i/(.003*rate),(len(ice)-1-i)/(.025*rate))
 out[i]+=v/ice_peak*.065*fade
gain=10**(-6.5/20)/max(abs(v) for v in out)
result=array('h',(round(v*gain*32767) for v in out))
with wave.open(str(a.output),'wb') as w:
 w.setnchannels(1);w.setsampwidth(2);w.setframerate(rate);w.writeframes(result.tobytes())
def db(v):return round(20*math.log10(max(1,v)/32768),2)
print('duration',round(len(result)/rate,3),'peak dBFS',db(audioop.max(result.tobytes(),2)),'rms dBFS',db(audioop.rms(result.tobytes(),2)),'bytes',a.output.stat().st_size)
