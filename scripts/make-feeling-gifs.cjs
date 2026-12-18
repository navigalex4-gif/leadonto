// Optional asset generator. Run with Node, sharp and ffmpeg from the repo root.
// All poses are drawn from vector primitives. No remote images or runtime dependency.
const sharp = require('sharp');
const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const dir='artifacts/edubharat/public/learning-scenes';
const types=["happy","sad","angry","nervous","surprised","confused","excited","tired","relieved"];
function draw(type,t,pose) {
  const i=types.indexOf(type);
  const [happy,sad,angry,nervous,surprised,confused,excited,tired,relieved]=types.map(x=>x===type);
  const girl=pose ? pose.female : happy||angry||surprised||excited||relieved;
  const bg=["#ffedba","#d2e8f8","#ffcebe","#bceade","#cce4fc","#e1dcfb","#ffdbad","#d7e5ff","#baebd8"][i];
  const coat=["#347f83","#375688","#a2354a","#244272","#b35735","#485c92","#974573","#3a7b91","#278678"][i];
  const hair="#242134", ink="#2a2032", skin=girl?"#d88a5f":"#bf7351",hi=girl?"#efaa7b":"#d58e66";
  const f=t*2*Math.PI, s=Math.sin(f), r=(1-Math.cos(f))/2;
  const m=Math.min(1,r*2.1), beat=Math.sin(4*f);
  const open=tired?1-.87*m:relieved?1-.97*m:(happy||excited)?1-.42*m:angry?1-.22*m:1+(surprised?.6:0)*m;
  const blink= Math.max(.09,1-Math.max(0,(Math.cos(f-.44)-.974)/.026));
  const sway=nervous?beat*2:confused?4*m:s*1.1;
  const tilt=confused?12*m:nervous?beat*1.65:sad?5*m:happy?-6*m:-1.5*s;
  const nod=excited?-4*m+beat*2:tired||sad?7*m:surprised?-5*m:relieved?4*s:-1.3*s;
  const mouth=surprised||tired?1:0;
  function path(d,fill,stroke,w=3,extra="") {return '<path d="'+d+'" fill="'+(fill||"none")+'" stroke="'+(stroke||"none")+'" stroke-width="'+w+'" '+extra+'/>'}
  function ellipse(x,y,a,b,c,extra=""){return '<ellipse cx="'+x+'" cy="'+y+'" rx="'+a+'" ry="'+b+'" fill="'+c+'" '+extra+'/>'}
  const tr=(xf,body)=>'<g transform="'+xf+'">'+body+'</g>';
  const pos=(x,y,deg=0)=>'translate('+x+' '+y+') rotate('+deg+')';
  const star=(x,y,j)=>tr(pos(x,y,30*s)+' scale('+(j*(0.35+r*.85))+')',path("M0 -13Q1 -1 12 0Q1 1 0 13Q-1 1 -12 0Q-1 -1 0 -13","#fffdf3"));
  const drop=(x,y)=>tr(pos(x,y),path('M0-9C0-7-6-1-6 3A6 6 0 0 0 6 3C6-1 0-7 0-9','#64cedc','#38708b',1.1)+ellipse(-2,2,1.2,2,'white'));
  let out='<svg width="320" height="200" viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg" stroke-linecap="round" stroke-linejoin="round">';
  out+='<rect width="320" height="200" fill="'+bg+'"/>'+ellipse(160,140,122,125,'#ffffff','opacity=".34"')+ellipse(8,215,75,81,"white",'opacity=".33"')+ellipse(311,22,47,47,"white",'opacity=".3"');
  if(pose)out="";
  if(girl)out+=tr(pos(160+sway,88+nod,tilt),path('M-60-4Q-72-72 1-76Q66-78 63-1Q67 40 77 67Q38 100-72 72Z',hair));
  out+=tr(pos(160,152+(excited?beat*1.6:s)),path("M-88 57Q-86 5-29 1L29 1Q85 7 88 57",coat)+path('M-18-26V2Q-16 24 0 23Q17 23 18 2V-26','#ae5f48')+
    (nervous?path('M-21-1L0 17L21-1L34 6L11 60H-11L-34 6Z','white')+path('M-8 20L0 15L8 20L4 30L8 57H-8L-4 30Z','#c74c42'):path("M-23 4Q0 44 23 4",null,'#ffffff',3,'opacity=".6"')));
  let face=ellipse(-51,5,10,14,skin)+ellipse(51,5,10,14,skin)+path('M-51-19C-51-68 51-68 51-19L49 14C47 82-47 82-49 14Z',hi)+path('M-49-21L-40-37Q-49 43 3 62Q-54 59-49-21Z',skin);
  face+=girl?path('M-53 8Q-66-50-33-61Q-16-76 10-65Q66-66 53 9L44-8Q21-12 0-42Q-18-19-43-15Z',hair):path('M-51 4L-60-34L-53-33Q-64-62-31-58Q-12-85 14-66Q35-75 41-54Q67-50 53 7L42-19Q38-36 30-31Q-10-15-39-29Z',hair);
  face+=path(girl?'M-48-29Q-39-59-15-58M25-53Q47-48 49-31':'M-42-42Q-24-35-5-44T29-51',null,'#42394b',4);
  for(const a of [-1,1]) {
    const x=22*a;
    const height=open*blink;
    face+=ellipse(x*1.34,20,10,5,"#e36d5d",'opacity=".47"');
    if(girl)face+=ellipse(a*54,17,3.4,4,"#ffcb66");
    const raise=surprised?-10*m:confused?(a===1?-11:6)*m:angry?6*m:(sad||nervous)?-4*m:0;
    const slant=(angry?-23:(sad||nervous)?21:confused?(a>0?12:-20):0)*a*m;
    face+=tr(pos(x,-10+raise,slant),path('M-11 0Q-1-5 10 0',null,ink,4.3));
    const glance=pose?pose.gaze:nervous?Math.tanh(Math.sin(2*f)*4)*5:confused?-4*m:0;
    if ((relieved||tired)&&m>.87)face+=tr(pos(x,6),path('M-9 0q9 6 18 0',null,ink,2.8));
    else face+=tr(pos(x,5)+' scale(1 '+height+')',ellipse(0,0,12,8,'#fff8ec')+ellipse(glance,0,6.4,7.7,ink)+ellipse(glance-1.6,-2,2,2,"white")+path('M-12-1Q-2-14 12-2',null,ink,2.1));
  }
  face+=path('M0 6L-3 15Q-3 18 3 18',null,'#9a533d',2.2);
  if(pose)face+=path('M-14 32Q0 '+(32+14*pose.smile)+' 14 32',null,'#753143',3.5);
  else if(mouth)face+=ellipse(0,35,10,2+11*m,'#692f38')+ellipse(0,35+7*m,5,m*2.9,'#e07478');
  else if(happy||excited)face+=tr(pos(0,30)+' scale(1 '+(.32+.73*m)+')',path('M-20-3Q0 1 20-3Q17 17 0 17Q-17 17-20-3','#662942')+path('M-18-2Q0 2 18-2L15 4Q0 8-15 4Z','#fff8ef')+ellipse(0,12,8,3,'#e96c73'));
  else if(nervous)face+=tr(pos(0,34+beat),path('M-13 1Q-10-4-6-1T2-1T10-1L14 2',null,'#672f39',2.7));
  else face+=path('M-14 34Q0 '+(34+((sad||angry)?-14:relieved?17:0)*m)+' 14 '+(34+ (confused?-7*m:0)),null,'#753143',3.4);
  if(!pose&&(nervous||sad)) face+='<g opacity="'+Math.pow(r,.45)+'">'+drop(nervous?45:-27,(nervous?-4:17)+t*25)+'</g>';
  out+=tr(pos(160+sway,85+nod,tilt),face);
  if(pose)return out;
  if(happy||excited) out+=star(63,55,1.2)+star(254,75,1.45)+star(234,29,.72);
  if(excited)for(const a of [-1,1])out+=tr(pos(160+94*a,148-m*33+beat*5,12*a),path("M-13 100L-15 0L15 0L12 100",coat)+path("M-12 0Q-21-21-12-24L6-24Q22-24 15-4L11 5H-11Z",hi)+path('M-10-12L2-10L6-3',null,skin,3));
  if(surprised||angry) for (const a of [-1,1]) out+=tr(pos(160+84*a,67,10*a)+' scale('+m+')',angry?path('M-13-12Q-12-1-3-3M3-3Q12-1 13-12M-13 12Q-12 1-3 3M3 3Q12 1 13 12',null,'#c23d38',4):path('M-9-15L-4-6M9-15L4-6M0-22V-11',null,'#484160',3));
  if(confused)out+=tr(pos(245,61-4*s,-10*s),path('M-11-6C-13-28 23-21 10-4Q-1 0 0 8',null,'#4a418a',6)+ellipse(0,17,3.4,3.4,'#4a418a'));
  if(tired)out+=tr(pos(86,62-10*r,-8),' <g opacity="'+m+'">'+path('M-9-11H8L-8 11H9M12-28H23L13-14H24',null,'#5368a7',4)+'</g>');
  if(relieved)out+=tr(pos(200+33*r,123-8*s),'<g opacity="'+m+'">'+path('M-9 0H15Q26 0 20-8Q14-13 12-7M1 8H10Q19 8 13 14',null,'white',4)+'</g>');
  return out+'</svg>';
}
module.exports={draw};
if(require.main===module)(async()=>{
 fs.mkdirSync(dir,{recursive:true});
 for(const type of types) {
  const frames=[];
  for(let k=0;k<32;k++) frames.push(await sharp(Buffer.from(draw(type,k/32))).png().toBuffer());
  execFileSync("ffmpeg",['-loglevel','error','-y','-f','image2pipe','-framerate','12.5','-i','pipe:0','-filter_complex','split[a][b];[a]palettegen=max_colors=144:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle','-loop','0',dir+'/feel-'+type+'.gif'],{input:Buffer.concat(frames)});
 }
})().catch(e=>{console.error(e);process.exitCode=1});
