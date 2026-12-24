const fs = require('fs'),dir=__dirname+'/preview/',read=s=>fs.readFileSync(dir+s,'utf8'),mime={jpg:'image/jpeg',png:'image/png',webp:'image/webp',svg:'image/svg+xml'};
let assets={};
function data(s){return 'data:'+mime[s.split('.').pop()]+';base64,'+fs.readFileSync(dir+s).toString('base64')}
for(let rel of ['wp','actor','face','bg'])for(let name of fs.readdirSync(dir+rel)){
 if(/^(charm.png|fit.json|grain.jpg|leaf.svg)$/.test(name))continue;
 let a=rel+'/'+name;assets[a]=data(a);
}
let css=read('art.css').replace(/url\((wp\/[^)]+)\)/g,(_,s)=>'url("'+data(s)+'")');
let page=read('index.html').replace(/<link.*?>/,()=>'<style>'+css+'</style>').replace('wp/charm.png',()=>data('wp/charm.png')).replace(/<script src=.*?<\/script><script src=.*?<\/script>/,()=>'<script>globalThis.assets='+JSON.stringify(assets)+';\n</script>\n<script>'+read('scene.js')+'</script>\n<script>'+read('stage.js')+'</script>');
fs.writeFileSync(__dirname+'/霜叶谷_四景美术试演.html',page)
