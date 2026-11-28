// ===== RTL ⇄ LTR Orientation + Translate : core =====
async function loadAllPages(){ try{ await figma.loadAllPagesAsync(); }catch(e){ for(var i=0;i<figma.root.children.length;i++){ try{ await figma.root.children[i].loadAsync(); }catch(_){} } } }
function insideInstanceD(n, root){ var x=n.parent; while(x && x.id!==root.id){ if(x.type==="INSTANCE") return true; x=x.parent; } return false; }
function defsOfD(owner){ try{ return owner.componentPropertyDefinitions; }catch(e){ return null; } }
function hasDirection(owner){ if(!owner || owner.type!=="COMPONENT_SET") return false; var d=defsOfD(owner); if(!d) return false; for(var k in d){ if(d[k].type==="VARIANT" && /^direction$/i.test(k)) return true; } return false; }
function ownerOf(comp){ if(!comp) return null; return (comp.parent && comp.parent.type==="COMPONENT_SET") ? comp.parent : comp; }
function targetsFromSelectionD(sel){ var out={}; function add(n){ var o=ownerOf(n); if(o) out[o.id]=o; }
  for(var i=0;i<sel.length;i++){ var n=sel[i]; if(n.type==="COMPONENT_SET"||n.type==="COMPONENT") add(n); else if("findAllWithCriteria" in n){ var f=n.findAllWithCriteria({types:["COMPONENT_SET","COMPONENT"]}); for(var j=0;j<f.length;j++) add(f[j]); } }
  return Object.keys(out).map(function(k){return out[k];}); }
function isHugeiconSet(o){ return o && o.type==="COMPONENT_SET" && o.children[0] && /^Style=.+, Type=.+/.test(o.children[0].name); }
function hasArabic(s){ return /[؀-ۿ]/.test(s); }
function isIconFont(t){ try{ return t.getStyledTextSegments(["fontName"]).some(function(s){ return /Awesome|Riyal/i.test(s.fontName.family); }); }catch(e){ return false; } }

var HSD=null;
async function loadHugeiconsD(){ if(HSD) return HSD; await loadAllPages(); HSD={}; var sets=figma.root.findAllWithCriteria({types:["COMPONENT_SET"]}); for(var i=0;i<sets.length;i++){ var s=sets[i]; if(isHugeiconSet(s)){ var n=s.name.trim(); if(!HSD[n]) HSD[n]=s; } }
  LOCALCOMP={}; var cs=figma.root.findAllWithCriteria({types:["COMPONENT"]}); for(var j=0;j<cs.length;j++){ var c=cs[j]; if(c.parent && c.parent.type==="COMPONENT_SET") continue; var nm=c.name.trim(); if(!LOCALCOMP[nm]) LOCALCOMP[nm]=c; }
  return HSD; }
var LOCALCOMP={};
// ---- directional icons (Hugeicons sets AND standalone icon components such as Icon/arrow-left) ----
var FLIP_PAIRS={"left":"right","right":"left","backward":"forward","forward":"backward","next":"previous","previous":"next","Left":"Right","Right":"Left","Back":"Forward","Forward":"Back"};
function flipName(nm){ return nm.replace(/(^|[-\/ _])(left|right|backward|forward|next|previous|Left|Right)(?=$|[-\/ _\d])/, function(a,p,w){ return p+FLIP_PAIRS[w]; }); }
function iconCounterpart(m){ if(!m) return null; var o=m.parent;
  if(o && o.type==="COMPONENT_SET"){ if(!isHugeiconSet(o)) return null; var fn=flipName(o.name.trim()); if(fn===o.name.trim()) return null; var ws=HSD[fn]; if(!ws) return null; for(var j=0;j<ws.children.length;j++){ if(ws.children[j].name===m.name) return ws.children[j]; } return null; }
  if(!isIconComponent(m)) return null; var f2=flipName(m.name.trim()); if(f2===m.name.trim()) return null; return LOCALCOMP[f2]||null; }
