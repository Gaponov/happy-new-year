"""Локальная обработка предоставленных Sound WAV (не генерация)."""
import argparse, audioop, math, wave
from array import array
from pathlib import Path
p=argparse.ArgumentParser()
p.add_argument('wind',type=Path);p.add_argument('chime',type=Path)
p.add_argument('output',type=Path)
args=p.parse_args()
rate=32000
def db(x):return round(20*math.log10(max(1,x)/32768),2)
def load(path):
 with wave.open(str(path),'rb') as w:
  assert w.getsampwidth()==2 and w.getnchannels()==2
  data,_=audioop.ratecv(w.readframes(w.getnframes()),2,2,w.getframerate(),rate,None)
 x=array('h');x.frombytes(data)
 return x
def output(name,values,target,by_peak=False):
 raw=values.tobytes()
 measure=audioop.max if by_peak else audioop.rms
 gain=10**((target-db(measure(raw,2)))/20)
 gain=min(gain,30000/max(1,audioop.max(raw,2)))
 raw=audioop.mul(raw,2,gain)
 with wave.open(str(args.output/name),'wb') as w:
  w.setnchannels(2);w.setsampwidth(2);w.setframerate(rate);w.writeframes(raw)
 print(name, 'seconds',len(raw)/(rate*4),'gain',round(20*math.log10(gain),2),'peak',db(audioop.max(raw,2)),'RMS',db(audioop.rms(raw,2)))
# 0.5–17.5 s, remove last fading segment and overlap 2s (15s output).
x=load(args.wind);start=int(.5*rate);length=15*rate;overlap=2*rate
out=array('h')
for i in range(length):
 for c in range(2):
  v=x[(start+overlap+i)*2+c]
  if i>=length-overlap:
   k=i-(length-overlap);u=k/(overlap-1);v=round((1-u)*v+u*x[(start+k)*2+c])
  out.append(v)
output('winter-wind.wav',out,-38)
# Перезвон: естественное затухание, последние 0.25 с плавно к нулю.
x=load(args.chime);n=4*rate
out=array('h')
for i in range(n):
 f=min(1,i/(.005*rate),(n-1-i)/(.25*rate))
 for c in range(2):out.append(round(x[i*2+c]*f))
output('finale-chimes.wav',out,-11,True)
