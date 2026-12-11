(function(){
  var C = window.AFD_CONFIG;
  var CODE_RE = /^[A-Z0-9][A-Z0-9-]{2,13}$/;

  function clean(c){ return (c||"").toUpperCase().replace(/[^A-Z0-9-]/g,"").slice(0,14); }
  function fromUrl(){
    var m = /[?&]ref=([^&#]*)/i.exec(location.search);
    return m ? clean(decodeURIComponent(m[1])) : "";
  }
  // Referral capture: URL first, then the code remembered from an earlier page (first touch wins for 30 days).
  function getRef(){
    var u = fromUrl();
    try {
      var saved = JSON.parse(localStorage.getItem("afd_ref")||"null");
      if (u && CODE_RE.test(u)) {
        if (!saved || saved.code !== u) localStorage.setItem("afd_ref", JSON.stringify({code:u,t:Date.now()}));
        return u;
      }
      if (saved && (Date.now()-saved.t) < C.REF_DAYS*864e5) return saved.code;
    } catch(e){}
    return u;
  }
  function withRef(url, code){ return code ? url + (url.indexOf("?")>-1?"&":"?") + "ref=" + encodeURIComponent(code) : url; }
  function baseUrl(){ return location.href.replace(/[#?].*$/,"").replace(/[^\/]*$/,""); }

  function send(payload){
    payload.submittedAt = new Date().toISOString();
    if (!C.SUBMIT_URL) return Promise.resolve({demo:true, payload:payload});
    return fetch(C.SUBMIT_URL,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)})
      .then(function(r){ if(!r.ok) throw new Error("HTTP "+r.status); return {demo:false,payload:payload}; });
  }
  function mailto(subject, lines){
    return "mailto:"+C.RECRUITING_EMAIL+"?subject="+encodeURIComponent(subject)+"&body="+encodeURIComponent(lines.join("\n"));
  }

  // ---------- landing ----------
  function initLanding(){
    var code = getRef();
    var ban = document.getElementById("refBanner");
    if (code && ban){ ban.style.display="block"; ban.querySelector("b").textContent = code; }
    document.querySelectorAll("a[data-apply]").forEach(function(a){ a.href = withRef("apply.html", code); });
  }

  // ---------- apply ----------
  function initApply(){
    var f = document.getElementById("applyForm"); if(!f) return;
    var code = getRef();
    var refInput = f.elements.refcode; refInput.value = code;
    var note = document.getElementById("refNote");
    function showNote(){ var v = clean(refInput.value);
      note.textContent = v ? "Referral code captured: " + v : "No referral code. That's fine, leave it blank if nobody sent you.";
    }
    showNote(); refInput.addEventListener("input", showNote);

    var warn = document.getElementById("barWarn"), btn = document.getElementById("submitBtn");
    function qualifies(){
      var cdl = f.elements.cdla.value, yrs = f.elements.years.value;
      var tr = f.querySelectorAll("input[name=trailer]:checked").length;
      if(!cdl || !yrs) return {known:false};
      var ok = cdl==="yes" && (yrs==="3-5"||yrs==="6-10"||yrs==="10+") && tr>0;
      return {known:true, ok:ok};
    }
    function check(){
      var q = qualifies();
      warn.style.display = (q.known && !q.ok) ? "block" : "none";
      btn.disabled = q.known && !q.ok;
    }
    f.addEventListener("change", check);

    f.addEventListener("submit", function(e){
      e.preventDefault();
      var q = qualifies(); if(!q.known||!q.ok){ check(); return; }
      var data = {
        type:"application",
        refCode: clean(refInput.value),
        firstName:f.elements.first.value.trim(), lastName:f.elements.last.value.trim(),
        phone:f.elements.phone.value.trim(), email:f.elements.email.value.trim(),
        cityState:f.elements.city.value.trim(),
        cdlA:f.elements.cdla.value, yearsPermittedHeavyHaul:f.elements.years.value,
        trailers:Array.prototype.map.call(f.querySelectorAll("input[name=trailer]:checked"),function(x){return x.value;}).join("; "),
        notes:f.elements.notes.value.trim()
      };
      btn.disabled = true; btn.textContent = "Sending...";
      send(data).then(function(res){
        f.style.display="none";
        var ok = document.getElementById("okBox"); ok.style.display="block";
        var dm = document.getElementById("demoBox");
        if(res.demo){
          dm.style.display="block";
          document.getElementById("demoJson").textContent = JSON.stringify(res.payload,null,2);
          document.getElementById("demoMail").href = mailto("Driver application"+(data.refCode?" - referral "+data.refCode:""),[
            "Referral code: "+data.refCode,"Name: "+data.firstName+" "+data.lastName,"Phone: "+data.phone,"Email: "+data.email,
            "City/State: "+data.cityState,"CDL-A: "+data.cdlA,"Years permitted heavy haul: "+data.yearsPermittedHeavyHaul,
            "Trailers: "+data.trailers,"Notes: "+data.notes]);
        }
        window.scrollTo(0,0);
      }).catch(function(){
        btn.disabled=false; btn.textContent="Send my application";
        alert("That did not go through. Call "+C.PHONE_DISPLAY+" or email "+C.RECRUITING_EMAIL+".");
      });
    });
  }

  // ---------- referrer sign-up ----------
  var ALPHA = "ABCDEFGHJKMNPQRTUVWXYZ2346789"; // no 0/O/1/I/L/S/5 lookalikes
  function makeCode(name){
    var parts = name.trim().toUpperCase().replace(/[^A-Z ]/g,"").split(/\s+/).filter(Boolean);
    var ini = (parts[0]||"X")[0] + (parts.length>1 ? parts[parts.length-1][0] : "X");
    var arr = new Uint32Array(4); (window.crypto||window.msCrypto).getRandomValues(arr);
    var s=""; for(var i=0;i<4;i++) s += ALPHA[arr[i] % ALPHA.length];
    return ini+"-"+s;
  }
  function drawQr(canvas, text){
    var qr = qrcode(0,"M"); qr.addData(text); qr.make();
    var n = qr.getModuleCount(), quiet = 4, size = 1024, cell = Math.floor(size/(n+quiet*2));
    var dim = cell*(n+quiet*2); canvas.width = dim; canvas.height = dim;
    var g = canvas.getContext("2d"); g.fillStyle="#fff"; g.fillRect(0,0,dim,dim); g.fillStyle="#000";
    for(var r=0;r<n;r++) for(var c=0;c<n;c++) if(qr.isDark(r,c)) g.fillRect((c+quiet)*cell,(r+quiet)*cell,cell,cell);
  }
  function initRefer(){
    var f = document.getElementById("referForm"); if(!f) return;
    f.addEventListener("submit", function(e){
      e.preventDefault();
      var name = f.elements.name.value.trim();
      var code = makeCode(name);
      var link = baseUrl()+C.LANDING_PATH+"?ref="+code;
      var data = {type:"referrer", refCode:code, name:name, phone:f.elements.phone.value.trim(), email:f.elements.email.value.trim(),
        relationship:f.elements.rel.value, link:link};
      var b = f.querySelector("button[type=submit]"); b.disabled=true; b.textContent="Making your code...";
      send(data).then(function(res){
        f.style.display="none";
        document.getElementById("result").style.display="block";
        document.getElementById("myCode").textContent = code;
        document.getElementById("myLink").textContent = link;
        drawQr(document.getElementById("qr"), link);
        var dl = document.getElementById("dlQr");
        dl.href = document.getElementById("qr").toDataURL("image/png"); dl.download = "AFD-referral-QR-"+code+".png";
        document.getElementById("copyLink").onclick = function(){
          if(navigator.clipboard) navigator.clipboard.writeText(link).then(function(){ document.getElementById("copyLink").textContent="Copied"; });
        };
        var txt = "Advanced Freight Dynamics in Conroe, TX is hiring experienced heavy haul CDL-A drivers. Apply here and my referral code is filled in for you: "+link;
        document.getElementById("smsText").value = txt;
        document.getElementById("smsBtn").href = "sms:?&body="+encodeURIComponent(txt);
        document.getElementById("regMail").href = mailto("Register my referral code "+code,[
          "Please register my AFD referral code.","","Code: "+code,"Name: "+name,"Phone: "+data.phone,"Email: "+data.email,"How I know AFD: "+data.relationship]);
        if(res.demo) document.getElementById("demoBox").style.display="block";
        window.scrollTo(0,0);
      }).catch(function(){ b.disabled=false; b.textContent="Get my code"; alert("That did not go through. Call "+C.PHONE_DISPLAY+"."); });
    });
  }

  document.addEventListener("DOMContentLoaded", function(){
    document.querySelectorAll("[data-bonus]").forEach(function(el){ el.textContent = C.BONUS_TEXT; });
    initLanding(); initApply(); initRefer();
  });
})();
