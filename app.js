/* 薪原客運官網（訪客版）。資料仍由 Apps Script 提供，網址設定在 config.js。 */
(function(){
"use strict";
var API=String(window.XY_API||"").trim(),ready=/^https:\/\/script\.google\.com\/.+\/exec$/.test(API);
document.querySelectorAll("[data-staff]").forEach(function(a){if(ready){a.href=API+"?go=zone";a.target="_blank";a.rel="nofollow noopener"}});
function notice(s){var t=document.getElementById("toast");t.textContent=s;t.hidden=false}
/* 所有公開資料一次讀回來，30 秒內共用同一份，減少等待時間 */
var pack=null,at=0;
function getJson(){return fetch(API+"?api=public").then(function(r){if(!r.ok)throw new Error("HTTP "+r.status);return r.json()})}
function load(){
  if(!ready)return Promise.reject(new Error("尚未設定 config.js"));
  if(pack&&Date.now()-at<30000)return pack;
  at=Date.now();
  var p=pack=getJson().catch(function(){return new Promise(function(x){setTimeout(x,1500)}).then(getJson)});
  p.catch(function(){if(pack===p)pack=null;notice("目前無法讀取最新資料，請稍後重新整理")});
  return p;
}
if(!ready)notice("網站尚未設定完成：請在 config.js 填入 Apps Script 的 /exec 網址");
var READ={getContent:"content",getRouteMaps:"maps",getRoutes:"routes",getMasterData:"master",getTheme:"theme",getEvents:"events",getCards:"cards",getRoster:"roster"};
function call(name,args){
  if(READ[name])return load().then(function(d){var v=d[READ[name]];if(!v||v.error)throw new Error((v&&v.error)||"讀取失敗");return JSON.parse(JSON.stringify(v))});
  if(name==="submitFeedback"){
    if(!ready)return Promise.reject(new Error("尚未設定 config.js"));
    /* 用 text/plain 送出，Apps Script 才不會被瀏覽器的跨網域預先檢查擋下 */
    return fetch(API,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify({action:"siteFeedback",v:args[0]})}).then(function(r){return r.json()});
  }
  return Promise.reject(new Error("不支援的功能"));
}
/* 讓原本用 google.script.run 寫的程式可以照常運作 */
function runner(ok,bad){
  var o={withSuccessHandler:function(f){return runner(f,bad)},withFailureHandler:function(f){return runner(ok,f)}};
  Object.keys(READ).concat("submitFeedback").forEach(function(n){o[n]=function(){call(n,arguments).then(function(v){if(ok)ok(v)},function(e){if(bad)bad(e)})}});
  return o;
}
window.google={script:{run:runner(null,null)}};
})();

