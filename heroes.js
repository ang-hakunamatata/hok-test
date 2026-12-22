window.HERO_DATA=(window.__H_ROWS_A||[]).concat(window.__H_ROWS_B||[]).map(function(r){
  var id=r[0];
  return {id:id,name:r[1],title:r[2],job:r[3],lanes:r[4],faction:r[5],archetype:r[6],
    accent:r[7],vec:r[8],tags:r[9],oneLiner:r[10],lore:r[11],partners:r[12],voice:r[13],
    img:r[14]?'https://game.gtimg.cn/images/yxzj/img201606/skin/hero-info/'+id+'/'+id+'-bigskin-1.jpg':'',
    icon:'https://game.gtimg.cn/images/yxzj/img201606/heroimg/'+id+'/'+id+'.jpg',
    isGlobal:!!r[15]};
});
