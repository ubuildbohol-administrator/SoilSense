# part.sh name W H samples from to    renders the film in short pieces, two at a time, and joins them
# Short pieces matter: a browser that renders over about 600 frames in one go can use up the computer's memory.
n=$1; s=225; : > $n.txt; i=0
for ((a=$5;a<$6;a+=s)); do b=$((a+s<$6?a+s:$6)); f=${n}_$(printf %04d $a).mp4; echo "file '$f'" >> $n.txt; node drive.mjs render $a $b $4 $f $2 $3 & i=$((i+1)); ((i%2==0)) && wait; done; wait
ffmpeg -v error -y -f concat -safe 0 -i $n.txt -i mix.wav -c:v copy -c:a aac -b:a 320k -movflags +faststart $n.mp4 && echo joined && ffprobe -v error -select_streams v -show_entries stream=nb_frames,duration -of csv $n.mp4
