// Optional build utility for turn-taking, first meetings and workplace vocabulary.
const {draw}=require("./make-feeling-gifs.cjs");
const sharp=require("sharp"),{execFileSync}=require("node:child_process");
const dir="artifacts/edubharat/public/learning-scenes";
const line=(d,stroke,w=4,fill="none")=>'<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+w+'"/>';
const rect=(x,y,w,h,r,color)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+color+'"/>';
const circle=(x,y,r,color)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+color+'"/>';
const place=(x,y,k,body,rotate=0,opacity=1)=>'<g transform="translate('+x+' '+y+') rotate('+rotate+') scale('+k+')" opacity="'+opacity+'">'+body+'</g>';
const cream="#fffbef",ink="#152e48",green="#097b71",blue="#255491";
const speech=(hi,color)=>rect(-44,-23,88,47,21,cream)+line("M-21 20L-21 35L-4 18",cream,2,cream)+
 (hi?line("M-19-12V12 M-18 0H-2M-2-12V12M10-2V12M23-13V1",color,5)+circle(10,-12,3,color)+circle(23,11,3,color):[-14,0,14].map(x=>circle(x,1,4.7,color)).join(""));
const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
function frame(name,t) {
  const a=t*Math.PI*2,s=Math.sin(a),r=(1-Math.cos(a))/2;
  const left=name==="go-ahead",listen=name==="listening",office=name==="colleague";
  const bg=left?"#b9e9d7":listen?"#efddfe":office?"#fce1b5":"#c1e8ff";
  let o='<svg xmlns="http://www.w3.org/2000/svg" width="384" height="216" viewBox="0 0 384 216" stroke-linecap="round" stroke-linejoin="round">'+rect(0,0,384,216,0,bg)+circle(187,206,170,"white").replace('/>',' opacity=".31"/>');
  const person=(x,y,k,gaze,female,smile,angle=0)=>place(x,y,k,place(-160,-85,1,draw(female?"happy":"nervous",female?t:(t+.5)%1,{female,smile,gaze})),angle);
  if(left) {
    // Open palm invites the other person to take the speaking turn.
    o+=person(115,100,1.19,4,true,.9,3*s);
    const hand=line("M-7 36Q10 18 9 5Q12-3 24-8L45-17Q51-20 53-14L51-10L64-19Q73-20 70-11L81-15Q90-14 84-6L78-1Q83 1 78 8L57 24Q45 33 23 32L12 45Z","#cf8056",1.5,"#efa678")+line("M19 7Q30 0 45 3Q61 4 61 11Q60 15 40 17M49 1L70-11M60 6L78-1","#c47752",2.5);
    const x=210+18*r,y=155-22*r;
    o+=line("M132 243Q198 203 "+x+" "+(y+29),green,40)+place(x,y,1,hand,-5+7*s);
    o+=place(288,68-8*r,.89+.22*r,speech(false,green));
    o+=place(317,69-8*r,.65+1.3*r,line("M22-10Q31 0 22 10",green,3),0,r);
  } else if(listen) {
    o+=person(143,103+5*Math.sin(2*a),1.2,3,false,.53,-7-4*r);
    const palm=line("M10 3Q-2 3-4-9L-7-30Q-8-37-3-38Q3-39 5-25L6-46Q7-53 14-50L16-46L17-55Q22-63 27-55L29-49Q38-55 40-46L42-34Q50-37 51-27Q59 13 41 30L20 32Q8 28 10 3Z","#bd724e",1.5,"#d58e66")+line("M16-45L17-23M29-49L31-24M42-34L43-18M14 11Q26-7 37-4","#b66a4b",2);
    o+=line("M251 225L"+(245-5*r)+" "+(139+4*s),blue,35)+place(212-5*r,114+4*s,1,palm,9);
    o+=place(330,94,1,line("M-30-10H-17L4-28V28L-17 10H-30Z",ink,1,ink)+line("M15-13Q30 0 15 13M25-25Q52 0 25 25",ink,4));
    for(let i=0;i<3;i++){let v=(t*2+i/3)%1;o+=place(301-38*v,94,.6+v*.8,line("M-2-14Q-15 0-2 14","#6449a1",5),0,Math.sin(v*Math.PI))}
  } else if(office) {
    o+=rect(107,11,166,91,9,cream)+rect(118,20,145,70,5,"#dbf1ed");
    for(let j=0;j<4;j++){const height=12+j*(8+r*5);o+=rect(135+j*30,81-height,19,height,3,j===3?"#e07343":green)}
    o+=person(85,91+3*s,.92,4,true,.63,3*r)+person(296,86-2*s,.98,-4,false,.74,-3*r);
    o+=rect(0,181,384,35,0,"#945643")+rect(0,181,384,6,0,"#c58465");
    o+=line("M251 166Q256 141 215 112",blue,21)+place(213,111,1,line("M4 4L-12-15","#d58e66",8)+circle(1,1,9,"#d58e66"),s*17);
    o+=rect(120,126,135,66,7,ink)+rect(108,188,159,7,3,"#576986")+circle(187,157,13,"#427c8d")+line("M181 157L185 161L193 152",cream,3);
    o+=rect(41,157,29,35,5,cream)+line("M41 162Q23 159 30 176L41 178",cream,5);
  } else {
    // Silence gives way to a greeting. The ice breaks and both people smile.
    const hi=ease((t-.18)*8)*(1-ease((t-.81)*8)),crack=ease((t-.27)*6),reset=ease((t-.89)*10);
    const smile=hi*.98;
    o+=person(85+9*hi,123,.95,4,true,smile,hi*3)+person(300-9*hi,122,.95,-4,false,smile,-hi*3);
    const shatter=crack*(1-reset);
    for(let i=0;i<4;i++) {
      const piece=rect(-28,-15,56,30,5,"#139bd3")+rect(-26,-13,52,25,4,"#69d8ef")+line("M-18 3L-10-5M-8 5L0-3","#d8fafd",3);
      o+=place(193+(i%2?1:-1)*shatter*(22+i*11),95+i*31+shatter*(145+32*i),1,piece,shatter*(i%2?82:-67));
    }
    if(t>.21&&t<.42)o+=place(193,83,1,line("M0 0L10 24L-8 34L9 71L-9 83L6 124",cream,4),0,1-crack);
    o+=place(137,39,hi*1.12,speech(true,green));
    const response=ease((t-.49)*7)*hi;
    o+=place(289,40,response,speech(true,blue));
    for(const sign of [-1,1])o+=place(191+sign*(19+23*crack),104-31*crack,Math.sin(crack*Math.PI),line("M0-12V12M-11-6L11 6M-11 6L11-6",cream,4));
  }
  return o+'</svg>';
}
(async()=>{
 for(const type of ["go-ahead","listening","break-ice","colleague"]){
  let frames=[];for(let k=0;k<40;k++)frames.push(await sharp(Buffer.from(frame(type,k/40))).png().toBuffer());
  execFileSync("ffmpeg",["-loglevel","error","-y","-f","image2pipe","-framerate","12.5","-i","pipe:0","-filter_complex","split[a][b];[a]palettegen=max_colors=144:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle","-loop","0",dir+"/"+type+".gif"],{input:Buffer.concat(frames)});
 }
})().catch(e=>{console.error(e);process.exitCode=1});