/* ===== 通用分頁：長清單每頁顯示固定筆數，可切換每頁筆數與跳頁 ===== */
var PGS={};
function xyPage(key,arr,redraw){
  var s=PGS[key]||(PGS[key]={page:1,size:20});s.redraw=redraw;
  var pages=Math.max(1,Math.ceil(arr.length/s.size));if(s.page>pages)s.page=pages;if(s.page<1)s.page=1;
  var from=(s.page-1)*s.size;
  var html='<div class="pager" data-pg="'+key+'"><button type="button" class="ebtn" data-pgo="prev"'+(s.page<=1?" disabled":"")+'>上一頁</button> 第 <input type="number" class="pgin" data-pgo="goto" min="1" max="'+pages+'" value="'+s.page+'" aria-label="跳到第幾頁"> / '+pages+' 頁（共 '+arr.length+' 筆） <button type="button" class="ebtn" data-pgo="next"'+(s.page>=pages?" disabled":"")+'>下一頁</button> 每頁 <select data-pgo="size" aria-label="每頁筆數">'+[20,50,100].map(function(n){return'<option'+(n===s.size?" selected":"")+'>'+n+'</option>'}).join("")+'</select> 筆</div>';
  return{rows:arr.slice(from,from+s.size),html:html,page:s.page,pages:pages};
}
function xyPageReset(key){if(PGS[key])PGS[key].page=1}
document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("[data-pgo]");if(!b||b.tagName==="INPUT"||b.tagName==="SELECT")return;var box=b.closest("[data-pg]");if(!box)return;var s=PGS[box.getAttribute("data-pg")];if(!s)return;s.page+=b.getAttribute("data-pgo")==="next"?1:-1;if(s.redraw)s.redraw()});
document.addEventListener("change",function(e){var t=e.target,o=t.getAttribute&&t.getAttribute("data-pgo");if(!o)return;var box=t.closest("[data-pg]"),s=box&&PGS[box.getAttribute("data-pg")];if(!s)return;if(o==="size"){s.size=Number(t.value)||20;s.page=1}else if(o==="goto"){s.page=Math.max(1,Math.floor(Number(t.value))||1)}if(s.redraw)s.redraw()});
/* ===== 文字格式（粗體、大小）：前端先過濾，伺服器儲存時會再過濾一次 ===== */
function xyEsc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")}
function xySan(html){
  var doc=new DOMParser().parseFromString("<body>"+String(html||"")+"</body>","text/html"),out=[];
  (function walk(node){
    node.childNodes.forEach(function(n){
      if(n.nodeType===3){out.push(xyEsc(n.nodeValue));return}
      if(n.nodeType!==1)return;
      var t=n.tagName.toLowerCase();
      if(t==="script"||t==="style"||t==="iframe"||t==="object")return;
      if(t==="br"){out.push("<br>");return}
      if(t==="b"||t==="strong"){out.push("<b>");walk(n);out.push("</b>");return}
      if(t==="font"){var s=parseInt(n.getAttribute("size"),10),c=s<=2?"fs-s":(s>=6?"fs-xl":(s>=4?"fs-l":""));out.push(c?'<span class="'+c+'">':"<span>");walk(n);out.push("</span>");return}
      if(t==="span"){var m=/\bfs-(s|l|xl)\b/.exec(n.getAttribute("class")||"");out.push(m?'<span class="'+m[0]+'">':"<span>");walk(n);out.push("</span>");return}
      if(t==="div"||t==="p"){out.push("<div>");walk(n);out.push("</div>");return}
      walk(n);
    });
  })(doc.body);
  return out.join("").slice(0,12000);
}
var LOGO="logo.png",LOGO_HAT="logo-xmas.png";
(function(){
  var cur=hashPage(),lastH="";
  function hashPage(){return location.hash.slice(1)||"home"}
  var names=["home","routes","calendar","vehicles","notice","feedback","about","staff"];
  var titles={home:"首頁",routes:"營運路線查詢",calendar:"行事曆",vehicles:"車輛展示",notice:"訪客須知",feedback:"訪客回饋",about:"關於我們",staff:"人事列表",zone:"員工專區"};
  var side=document.getElementById("side"),scrim=document.getElementById("scrim"),btn=document.getElementById("menuBtn");
  function setMenu(o){side.classList.toggle("open",o);scrim.classList.toggle("show",o);btn.setAttribute("aria-expanded",o)}
  function route(){
    var h=cur;
    if(names.indexOf(h)<0)h="home";
    names.forEach(function(n){document.getElementById("p-"+n).classList.toggle("on",n===h)});
    document.querySelectorAll("nav a").forEach(function(a){
      if(a.getAttribute("href")==="#"+h)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");
    });
    document.querySelectorAll("nav .grp").forEach(function(g){
      if(g.querySelector('.sub [aria-current="page"]')){g.querySelector(".sub").hidden=false;g.querySelector(".gtog").setAttribute("aria-expanded","true")}
    });
    if(h==="routes")rmAutoShowFeatured();
    lastH=h;
    document.title=(h==="home"?"薪原客運｜Roblox 虛擬客運官方網站":titles[h]+"｜薪原客運");
    setMenu(false);window.scrollTo(0,0);
  }
  var mon=document.getElementById("months"),nb=document.getElementById("newsBody"),now=new Date();
  for(var i=0;i<6;i++){
    var d=new Date(now.getFullYear(),now.getMonth()-i,1),b=document.createElement("button");
    b.type="button";b.setAttribute("role","tab");b.setAttribute("aria-selected",i===0);
    b.textContent=d.getFullYear()+"年"+(d.getMonth()+1)+"月";
    b.addEventListener("click",function(){
      mon.querySelectorAll("button").forEach(function(x){x.setAttribute("aria-selected",x===this)},this);
    });
    mon.appendChild(b);
  }
  var area=document.getElementById("area"),ab=document.getElementById("areaBody"),rs=document.getElementById("routeResult"),rsb=document.getElementById("routeSearch");
  var R={taoyuan:["170","9088","9003","2011","2011B"],taipei:["9003","2011","2011B","9101"],xinyuan:["101","5601","9101","9088","2011","9003"]};
  var rt=document.getElementById("route"),curRoute="";

  /* 路線選單同步：地區與路線以主管專區「路線管理」為準（讀不到時沿用上面的內建清單） */
  function applyRoutes(d){
    if(!d||!d.areas||!d.routes||!d.areas.length)return;
    var keepA=area.value,keepR=rt.value,nr={};
    area.innerHTML='<option value="">請選擇</option>'+d.areas.map(function(a){return'<option value="'+zEsc(a.id)+'">'+zEsc(a.name)+'</option>'}).join("");
    d.areas.forEach(function(a){nr[a.id]=d.routes.filter(function(r){return r.active!==false&&r.areas.indexOf(a.id)>=0}).map(function(r){return r.code})});
    R=nr;
    if(d.routes.length)document.getElementById("introRoutes").textContent=d.routes.map(function(r){return r.name}).join("、");
    if(keepA&&R[keepA]){
      area.value=keepA;var l=R[keepA];
      rt.innerHTML='<option value="">請選擇路線</option>'+l.map(function(n){return'<option value="'+zEsc(n)+'">'+zEsc(n)+'路</option>'}).join("");
      rt.disabled=!l.length;if(keepR&&l.indexOf(keepR)>=0)rt.value=keepR;
    }else{rt.innerHTML='<option value="">請先選擇地區</option>';rt.disabled=true}
    rsb.disabled=!(area.value&&rt.value);
  }
  window.__applyRoutes=applyRoutes;
  google.script.run.withSuccessHandler(applyRoutes).getRoutes();
  /* 改選地區或路線時，先收起上一次的查詢結果，要按「搜尋」才會正式查詢 */
  function routeReset(msg){curRoute="";rs.hidden=true;ab.hidden=false;ab.textContent=msg;rsb.disabled=!(area.value&&rt.value);rmUpdateRouteView()}
  area.addEventListener("change",function(){
    var l=R[area.value]||[];
    rt.innerHTML='<option value="">'+(l.length?"請選擇路線":"請先選擇地區")+'</option>';
    l.forEach(function(n){var o=document.createElement("option");o.value=n;o.textContent=n+"路";rt.appendChild(o)});
    rt.disabled=!l.length;
    routeReset(l.length?"請選擇路線":"請先選擇地區");
  });
  rt.addEventListener("change",function(){routeReset(rt.value?"請按「搜尋」查看 "+rt.value+" 路資訊":"請選擇路線")});
  rsb.addEventListener("click",function(){if(area.value&&rt.value)searchRoute()});
  var $=function(i){return document.getElementById(i)},send=$("fbSend"),msg=$("fbMsg");
  function say(s){msg.hidden=false;msg.textContent=s}
  send.addEventListener("click",async function(){
    var v={driver:$("fbDriver").value,plate:$("fbPlate").value,route:$("fbRoute").value,time:$("fbTime").value.replace("T"," "),text:$("fbText").value.trim(),website:$("fbWebsite").value};
    if(!v.driver||!v.route||!v.time||!v.text){say("請填寫駕駛名稱、路線、日期時間與回饋內容");return}
    send.disabled=true;say("送出中…");
    try{var j=await gsRetry("submitFeedback",v);if(j&&j.ok){$("fbText").value="";say("已收到您的回饋，謝謝！")}else say((j&&j.error)||"送出失敗，請稍後再試")}
    catch(e){say("送出失敗，請稍後再試")}
    send.disabled=false;
  });
  /* ===== 呼叫伺服器：遇到「系統忙碌」（多人同時寫入）自動等 2.5 秒重送，最多 2 次 ===== */
  function gsCall(name){
    var a=[].slice.call(arguments,1);
    return new Promise(function(res,rej){
      var r=google.script.run.withSuccessHandler(res).withFailureHandler(function(e){rej(new Error((e&&e.message)||"無法連線到伺服器"))});
      r[name].apply(r,a);
    });
  }
  async function gsRetry(name){
    var a=[].slice.call(arguments,1);
    for(var i=0;;i++){
      var r=await gsCall.apply(null,[name].concat(a));
      if(r&&r.error==="系統忙碌，請稍後再試"&&i<2){await new Promise(function(x){setTimeout(x,2500)});continue}
      return r;
    }
  }
  /* 訪客回饋的司機、路線選項：以主管專區的「司機與路線名單」為準（讀不到就沿用內建選項） */
  function fillSelect(sel,first,list){
    var cur=sel.value;sel.textContent="";
    var o=document.createElement("option");o.value="";o.textContent=first;sel.appendChild(o);
    list.forEach(function(x){var p=document.createElement("option");p.value=x;p.textContent=x;sel.appendChild(p)});
    if(cur&&list.indexOf(cur)>=0)sel.value=cur;
  }
  google.script.run.withSuccessHandler(function(m){
    if(!m)return;
    if(m.plates&&m.plates.length)fillSelect($("fbPlate"),"請選擇車牌（可不選）",m.plates);
    if(!m.drivers||!m.routes||!m.drivers.length||!m.routes.length)return;
    fillSelect($("fbDriver"),"請選擇駕駛",m.drivers);fillSelect($("fbRoute"),"請選擇路線",m.routes);
  }).getMasterData();
  var ST={token:null,user:null,blocks:{}},tt=null;
  function el(tag,cls,txt){var e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e}
  function toast(s){var t=$("toast");t.textContent=s;t.hidden=false;clearTimeout(tt);tt=setTimeout(function(){t.hidden=true},/失敗|錯誤/.test(s)?9000:2500)}
  function p2(n){return n<10?"0"+n:""+n}
  function nowStr(){var d=new Date();return d.getFullYear()+"-"+p2(d.getMonth()+1)+"-"+p2(d.getDate())+"T"+p2(d.getHours())+":"+p2(d.getMinutes())}
  function pubOk(b){return !b.pub||b.pub<=nowStr()}
  function zEsc(s){return String(s==null?"":s).replace(/[&"<>]/g,function(c){return{"&":"&amp;",'"':"&quot;","<":"&lt;",">":"&gt;"}[c]})}
  names.forEach(function(n){if(n==="routes")return;var d=el("div","blocks");d.setAttribute("data-page",n);$("p-"+n).appendChild(d)});
  document.querySelectorAll(".blank").forEach(function(x){x.remove()});

  function renderPage(p){
    var box=document.querySelector('.blocks[data-page="'+p+'"]');if(!box)return;box.textContent="";
    var list=ST.blocks[p]||[];
    /* 有內容就把「目前沒有公告」「路線資訊尚未提供」整個隱藏；沒內容才顯示 */
    if(p==="home")nb.hidden=list.length>0;
    if(p.indexOf("route:")===0)document.getElementById("routeEmpty").hidden=list.length>0||!!rmEffectiveMap(p.slice(6));
    list.forEach(function(b,i){
      var w=el("div","blk blk-"+b.type);
      if(b.type==="text"){if(b.title)w.appendChild(el("h2","blk-h",b.title));if(b.html){var rb=el("div","rich");rb.innerHTML=xySan(b.html);w.appendChild(rb)}else String(b.body||"").split("\n").forEach(function(l){if(l.trim())w.appendChild(el("p","",l))})}
      else if(b.type==="image"){var im=el("img");im.src="https://lh3.googleusercontent.com/d/"+encodeURIComponent(b.id)+"=w1600";im.alt=b.caption||"";w.appendChild(im);if(b.caption)w.appendChild(el("div","cap",b.caption))}
      box.appendChild(w);
    });
  }
  function searchRoute(){rmShowRoute(rt.value,area.value)}
  function renderAll(){syncMenu();names.forEach(renderPage);if(curRoute){renderPage("route:"+curRoute);rmUpdateRouteView()}else rmRenderQuickBar();window.__onAuth&&window.__onAuth()}
  /* ===== 自訂側面選單（員工新增的頁面，id 為 c1、c2…） ===== */
  var BASE=names.slice();
  var MENU_TOP=["home","routes","notice","feedback","about","zone"];
  function markNav(){
    document.querySelectorAll("nav a").forEach(function(a){if(a.getAttribute("href")==="#"+cur)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current")});
    document.querySelectorAll("nav .grp").forEach(function(g){if(g.querySelector('.sub [aria-current="page"]')){g.querySelector(".sub").hidden=false;g.querySelector(".gtog").setAttribute("aria-expanded","true")}});
  }
  function menuItems(){ /* 整理自訂選單：最多兩層；找不到父層或層數超過的，一律放回主選單 */
    var items=(ST.blocks._menu||[]).filter(function(m){return m&&/^c\d{1,4}$/.test(m.id)}).map(function(m){return{id:m.id,label:m.label,parent:m.parent||""}});
    var kids={};items.forEach(function(m){if(m.parent)kids[m.parent]=1});
    items.forEach(function(m){if(m.parent&&kids[m.id])m.parent=""});
    var top={};items.forEach(function(m){if(!m.parent)top[m.id]=1});
    items.forEach(function(m){if(m.parent&&MENU_TOP.indexOf(m.parent)<0&&!top[m.parent])m.parent=""});
    return items;
  }
  function syncMenu(){
    var items=menuItems(),by={};items.forEach(function(m){(by[m.parent]=by[m.parent]||[]).push(m)});
    var nav=document.querySelector("nav"),main=document.querySelector("main");
    names.slice().forEach(function(n){
      if(BASE.indexOf(n)>=0)return;
      if(!items.some(function(m){return m.id===n})){
        names.splice(names.indexOf(n),1);var s=$("p-"+n);if(s)s.remove();
        if(cur===n){cur="home";route()}
      }
    });
    nav.querySelectorAll("[data-cm]").forEach(function(x){x.remove()});
    function mkA(m){var a=el("a","");a.href="#"+m.id;a.textContent=m.label;a.setAttribute("data-cm","1");return a}
    items.forEach(function(m){
      titles[m.id]=m.label;
      if(names.indexOf(m.id)<0){
        names.push(m.id);
        var s=el("section","page");s.id="p-"+m.id;s.appendChild(el("h1","",m.label));s.appendChild(el("div","bar"));
        var bx=el("div","blocks");bx.setAttribute("data-page",m.id);s.appendChild(bx);main.appendChild(s);
      }else $("p-"+m.id).querySelector("h1").textContent=m.label;
    });
    nav.querySelectorAll(".grp[data-g]").forEach(function(g){ /* 內建項目底下的小選單 */
      var kids=by[g.getAttribute("data-g")]||[],sub=g.querySelector(".sub"),tog=g.querySelector(".gtog");
      kids.forEach(function(m){sub.appendChild(mkA(m))});
      var builtIn=!!sub.querySelector("a:not([data-cm])");
      tog.hidden=!(kids.length||builtIn);if(!kids.length&&!builtIn)sub.hidden=true;
    });
    (by[""]||[]).forEach(function(m){ /* 主管自己新增的主選單項目 */
      var kids=by[m.id]||[];
      if(!kids.length){nav.appendChild(mkA(m));return}
      var g=el("div","grp"),row=el("div","grow"),tog=el("button","gtog","▾"),sub=el("div","sub");
      g.setAttribute("data-cm","1");tog.type="button";tog.setAttribute("aria-expanded","false");tog.setAttribute("aria-label","展開或收合"+m.label+"的子選單");sub.hidden=true;
      row.appendChild(mkA(m));row.appendChild(tog);g.appendChild(row);
      kids.forEach(function(k){sub.appendChild(mkA(k))});g.appendChild(sub);nav.appendChild(g);
      tog.addEventListener("click",function(){var open=sub.hidden;sub.hidden=!open;tog.setAttribute("aria-expanded",open)});
    });
    markNav();
  }
  google.script.run.withSuccessHandler(function(c){ST.blocks=c||{};renderAll();if(/^c\d+$/.test(hashPage())&&names.indexOf(hashPage())>=0){cur=hashPage();route()}}).withFailureHandler(function(){renderAll()}).getContent();
  /* 訪客端每分鐘檢查一次，排程時間到了就自動出現 */
  setInterval(function(){
    if(document.hidden)return;
    google.script.run.withSuccessHandler(function(c){
      if(ST.token)return;c=c||{};
      if(JSON.stringify(c)!==JSON.stringify(ST.blocks)){ST.blocks=c;renderAll()}
    }).getContent();
    google.script.run.withSuccessHandler(function(res){if(ST.token||!res||!res.maps)return;if(JSON.stringify(res.maps)!==JSON.stringify(RM_STATE.maps)){RM_STATE.maps=res.maps;if(curRoute)rmUpdateRouteView();else rmRenderQuickBar()}}).getRouteMaps();
  },300000);
  btn.addEventListener("click",function(){setMenu(!side.classList.contains("open"))});
  scrim.addEventListener("click",function(){setMenu(false)});
  document.querySelectorAll("nav .gtog").forEach(function(b){
    b.addEventListener("click",function(){var s=b.parentNode.nextElementSibling,open=s.hidden;s.hidden=!open;b.setAttribute("aria-expanded",open)});
  });
  document.addEventListener("click",function(e){
    var a=e.target.closest&&e.target.closest('a[href^="#"]');
    if(!a)return;e.preventDefault();var to=a.getAttribute("href").slice(1);if(to!==hashPage())history.pushState(null,"",to==="home"?location.pathname+location.search:"#"+to);cur=to;route();
  });
  window.addEventListener("popstate",function(){cur=hashPage();route()});
  /* ===== 路線圖成品展示（訪客唯讀）＋ 主管專用編輯器 ===== */
  var RM_DEFAULT_170 = {
    routeNo: "170",
    originZh: "中壢",
    destZh: "高鐵桃園站",
    originEn: "Zhongli",
    destEn: "THSR Taoyuan Station",
    operator: "薪原客運",
    subtitle: "中壢 ↔ 高鐵桃園站",
    terminalLabel: "中壢總站",
    firstBus: "06:10",
    lastBus: "22:10",
    headway: "20分鐘一班",
    fullFare: "18",
    halfFare: "9",
    primaryColor: "#2a2900",
    outboundColor: "#FFF700",
    returnColor: "#ff7a2f",
    canvasColor: "#0a0a04",
    textColor: "#fffdf0",
    headerTextColor: "#FFF700",
    currentStopId: null,
    topStops: [
      { id: "t1", name: "中壢客運中壢總站", type: "terminal" },
      { id: "t2", name: "第一銀行", type: "outbound" },
      { id: "t3", name: "大同路", type: "outbound" },
      { id: "t4", name: "中央東路", type: "detour" },
      { id: "t5", name: "永珍", type: "outbound" },
      { id: "t6", name: "新生路", type: "both" },
      { id: "t7", name: "中美路口", type: "both" },
      { id: "t8", name: "SOGO百貨（九和二街）", type: "outbound" },
      { id: "t9", name: "SOGO百貨（新生路）", type: "detour" },
      { id: "t10", name: "環北路口", type: "both" },
      { id: "t11", name: "變電所", type: "both" },
      { id: "t12", name: "公坡", type: "both" },
      { id: "t13", name: "興南國中", type: "both" },
      { id: "t14", name: "興南", type: "both" }
    ],
    bottomStops: [
      { id: "b1", name: "高鐵桃園站", type: "terminal" },
      { id: "b2", name: "中厝", type: "both" },
      { id: "b3", name: "青埔致遠一路口", type: "both" },
      { id: "b4", name: "青埔", type: "both" },
      { id: "b5", name: "廣天寺", type: "both" },
      { id: "b6", name: "青埔社區", type: "both" },
      { id: "b7", name: "頂青埔", type: "both" },
      { id: "b8", name: "福安宮", type: "both" },
      { id: "b9", name: "新生路三段399巷口", type: "both" },
      { id: "b10", name: "水尾", type: "both" },
      { id: "b11", name: "水圳頭", type: "both" },
      { id: "b12", name: "聖德基督學院", type: "both" },
      { id: "b13", name: "六和機械", type: "both" },
      { id: "b14", name: "六和紡織", type: "both" }
    ]
  };
  var RM_TYPE_LABELS = {
    both: "雙向共站",
    outbound: "往程單邊",
    return: "返程單邊",
    detour: "返程繞駛",
    terminal: "起訖總站"
  };
  var RM_COLOR_DEFAULTS = { primaryColor: "#2a2900", outboundColor: "#FFF700", returnColor: "#ff7a2f", canvasColor: "#0a0a04", textColor: "#fffdf0", headerTextColor: "#FFF700" };
  var RM_FIELD_KEYS = [
    "routeNo", "operator", "originZh", "destZh", "originEn", "destEn",
    "subtitle", "terminalLabel", "headway", "firstBus", "lastBus",
    "fullFare", "halfFare", "primaryColor", "outboundColor", "returnColor", "canvasColor", "textColor", "headerTextColor"
  ];
  var RM_STATE = {
    maps: {},        // 從試算表讀到的路線圖設定
    loaded: false,
    editingCode: "",
    draft: null,
    activeRow: "top",
    zoom: 1,
    dirty: false
  };
  var rmToastTimer = null;

  function rmClone(o) { return JSON.parse(JSON.stringify(o)); }
  function rmUid(prefix) { return (prefix || "s") + "_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6); }
  function rmToast(msg) {
    var t = $("rmEdToast");
    if (!t) { toast(msg); return; }
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(rmToastTimer);
    rmToastTimer = setTimeout(function () { t.classList.remove("show"); }, /失敗|錯誤/.test(msg) ? 4500 : 2400);
  }
  function rmSvgEl(tag, attrs) {
    var node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) { node.setAttribute(k, attrs[k]); });
    }
    return node;
  }
  function rmSplitName(name) {
    var str = String(name || "");
    var m = str.match(/^([^（(]+)([（(].+[）)])$/);
    if (m) return [m[1], m[2]];
    if (str === "青埔致遠一路口") return ["青埔致遠", "一路口"];
    if (str === "新生路三段399巷口") return ["新生路三段", "399巷口"];
    return [str];
  }
  var rmTextFill = "#1e293b", rmNodeFill = "#ffffff";
  function rmDrawVerticalLabel(svg, name, x, y, opts) {
    opts = opts || {};
    var fontSize = opts.fontSize || 18;
    var fontWeight = opts.fontWeight || 700;
    var fill = opts.fill || rmTextFill;
    var isTerminal = !!opts.isTerminal;
    var lines = rmSplitName(name);
    var colGap = lines.length > 1 ? 20 : 0;
    lines.forEach(function (line, idx) {
      var offsetX = lines.length > 1 ? (lines.length - 1 - idx) * colGap - colGap / 2 : 0;
      var textEl = rmSvgEl("text", {
        x: x + offsetX,
        y: y,
        fill: fill,
        "font-size": isTerminal ? fontSize + 1 : fontSize,
        "font-weight": fontWeight,
        "text-anchor": "start",
        "font-family": "'Noto Sans TC', 'Inter', sans-serif",
        style: "writing-mode: vertical-rl; text-orientation: upright; letter-spacing: 0.08em;"
      });
      textEl.textContent = line;
      svg.appendChild(textEl);
    });
  }
  function rmDrawHereMarker(svg, x, y) {
    var g = rmSvgEl("g", { transform: "translate(" + x + "," + y + ")" });
    g.appendChild(rmSvgEl("circle", { cx: 0, cy: 0, r: 15, fill: "#ec008c", stroke: "#ffffff", "stroke-width": 2.5 }));
    g.appendChild(rmSvgEl("path", {
      d: "M -6 -2 L 0 5 L 6 -2 M 0 -7 L 0 4",
      fill: "none", stroke: "#ffffff", "stroke-width": 2.6,
      "stroke-linecap": "round", "stroke-linejoin": "round"
    }));
    svg.appendChild(g);
  }
  function rmBuildBoardDom() {
    var board = el("div", "rm-board");
    board.innerHTML =
      '<div class="rm-board-header" data-rm="header">' +
        '<div class="rm-route-no-box" data-rm="noBox"><span class="rm-route-no" data-rm="routeNo"></span></div>' +
        '<svg class="rm-header-curve" viewBox="0 0 350 44" fill="none" xmlns="http://www.w3.org/2000/svg">' +
          '<path data-rm="curve" d="M0 0 H350 C318 0 310 38 282 38 H180 V44 H0 V0 Z" fill="#2a2900"/>' +
        '</svg>' +
        '<div class="rm-header-titles">' +
          '<div class="rm-header-zh">' +
            '<span class="rm-origin-zh" data-rm="originZh"></span>' +
            '<span class="rm-title-dash"></span>' +
            '<span class="rm-dest-zh" data-rm="destZh"></span>' +
          '</div>' +
          '<div class="rm-header-en">' +
            '<span data-rm="originEn"></span>' +
            '<span data-rm="destEn"></span>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="rm-board-body">' +
        '<div class="rm-board-sidebar" data-rm="sidebar">' +
          '<div>' +
            '<div class="rm-subtitle-wrap"><div class="rm-subtitle" data-rm="subtitle"></div></div>' +
            '<div class="rm-info-block">' +
              '<div class="rm-info-title">頭末班車</div>' +
              '<div class="rm-terminal" data-rm="terminalLabel"></div>' +
              '<div class="rm-bus-time" data-rm="firstWrap">首班車 <span class="rm-mono" data-rm="firstBus"></span></div>' +
              '<div class="rm-bus-time" data-rm="lastWrap">末班車 <span class="rm-mono" data-rm="lastBus"></span></div>' +
            '</div>' +
            '<div class="rm-info-block">' +
              '<div class="rm-info-title">班距</div>' +
              '<div class="rm-headway" data-rm="headway"></div>' +
            '</div>' +
            '<div class="rm-legend">' +
              '<div class="rm-legend-row"><span class="rm-legend-line" data-rm="outLine"></span><span class="rm-legend-text" data-rm="outText">往程</span></div>' +
              '<div class="rm-legend-row"><span class="rm-legend-line" data-rm="retLine"></span><span class="rm-legend-text" data-rm="retText">返程</span></div>' +
            '</div>' +
            '<div class="rm-fares">' +
              '<div>全票 <span data-rm="fullFare"></span>元</div>' +
              '<div>半票 <span data-rm="halfFare"></span>元</div>' +
            '</div>' +
          '</div>' +
          '<div class="rm-here-box">' +
            '<div class="rm-here-dot"><svg fill="currentColor" viewBox="0 0 24 24"><path d="M12 4l-1.41 1.41L16.17 11H4v2h12.17l-5.58 5.59L12 20l8-8z"/></svg></div>' +
            '<div><div class="rm-here-zh">現在位置</div><div class="rm-here-en">You\'re here</div></div>' +
          '</div>' +
        '</div>' +
        '<div class="rm-board-canvas">' +
          '<div class="rm-operator-row"><div class="rm-operator-text">營運業者：<span data-rm="operator"></span></div></div>' +
          '<div class="rm-svg-wrap"><svg class="rm-svg" data-rm="svg" viewBox="0 0 936 600" xmlns="http://www.w3.org/2000/svg"></svg></div>' +
        '</div>' +
      '</div>';
    return board;
  }
  function rmFitRouteNo(board) {
    var box = board.querySelector('[data-rm="noBox"]');
    var noEl = board.querySelector('[data-rm="routeNo"]');
    if (!box || !noEl) return;
    var len = (noEl.textContent || "").trim().length;
    var fontSize = 96, letterSpacing = "-0.02em";
    if (len === 4) { fontSize = 68; letterSpacing = "-0.04em"; }
    else if (len === 5) { fontSize = 54; letterSpacing = "-0.04em"; }
    else if (len >= 6) { fontSize = 44; letterSpacing = "-0.05em"; }
    noEl.style.fontSize = fontSize + "px";
    noEl.style.letterSpacing = letterSpacing;
    var maxW = (box.clientWidth || 180) - 16;
    while (noEl.scrollWidth > maxW && fontSize > 24) {
      fontSize -= 2;
      noEl.style.fontSize = fontSize + "px";
    }
  }
  function rmRenderSvg(svg, cfg) {
    rmTextFill = cfg.textColor || "#fffdf0";
    rmNodeFill = cfg.canvasColor || "#0a0a04";
    svg.innerHTML = "";
    var topStops = Array.isArray(cfg.topStops) ? cfg.topStops : [];
    var bottomStops = Array.isArray(cfg.bottomStops) ? cfg.bottomStops : [];
    var hasTop = topStops.length > 0, hasBottom = bottomStops.length > 0;
    if (!hasTop && !hasBottom) {
      var empty = rmSvgEl("text", {
        x: 468, y: 290, fill: "#94a3b8", "font-size": 20, "font-weight": 700,
        "text-anchor": "middle", "font-family": "'Noto Sans TC', 'Inter', sans-serif"
      });
      empty.textContent = "目前沒有任何站點，請在右側「站點管理」新增站點";
      svg.appendChild(empty);
      return;
    }
    var xStart = 66, xEnd = 870, rightLoopX = 894;
    var isSingle = (hasTop && !hasBottom) || (!hasTop && hasBottom);
    var topYOut = isSingle ? 176 : 58;
    var topYRet = isSingle ? 182 : 64;
    var botYOut = isSingle ? 176 : 328;
    var botYRet = isSingle ? 182 : 322;
    var detourY = isSingle ? 304 : 186;
    var outColor = cfg.outboundColor || "#FFF700";
    var retColor = cfg.returnColor || "#ff7a2f";

    var outPathD = isSingle
      ? "M " + xStart + " " + topYOut + " L " + xEnd + " " + topYOut
      : "M " + xStart + " " + topYOut + " L " + (rightLoopX + 5) + " " + topYOut + " L " + (rightLoopX + 5) + " " + botYOut + " L " + xStart + " " + botYOut;
    svg.appendChild(rmSvgEl("path", {
      d: outPathD, fill: "none", stroke: outColor, "stroke-width": 6,
      "stroke-linejoin": "round", "stroke-linecap": "round"
    }));

    if (isSingle) {
      var stops = hasTop ? topStops : bottomStops;
      var count = stops.length;
      var coords = stops.map(function (s, i) {
        return { stop: s, x: count === 1 ? (xStart + xEnd) / 2 : xStart + (i * (xEnd - xStart)) / (count - 1) };
      });
      var retD = "M " + (count === 1 ? coords[0].x : xStart) + " " + topYRet;
      for (var i = 0; i < coords.length; i++) {
        var cur = coords[i];
        if (cur.stop.type === "detour") {
          var prevX = i > 0 ? coords[i - 1].x : cur.x - 28;
          var nextX = i < coords.length - 1 ? coords[i + 1].x : cur.x + 28;
          var dropL = prevX + (cur.x - prevX) * 0.28;
          var dropR = cur.x + (nextX - cur.x) * 0.35;
          var dLv = detourY + (i > 5 ? 36 : 0);
          retD += " L " + dropL + " " + topYRet + " L " + dropL + " " + dLv + " L " + dropR + " " + dLv + " L " + dropR + " " + topYRet;
          cur.detourLevel = dLv;
        }
      }
      retD += " L " + (count === 1 ? coords[0].x : xEnd) + " " + topYRet;
      svg.appendChild(rmSvgEl("path", {
        d: retD, fill: "none", stroke: retColor, "stroke-width": 4.5,
        "stroke-linejoin": "round", "stroke-linecap": "round"
      }));
      coords.forEach(function (item) {
        var s = item.stop, x = item.x;
        var isT = s.type === "terminal", isD = s.type === "detour", isR = s.type === "return";
        var ny = isD ? item.detourLevel : (isR ? topYRet : topYOut);
        var ns = isT ? "#eb6100" : ((isD || isR) ? retColor : outColor);
        svg.appendChild(rmSvgEl("circle", { cx: x, cy: ny, r: isT ? 12 : 6, fill: rmNodeFill, stroke: ns, "stroke-width": isT ? 5 : 3.2 }));
        rmDrawVerticalLabel(svg, s.name, x, topYRet + 24, { fontSize: stops.length > 16 ? 15 : 18, fontWeight: isT ? 900 : 700, isTerminal: isT });
        if (cfg.currentStopId && cfg.currentStopId === s.id) rmDrawHereMarker(svg, x, (isD ? topYOut : ny) - 28);
      });
      return;
    }

    var topCount = Math.max(topStops.length, 1);
    var topCoords = topStops.map(function (s, i) {
      return { stop: s, x: topCount === 1 ? xStart : xStart + (i * (xEnd - xStart)) / (topCount - 1) };
    });
    var retTopD = "M " + xStart + " " + topYRet;
    for (var j = 0; j < topCoords.length; j++) {
      var tc = topCoords[j];
      if (tc.stop.type === "detour") {
        var px = j > 0 ? topCoords[j - 1].x : tc.x - 24;
        var nx = j < topCoords.length - 1 ? topCoords[j + 1].x : tc.x + 24;
        var dl = px + (tc.x - px) * 0.28;
        var dr = tc.x + (nx - tc.x) * 0.35;
        var dlv = detourY + (j > 5 ? 36 : 0);
        retTopD += " L " + dl + " " + topYRet + " L " + dl + " " + dlv + " L " + dr + " " + dlv + " L " + dr + " " + topYRet;
        tc.detourLevel = dlv;
      }
    }
    retTopD += " L " + (rightLoopX - 1) + " " + topYRet + " L " + (rightLoopX - 1) + " " + botYRet + " L " + xStart + " " + botYRet;
    svg.appendChild(rmSvgEl("path", {
      d: retTopD, fill: "none", stroke: retColor, "stroke-width": 4.5,
      "stroke-linejoin": "round", "stroke-linecap": "round"
    }));
    topCoords.forEach(function (item) {
      var s = item.stop, x = item.x;
      var isT = s.type === "terminal", isD = s.type === "detour", isR = s.type === "return";
      var ny = isD ? item.detourLevel : (isR ? topYRet : topYOut);
      var ns = isT ? "#eb6100" : ((isD || isR) ? retColor : outColor);
      svg.appendChild(rmSvgEl("circle", { cx: x, cy: ny, r: isT ? 12 : 6, fill: rmNodeFill, stroke: ns, "stroke-width": isT ? 5 : 3.2 }));
      rmDrawVerticalLabel(svg, s.name, x, isT ? topYRet + 24 : topYRet + 22, { fontSize: topStops.length > 16 ? 15 : 17.5, fontWeight: isT ? 900 : 700, isTerminal: isT });
      if (cfg.currentStopId && cfg.currentStopId === s.id) rmDrawHereMarker(svg, x, (isD ? topYOut : ny) - 28);
    });

    var botCount = Math.max(bottomStops.length, 1);
    var botCoords = bottomStops.map(function (s, i) {
      return { stop: s, x: botCount === 1 ? xStart : xStart + (i * (xEnd - xStart)) / (botCount - 1) };
    });
    botCoords.forEach(function (item) {
      var s = item.stop, x = item.x;
      var isT = s.type === "terminal", isR = s.type === "return";
      var ny = isT ? botYOut - 3 : (isR ? botYRet : botYOut);
      var ns = isT ? "#eb6100" : (isR ? retColor : outColor);
      svg.appendChild(rmSvgEl("circle", { cx: x, cy: ny, r: isT ? 12 : 6, fill: rmNodeFill, stroke: ns, "stroke-width": isT ? 5 : 3.2 }));
      rmDrawVerticalLabel(svg, s.name, x, botYOut + 24, { fontSize: bottomStops.length > 16 ? 15 : 17.5, fontWeight: isT ? 900 : 700, isTerminal: isT });
      if (cfg.currentStopId && cfg.currentStopId === s.id) rmDrawHereMarker(svg, x, botYRet - 28);
    });
  }
  function rmMix(a, b, t) {
    function p(h) { h = String(h || "#000000").replace("#", ""); if (h.length === 3) h = h.replace(/(.)/g, "$1$1"); return [0, 2, 4].map(function (i) { return parseInt(h.substr(i, 2), 16) || 0; }); }
    var x = p(a), y = p(b);
    return "#" + x.map(function (v, i) { var c = Math.round(v + (y[i] - v) * t); return (c < 16 ? "0" : "") + c.toString(16); }).join("");
  }
  function rmRenderBoard(board, cfg) {
    var q = function (k) { return board.querySelector('[data-rm="' + k + '"]'); };
    var pc = cfg.primaryColor || "#2a2900";
    var oc = cfg.outboundColor || "#FFF700";
    var rc = cfg.returnColor || "#ff7a2f";
    var cc = cfg.canvasColor || "#0a0a04", tc = cfg.textColor || "#fffdf0", hc = cfg.headerTextColor || "#FFF700";
    var tint = rmMix(pc, cc, 0.3); /* 主色往白色區域底色漸層（只走 30%，白字才看得清楚） */
    board.style.borderColor = pc;
    board.style.backgroundColor = cc;
    board.style.setProperty("--rm-on", hc);
    board.style.setProperty("--rm-text", tc);
    q("header").style.background = "linear-gradient(90deg," + pc + " 0%," + tint + " 100%)";
    q("sidebar").style.background = "linear-gradient(180deg," + pc + " 0%," + tint + " 100%)";
    q("curve").setAttribute("fill", rmMix(pc, tint, 0.3));
    q("routeNo").textContent = cfg.routeNo || "---";
    rmFitRouteNo(board);
    q("originZh").textContent = cfg.originZh || "";
    q("destZh").textContent = cfg.destZh || "";
    q("originEn").textContent = cfg.originEn || "";
    q("destEn").textContent = cfg.destEn || "";
    q("operator").textContent = cfg.operator || "";
    q("subtitle").textContent = cfg.subtitle || "";
    q("terminalLabel").textContent = cfg.terminalLabel || "";
    q("firstBus").textContent = cfg.firstBus || "";
    q("lastBus").textContent = cfg.lastBus || "";
    q("headway").textContent = cfg.headway || "";
    q("fullFare").textContent = cfg.fullFare || "";
    q("halfFare").textContent = cfg.halfFare || "";
    q("firstWrap").style.color = oc;
    q("lastWrap").style.color = oc;
    q("headway").style.color = oc;
    q("outLine").style.backgroundColor = oc;
    q("outText").style.color = oc;
    q("retLine").style.backgroundColor = rc;
    q("retText").style.color = "#ff4b4b";
    rmRenderSvg(q("svg"), cfg);
  }

  // 建立訪客成品看板與編輯器看板（各自獨立 DOM，不發生 ID 衝突）
  var rmPublicBoard = rmBuildBoardDom();
  $("rmPublicScaler").appendChild(rmPublicBoard);

  function rmEffectiveMap(code) {
    if (!code) return null;
    if (Object.prototype.hasOwnProperty.call(RM_STATE.maps, code)) return RM_STATE.maps[code]; // null 代表主管明確隱藏
    if (code === "170") return RM_DEFAULT_170; // 初次啟用直接提供 170 成品
    return null;
  }
  function rmFindAreaOfRoute(code) {
    var keys = Object.keys(R);
    for (var i = 0; i < keys.length; i++) {
      if (R[keys[i]].indexOf(code) >= 0) return keys[i];
    }
    return "";
  }
  function rmFitPublic() {
    var wrap = $("rmPublicWrap"), stage = $("rmPublicStage"), scaler = $("rmPublicScaler");
    if (!wrap || wrap.hidden) return;
    var avail = wrap.clientWidth;
    if (!avail) return;
    var s = Math.min(1, avail / 1120);
    var w = Math.round(1120 * s), h = Math.round(760 * s);
    scaler.style.width = "1120px";
    scaler.style.height = "760px";
    scaler.style.transform = "scale(" + s + ")";
    stage.style.width = w + "px";
    stage.style.height = h + "px";
    rmFitRouteNo(rmPublicBoard);
  }
  function rmRenderQuickBar() {
    var bar = $("routeQuickBar");
    if (!bar) return;
    bar.style.display = "none"; bar.textContent = ""; return;
    bar.textContent = "";
    var codes = [];
    Object.keys(RM_STATE.maps).forEach(function (k) { if (RM_STATE.maps[k] && codes.indexOf(k) < 0) codes.push(k); });
    if (rmEffectiveMap("170") && codes.indexOf("170") < 0) codes.unshift("170");
    if (!codes.length) return;
    bar.appendChild(el("span", "rm-quick-lbl", "已上架路線圖："));
    codes.forEach(function (code) {
      var b = el("button", "rm-chip" + (curRoute === code ? " on" : ""), code + "路");
      b.type = "button";
      b.addEventListener("click", function () { rmShowRoute(code, rmFindAreaOfRoute(code)); });
      bar.appendChild(b);
    });
  }
  function rmUpdateRouteView() {
    rmRenderQuickBar();
    var bossBar = $("rmBossBar"), pubWrap = $("rmPublicWrap"), clearBtn = $("rmClearMapBtn"), openBtn = $("rmOpenEditorBtn");
    if (!curRoute) {
      if (bossBar) bossBar.hidden = true;
      if (pubWrap) pubWrap.hidden = true;
      return;
    }
    var mapData = rmEffectiveMap(curRoute);
    var hasMap = !!mapData;
    if (pubWrap) {
      pubWrap.hidden = !hasMap;
      if (hasMap) {
        rmRenderBoard(rmPublicBoard, mapData);
        rmFitPublic();
        requestAnimationFrame(rmFitPublic);
      }
    }
    if (bossBar) {
      bossBar.hidden = !ST.token;
      if (ST.token) {
        $("rmBossStatus").textContent = hasMap
          ? "主管編輯模式：" + curRoute + "路路線圖已發布（訪客可直接看到下方成品）"
          : "主管編輯模式：" + curRoute + "路尚未建立路線圖";
        openBtn.textContent = hasMap ? "編輯此路線圖" : "建立此路線圖";
        clearBtn.hidden = !hasMap;
        clearBtn._arm = 0;
        clearBtn.textContent = "隱藏此路線圖";
      }
    }
    var blocks = ST.blocks["route:" + curRoute] || [];
    $("routeEmpty").hidden = hasMap || blocks.length > 0;
  }
  function rmSelectDropdown(code, areaVal) {
    if (areaVal && R[areaVal]) {
      area.value = areaVal;
      var l = R[areaVal];
      rt.innerHTML = '<option value="">請選擇路線</option>';
      l.forEach(function (n) {
        var o = document.createElement("option");
        o.value = n; o.textContent = n + "路";
        rt.appendChild(o);
      });
      rt.disabled = false;
      rt.value = code;
      rsb.disabled = !(area.value && rt.value);
    }
  }
  function rmShowRoute(code, areaVal) {
    if (!code) return;
    if (!areaVal) areaVal = rmFindAreaOfRoute(code);
    rmSelectDropdown(code, areaVal);
    curRoute = code;
    $("routeBlocks").setAttribute("data-page", "route:" + curRoute);
    var areaText = areaVal && area.selectedIndex >= 0 && area.value === areaVal ? area.options[area.selectedIndex].text + "・" : "";
    $("routeTitle").textContent = areaText + curRoute + "路";
    ab.hidden = true;
    rs.hidden = false;
    renderPage("route:" + curRoute);
    rmUpdateRouteView();
  }
  // 訪客一進「營運路線查詢」就先顯示成品（預設 170 路，若 170 已隱藏則顯示第一條有發布的路線圖）
  function rmAutoShowFeatured() {
    if (curRoute) { rmFitPublic(); return; }
    var target = rmEffectiveMap("170") ? "170" : "";
    if (!target) {
      var keys = Object.keys(RM_STATE.maps);
      for (var i = 0; i < keys.length; i++) {
        if (RM_STATE.maps[keys[i]]) { target = keys[i]; break; }
      }
    }
    if (target) rmShowRoute(target, rmFindAreaOfRoute(target));
    else { ab.hidden = false; rs.hidden = true; rmRenderQuickBar(); }
  }

  window.addEventListener("resize",rmFitPublic);
  // 載入後台已儲存的路線圖設定（公開可讀）
  function rmLoadMaps(onDone) {
    google.script.run.withSuccessHandler(function (res) {
      RM_STATE.loaded = true;
      RM_STATE.maps = (res && res.maps) ? res.maps : {};
      rmRenderQuickBar();
      if (curRoute) rmUpdateRouteView();
      else if (cur === "routes") rmAutoShowFeatured();
      if (onDone) onDone();
    }).withFailureHandler(function () {
      RM_STATE.loaded = true;
      rmRenderQuickBar();
      if (cur === "routes" && !curRoute) rmAutoShowFeatured();
      if (onDone) onDone();
    }).getRouteMaps();
  }
  rmLoadMaps();
  route();
})();
/* ===================== 官網擴充 ① 共用工具 ===================== */
(function(){
"use strict";
var XY=window.XY={};
function $(i){return document.getElementById(i)}
XY.$=$;
XY.esc=function(s){return String(s==null?"":s).replace(/[&"<>]/g,function(c){return{"&":"&amp;",'"':"&quot;","<":"&lt;",">":"&gt;"}[c]})};
XY.el=function(tag,cls,txt){var e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e};
XY.gs=function(name){var a=[].slice.call(arguments,1);return new Promise(function(res,rej){var r=google.script.run.withSuccessHandler(res).withFailureHandler(function(e){rej(new Error((e&&e.message)||"無法連線到伺服器"))});r[name].apply(r,a)})};
XY.gsr=async function(name){var a=[].slice.call(arguments,1);for(var i=0;;i++){var r=await XY.gs.apply(null,[name].concat(a));if(r&&r.error==="系統忙碌，請稍後再試"&&i<2){await new Promise(function(x){setTimeout(x,2500)});continue}return r}};
XY.bt=function(){return typeof window.__bt==="function"?window.__bt():""};
XY.et=function(){return typeof window.__et==="function"?window.__et():""};
XY.zu=function(){return typeof window.__zu==="function"?window.__zu():null};
var tt=null;
XY.toast=function(s){var t=$("toast");if(!t)return;t.textContent=s;t.hidden=false;clearTimeout(tt);tt=setTimeout(function(){t.hidden=true},/失敗|錯誤/.test(s)?7000:2500)};
XY.imgUrl=function(v,w){v=String(v||"");if(!v)return"";if(/^https:/.test(v))return v;return"https://lh3.googleusercontent.com/d/"+encodeURIComponent(v)+"=w"+(w||1600)};
XY.shrink=function(file,max,cb){
  var r=new FileReader();
  r.onload=function(){var im=new Image();
    im.onload=function(){var s=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=Math.round(im.width*s);c.height=Math.round(im.height*s);var g=c.getContext("2d");g.fillStyle="#000";g.fillRect(0,0,c.width,c.height);g.drawImage(im,0,0,c.width,c.height);cb(c.toDataURL("image/jpeg",0.85))};
    im.onerror=function(){cb(null)};im.src=r.result};
  r.onerror=function(){cb(null)};r.readAsDataURL(file);
};
/* 登入狀態改變時，通知各模組重畫（編輯按鈕顯示／隱藏） */
XY.authHooks=[];
window.__onAuth=function(){XY.authHooks.forEach(function(f){try{f()}catch(e){console.error(e)}})};
})();
/* ===================== 官網擴充 ② 網站風格、員工帳號、路線管理（主管專區） ===================== */
(function(){
"use strict";
var XY=window.XY,$=XY.$,esc=XY.esc;
/* ---------- 節日風格：底色維持黑＋黃，只換燈串顏色、飄落動畫、祝福語 ---------- */
var TH={
 none:{label:"一般",emoji:"🚌",lights:[]},
 xmas:{label:"聖誕節",emoji:"🎄",greet:"🎄 聖誕快樂 Merry Christmas 🎄",lights:["#ff3b3b","#27d676","#4aa3ff","#ffb020"],snow:true,hat:true},
 newyear:{label:"跨年・新年",emoji:"🎆",greet:"🎆 新年快樂 Happy New Year 🎆",lights:["#ffd23f","#ffffff","#4aa3ff","#ff6fb5"],fx:["✨","🎉","🎊"]},
 cny:{label:"春節",emoji:"🧧",greet:"🧧 新年快樂・恭喜發財 🧧",lights:["#ff2d2d","#ffd23f","#ff2d2d","#ffd23f"],fx:["🧧","✨","🏮"]},
 lantern:{label:"元宵節",emoji:"🏮",greet:"🏮 元宵節快樂 🏮",lights:["#ff8a1f","#ffd23f","#ff3b3b","#ffd23f"],fx:["🏮","✨"]},
 valentine:{label:"情人節",emoji:"💝",greet:"💝 情人節快樂 💝",lights:["#ff6fb5","#ff3b3b","#ffffff","#ff6fb5"],fx:["💗","💖","🌹"]},
 dragonboat:{label:"端午節",emoji:"🛶",greet:"🛶 端午節安康 🛶",lights:["#27d676","#ffd23f","#27d676","#ffffff"],fx:["🍃","🌿"]},
 midautumn:{label:"中秋節",emoji:"🌕",greet:"🌕 中秋節快樂 🌕",lights:["#ffd23f","#ffffff","#ff8a1f","#ffd23f"],fx:["🌕","✨","🥮"]},
 halloween:{label:"萬聖節",emoji:"🎃",greet:"🎃 萬聖節快樂 Happy Halloween 🎃",lights:["#ff8a1f","#a45bff","#ff8a1f","#27d676"],fx:["🎃","🦇","👻"]},
 national:{label:"國慶日",emoji:"🎇",greet:"🎇 國慶日快樂 🎇",lights:["#ff3b3b","#ffffff","#4aa3ff","#ff3b3b"],fx:["🎆","🎇","✨"]}
};
var ORDER=Object.keys(TH),cur="none",saved="none",pend=null;
var st=document.createElement("style");
st.textContent='html.xmas .lights::before{background-image:radial-gradient(circle at 12px 13px,var(--l1,#ff3b3b) 0 5px,transparent 6px),radial-gradient(circle at 60px 13px,var(--l2,#27d676) 0 5px,transparent 6px)}'
 +'html.xmas .lights::after{background-image:radial-gradient(circle at 36px 13px,var(--l3,#4aa3ff) 0 5px,transparent 6px),radial-gradient(circle at 84px 13px,var(--l4,#ffb020) 0 5px,transparent 6px)}';
document.head.appendChild(st);
var cv=$("snow"),g=cv&&cv.getContext&&cv.getContext("2d"),W=0,H=0,flakes=[],raf=0;
var reduce=!!(window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches);
var small=function(){return !!(window.matchMedia&&matchMedia("(max-width:820px)").matches)};
function size(){if(!g)return;var r=Math.min(window.devicePixelRatio||1,2);W=innerWidth;H=innerHeight;cv.width=W*r;cv.height=H*r;g.setTransform(r,0,0,r,0,0)}
function mk(top){var t=TH[cur],e=t.fx?t.fx[Math.floor(Math.random()*t.fx.length)]:null;
 return{x:Math.random()*W,y:top?-24:Math.random()*H,r:1.2+Math.random()*2.6,v:.35+Math.random()*.9,s:Math.random()*Math.PI*2,a:.55+Math.random()*.4,e:e,z:14+Math.random()*12}}
function loop(){
 raf=0;if(cur==="none"||!g)return;
 if(!document.hidden){
  g.clearRect(0,0,W,H);
  flakes.forEach(function(f){
   f.y+=f.v;f.s+=.012;f.x+=Math.sin(f.s)*.35;
   if(f.y>H+30)Object.assign(f,mk(true));
   g.globalAlpha=f.a;
   if(f.e){g.font=f.z+"px 'Segoe UI Emoji','Apple Color Emoji','Noto Color Emoji',sans-serif";g.fillText(f.e,f.x,f.y)}
   else{g.beginPath();g.arc(f.x,f.y,f.r,0,6.283);g.fillStyle="#fff";g.fill()}
  });
  g.globalAlpha=1;
 }
 raf=requestAnimationFrame(loop);
}
function fx(){
 if(!g)return;
 if(cur==="none"||reduce){if(raf){cancelAnimationFrame(raf);raf=0}g.clearRect(0,0,W,H);return}
 size();
 var n=TH[cur].snow?(small()?22:42):(small()?12:24);
 flakes=[];for(var i=0;i<n;i++)flakes.push(mk(false));
 if(!raf)raf=requestAnimationFrame(loop);
}
addEventListener("resize",function(){if(cur!=="none")size()});
function apply(id){
 if(!TH[id])id="none";cur=id;
 var t=TH[id],on=id!=="none",root=document.documentElement;
 root.classList.toggle("xmas",on); /* 沿用原本聖誕裝飾的樣式類別，代表「有節日裝飾」 */
 if(on)t.lights.forEach(function(c,i){root.style.setProperty("--l"+(i+1),c)});
 document.querySelectorAll(".xmas-greet").forEach(function(e){e.textContent=t.greet||""});
 document.querySelectorAll(".foot .xmas-only").forEach(function(e){e.textContent=on?" "+t.emoji:"";e.style.display=on?"inline":"none"});
 document.querySelectorAll("[data-logo]").forEach(function(i){i.src=t.hat?LOGO_HAT:LOGO});
 fx();
}
size();apply("none");
function loadTheme(){XY.gs("getTheme").then(function(r){saved=(r&&r.id)||"none";if(pend===null)apply(saved)}).catch(function(){})}
loadTheme();setInterval(function(){if(!document.hidden)loadTheme()},300000);
})();
/* ===================== 官網擴充 ③ 行事曆（節日自動計算；只有主管能新增事件） ===================== */
(function(){
"use strict";
var XY=window.XY,$=XY.$,esc=XY.esc,el=XY.el,root=$("calApp");
if(!root)return;
var DOW=["日","一","二","三","四","五","六"];
function pad(n){return n<10?"0"+n:""+n}
function ds(y,m,d){return y+"-"+pad(m)+"-"+pad(d)}
function dsOf(dt){return ds(dt.getFullYear(),dt.getMonth()+1,dt.getDate())}
function today(){return dsOf(new Date())}
function parse(s){var p=s.split("-");return new Date(+p[0],+p[1]-1,+p[2])}
/* ---- 節日：固定日期＋農曆（瀏覽器內建農曆功能，每年自動正確；春節那天有少數年份差一天，以下表格校正） ---- */
var FIXED=[[1,1,"元旦"],[2,14,"情人節"],[2,28,"和平紀念日"],[3,8,"婦女節"],[4,4,"兒童節"],[5,1,"勞動節"],[8,8,"父親節"],[9,28,"教師節"],[10,10,"國慶日"],[10,25,"臺灣光復節"],[10,31,"萬聖節"],[12,24,"平安夜"],[12,25,"聖誕節"],[12,31,"跨年夜"]];
var LUNAR={505:"端午節",707:"七夕",715:"中元節",815:"中秋節",909:"重陽節"};
var CNY_FIX={2027:"02-06"};
var FEST={};
function festivals(y){
  if(FEST[y])return FEST[y];
  var m={};function add(d,n){(m[d]=m[d]||[]).push(n)}
  FIXED.forEach(function(f){add(ds(y,f[0],f[1]),f[2])});
  add(ds(y,4,(y%4===2||y%4===3)?5:4),"清明節");
  add(ds(y,12,(y%4===2||y%4===3)?22:21),"冬至");
  var d1=new Date(y,4,1).getDay();add(ds(y,5,1+((7-d1)%7)+7),"母親節"); /* 5 月第二個星期日 */
  try{
    var f=new Intl.DateTimeFormat("en-u-ca-chinese",{month:"numeric",day:"numeric",timeZone:"Asia/Taipei"}),cny=null;
    for(var i=0;i<367;i++){
      var t=new Date(Date.UTC(y,0,1+i,4)); if(t.getUTCFullYear()!==y)break;
      var lm=0,ld=0,leap=false;
      f.formatToParts(t).forEach(function(p){if(p.type==="month"){leap=/bis|閏/.test(p.value);lm=parseInt(p.value,10)}if(p.type==="day")ld=parseInt(p.value,10)});
      var key=ds(y,t.getUTCMonth()+1,t.getUTCDate());
      if(!leap&&lm===1&&ld===1&&!cny)cny=key;
      if(!leap&&LUNAR[lm*100+ld])add(key,LUNAR[lm*100+ld]);
    }
    if(CNY_FIX[y])cny=y+"-"+CNY_FIX[y];
    if(cny){var c=parse(cny),sh=function(n){return dsOf(new Date(c.getFullYear(),c.getMonth(),c.getDate()+n))};
      add(sh(-1),"除夕");add(cny,"春節");add(sh(1),"春節初二");add(sh(2),"春節初三");add(sh(14),"元宵節")}
  }catch(e){}
  return FEST[y]=m;
}
function feOn(d){return festivals(+d.slice(0,4))[d]||[]}
/* ---- 狀態 ---- */
var now=new Date(),vy=now.getFullYear(),vm=now.getMonth(),sel=today(),EV=[];
root.innerHTML='<div class="cal"><div class="cal-main">'
 +'<div class="cal-nav"><button type="button" class="ebtn" id="calPrev" aria-label="上個月">‹</button><b id="calTitle"></b><button type="button" class="ebtn" id="calNext" aria-label="下個月">›</button><button type="button" class="ebtn" id="calToday">回到今天</button></div>'
 +'<div class="cal-grid" id="calGrid" role="grid" aria-label="月曆"></div>'
 +'<div class="cal-legend"><span><i class="lg-co"></i>公司事件</span><span><i class="lg-fe"></i>節日</span><span><i class="lg-td"></i>今天</span></div></div>'
 +'<aside class="cal-side"><div class="cal-lab">今天</div><div class="cal-big" id="calBig"></div><div class="cal-dow" id="calDow"></div>'
 +'<h3>今日事件</h3><div id="calTodayList"></div><div id="calSelBox" hidden><h3 id="calSelT"></h3><div id="calSelList"></div></div><h3>近期</h3><div id="calSoon"></div></aside></div>';
function itemsOn(d){
  var out=feOn(d).map(function(n){return{type:"fe",title:n}});
  EV.filter(function(e){return e.date===d}).sort(function(a,b){return (a.time||"99").localeCompare(b.time||"99")}).forEach(function(e){out.push({type:"co",id:e.id,title:e.title,time:e.time,note:e.note,date:e.date})});
  return out;
}
function listHtml(items,empty){
  if(!items.length)return'<p class="cal-empty">'+esc(empty)+'</p>';
  var boss=!!XY.et();
  return items.map(function(it){
    if(it.type==="fe")return'<div class="cal-it cal-it-fe"><b>'+esc(it.title)+'</b>'+(it.date?'<small>'+esc(it.date.slice(5).replace("-","/"))+'</small>':"")+'</div>';
    return'<div class="cal-it cal-it-co"><div>'+(it.time?'<b>'+esc(it.time)+'</b> ':"")+esc(it.title)+(it.date&&it.dateShow?' <small>'+esc(it.date.slice(5).replace("-","/"))+'</small>':"")+'</div>'+(it.note?'<small>'+esc(it.note)+'</small>':"")
      +(boss?'<div class="cal-act"><button type="button" class="ebtn" data-cev="'+esc(it.id)+'">編輯</button> <button type="button" class="ebtn" data-cdel="'+esc(it.id)+'">刪除</button></div>':"")+'</div>';
  }).join("");
}
function renderGrid(){
  $("calTitle").textContent=vy+" 年 "+(vm+1)+" 月";
  var startDow=new Date(vy,vm,1).getDay(),days=new Date(vy,vm+1,0).getDate(),rows=Math.ceil((startDow+days)/7),td=today(),h="";
  DOW.forEach(function(w){h+='<div class="cal-h" role="columnheader">'+w+'</div>'});
  for(var i=0;i<rows*7;i++){
    var dt=new Date(vy,vm,i-startDow+1),key=dsOf(dt),other=dt.getMonth()!==vm,fe=feOn(key),co=EV.some(function(e){return e.date===key});
    var cls="cal-d"+(other?" other":"")+(co?" has-co":"")+(fe.length?" has-fe":"")+(key===td?" today":"")+(key===sel?" sel":"");
    h+='<button type="button" class="'+cls+'" data-d="'+key+'" role="gridcell" aria-label="'+key+(fe.length?" "+esc(fe.join("、")):"")+(co?" 有公司事件":"")+'"><span>'+dt.getDate()+'</span>'+(fe.length?'<small>'+esc(fe[0])+'</small>':"")+'</button>';
  }
  $("calGrid").innerHTML=h;
}
function renderSide(){
  var t=new Date(),td=today();
  $("calBig").textContent=t.getDate();
  $("calDow").textContent=t.getFullYear()+" 年 "+(t.getMonth()+1)+" 月・星期"+DOW[t.getDay()];
  $("calTodayList").innerHTML=listHtml(itemsOn(td),"今天沒有事件");
  var showSel=sel!==td;$("calSelBox").hidden=!showSel;
  if(showSel){var sd=parse(sel);$("calSelT").textContent=(sd.getMonth()+1)+"/"+sd.getDate()+"（星期"+DOW[sd.getDay()]+"）的事件";$("calSelList").innerHTML=listHtml(itemsOn(sel),"這一天沒有事件")}
  var soon=[];
  for(var i=1;i<=60&&soon.length<6;i++){var d=dsOf(new Date(t.getFullYear(),t.getMonth(),t.getDate()+i));itemsOn(d).forEach(function(it){if(soon.length<6)soon.push(Object.assign({date:d,dateShow:true},it))})}
  $("calSoon").innerHTML=listHtml(soon,"近 60 天沒有節日或事件");
}
function render(){renderGrid();renderSide()}
function load(){return XY.gs("getEvents").then(function(r){EV=(r&&r.events)||[];render()}).catch(function(){render()})}
/* ---- 互動 ---- */
$("calPrev").onclick=function(){vm--;if(vm<0){vm=11;vy--}renderGrid()};
$("calNext").onclick=function(){vm++;if(vm>11){vm=0;vy++}renderGrid()};
$("calToday").onclick=function(){var n=new Date();vy=n.getFullYear();vm=n.getMonth();sel=today();render()};
$("calGrid").addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("[data-d]");if(!b)return;sel=b.getAttribute("data-d");var d=parse(sel);if(d.getMonth()!==vm||d.getFullYear()!==vy){vy=d.getFullYear();vm=d.getMonth()}render()});
XY.authHooks.push(render);
render();load();
setInterval(function(){if(!document.hidden)load()},300000);
})();
/* ===================== 官網擴充 ④ 車輛展示：圖卡製作（儲存後自動依序排在「車輛展示」頁） ===================== */
(function(){
"use strict";
var XY=window.XY,$=XY.$,esc=XY.esc,el=XY.el,root=$("vcApp");
if(!root)return;
var CARDS=[],ED=null; /* ED：編輯中的 {id, draft, zoom, dirty} */
function imgSrc(v){return XY.imgUrl(v,1600)}
function photo(label,src,fit,ph){
  return'<div class="vc-photo"><div class="vc-photo-in">'+(src?'<img src="'+esc(imgSrc(src))+'" alt="'+label+'" style="object-fit:'+(fit==="contain"?"contain":"cover")+'" referrerpolicy="no-referrer">':'<div class="vc-ph">'+ph+'</div>')+'<span class="vc-lab">'+label+'</span></div></div>';
}
function canvasHtml(c){
  c=c||{};var tags=[0,1,2].map(function(i){return(c.tags||[])[i]||""});
  var specs=(c.specs||[]).filter(function(s){return s.key||s.value}),mid=Math.ceil(specs.length/2);
  function col(list,off){return'<div class="vc-col">'+list.map(function(s,i){return'<div class="vc-row '+((i+off)%2?"odd":"even")+'"><span class="k">'+esc(s.key)+(s.key?"　":"")+'</span><span class="v">'+esc(s.value)+'</span></div>'}).join("")+'</div>'}
  var cfgs=(c.configs||[]).filter(function(s){return s.key||s.value});
  return'<svg class="vc-deco" viewBox="0 0 1280 720" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M0 95 H640 L682 55 H1280" stroke="#facc15" stroke-width="2" stroke-opacity="0.75"/><path d="M652 95 L682 65 H720" stroke="#eab308" stroke-width="1.5" stroke-opacity="0.5"/><polygon points="735,92 750,78 762,78 747,92" fill="#eab308" fill-opacity="0.55"/><polygon points="760,92 775,78 787,78 772,92" fill="#eab308" fill-opacity="0.4"/><polygon points="785,92 800,78 812,78 797,92" fill="#eab308" fill-opacity="0.25"/><path d="M22 695 H180" stroke="#facc15" stroke-width="2" stroke-opacity="0.35"/><path d="M1100 22 H1258 V120" stroke="#facc15" stroke-width="1.5" stroke-opacity="0.3"/></svg>'
   +'<div class="vc-head"><div class="vc-tl"><h2 class="vc-title">'+esc(c.title||"車輛名稱")+'</h2><div class="vc-bar"></div></div>'
   +'<div class="vc-tags">'+tags.map(function(t,i){return'<div class="vc-tag" style="min-width:'+[116,138,152][i]+'px"><i></i><span>'+esc(t)+'</span></div>'}).join("")+'</div></div>'
   +'<div class="vc-body"><div class="vc-frame"><div class="vc-frame-in">'
   +'<div class="vc-sec"><div class="vc-h"><span>車輛規格</span></div><div class="vc-specs">'+col(specs.slice(0,mid),0)+col(specs.slice(mid),mid)+'</div></div>'
   +'<div class="vc-sec"><div class="vc-h"><span>配置</span></div><div class="vc-cfg">'+cfgs.map(function(s,i){return'<div class="vc-crow '+(i%2?"odd":"even")+'"><span class="k">'+esc(s.key)+'</span><span class="v">'+esc(s.value)+'</span></div>'}).join("")+'</div></div>'
   +'<div class="vc-sec vc-secr"><div class="vc-h"><span>行駛路線</span></div><div class="vc-routes"><span>'+esc(c.routes||"")+'</span></div></div>'
   +'</div></div><div class="vc-pics">'+photo("遊戲圖",c.gameImg,c.gameFit,"尚未設定遊戲圖")+photo("實車圖",c.realImg,c.realFit,"尚未設定實車圖")+'</div></div>';
}
function cardNode(c){
  var w=el("div","vc-wrap");
  w.innerHTML='<div class="vc-stage"><div class="vc-scaler"><div class="vc-canvas">'+canvasHtml(c)+'</div></div></div>';
  return w;
}
function fitAll(){
  root.querySelectorAll(".vc-wrap").forEach(function(w){
    var avail=w.clientWidth;if(!avail)return;
    var s=Math.min(1,avail/1280),st=w.querySelector(".vc-stage"),sc=w.querySelector(".vc-scaler");
    sc.style.transform="scale("+s+")";st.style.height=Math.round(720*s)+"px";st.style.width=Math.round(1280*s)+"px";
  });
}
/* ---- 公開頁面 ---- */
function render(){
  root.textContent="";
  if(!CARDS.length)root.appendChild(el("div","empty","車輛資訊準備中，敬請期待。"));
  CARDS.forEach(function(it,i){
    var box=el("div","vc-item");box.appendChild(cardNode(it.card));
    root.appendChild(box);
  });
  fitAll();requestAnimationFrame(fitAll);
}
function apply(r){if(r&&r.cards){CARDS=r.cards;render()}}
function load(){XY.gs("getCards").then(function(r){if(!ED)apply(r)}).catch(function(){render()})}
if(window.ResizeObserver)new ResizeObserver(fitAll).observe(root);
addEventListener("resize",fitAll);
XY.authHooks.push(function(){if(!ED)render()});
render();load();setInterval(function(){if(!document.hidden)load()},300000);
})();
/* ===================== 官網擴充 ⑦ 人事列表：人員編制＋各站駕駛員／配車名冊（所有人可看，主管可編輯） ===================== */
(function(){
"use strict";
var XY=window.XY,$=XY.$,esc=XY.esc,el=XY.el,root=$("stApp");
if(!root)return;
var R=null,W=null,editing=false,dirty=false,curSt=0,drag=null;
function boss(){return!!XY.et()}
function copy(o){return JSON.parse(JSON.stringify(o))}
/* ---------- 一般訪客看到的畫面 ---------- */
function viewHtml(){
  var m=R.meta||{},h='<div class="rs-head"><div><h2 class="rs-title">'+esc(m.title)+'</h2><div class="rs-meta">'+esc([m.date,m.version].filter(Boolean).join("　"))+'</div></div>'+'</div>';
  h+='<div class="rs-grid">'+R.departments.map(function(d){
    return'<div class="rs-dept"><h3>'+esc(d.name)+'</h3>'+d.roles.map(function(r){
      return'<div class="rs-role"><span class="rs-rt">'+esc(r.title)+'</span><span class="rs-rp'+(r.person?"":" none")+'">'+(r.person?esc(r.person):"（懸缺）")+'</span>'+(r.duty?'<div class="rs-duty">'+esc(r.duty)+'</div>':"")+'</div>';
    }).join("")+'</div>';
  }).join("")+'</div>';
  h+='<h3 class="rs-sub">駕駛員與配車名冊</h3><div class="rs-tabs" id="rsTabs">'+R.stations.map(function(s,i){return'<button type="button" class="rs-tab'+(i===curSt?" on":"")+'" data-st="'+i+'">'+esc(s.name)+'</button>'}).join("")+'</div><div id="rsRoster"></div>';
  return h;
}
function drawRoster(){
  var s=R.stations[curSt];if(!s)return;var box=$("rsRoster");if(!box)return;
  var rows=s.drivers.filter(function(x){return x.driver||x.routes||x.vehicle||x.note});
  if(!rows.length){box.innerHTML='<p class="cap">這個站目前沒有駕駛員資料。</p>';return}
  var pg=xyPage("strost",rows,drawRoster);
  box.innerHTML='<div class="w"><table class="rs-tb"><tr><th>駕駛員</th><th>路線</th><th>車號</th><th>備註</th></tr>'+pg.rows.map(function(x){return'<tr><td>'+esc(x.driver)+'</td><td>'+esc(x.routes)+'</td><td class="rs-mono">'+esc(x.vehicle)+'</td><td>'+esc(x.note)+'</td></tr>'}).join("")+'</table></div>'+pg.html;
}
function show(){root.innerHTML=viewHtml();drawRoster()}
async function load(){
  try{var r=await XY.gsr("getRoster");if(r&&r.error)throw new Error(r.error);R=r.roster;if(curSt>=R.stations.length)curSt=0;show()}
  catch(e){root.innerHTML='<p class="cap">讀取失敗：'+esc(e.message)+'</p>'}
}
root.addEventListener("click",function(e){var t=e.target,i=t.getAttribute&&t.getAttribute("data-st");if(i==null)return;curSt=+i;xyPageReset("strost");root.querySelectorAll(".rs-tab").forEach(function(b,k){b.classList.toggle("on",k===curSt)});drawRoster()});
load();
})();
