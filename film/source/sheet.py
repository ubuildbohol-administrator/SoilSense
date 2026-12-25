import sys,glob
from PIL import Image
n=[f'out/s{float(t):.2f}.png' for t in sys.argv[2:]]; c=4; w,h=480,270
W=Image.new('RGB',(c*w,-(-len(n)//c)*h))
for i,f in enumerate(n): W.paste(Image.open(f).convert('RGB').resize((w,h),3),((i%c)*w,i//c*h))
W.save(sys.argv[1],quality=90)
