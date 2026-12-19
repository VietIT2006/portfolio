// Regenerate the tiny original pixel animations with Node and FFmpeg.
const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const dir = path.join(__dirname, '../assets/reactions');
fs.mkdirSync(dir, {recursive:true});
const colors = ['191931','fff7e2','e7d9de','ff8d9a','ff446c','ffda55','64dfff','fff',
    '682f54','364681','1c635f','603979','305b82','894341','26455e','42336a'].map(hex =>
    Buffer.from(hex.length === 3 ? hex.replace(/./g,'$&$&') : hex, 'hex'));
const heart = ['0110110','1111111','1111111','0111110','0011100','0001000'];
const star = ['00100','00100','11111','00100','00100'];
const cat = [
    '  ##            ##  ',
    '  #o##        ##o#  ',
    '  #opo########opo#  ',
    '  #pppooooooooppp#  ',
    ' #oooooooooooooooo# ',
    ' #oooooooooooooooo# ',
    '#oooooooooooooooooo#',
    '#oooooooooooooooooo#',
    '#oooooooooooooooooo#',
    '#oooooooooooooooooo#',
    '#oooooooooooooooooo#',
    ' #oooooooooooooooo# ',
    '  #oooooooooooooo#  ',
    '   ##oooooooooo##   ',
    '     ##########     '
];
function frame(mood, step) {
    const data = Buffer.alloc(48*36*3, colors[8+mood]);
    function box(x,y,w,h,c) {
        for (let j=Math.max(0,y);j<Math.min(y+h,36);j++)
            for (let i=Math.max(0,x);i<Math.min(x+w,48);i++) colors[c].copy(data,(j*48+i)*3);
    }
    function stamp(rows,x,y,color) {
        rows.forEach((s,j)=>[...s].forEach((ch,i)=>{
            if (ch!==' ' && ch!=='0') box(x+i,y+j,1,1,ch==='1'?color:{'#':0,o:1,p:3}[ch]);
        }));
    }
    const wave = Math.sin(step*Math.PI/6);
    const x = 14 + (mood===3 ? Math.round(3*wave) : 0);
    const y = 13 - Math.round((wave+1)*(mood===2?3:1));
    for (let i=0;i<14;i++) box((i*19+4)%48,(i*11+step+5)%36,1,1,2);
    box(14,30,20,1,0);
    box(16,29,16,3,0);
    stamp(cat,x,y);
    for (const i of [3,14]) box(x+i,y+10,3,1,3);
    for (const i of [5,13]) {
        if (mood===0) stamp(heart,x+i-2,y+5,4);
        else if (mood===1 || mood===2 || mood===5 || (mood===7 && i===13)) stamp(['010','101'],x+i-1,y+7,0);
        else if (mood===3) { box(x+i-3,y+6,8,4,0);box(x+i-2,y+7,2,1,7); }
        else if (mood===6) stamp(star,x+i-1,y+5,5);
        else box(x+i,y+7,2,step===8?1:3,0);
    }
    if (mood===4 || mood===6) box(x+9,y+10,2,3,0);
    else if(mood===1 || mood===2) stamp(['111111','111111','011110','001100'],x+7,y+9,0);
    else stamp(['10101','01010'],x+8,y+10,0);
    if (mood===1) for(const i of [3,15]) box(x+i,y+9,2,3+step%4,6);
    for (const side of [-1,1]) {
        const a = side===1 ? 35 : 5;
        if(mood===0 || mood===7) stamp(heart,a,10-(step+(side===1?5:0))%12,mood===0?3:4);
        else if(mood===4) {box(a+3,6,2,6,5);box(a+3,13,2,2,5);}
        else stamp(star,a,5+Math.round(side*wave*3),step%6>2?5:7);
        const b=side===1?32:11;
        const h=y+12-(mood===2?6:mood===5 && side===1?5+Math.round(4*wave):0);
        box(b,h,5,5,0);box(b+1,h+1,3,3,1);
    }
    return data;
}
['love','haha','yay','cool','wow','wave','sparkle','thanks'].forEach((name,mood)=>{
    execFileSync('ffmpeg',['-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','48x36','-r','10',
        '-i','pipe:0','-filter_complex','scale=192:144:flags=neighbor,split[a][b];[a]palettegen[p];[b][p]paletteuse=dither=none',
        '-loop','0',path.join(dir,name+'.gif')],{input:Buffer.concat(Array.from({length:12},(_,i)=>frame(mood,i)))});
});