function isIconComponent(m){ if(!m || m.type!=="COMPONENT") return false; if(m.parent && m.parent.type==="COMPONENT_SET") return isHugeiconSet(m.parent);
  if(/^(icon|icons|ic)\s*\//i.test(m.name)) return true; var p=m.parent; while(p && p.type!=="PAGE"){ if(/icon/i.test(p.name)) return true; p=p.parent; } if(p && /icon/i.test(p.name)) return true;
  return m.width<=32 && m.height<=32; }
async function flipIcon(ic, cp, stats){
  var vv=ic.findAll(function(x){return x.type==="VECTOR";}); var paint=null; try{ paint=vv.length?JSON.stringify((vv.filter(function(x){return x.name==="Icon";})[0]||vv[0]).fills):null; }catch(e){}
  var ref=null; try{ ref=(ic.componentPropertyReferences||{}).mainComponent; }catch(e){}
  var done=false;
  if(ref){ var a=ic.parent; while(a && a.type!=="INSTANCE") a=a.parent; if(a){ try{ var pr=a.componentProperties; if(pr && pr[ref]){ var u={}; u[ref]=cp.id; a.setProperties(u); done=true; } }catch(e){} } }
  if(!done){ try{ ic.swapComponent(cp); done=true; }catch(e){ stats.warn.push(ic.name+": icon flip failed"); return false; } }
  if(paint){ try{ var n2=await figma.getNodeByIdAsync(ic.id); if(n2){ n2.findAll(function(x){return x.type==="VECTOR";}).forEach(function(x){ try{ x.fills=JSON.parse(paint); }catch(e){} }); } }catch(e){} }
  stats.arrows++; return true; }
// a nested icon is "chosen by this component" (and must be flipped here) when it differs from the default inside its parent instance's main
async function iconIsOverride(ic, root){ var a=ic.parent; while(a && a.id!==root.id && a.type!=="INSTANCE") a=a.parent; if(!a || a.id===root.id) return true;
  var pref="I"+a.id+";"; if(ic.id.indexOf(pref)!==0) return true; var seg=ic.id.slice(pref.length).split(";")[0];
  var am=null; try{ am=await a.getMainComponentAsync(); }catch(e){} if(!am) return true;
  var def=null; try{ def=await figma.getNodeByIdAsync(seg); }catch(e){} if(!def || def.type!=="INSTANCE") return true;
  var dm=null, im=null; try{ dm=await def.getMainComponentAsync(); im=await ic.getMainComponentAsync(); }catch(e){} if(!dm||!im) return true;
  return dm.id!==im.id; }
var MIRROR_ALIGN={"MIN":"MAX","MAX":"MIN"};
async function loadFontsOf(t){ try{ var s=t.getStyledTextSegments(["fontName"]); for(var i=0;i<s.length;i++) await figma.loadFontAsync(s[i].fontName); return true; }catch(e){ return await useFallbackFont(t); } }
// a font that isn't installed (e.g. IBM Plex Sans Arabic, Bahij) blocks every text edit — swap that LTR text to an installed font
var FONT_SWAPPED=0, FALLBACK_FAMILY=undefined, FALLBACK_STYLES={};
async function pickFallback(){ if(FALLBACK_FAMILY!==undefined) return FALLBACK_FAMILY; FALLBACK_FAMILY=null; var fonts=[]; try{ fonts=await figma.listAvailableFontsAsync(); }catch(e){}
  var fam={}; fonts.forEach(function(f){ (fam[f.fontName.family]=fam[f.fontName.family]||[]).push(f.fontName.style); });
  var pref=["Cairo","IBM Plex Sans","Inter","Roboto","Arial"]; for(var i=0;i<pref.length;i++){ if(fam[pref[i]]){ FALLBACK_FAMILY=pref[i]; FALLBACK_STYLES=fam[pref[i]]; break; } } return FALLBACK_FAMILY; }
function nearStyle(style){ var w=String(style||"Regular").toLowerCase(); var order=[["black","heavy"],["extrabold","extra bold"],["bold"],["semibold","semi bold","demibold"],["medium"],["regular","normal","book","roman"],["light"],["extralight","extra light"],["thin"]];
  var idx=5; for(var i=0;i<order.length;i++){ if(order[i].some(function(k){ return w.replace(/\s+/g,"").indexOf(k.replace(/\s+/g,""))>=0; })){ idx=i; break; } }
  for(var d=0; d<order.length; d++){ for(var sgn=-1; sgn<=1; sgn+=2){ var j=idx+sgn*d; if(j<0||j>=order.length) continue; for(var s2=0;s2<FALLBACK_STYLES.length;s2++){ var st=FALLBACK_STYLES[s2].toLowerCase().replace(/\s+/g,""); if(order[j].some(function(k){ return st===k.replace(/\s+/g,""); })) return FALLBACK_STYLES[s2]; } } }
  return FALLBACK_STYLES.indexOf("Regular")>=0?"Regular":FALLBACK_STYLES[0]; }
async function useFallbackFont(t){ var fam=await pickFallback(); if(!fam) return false; var segs=[]; try{ segs=t.getStyledTextSegments(["fontName"]); }catch(e){ return false; }
  try{ for(var i=0;i<segs.length;i++){ var fn={family:fam, style:nearStyle(segs[i].fontName.style)}; await figma.loadFontAsync(fn); t.setRangeFontName(segs[i].start, segs[i].end, fn); } FONT_SWAPPED++; return true; }catch(e){ return false; } }

// local components (not remote, not Hugeicons) used directly inside a node
async function nestedOwners(root){ var res={}; var insts=root.findAll(function(n){ return n.type==="INSTANCE"; }).filter(function(n){ return !insideInstanceD(n, root); });
  for(var i=0;i<insts.length;i++){ var m=null; try{ m=await insts[i].getMainComponentAsync(); }catch(e){} if(!m) continue; var o=ownerOf(m); if(!o || m.remote || isHugeiconSet(o) || isIconComponent(m)) continue; res[o.id]=o; }
  return Object.keys(res).map(function(k){return res[k];}); }

// ---- keep instance overrides when switching an inner instance to its LTR twin ----
var TWIN={};
function pairTwins(a,b){ TWIN[a.id]=b.id; try{ b.setPluginData("rtlTwin", a.id); }catch(e){} if("children" in a && "children" in b){ for(var i=0;i<a.children.length && i<b.children.length;i++) pairTwins(a.children[i], b.children[i]); } }
function copyRefs(a,b){ try{ var r=a.componentPropertyReferences; if(r && Object.keys(r).length){ var cur=b.componentPropertyReferences||{}; if(!Object.keys(cur).length) b.componentPropertyReferences=JSON.parse(JSON.stringify(r)); } }catch(e){}
  if(a.type==="INSTANCE") return; if("children" in a && "children" in b){ for(var i=0;i<a.children.length && i<b.children.length;i++) copyRefs(a.children[i], b.children[i]); } }
var TWIN_SCANNED={};
function ensureTwins(set){ if(!set || TWIN_SCANNED[set.id]) return; TWIN_SCANNED[set.id]=1; if(set.type!=="COMPONENT_SET") return;
  set.children.forEach(function(v){ if(!/Direction=LTR/.test(v.name)) return; [v].concat(v.findAll(function(){return true;})).forEach(function(n){ try{ var o=n.getPluginData("rtlTwin"); if(o && !TWIN[o]) TWIN[o]=n.id; }catch(e){} }); }); }
var OV_FIELDS=["visible","characters","fills","strokes","opacity"];
async function captureOverrides(inst){ var rec=[]; var ovs=[]; try{ ovs=inst.overrides||[]; }catch(e){}
  var self={w:inst.width, h:inst.height, sized:false, fills:null, strokes:null, sh:null, sv:null}; try{ self.sh=inst.layoutSizingHorizontal; self.sv=inst.layoutSizingVertical; }catch(e){}
  rec.paths=namePaths(inst); rec.selfAlways=self;
  for(var i=0;i<ovs.length;i++){ var ov=ovs[i]; if(ov.id===inst.id){ if(ov.overriddenFields.indexOf("width")>=0||ov.overriddenFields.indexOf("height")>=0) self.sized=true;
      if(ov.overriddenFields.indexOf("fills")>=0) self.fills=JSON.parse(JSON.stringify(inst.fills)); if(ov.overriddenFields.indexOf("strokes")>=0) self.strokes=JSON.parse(JSON.stringify(inst.strokes)); rec.self=self; continue; } var n=null; try{ n=await figma.getNodeByIdAsync(ov.id); }catch(e){} if(!n) continue; var vals={};
    ov.overriddenFields.forEach(function(f){ if(OV_FIELDS.indexOf(f)<0) return; try{ vals[f]=(f==="fills"||f==="strokes")?JSON.parse(JSON.stringify(n[f])):n[f]; }catch(e){} });
    if(Object.keys(vals).length) rec.push({id:ov.id, vals:vals}); }
  return rec; }
async function restoreOverrides(inst, rec){ var prefix="I"+inst.id+";"; var n2=0;
  if(rec.self){ try{ if(rec.self.sized) inst.resize(rec.self.w, rec.self.h); }catch(e){}
    try{ if(rec.self.sh==="HUG") inst.layoutSizingHorizontal="HUG"; if(rec.self.sv==="HUG") inst.layoutSizingVertical="HUG"; }catch(e){} try{ if(rec.self.fills) inst.fills=rec.self.fills; if(rec.self.strokes) inst.strokes=rec.self.strokes; }catch(e){} }
  for(var i=0;i<rec.length;i++){ var r=rec[i]; if(r.id.indexOf(prefix)!==0) continue; var segs=r.id.slice(prefix.length).split(";"); var tw=TWIN[segs[0]]; if(!tw) continue; segs[0]=tw;
    var node=null; try{ node=await figma.getNodeByIdAsync(prefix+segs.join(";")); }catch(e){} if(!node) continue;
    for(var f in r.vals){ try{ if(f==="characters"){ if(!(await loadFontsOf(node))) continue; } node[f]=r.vals[f]; n2++; }catch(e){} } }
  return n2; }
function namePaths(root){ var set={}; (function walk(n,p){ if(!("children" in n)) return; for(var i=0;i<n.children.length;i++){ var c=n.children[i]; var q=p+"/"+c.name; set[q]=1; walk(c,q); } })(root,""); return set; }
function hideNewLayers(inst, oldPaths){ if(!oldPaths) return 0; var hidden=0; (function walk(n,p){ if(!("children" in n)) return; for(var i=0;i<n.children.length;i++){ var c=n.children[i]; var q=p+"/"+c.name; if(!oldPaths[q]){ if(c.visible){ try{ c.visible=false; hidden++; }catch(e){} } continue; } walk(c,q); } })(inst,""); return hidden; }
function madeByPlugin(set){ if(!set || set.type!=="COMPONENT_SET") return false; for(var i=0;i<set.children.length;i++){ var v=set.children[i]; if(/direction\s*=\s*ltr/i.test(v.name)){ try{ if(v.getPluginData("rtlTwin")) return true; }catch(e){} } } return false; }
function swapToClosestLTR(inst, m, owner){ if(!owner) return false; var cur={}; m.name.split(/,\s*/).forEach(function(p){ var kv=p.split("="); cur[kv[0].trim()]=(kv[1]||"").trim(); });
  var best=null, bestScore=-1; owner.children.forEach(function(v){ if(!/Direction=LTR/.test(v.name)) return; var sc=0; v.name.split(/,\s*/).forEach(function(p){ var kv=p.split("="); if(kv[0].trim()!=="Direction" && cur[kv[0].trim()]===(kv[1]||"").trim()) sc++; }); if(sc>bestScore){ bestScore=sc; best=v; } });
  if(!best) return false; try{ inst.swapComponent(best); return true; }catch(e){ return false; } }
async function mirrorNode(root, opts, stats){
  var insts=root.findAll(function(n){ return n.type==="INSTANCE"; }).filter(function(n){ return !insideInstanceD(n, root); });
  for(var i=0;i<insts.length;i++){ var inst=insts[i]; var m=null; try{ m=await inst.getMainComponentAsync(); }catch(e){} if(!m) continue;
    var owner=(m.parent && m.parent.type==="COMPONENT_SET") ? m.parent : null;
    var props=null; try{ props=inst.componentProperties; }catch(e){}
    var dirKey=null; if(props){ for(var k in props){ if(props[k].type==="VARIANT" && /^direction$/i.test(k)) dirKey=k; } }
    if(dirKey){ ensureTwins(owner); var rec=await captureOverrides(inst); var switched=false;
      var exact=false; try{ var u={}; u[dirKey]="LTR"; inst.setProperties(u); switched=true; exact=true; }catch(e){ if(swapToClosestLTR(inst, m, owner)){ switched=true; stats.warn.push("“"+(owner?owner.name:"")+"” has no LTR for “"+m.name.replace(/,?\s*Direction=RTL/,"")+"” — used the closest one, please check"); } else stats.warn.push(inst.name+": no LTR variant matches — add it in “"+(owner?owner.name:"")+"”"); }
      if(switched){ stats.nestedDir++; if(rec.length||rec.self) await restoreOverrides(inst, rec); if(exact && madeByPlugin(owner)){ hideNewLayers(inst, rec.paths); if(!rec.self && rec.selfAlways && rec.selfAlways.sv==="HUG"){ try{ inst.layoutSizingVertical="HUG"; }catch(e){} } } } continue; }
    if(/status\s*bar|home\s*indicator|keyboard|notch|dynamic island/i.test((owner||m).name)){ continue; }
    var cpTop=opts.keepIcons?null:iconCounterpart(m); if(cpTop){ await flipIcon(inst, cpTop, stats); continue; }
    if(isIconComponent(m)) continue;
    if(m.remote) stats.warn.push("“"+inst.name+"” comes from another library — it can’t get a Direction here");
    else if(!(owner && isHugeiconSet(owner))) stats.warn.push("“"+(owner?owner.name:m.name)+"” inside has no Direction (turn on Deep mode)");
  }
  // icons inside inner instances: flip when the inner component has no Direction, or when this component picked the icon (an override/swap)
  var deepIcons=root.findAll(function(n){ return n.type==="INSTANCE" && insideInstanceD(n, root); });
  for(var di=0; di<deepIcons.length; di++){ var ic=deepIcons[di]; if(ic.removed) continue; var im=null; try{ im=await ic.getMainComponentAsync(); }catch(e){} var cp3=iconCounterpart(im); if(!cp3) continue;
    var anc=ic.parent, hasDirAnc=false; while(anc && anc.id!==root.id){ if(anc.type==="INSTANCE"){ try{ var ap=anc.componentProperties; for(var ak in ap){ if(ap[ak].type==="VARIANT" && /^direction$/i.test(ak)) hasDirAnc=true; } }catch(e){} } anc=anc.parent; }
    if(hasDirAnc && !(await iconIsOverride(ic, root))) continue;
    if(opts.keepIcons) continue; try{ await flipIcon(ic, cp3, stats); }catch(e){} }
  var faCount=root.findAll(function(n){ return n.type==="TEXT" && isIconFont(n); }).length; if(faCount) stats.warn.push(faCount+" Font Awesome icon(s) still here — they can’t be mirrored. Run “Icons → Hugeicons” on the inner components first");
  var nodes=[root].concat(root.findAll(function(n){ return !insideInstanceD(n, root) && n.type!=="INSTANCE"; }));
  for(var a=0;a<nodes.length;a++){ var n=nodes[a]; if(!("children" in n)) continue;
    if(n.type==="GROUP"){ var gx=n.x, gw=n.width; for(var g=0; g<n.children.length; g++){ var c=n.children[g]; try{ c.x=gx+gx+gw-c.x-c.width; }catch(e){} } continue; }
    if(!("layoutMode" in n)) continue;
    if(n.layoutMode==="HORIZONTAL"){
      var flow=n.children.filter(function(c){ return c.layoutPositioning!=="ABSOLUTE"; });
      if(flow.length>1){ for(var r=0; r<flow.length; r++){ n.insertChild(0, flow[r]); } stats.reversed++; }
      if(MIRROR_ALIGN[n.primaryAxisAlignItems]) n.primaryAxisAlignItems=MIRROR_ALIGN[n.primaryAxisAlignItems];
      var pl=n.paddingLeft; n.paddingLeft=n.paddingRight; n.paddingRight=pl;
    } else if(n.layoutMode==="VERTICAL"){
      if(MIRROR_ALIGN[n.counterAxisAlignItems]) n.counterAxisAlignItems=MIRROR_ALIGN[n.counterAxisAlignItems];
      var pl2=n.paddingLeft; n.paddingLeft=n.paddingRight; n.paddingRight=pl2;
    }
    var free=(n.layoutMode==="NONE") ? n.children : n.children.filter(function(c){ return c.layoutPositioning==="ABSOLUTE"; });
    for(var f=0; f<free.length; f++){ var ch=free[f]; if(/status\s*bar|home\s*indicator|notch|dynamic island/i.test(ch.name)) continue; try{ ch.x=n.width-ch.x-ch.width; var con=ch.constraints; var h=con.horizontal; if(h==="MIN") h="MAX"; else if(h==="MAX") h="MIN"; ch.constraints={horizontal:h, vertical:con.vertical}; }catch(e){} }
  }
  var texts=root.findAll(function(n){ return n.type==="TEXT" && !insideInstanceD(n, root); });
  for(var t=0; t<texts.length; t++){ var tx=texts[t]; if(isIconFont(tx)) continue;
    var al=tx.textAlignHorizontal, want2=null;
    if(opts.forceLeft){ if(al==="RIGHT") want2="LEFT"; } else { if(al==="RIGHT") want2="LEFT"; else if(al==="LEFT") want2="RIGHT"; }
    if(!want2) continue; if(!(await loadFontsOf(tx))){ stats.fontSkipped++; continue; }
    try{ tx.textAlignHorizontal=want2; stats.texts++; }catch(e){ stats.fontSkipped++; } }
}

// LTR variants that already exist: an arrow that points the same way as in the matching RTL variant gets flipped
async function fixExistingLTRIcons(owner){ if(owner.type!=="COMPONENT_SET") return 0; var st={arrows:0, warn:[]};
  var vs=owner.children; for(var i=0;i<vs.length;i++){ var v=vs[i]; if(!/Direction=LTR/.test(v.name)) continue; var rv=null; for(var j=0;j<vs.length;j++){ if(vs[j].name===v.name.replace("Direction=LTR","Direction=RTL")) rv=vs[j]; } if(!rv) continue;
    async function icons(root){ var out={}; var all=root.findAll(function(n){ return n.type==="INSTANCE" && !insideInstanceD(n, root); });
      for(var k=0;k<all.length;k++){ var m=null; try{ m=await all[k].getMainComponentAsync(); }catch(e){} if(!m || !iconCounterpart(m)) continue; var p=[], x=all[k]; while(x && x.id!==root.id){ p.unshift(x.name); x=x.parent; } var key=p.join("/"); (out[key]=out[key]||[]).push({n:all[k], m:m}); } return out; }
    var a=await icons(rv), b=await icons(v);
    for(var key in b){ if(!a[key]) continue; for(var q=0;q<b[key].length && q<a[key].length;q++){ if(b[key][q].m.id===a[key][q].m.id){ var cp=iconCounterpart(b[key][q].m); if(cp) await flipIcon(b[key][q].n, cp, st); } } } }
  return st.arrows; }
// where a new variant set can live: the nearest frame / section / page (never a group, instance or another component)
function safeParent(n){ var p=n.parent; while(p && (p.type==="GROUP" || p.type==="INSTANCE" || p.type==="COMPONENT" || p.type==="COMPONENT_SET" || p.type==="BOOLEAN_OPERATION")) p=p.parent; return p||null; }
// a component that can't get a Direction: deleted, from another library, or not editable here
function directionBlocker(o){ if(!o) return "not found"; if(o.remote) return "from another library"; if(o.removed || !o.parent) return "its main component was deleted"; var p=o; while(p && p.type!=="PAGE") p=p.parent; if(!p) return "its main component was deleted"; return null; }
async function addDirection(owner, opts, log, done){
  done=done||{}; if(done[owner.id]) return {variants:0}; done[owner.id]=true;
  var stats={variants:0, reversed:0, texts:0, nestedDir:0, arrows:0, fontSkipped:0, warn:[]};
  if(owner.remote){ log("• "+owner.name+": from another library — skipped"); return stats; }
  if(/status\s*bar|home\s*indicator|keyboard|notch|dynamic island/i.test(owner.name)){ return stats; }
  if(owner.type==="COMPONENT_SET" && defsOfD(owner)===null){ log("• "+owner.name+": variant naming errors — fix first, skipped"); return stats; }
  // Deep: children first
  if(opts.deep){ var vs=owner.type==="COMPONENT_SET"?owner.children.slice():[owner]; var kids={};
    for(var a=0;a<vs.length;a++){ var no=await nestedOwners(vs[a]); for(var b=0;b<no.length;b++) if(no[b].id!==owner.id) kids[no[b].id]=no[b]; }
    for(var kk in kids){ await addDirection(kids[kk], opts, log, done); } }
  if(hasDirection(owner)){ var fx=opts.keepIcons?0:await fixExistingLTRIcons(owner); log("• "+owner.name+": already has Direction ✓"+(fx?(" · arrows fixed in LTR: "+fx):"")); return stats; }
  var set=owner;
  if(owner.type==="COMPONENT"){
    var name=owner.name, parent=safeParent(owner), px=owner.x, py=owner.y;
    if(!parent){ throw new Error("“"+name+"” isn’t on any page (its main component was deleted)"); }
    if(parent!==owner.parent){ var ab=owner.absoluteTransform; parent.appendChild(owner); px=owner.x; py=owner.y; }
    var clone=owner.clone(); pairTwins(owner, clone); owner.name="Direction=RTL"; clone.name="Direction=LTR";
    try{ await mirrorNode(clone, opts, stats); stats.variants=1;
      set=figma.combineAsVariants([owner, clone], parent); }
    catch(e){ try{ clone.remove(); }catch(_){} owner.name=name; throw e; }
    copyRefs(owner, clone); set.name=name; set.x=px; set.y=py;
    owner.x=0; owner.y=0; clone.x=0; clone.y=owner.height+40; set.resizeWithoutConstraints(Math.max(owner.width,clone.width), owner.height+40+clone.height);
  } else {
    var originals=set.children.slice(); var top=Infinity, bottom=-Infinity;
    for(var i=0;i<originals.length;i++){ top=Math.min(top,originals[i].y); bottom=Math.max(bottom,originals[i].y+originals[i].height); }
    var shift=(bottom-top)+60;
    for(var j=0;j<originals.length;j++) originals[j].name=originals[j].name+", Direction=RTL";
    for(var k=0;k<originals.length;k++){ var o=originals[k]; var c=o.clone(); pairTwins(o, c); set.appendChild(c); copyRefs(o, c); c.name=o.name.replace("Direction=RTL","Direction=LTR"); c.x=o.x; c.y=o.y+shift; await mirrorNode(c, opts, stats); stats.variants++; }
    var lt=set.children.filter(function(v){ return /Direction=LTR/.test(v.name); }).sort(function(a,b){ return a.y-b.y; });
    for(var z=1; z<lt.length; z++){ for(var z2=0; z2<z; z2++){ var A=lt[z2], B=lt[z]; var hx=(B.x < A.x+A.width) && (A.x < B.x+B.width); if(hx && B.y < A.y+A.height+40 && B.y>=A.y) B.y=A.y+A.height+40; } }
    var maxX=0,maxY=0; for(var m=0;m<set.children.length;m++){ var ch=set.children[m]; maxX=Math.max(maxX,ch.x+ch.width); maxY=Math.max(maxY,ch.y+ch.height); }
    set.resizeWithoutConstraints(maxX+Math.max(0,originals[0].x), maxY+Math.max(0,top));
  }
  log("• "+set.name+": +"+stats.variants+" LTR · rows "+stats.reversed+" · texts aligned "+stats.texts+" · inner → LTR "+stats.nestedDir+" · arrows "+stats.arrows+(stats.fontSkipped?(" · ⚠ "+stats.fontSkipped+" text(s) skipped (font)"):""));
  var uw={}; for(var w=0; w<stats.warn.length; w++) uw[stats.warn[w]]=1; Object.keys(uw).slice(0,6).forEach(function(x){ log("   ⚠ "+x); });
  return stats;
}

// ===== Translation =====
function normAr(s){ return String(s||"").replace(/\s+/g," ").trim(); }
async function getGlossary(){ var g={}; for(var k in BUILTIN_GLOSSARY) g[k]=BUILTIN_GLOSSARY[k]; try{ var saved=await figma.clientStorage.getAsync("orientation-glossary"); if(saved) for(var s in saved) g[s]=saved[s]; }catch(e){} return g; }
async function saveGlossary(map){ try{ var saved=(await figma.clientStorage.getAsync("orientation-glossary"))||{}; for(var k in map){ if(map[k]) saved[k]=map[k]; } await figma.clientStorage.setAsync("orientation-glossary", saved); }catch(e){} }
function ltrVariants(owner){ if(owner.type!=="COMPONENT_SET") return []; return owner.children.filter(function(v){ return /direction\s*=\s*ltr/i.test(v.name); }); }
async function collectOwnersDeep(targets){ var res={}; async function visit(o){ if(res[o.id]) return; res[o.id]=o; var vs=ltrVariants(o); for(var i=0;i<vs.length;i++){ var no=await nestedOwners(vs[i]); for(var j=0;j<no.length;j++) await visit(no[j]); } } for(var i=0;i<targets.length;i++) await visit(targets[i]); return Object.keys(res).map(function(k){return res[k];}); }
async function collectArabic(targets, deep){ var owners=deep? await collectOwnersDeep(targets) : targets; var items={}; var g=await getGlossary();
  for(var i=0;i<owners.length;i++){ var vs=ltrVariants(owners[i]); for(var j=0;j<vs.length;j++){ var ts=vs[j].findAll(function(n){ return n.type==="TEXT"; });
    for(var k=0;k<ts.length;k++){ var t=ts[k]; if(isIconFont(t)) continue; var a=normAr(t.characters); if(!a || !hasArabic(a)) continue; if(!items[a]) items[a]={ar:a, en:translateAr(a,g), where:{}}; items[a].where[owners[i].name]=1; } } }
  return {owners:owners, items:Object.keys(items).map(function(k){ var it=items[k]; return {ar:it.ar, en:it.en, where:Object.keys(it.where).join(", ")}; })};
}
async function applyTranslation(owners, map, log){
  var done=0, propsAdded=0, skipped=0, overrides=0; var g=await getGlossary(); for(var mk in map) g[mk]=map[mk];
  function tr(a){ return map[a] || translateAr(a, g); }
  var list=owners.filter(function(o){ return !o.remote; }).slice().reverse(); // inner components first
  for(var i=0;i<list.length;i++){ var owner=list[i]; var vs=ltrVariants(owner); if(!vs.length) continue; var enKey={};
    for(var j=0;j<vs.length;j++){ var ts=vs[j].findAll(function(n){ return n.type==="TEXT" && !insideInstanceD(n, vs[j]); });
      for(var k=0;k<ts.length;k++){ var t=ts[k]; if(isIconFont(t)) continue; var a=normAr(t.characters); if(!hasArabic(a)) continue; var en=tr(a); if(!en) continue;
        if(!(await loadFontsOf(t))){ skipped++; continue; }
        try{
          var defs=defsOfD(owner)||{}; var refs=t.componentPropertyReferences||{};
          if(refs.characters && defs[refs.characters] && defs[refs.characters].type==="TEXT"){
            var base=refs.characters.split("#")[0];
            if(!enKey[refs.characters]){ var ex=null; for(var dk in defs){ if(defs[dk].type==="TEXT" && dk.split("#")[0]===base+" EN") ex=dk; } enKey[refs.characters]= ex || owner.addComponentProperty(base+" EN","TEXT",en); if(!ex) propsAdded++; }
            var nr={}; for(var rk in refs) nr[rk]=refs[rk]; nr.characters=enKey[refs.characters]; t.componentPropertyReferences=nr; done++;
          } else { t.characters=en; done++; }
        }catch(e){ skipped++; } } } }
  // phase 2 — after every component has its “… EN” properties: Arabic overrides on inner instances
  for(var i2=0;i2<list.length;i2++){ var vs2=ltrVariants(list[i2]); for(var j=0;j<vs2.length;j++){ var vs=vs2;
      // Arabic overrides on inner instances (e.g. a Subtitle whose title was changed inside this card)
      var insts=vs[j].findAll(function(n){ return n.type==="INSTANCE"; });
      for(var q=0;q<insts.length;q++){ var inst=insts[q]; var props=null; try{ props=inst.componentProperties; }catch(e){} if(!props) continue; var upd={};
        for(var pk in props){ if(props[pk].type!=="TEXT") continue; var val=normAr(props[pk].value); if(!hasArabic(val)) continue; var b=pk.split("#")[0];
          for(var pk2 in props){ if(props[pk2].type==="TEXT" && pk2.split("#")[0]===b+" EN"){ var e2=tr(val); if(e2) upd[pk2]=e2; } } }
        if(Object.keys(upd).length){ try{ inst.setProperties(upd); overrides+=Object.keys(upd).length; }catch(e){} } }
      var inner=vs[j].findAll(function(n){ return n.type==="TEXT" && insideInstanceD(n, vs[j]) && !(n.componentPropertyReferences && n.componentPropertyReferences.characters); });
      for(var r=0;r<inner.length;r++){ var it=inner[r]; if(isIconFont(it)) continue; var a2=normAr(it.characters); if(!hasArabic(a2)) continue; var e3=tr(a2); if(!e3) continue; if(!(await loadFontsOf(it))) { skipped++; continue; } try{ it.characters=e3; overrides++; }catch(e){} }
    } }
  await saveGlossary(map);
  log("✓ Translated "+done+" text(s) · inner overrides "+overrides+" · new “… EN” properties "+propsAdded+(skipped?(" · ⚠ "+skipped+" skipped (font not installed)"):""));
  return done+overrides;
}
// ===== Built-in glossary (Arabic → English): common UI terms =====
// Add your product's own terms in the plugin's translation table — they are saved locally and reused.
var BUILTIN_GLOSSARY = {
"تسجيل الدخول":"Log in","تسجيل الخروج":"Log out","إنشاء حساب":"Create account","نسيت كلمة المرور؟":"Forgot password?","كلمة المرور":"Password",
"البريد الإلكتروني":"Email","رقم الجوال":"Mobile number","الاسم":"Name","الاسم الكامل":"Full name","رمز التحقق":"Verification code",
"الرئيسية":"Home","الإعدادات":"Settings","الملف الشخصي":"Profile","الإشعارات":"Notifications","المساعدة":"Help","مساعدة":"Help","القائمة":"Menu","قائمة":"List",
"بحث":"Search","ابحث":"Search","تصفية":"Filter","ترتيب":"Sort","عرض الكل":"View all","عرض التفاصيل":"View details","التفاصيل":"Details","المزيد":"More","اعرف اكثر":"Learn more","اعرف أكثر":"Learn more",
"حفظ":"Save","إلغاء":"Cancel","تأكيد":"Confirm","التأكيد":"Confirm","التاكيد":"Confirm","متابعة":"Continue","المتابعة":"Continue","التالي":"Next","السابق":"Previous","رجوع":"Back","إغلاق":"Close","تم":"Done",
"إرسال":"Send","تعديل":"Edit","تغيير":"Change","حذف":"Delete","إضافة":"Add","إضافة ملفات":"Add files","تحميل":"Download","رفع":"Upload","مشاركة":"Share","نسخ":"Copy","تحديث":"Refresh",
"نعم":"Yes","لا":"No","موافق":"OK","جديد":"New","الكل":"All","اختر":"Select","اختياري":"Optional","مطلوب":"Required",
"الحالة":"Status","التاريخ":"Date","الوقت":"Time","المبلغ":"Amount","الإجمالي":"Total","النوع":"Type","الوصف":"Description","الملاحظات":"Notes","الموقع":"Location","المدينة":"City","العنوان":"Address",
"نشط":"Active","مكتمل":"Completed","قيد المراجعة":"Under review","قيد التنفيذ":"In progress","مرفوض":"Rejected","مقبول":"Approved","تم الموافقة":"Approved","ملغي":"Cancelled","منتهي":"Expired",
"طلباتي":"My requests","الطلبات":"Requests","نوع الطلب":"Request type","رقم الطلب":"Request No.","تقديم طلب":"Submit request","الدفع":"Payment","دفع":"Pay","الفاتورة":"Invoice",
"لا توجد بيانات":"No data","لا توجد نتائج":"No results","حدث خطأ":"Something went wrong","حاول مرة أخرى":"Try again","جاري التحميل":"Loading","تم بنجاح":"Done successfully",
"اليوم":"Today","أمس":"Yesterday","يوم":"Day","أسبوع":"Week","شهر":"Month","سنة":"Year","المساحة":"Area"
};
// patterns for texts that contain numbers / dates
var GLOSSARY_PATTERNS = [
 [/^([\d,.،]+)\s*م²$/, "$1 m²"], [/^([\d,.،]+)\s*م$/, "$1 m"],
 [/^([\d]+)\s*(أيام|يوم)$/, "$1 days"], [/^([\d]+)\s*(شهور|أشهر)$/, "$1 months"], [/^([\d]+)\s*(دقائق|دقيقة)$/, "$1 min"],
 [/^([\d:]+)\s*ص$/, "$1 AM"], [/^([\d:]+)\s*م$/, "$1 PM"], [/^([\d/]+)\s*م$/, "$1"],
 [/^٪([\d]+)$/, "$1%"], [/^طلب #?\s*([\d]+)$/, "Request #$1"], [/^رقم #?\s*([\d]+)$/, "No. $1"]
];
function translateAr(s, g){ if(g[s]) return g[s]; for(var i=0;i<GLOSSARY_PATTERNS.length;i++){ var p=GLOSSARY_PATTERNS[i]; if(p[0].test(s)) return s.replace(p[0], p[1]); }
  var parts=s.split(/\s*[،,\-–]\s*/); if(parts.length>1 && parts.every(function(x){ return g[x]; })) return parts.map(function(x){ return g[x]; }).join(", ");
  return ""; }
// labels that end with “*” or “:”
var _translateArBase=translateAr;
translateAr=function(s, g){ var r=_translateArBase(s, g); if(r) return r; var m=/^(.*?)\s*([*:：]+)$/.exec(s); if(m && m[1]){ var r2=_translateArBase(m[1], g); if(r2) return r2+(m[2].indexOf("*")>=0?" *":":"); } return ""; };

// ===== Screens → English (duplicate, mirror, switch components to LTR, translate) =====
function screensFromSelection(sel){ var out=[];
  for(var i=0;i<sel.length;i++){ var n=sel[i];
    if(n.type==="SECTION") out.push({kind:"section", node:n});
    else if(n.type==="FRAME" || n.type==="GROUP") out.push({kind:"frame", node:n}); }
  return out; }
function isScreenFrame(n){ return n.type==="FRAME" && n.width>=300 && n.height>=400; }
// local components (with or without Direction) used anywhere in a node — not icons, not other libraries
async function screenOwners(root, remote, keepBroken){ var res={}; var insts=root.findAll(function(n){ return n.type==="INSTANCE"; }).filter(function(n){ return !insideInstanceD(n, root); });
  for(var i=0;i<insts.length;i++){ var m=null; try{ m=await insts[i].getMainComponentAsync(); }catch(e){} if(!m) continue; var o=ownerOf(m);
    if(m.remote){ if(remote) remote[(o||m).name]=(remote[(o||m).name]||0)+1; continue; }
    if(!keepBroken && directionBlocker(o)) continue;
    if(!o || isHugeiconSet(o) || isIconComponent(m) || isSystemPart(o)) continue; res[o.id]=o; }
  return Object.keys(res).map(function(k){ return res[k]; }); }
// every Arabic string inside a node: texts (any depth) + text-property values of instances
function arabicIn(root){ var out={};
  root.findAll(function(n){ return n.type==="TEXT"; }).forEach(function(t){ if(isIconFont(t)) return; var a=normAr(t.characters); if(a && hasArabic(a)) out[a]=1; });
  root.findAll(function(n){ return n.type==="INSTANCE"; }).forEach(function(inst){ var p=null; try{ p=inst.componentProperties; }catch(e){} if(!p) return; for(var k in p){ if(p[k].type==="TEXT"){ var v=normAr(p[k].value); if(v && hasArabic(v)) out[v]=1; } } });
  return Object.keys(out); }
// translate everything inside a copied screen
async function translateNode(root, tr, stat){
  // 1) instance text properties (outer instances first): fill “X EN” when the LTR component has it, otherwise X itself
  var insts=root.findAll(function(n){ return n.type==="INSTANCE"; });
  for(var i=0;i<insts.length;i++){ var inst=insts[i]; var p=null; try{ p=inst.componentProperties; }catch(e){} if(!p) continue; var upd={};
    for(var k in p){ if(p[k].type!=="TEXT") continue; var v=normAr(p[k].value); if(!hasArabic(v)) continue; var en=tr(v); if(!en) continue; var base=k.split("#")[0], enK=null;
      for(var k2 in p){ if(p[k2].type==="TEXT" && k2.split("#")[0]===base+" EN") enK=k2; }
      upd[enK||k]=en; }
    if(Object.keys(upd).length){ try{ inst.setProperties(upd); stat.props+=Object.keys(upd).length; }catch(e){} } }
  // 2) any text still in Arabic (frames, labels, unbound texts inside instances)
  var texts=root.findAll(function(n){ return n.type==="TEXT"; });
  for(var t=0;t<texts.length;t++){ var tx=texts[t]; if(isIconFont(tx)) continue; var a=normAr(tx.characters); if(!hasArabic(a)) continue; var e2=tr(a); if(!e2){ stat.left[a]=1; continue; }
    if(!(await loadFontsOf(tx))){ stat.font++; continue; } try{ tx.characters=e2; stat.texts++; }catch(e){ stat.left[a]=1; } }
}
// where the English copy goes: next to the original, never on top of it
function placeSection(n){ var copy=n.clone(); n.parent.appendChild(copy); copy.x=n.x+n.width+400; copy.y=n.y; copy.name=n.name+" — EN";
  return {box:copy, screens:copy.findAll(function(x){ return isScreenFrame(x) && x.parent && x.parent.type==="SECTION"; })}; }
function placeFrames(frames){ var parent=frames[0].parent; var host=(parent.type==="SECTION")?parent.parent:parent;
  var minX=Infinity,minY=Infinity,maxR=-Infinity,maxB=-Infinity; frames.forEach(function(f){ minX=Math.min(minX,f.x); minY=Math.min(minY,f.y); maxR=Math.max(maxR,f.x+f.width); maxB=Math.max(maxB,f.y+f.height); });
  var sec=figma.createSection(); host.appendChild(sec); sec.name=(parent.type==="SECTION"?parent.name:frames[0].name)+" — EN";
  if(parent.type==="SECTION"){ sec.x=parent.x+parent.width+400; sec.y=parent.y; } else { sec.x=maxR+400; sec.y=minY; }
  var out=[]; frames.forEach(function(f){ var c=f.clone(); sec.appendChild(c); c.x=f.x-minX+100; c.y=f.y-minY+100; c.name=f.name+" — EN"; out.push(c); });
  sec.resizeWithoutConstraints(maxR-minX+200, maxB-minY+200); return {box:sec, screens:out.filter(function(c){ return c.type==="FRAME"; })}; }

// screens linked to another library (e.g. a shared file that uses the original library): use the local component with the same name when there is one
var LOCAL_BY_NAME=null;
function localByName(){ if(LOCAL_BY_NAME) return LOCAL_BY_NAME; LOCAL_BY_NAME={};
  figma.root.findAllWithCriteria({types:["COMPONENT_SET"]}).forEach(function(s){ if(s.remote || isHugeiconSet(s) || /\(TEST\)/.test(s.name)) return; var n=s.name.trim(); if(!LOCAL_BY_NAME[n]) LOCAL_BY_NAME[n]=s; });
  figma.root.findAllWithCriteria({types:["COMPONENT"]}).forEach(function(c){ if(c.remote || (c.parent && c.parent.type==="COMPONENT_SET") || isIconComponent(c)) return; var n=c.name.trim(); if(!LOCAL_BY_NAME[n]) LOCAL_BY_NAME[n]=c; });
  return LOCAL_BY_NAME; }
function propsOfName(n){ var o={}; String(n).split(/,\s*/).forEach(function(p){ var kv=p.split("="); if(kv.length===2 && !/^direction$/i.test(kv[0].trim())) o[kv[0].trim()]=kv[1].trim(); }); return o; }
async function localizeRemote(root, stat){ var map=localByName();
  var insts=root.findAll(function(n){ return n.type==="INSTANCE"; }).filter(function(n){ return !insideInstanceD(n, root); });
  for(var i=0;i<insts.length;i++){ var inst=insts[i]; var m=null; try{ m=await inst.getMainComponentAsync(); }catch(e){} if(!m || !m.remote) continue;
    var o=ownerOf(m); var nm=(o||m).name.trim(); var loc=map[nm]; if(!loc){ stat.noLocal[nm]=(stat.noLocal[nm]||0)+1; continue; }
    var target=null;
    if(loc.type==="COMPONENT_SET"){ var want=propsOfName(m.name); var best=null, bestScore=-1;
      loc.children.forEach(function(v){ var p=propsOfName(v.name); var ok=true, sc=0; for(var k in want){ if(p[k]===want[k]) sc++; else if(k in p) ok=false; } if(/direction\s*=\s*rtl/i.test(v.name)) sc+=0.5; if(ok && sc>bestScore){ bestScore=sc; best=v; } });
      target=best; }
    else target=loc;
    if(!target){ stat.noLocal[nm+" ("+m.name+")"]=1; continue; }
    var keep=await innerIconMap(inst); var swaps=await swapPropsOf(inst);
    try{ inst.swapComponent(target); stat.localized++; }catch(e){ stat.noLocal[nm]=1; continue; }
    await restoreSwapProps(inst, swaps); await restoreInnerIcons(inst, keep); } }
// instance-swap properties (e.g. Button “Left Icon” = arrow-left) — keep the same icon, by name, after switching library
async function swapPropsOf(inst){ var out={}; var p=null; try{ p=inst.componentProperties; }catch(e){} if(!p) return out;
  for(var k in p){ var base=k.split("#")[0].trim().toLowerCase();
    // old library: the icon is a Font Awesome name in a TEXT property (e.g. Left Icon = "arrow-right")
    if(p[k].type==="TEXT" && /icon/i.test(base) && /^[a-z0-9-]+$/i.test(String(p[k].value||"").trim())){ out[base]={set:null, name:String(p[k].value).trim()}; continue; }
    if(p[k].type!=="INSTANCE_SWAP") continue; var c=null; try{ c=await figma.getNodeByIdAsync(p[k].value); }catch(e){} if(!c) continue;
    out[base]={set:(c.parent && c.parent.type==="COMPONENT_SET")?c.parent.name.trim():null, name:c.name.trim()}; }
  return out; }
function findLocalIcon(rec){ var f=localIcon(rec); if(f) return f; var nm=rec.set||rec.name; var base=nm.replace(/^.*\//,"");
  var c=LOCALCOMP[nm]||LOCALCOMP["Icon/"+base]||LOCALCOMP[base]; if(c) return c;
  var hs=HSD && (HSD[base]||HSD[base.replace(/^fa-/,"")]); if(hs){ var pick=null; hs.children.forEach(function(v){ if(!pick && /Style=Stroke/.test(v.name) && /Rounded/.test(v.name)) pick=v; }); return pick||hs.children[0]; }
  return null; }
async function restoreSwapProps(inst, swaps){ var p=null; try{ p=inst.componentProperties; }catch(e){} if(!p) return; var upd={};
  for(var k in p){ if(p[k].type!=="INSTANCE_SWAP") continue; var rec=swaps[k.split("#")[0].trim().toLowerCase()]; if(!rec) continue;
    var cur=null; try{ cur=await figma.getNodeByIdAsync(p[k].value); }catch(e){} if(cur && cur.name.replace(/^.*\//,"")===rec.name.replace(/^.*\//,"")) continue;
    var loc=findLocalIcon(rec); if(loc) upd[k]=loc.id; }
  if(Object.keys(upd).length){ try{ inst.setProperties(upd); }catch(e){} } }
// icons chosen inside a library instance (e.g. the arrow in a Button) — remember them by layer path and put the same-named local icon back after the swap
async function innerIconMap(inst){ var out={byName:{}, byIndex:{}}; var all=inst.findAll(function(n){ return n.type==="INSTANCE"; });
  for(var i=0;i<all.length;i++){ var m=null; try{ m=await all[i].getMainComponentAsync(); }catch(e){} if(!m) continue; var rec={set:(m.parent && m.parent.type==="COMPONENT_SET")?m.parent.name.trim():null, name:m.name.trim()};
    out.byName[namePath(all[i], inst)]=rec; out.byIndex[indexPath(all[i], inst)]=rec; }
  return out; }
function namePath(n, root){ var p=[], x=n; while(x && x.id!==root.id){ p.unshift(x.name); x=x.parent; } return p.join("/"); }
function indexPath(n, root){ var p=[], x=n; while(x && x.id!==root.id && x.parent){ p.unshift(x.parent.children.indexOf(x)); x=x.parent; } return p.join("."); }
function localIcon(rec){ if(rec.set){ var s=HSD && HSD[rec.set]; if(!s){ var lb=localByName()[rec.set]; if(lb && lb.type==="COMPONENT_SET"){ var best=null, want=propsOfName(rec.name); lb.children.forEach(function(v){ if(best) return; if(v.name===rec.name) best=v; }); if(!best){ lb.children.forEach(function(v){ if(best) return; var p=propsOfName(v.name), ok=true; for(var k in want){ if(p[k]!==want[k]) ok=false; } if(ok) best=v; }); } if(best) return best; } } if(s){ for(var i=0;i<s.children.length;i++){ if(s.children[i].name===rec.name) return s.children[i]; } } var ls=localByName()[rec.set]; if(ls && ls.type==="COMPONENT_SET"){ for(var j=0;j<ls.children.length;j++){ if(ls.children[j].name===rec.name) return ls.children[j]; } } return null; }
  return LOCALCOMP[rec.name] || null; }
async function restoreInnerIcons(inst, keep){ for(var pass=0; pass<3; pass++){ if(!(await restoreInnerPass(inst, keep))) break; } }
async function restoreInnerPass(inst, keep){ var changed=0; var all=inst.findAll(function(n){ return n.type==="INSTANCE"; });
  for(var i=0;i<all.length;i++){ var ic=all[i]; if(ic.removed) continue; var rec=keep.byName[namePath(ic, inst)] || keep.byIndex[indexPath(ic, inst)]; if(!rec) continue;
    var m=null; try{ m=await ic.getMainComponentAsync(); }catch(e){} if(!m) continue; var cur=(m.parent && m.parent.type==="COMPONENT_SET")?m.parent.name.trim():null;
    if(cur===rec.set && m.name.trim()===rec.name) continue; var loc=localIcon(rec); if(!loc) continue;
    var ref=null; try{ ref=(ic.componentPropertyReferences||{}).mainComponent; }catch(e){} var done=false;
    if(ref){ var a=ic.parent; while(a && a.type!=="INSTANCE") a=a.parent; if(a){ try{ var pr=a.componentProperties; if(pr && pr[ref]){ var u={}; u[ref]=loc.id; a.setProperties(u); done=true; } }catch(e){} } }
    if(!done){ try{ ic.swapComponent(loc); done=true; }catch(e){} } if(done) changed++; }
  return changed; }
// system parts that must not be mirrored or get a Direction
function isSystemPart(o){ return /status\s*bar|home\s*indicator|keyboard|notch|dynamic island/i.test((o && o.name)||""); }

// ===== UI glue =====
figma.showUI(__html__, {width: 560, height: 800, themeColors: true});
function log(t){ figma.ui.postMessage({type:"log", text:t}); }
function selInfo(){ var sel=figma.currentPage.selection; var t=targetsFromSelectionD(sel); var sc=screensFromSelection(sel);
  figma.ui.postMessage({type:"sel", count:t.length, names:t.slice(0,12).map(function(x){ return x.name+(hasDirection(x)?" ✓":""); }), screens:sc.map(function(s){ return s.node.name; })}); }
figma.on("selectionchange", selInfo); selInfo();
var LAST_OWNERS=[]; var LAST_SCREENS=[]; var CREATED_BOXES=[];
var MT_WAIT=null;
function machineTranslate(list){ return new Promise(function(res){ if(!list.length) return res({}); MT_WAIT=res; figma.ui.postMessage({type:"mt", items:list}); setTimeout(function(){ if(MT_WAIT===res){ MT_WAIT=null; res({}); } }, 120000); }); }
async function translateOwners(targets, msg){
  var r0=await collectArabic(targets, msg.deep); LAST_OWNERS=r0.owners; var map={}; var miss=[];
  r0.items.forEach(function(it){ if(it.en) map[it.ar]=it.en; else miss.push(it.ar); });
  log("Glossary: "+Object.keys(map).length+" text(s) found"+(miss.length?(" · "+miss.length+" not in glossary"):""));
  if(miss.length && msg.mt){ log("Google Translate: translating "+miss.length+" text(s)…"); var got=await machineTranslate(miss); var c=0; for(var k in got){ if(got[k]){ map[k]=got[k]; c++; } } log(c?("Google Translate: "+c+" translated ✓"):"⚠ Google Translate didn’t answer (no internet / blocked) — fill the table by hand"); }
  FONT_SWAPPED=0; await applyTranslation(r0.owners, map, log);
  if(FONT_SWAPPED) log("ℹ "+FONT_SWAPPED+" text(s) used a font that isn’t installed — switched to “"+FALLBACK_FAMILY+"” so they could be translated");
  var left=(await collectArabic(targets, msg.deep)).items; if(left.length){ figma.ui.postMessage({type:"table", items:left}); log("⚠ "+left.length+" Arabic text(s) still left — type the English in the table, then Apply."); }
  else log("✓ No Arabic left in the LTR variants."); }
async function checkScreens(){ var items=screensFromSelection(figma.currentPage.selection); if(!items.length){ log("Select a screen (frame) or a section of screens."); return; }
  var remote={}; var owners={}; for(var i=0;i<items.length;i++){ var os=await screenOwners(items[i].node, remote, true); os.forEach(function(o){ owners[o.id]=o; }); }
  var list=Object.keys(owners).map(function(k){ return owners[k]; }); var loc=localByName();
  log("Components in the screen(s): "+(list.length+Object.keys(remote).length));
  list.forEach(function(o){ var why=directionBlocker(o);
    if(why) log("  ⚠ "+o.name+" — "+why+" → will be handled as a normal frame (mirrored + translated in the copy)");
    else if(hasDirection(o)) log("  ✓ "+o.name+" — has RTL/LTR → switches to LTR, keeps its data");
    else log("  → "+o.name+" — no RTL/LTR yet → will be added to the main component"); });
  Object.keys(remote).forEach(function(n){ if(isSystemPart({name:n})) return; log("  "+(loc[n]?"↺ "+n+" — from another library: will use this file’s “"+n+"”":"⚠ "+n+" — from another library, no copy here → handled as a normal frame")); });
  var ar={}; items.forEach(function(it){ arabicIn(it.node).forEach(function(a){ ar[a]=1; }); }); var gl=await getGlossary(); var miss=Object.keys(ar).filter(function(a){ return !translateAr(a,gl); });
  log("Arabic texts: "+Object.keys(ar).length+" · in glossary: "+(Object.keys(ar).length-miss.length)+" · Google Translate: "+miss.length); }
async function convertScreens(msg){ var items=screensFromSelection(figma.currentPage.selection); if(!items.length){ log("Select a screen (frame) or a section of screens."); return; }
  log("Loading pages & icons…"); await loadHugeiconsD();
  // 1) copy the screens next to the originals (the Arabic screens are never touched)
  var frames=items.filter(function(x){ return x.kind==="frame"; }).map(function(x){ return x.node; }); var placed=[];
  if(frames.length) placed.push(placeFrames(frames));
  items.filter(function(x){ return x.kind==="section"; }).forEach(function(x){ placed.push(placeSection(x.node)); });
  var screens=[]; placed.forEach(function(p){ screens=screens.concat(p.screens); CREATED_BOXES.push(p.box); });
  log("1 · English copy created ("+screens.length+" screen(s))");
  // 2) components from another library → the local component with the same name
  var ls={localized:0, noLocal:{}}; for(var s0=0;s0<screens.length;s0++) await localizeRemote(screens[s0], ls);
  if(ls.localized) log("   "+ls.localized+" component(s) from another library switched to this file’s components");
  Object.keys(ls.noLocal).forEach(function(n){ log("   ⚠ “"+n+"” is from another library and has no copy in this file — stays RTL"); });
  // 3) components: use their RTL/LTR; add it where missing; anything that can't get one is treated as a normal frame
  var cannot={}; var list=[]; var done={};
  for(var round=0; round<3; round++){
    var owners={}; for(var i=0;i<screens.length;i++){ var os=await screenOwners(screens[i], null, true); os.forEach(function(o){ owners[o.id]=o; }); }
    var fresh=Object.keys(owners).map(function(k){ return owners[k]; }).filter(function(o){ return !done[o.id] && !cannot[o.id]; });
    if(round===0) log("2 · Components: "+fresh.length+" used · "+fresh.filter(function(o){ return !hasDirection(o); }).length+" without RTL/LTR");
    for(var j=0;j<fresh.length;j++){ var o=fresh[j]; var why=directionBlocker(o);
      if(!why){ try{ await addDirection(o, {forceLeft:msg.forceLeft, deep:true, keepIcons:msg.keepIcons}, log, done); if(!hasDirection(o) && o.removed!==true){ var o2=o.parent && o.parent.type==="COMPONENT_SET" ? o.parent : o; if(!hasDirection(o2)) why="couldn’t add RTL/LTR (check its variant names)"; } }
        catch(e){ why=String(e && e.message || e).replace(/^Error:\s*/,""); } }
      if(why){ cannot[o.id]=why; log("   ⚠ “"+o.name+"” — "+why+" → handled as a normal frame in the English copy"); }
      list.push(o); done[o.id]=true; }
    // instances of those components: detach in the English copy only, so they can be mirrored and translated like any frame
    var detached=0;
    for(var s1=0;s1<screens.length;s1++){ var insts=screens[s1].findAll(function(n){ return n.type==="INSTANCE"; }).filter(function(n){ return !insideInstanceD(n, screens[s1]); });
      for(var q=0;q<insts.length;q++){ var inst=insts[q]; if(inst.removed) continue; var m=null; try{ m=await inst.getMainComponentAsync(); }catch(e){} var ow=m?ownerOf(m):null;
        if(isSystemPart(ow||inst) || (m && isIconComponent(m))) continue;
        var key=ow?ow.id:null; var blocked=!m || (key && cannot[key]) || (m && m.remote) || (m && directionBlocker(ow));
        if(!blocked) continue; if(!msg.detach){ continue; }
        try{ inst.detachInstance(); detached++; }catch(e){} } }
    if(detached) log("   "+detached+" instance(s) handled as normal frames (English copy only — the main components weren’t touched)");
    if(!detached) break; }
  // 4) mirror the copies (instances with RTL/LTR switch to LTR and keep their data)
  log("3 · Mirroring");
  for(var s=0;s<screens.length;s++){ var st={variants:0,reversed:0,texts:0,nestedDir:0,arrows:0,fontSkipped:0,warn:[]}; await mirrorNode(screens[s], {forceLeft:msg.forceLeft, keepIcons:msg.keepIcons}, st);
    log("   • "+screens[s].name+": components → LTR "+st.nestedDir+" · rows "+st.reversed+" · arrows "+st.arrows); var uw={}; st.warn.forEach(function(w){ if(!/another library|no Direction/.test(w)) uw[w]=1; }); Object.keys(uw).slice(0,4).forEach(function(w){ log("     ⚠ "+w); }); }
  // 5) one translation pass for components + screens
  log("4 · Translating");
  var ownersAll=(await collectArabic(list, true)); var ar={}; ownersAll.items.forEach(function(it){ ar[it.ar]=1; }); placed.forEach(function(p){ arabicIn(p.box).forEach(function(a){ ar[a]=1; }); });
  var gl=await getGlossary(); var map={}, miss=[]; Object.keys(ar).forEach(function(a){ var e=translateAr(a,gl); if(e) map[a]=e; else miss.push(a); });
  log("   Glossary: "+Object.keys(map).length+(miss.length?(" · not in glossary: "+miss.length):""));
  if(miss.length && msg.mt){ var got=await machineTranslate(miss); var c=0; for(var k in got){ if(got[k]){ map[k]=got[k]; c++; } } log(c?("   Google Translate: "+c+" ✓"):"   ⚠ Google Translate didn’t answer — fill the table by hand"); }
  FONT_SWAPPED=0; LAST_OWNERS=ownersAll.owners; await applyTranslation(ownersAll.owners, map, log);
  var tr=function(a){ return map[a]||translateAr(a,gl); }; var stat={props:0,texts:0,font:0,left:{}};
  LAST_SCREENS=[]; for(var b=0;b<placed.length;b++){ await translateNode(placed[b].box, tr, stat); LAST_SCREENS.push(placed[b].box.id); }
  log("   Screens: "+stat.props+" property text(s) + "+stat.texts+" text(s) translated"+(FONT_SWAPPED?(" · "+FONT_SWAPPED+" switched to “"+FALLBACK_FAMILY+"” (font not installed)"):""));
  var left=Object.keys(stat.left).map(function(a){ return {ar:a, en:"", where:"screen"}; });
  if(left.length){ figma.ui.postMessage({type:"table", items:left}); log("⚠ "+left.length+" text(s) left in Arabic — type the English in the table, then Apply."); }
  figma.currentPage.selection=placed.map(function(p){ return p.box; }); figma.viewport.scrollAndZoomIntoView(figma.currentPage.selection);
  log("DONE ✓ English copy is next to the original (the Arabic screen wasn’t touched).");
  figma.notify("Screen converted to English"); }
figma.ui.onmessage = async function(msg){
  if(msg.type==="mtResult"){ if(MT_WAIT){ var f=MT_WAIT; MT_WAIT=null; f(msg.map||{}); } return; }
  try{
    if(msg.type==="apply"){ if(!LAST_OWNERS.length){ var tg=targetsFromSelectionD(figma.currentPage.selection); LAST_OWNERS=(await collectArabic(tg, msg.deep)).owners; } FONT_SWAPPED=0; await applyTranslation(LAST_OWNERS, msg.map, log);
      if(LAST_SCREENS.length){ var gl=await getGlossary(); var st2={props:0,texts:0,font:0,left:{}}; for(var s2=0;s2<LAST_SCREENS.length;s2++){ var nd=await figma.getNodeByIdAsync(LAST_SCREENS[s2]); if(nd) await translateNode(nd, function(a){ return msg.map[a]||translateAr(a,gl); }, st2); } log("✓ Screens: "+(st2.props+st2.texts)+" more text(s) translated"); }
      figma.ui.postMessage({type:"done"}); figma.notify("LTR texts translated"); return; }
    if(msg.type==="screens"){ CREATED_BOXES=[]; try{ await convertScreens(msg); }catch(e){ log("❌ "+String(e)); CREATED_BOXES.forEach(function(b){ try{ if(!b.removed) b.remove(); }catch(_){} }); if(CREATED_BOXES.length) log("The unfinished English copy was removed. Nothing else changed in the screen."); } figma.ui.postMessage({type:"done"}); return; }
    if(msg.type==="screenCheck"){ await checkScreens(); figma.ui.postMessage({type:"done"}); return; }
    var targets=targetsFromSelectionD(figma.currentPage.selection);
    if(!targets.length){ log("Select one or more component sets / components (or a frame/section that contains them)."); figma.ui.postMessage({type:"done"}); return; }
    if(msg.type==="scan"){
      for(var i=0;i<targets.length;i++){ var o=targets[i]; var d=defsOfD(o);
        var line = hasDirection(o) ? "✓ "+o.name+" — has Direction" : (o.type==="COMPONENT_SET" && d===null) ? "⚠ "+o.name+" — variant naming errors, fix first" : "→ "+o.name+" — will get RTL + LTR"+(o.type==="COMPONENT"?" (becomes a variant set)":"");
        log(line);
        if(msg.deep){ var vs=o.type==="COMPONENT_SET"?o.children.slice():[o]; var seen={}; for(var a=0;a<vs.length;a++){ var no=await nestedOwners(vs[a]); for(var b=0;b<no.length;b++){ if(seen[no[b].id]) continue; seen[no[b].id]=1; log("    inner: "+no[b].name+(hasDirection(no[b])?" ✓":" → will get LTR first")); } } } }
    } else if(msg.type==="run"){
      log("Loading pages & icons…"); await loadHugeiconsD();
      var done={}; var n=0; for(var a2=0;a2<targets.length;a2++){ var st=await addDirection(targets[a2], {forceLeft:msg.forceLeft, deep:msg.deep, keepIcons:msg.keepIcons}, log, done); n+=st.variants||0; }
      if(msg.translate){ log("Translating LTR variants…"); await translateOwners(targets, msg); }
      log("DONE ✓ LTR variants created. Existing instances stay RTL.");
      figma.notify("Direction: LTR variants created");
    } else if(msg.type==="collect"){
      var r=await collectArabic(targets, msg.deep); LAST_OWNERS=r.owners;
      if(!r.items.length){ log("No Arabic text found in LTR variants (run “Add LTR” first, or it’s already translated ✓)."); figma.ui.postMessage({type:"done"}); return; }
      await translateOwners(targets, msg);
    }
  }catch(e){ log("❌ "+String(e)); }
  figma.ui.postMessage({type:"done"});
};
