/* Unión de cambios hechos en varios dispositivos (a tres bandas: último punto común, este y la nube). */
var BSMerge=(function(){
  function norm(s){return String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim()}
  function isObj(x){return !!x&&typeof x==='object'&&!Array.isArray(x)}
  function keyOf(name){return name==='exos'?function(x){return isObj(x)&&typeof x.n==='string'?norm(x.n):null}:function(x){return isObj(x)&&x.id!=null?String(x.id):null}}
  function keyed(name,arrs){var k=keyOf(name);return arrs.every(function(a){return !a||a.every(function(x){return k(x)!==null})})}
  function canon(x,name){
    if(Array.isArray(x)){var a=x.map(function(y){return canon(y)});
      if(name==='exDel')a.sort();
      else if(x.length&&keyed(name,[x])){var k=keyOf(name);a=x.slice().sort(function(p,q){return k(p)<k(q)?-1:k(p)>k(q)?1:0}).map(function(y){return canon(y)})}
      return '['+a.join()+']'}
    if(isObj(x))return '{'+Object.keys(x).filter(function(k){return x[k]!==undefined}).sort().map(function(k){return JSON.stringify(k)+':'+canon(x[k],k)}).join()+'}';
    return JSON.stringify(x===undefined?null:x);
  }
  function eq(a,b,name){return a===b||(a!==undefined&&b!==undefined&&canon(a,name)===canon(b,name))}
  function index(a,k){var m=new Map();(a||[]).forEach(function(x){m.set(k(x),x)});return m}
  function m3(b,l,r,has,name){
    if(eq(l,r,name))return l;
    if(b===undefined){if(l==='')return r;if(r==='')return l}   /* un hueco en blanco no pisa un dato */
    if(b!==undefined){if(eq(l,b,name))return r;if(eq(r,b,name))return l}
    if(name==='exDel'){var del=new Set((l||[]).concat(r||[]));(b||[]).forEach(function(x){if((l||[]).indexOf(x)<0||(r||[]).indexOf(x)<0)del.delete(x)});return Array.from(del)}
    if(isObj(l)&&isObj(r)){var o={};Object.keys(Object.assign({},l,r)).forEach(function(k){
        var v=pick(isObj(b)?b[k]:undefined,l[k],r[k],has,k);if(v!==undefined)o[k]=v});return o}
    if(Array.isArray(l)&&Array.isArray(r)&&keyed(name,[b,l,r])){
      var key=keyOf(name),B=index(b,key),L=index(l,key),R=index(r,key),out=[];
      L.forEach(function(x,id){var v=pick(B.get(id),x,R.get(id),has);if(v!==undefined)out.push(v)});
      R.forEach(function(x,id){if(!L.has(id)){var v=pick(B.get(id),undefined,x,has);if(v!==undefined)out.push(v)}});
      return out}
    /* cambiado en los dos sitios: manda este dispositivo, salvo la primera vez que se conecta */
    return has?l:r;
  }
  function pick(b,l,r,has,name){
    if(l===undefined)return b!==undefined&&eq(r,b,name)?undefined:r;   /* borrado aquí, sin cambios allí */
    if(r===undefined)return b!==undefined&&eq(l,b,name)?undefined:l;   /* borrado allí, sin cambios aquí */
    return m3(b,l,r,has,name);
  }
  /* El mismo cliente dado de alta por separado en dos dispositivos: se queda uno solo. */
  function sameClients(b,l,r,m){
    var ids=function(d){return new Set((d&&d.patients||[]).map(function(p){return p.id}))},B=ids(b),L=ids(l),R=ids(r);
    m.patients.slice().forEach(function(p){
      if(!L.has(p.id)||R.has(p.id)||B.has(p.id))return;
      var q=m.patients.filter(function(x){return R.has(x.id)&&!L.has(x.id)&&norm(x.name)===norm(p.name)})[0];
      if(!q)return;
      q.ficha=Object.assign({},p.ficha,q.ficha);if(!q.svc&&p.svc)q.svc=p.svc;if(!q.cm&&p.cm)q.cm=p.cm;
      var seen=new Set((q.seg||[]).map(function(s){return s.date+'|'+s.kg}));
      var extra=(p.seg||[]).filter(function(s){return !seen.has(s.date+'|'+s.kg)});if(extra.length)q.seg=(q.seg||[]).concat(extra);
      [m.trains,m.diets].forEach(function(a){(a||[]).forEach(function(t){if(t.pid===p.id)t.pid=q.id})});
      m.patients.splice(m.patients.indexOf(p),1);
    });
  }
  function merge(base,local,remote){
    if(!remote)return JSON.parse(JSON.stringify(local));
    var c=function(x){return x?JSON.parse(JSON.stringify(x)):x},l=c(local),r=c(remote),b=c(base)||undefined;
    var out=m3(b,l,r,!!b);out=c(out);
    sameClients(b,l,r,out);
    var del=new Set(out.exDel||[]);out.exos=(out.exos||[]).filter(function(x){return !del.has(norm(x.n))});
    return out;
  }
  /* copia src dentro de dst sin cambiar los objetos que la pantalla ya está usando */
  function assign(dst,src,name){
    if(Array.isArray(dst)){
      var k=keyOf(name),items=src;
      if(keyed(name,[dst,src])){var m=index(dst,k);items=src.map(function(x){var old=m.get(k(x));return old?assign(old,x):x})}
      else if(eq(dst,src,name))return dst;
      dst.length=0;for(var i=0;i<items.length;i++)dst.push(items[i]);return dst}
    Object.keys(dst).forEach(function(key){if(!(key in src))delete dst[key]});
    Object.keys(src).forEach(function(key){var a=dst[key],z=src[key];
      if((isObj(a)&&isObj(z))||(Array.isArray(a)&&Array.isArray(z)))assign(a,z,key);else dst[key]=z});
    return dst;
  }
  return {merge:merge,assign:assign,eq:eq};
})();
