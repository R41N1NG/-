const fs=require('fs'),path=require('path');
const dest=path.resolve(process.argv[2]||path.join(__dirname,'霜叶谷的初雪_零楼试演.html'));
process.chdir(__dirname+'/src');
const read=f=>fs.readFileSync(f,'utf8');
const story='window.frostleafOpening='+JSON.stringify(read('opening.txt').trim())+';';
fs.writeFileSync('opening.js',story);
let css=read('zero.css'),js=story+'\n'+read('zero.js'),html=read('index.html');
const types={'.png':'image/png','.webp':'image/webp','.woff':'font/woff','.woff2':'font/woff2'};
for(const f of fs.readdirSync('art')){
 let mime=types[path.extname(f)];if(!mime)continue;
 let file='art/'+f,data='data:'+mime+';base64,'+fs.readFileSync(file).toString('base64');
 html=html.replaceAll(file,()=>data);css=css.replaceAll(file,()=>data);js=js.replaceAll(file,()=>data)
}
let out=html.replace('<link rel="stylesheet" href="zero.css">',()=>'<style>'+css+'</style>').replace('<script src="opening.js"></script><script src="zero.js"></script>',()=>'<script>'+js+'</script>');
out=out.replace('</head>',()=>'<!--\n'+read('art/OFL.txt')+'\n'+read('art/OFL-Serif.txt')+'\n-->\n</head>');
fs.writeFileSync(dest,out);
