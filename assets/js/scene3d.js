/* Maison Management: the home page's 3D pieces, written by hand.
   No libraries, no network requests. Every piece has a finished still state:
   without WebGL, under reduced motion, or before the script runs.

   - [data-3d="morph"]  a polished object that changes form for each service (scroll-driven)
   - [data-3d="arch"]   an arch that builds itself stone by stone through the process (scroll-driven)
   - [data-globe]       a dotted globe that turns once to the Netherlands and Belgium, then rests
   - [data-pin]         a section that holds on screen while its steps pass (drives the two above)
   - [data-type]        a line that types its phrases once, then rests on the first          */
(function () {
  "use strict";
  var doc = document;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function cssColor(name, fallback) {
    var v = getComputedStyle(doc.documentElement).getPropertyValue(name).trim();
    var m = /^#([0-9a-f]{6})$/i.exec(v);
    if (!m) return fallback;
    var n = parseInt(m[1], 16);
    return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
  }

  /* ------------------------------------------------------------------ WebGL raymarcher */
  var VS = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
  var FS = [
    "precision highp float;",
    "uniform vec2 uRes;uniform float uA,uB,uMix,uRot,uTilt,uMode,uProg,uDark;uniform vec3 uAccent,uGround;",
    "mat2 r2(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}",
    "float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}",
    "float sdBox(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}",
    "float sdOcta(vec3 p,float s){p=abs(p);return (p.x+p.y+p.z-s)*.57735;}",
    "float arch(vec3 p,float prog){",
    "  float R=.42,r=.15;",
    "  float hp=-.78+clamp(prog/.42,0.,1.)*.78;",                                   /* pillars rise first */
    "  vec3 q=vec3(abs(p.x)-R,p.y+.39,p.z);",
    "  float pil=sdBox(q,vec3(r,.39,r),.045);",
    "  pil=max(pil,p.y-hp);",
    "  float amax=clamp((prog-.42)/.58,0.,1.)*1.5708;",                            /* then the curve closes */
    "  float t=length(vec2(length(p.xy)-R,p.z))-r;",
    "  t=max(t,-p.y);",
    "  float a=atan(max(p.y,0.),abs(p.x));",
    "  t=max(t,(a-amax)*length(p.xy));",
    "  t=min(t,length(vec3(abs(p.x)-R*cos(amax),p.y-R*sin(amax),p.z))-r);",
    "  if(prog<.43)t=1e3;",
    "  return min(pil,t);",
    "}",
    "float shape(float i,vec3 p){",
    "  if(i<.5){vec3 q=p;q.xz=r2(p.y*1.6)*q.xz;return sdBox(q,vec3(.28,.74,.28),.1);}",                  /* growth: a twisting column */
    "  if(i<1.5){return smin(length(p-vec3(-.26,.14,0.))-.42,length(p-vec3(.34,-.2,.06))-.32,.22);}",   /* chatting: two forms meeting */
    "  if(i<2.5){vec3 q=p;q.yz=r2(1.15)*q.yz;vec2 t=vec2(length(q.xz)-.52,q.y);return length(t)-.19;}",  /* planning: a ring, a cycle */
    "  if(i<3.5){float d=length(p)-.2;for(int k=0;k<3;k++){float a=float(k)*2.0944;d=smin(d,length(p-vec3(cos(a)*.5,sin(a)*.5,0.))-.27,.24);}return d;}", /* social: a network */
    "  if(i<4.5){return arch(p+vec3(0.,-.1,0.),1.);}",                                                   /* branding: the Maison arch */
    "  if(i<5.5){vec3 q=p;q.y*=.8;return sdOcta(q,.78)*.9-.06;}",                                        /* protection: a cut stone */
    "  float d=sdBox(p-vec3(-.42,-.42,0.),vec3(.15,.3,.15),.06);",                                       /* analytics: three bars */
    "  d=smin(d,sdBox(p-vec3(0.,-.22,0.),vec3(.15,.5,.15),.06),.05);",
    "  return smin(d,sdBox(p-vec3(.42,.0,0.),vec3(.15,.72,.15),.06),.05);",
    "}",
    "float map(vec3 p){",
    "  p.yz=r2(uTilt)*p.yz;p.xz=r2(uRot)*p.xz;",
    "  if(uMode>.5)return arch(p+vec3(0.,-.12,0.),uProg);",
    "  float a=shape(uA,p);if(uMix<.001)return a;",
    "  return mix(a,shape(uB,p),uMix);",
    "}",
    "vec3 nrm(vec3 p){vec2 e=vec2(.0015,-.0015);return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));}",
    "vec3 env(vec3 r){",
    "  vec3 lo=mix(vec3(.13,.115,.105),vec3(.04,.035,.03),uDark),hi=mix(vec3(1.),vec3(.32,.28,.27),uDark);",
    "  vec3 c=mix(lo,hi,smoothstep(-.35,.7,r.y));",
    "  c=mix(c,uGround,smoothstep(-.2,-.6,r.y)*(1.-uDark)*.55);",                                         /* the floor gives back the page */
    "  c*=1.-.6*exp(-pow((r.y-.08)*6.,2.));",                                                              /* dark horizon band: reads as metal */
    "  c+=vec3(1.)*smoothstep(.55,.62,r.y)*smoothstep(.75,.6,abs(r.x))*(1.-uDark*.35);",                 /* top softbox */
    "  c=mix(c,uAccent*(1.3+uDark*1.2),smoothstep(.45,.75,r.x)*smoothstep(.75,.1,abs(r.y)));",           /* oxblood panel, right */
    "  c+=vec3(.9,.85,.8)*smoothstep(-.7,-.85,r.x)*smoothstep(.5,.1,abs(r.y))*.55;",                      /* warm rim, left */
    "  return c;",
    "}",
    "void main(){",
    "  vec2 uv=(gl_FragCoord.xy-.5*uRes)/min(uRes.x,uRes.y);",
    "  vec3 ro=vec3(0.,0.,3.15),rd=normalize(vec3(uv*1.02,-1.6));",
    "  float t=0.,md=1e3,pix=1.6/min(uRes.x,uRes.y);bool hit=false;",
    "  for(int i=0;i<96;i++){vec3 p=ro+rd*t;float d=map(p);md=min(md,d/max(t,1.)*3.15);if(d<.0009){hit=true;break;}t+=d*.82;if(t>6.)break;}",
    "  if(!hit){gl_FragColor=vec4(0.);return;}",
    "  vec3 p=ro+rd*t,n=nrm(p),r=reflect(rd,n);",
    "  float fr=pow(1.-max(dot(n,-rd),0.),3.);",
    "  float ao=clamp(map(p+n*.08)/.08,0.,1.)*.35+.65;",
    "  vec3 base=env(r);",
    "  vec3 tint=mix(vec3(1.),mix(vec3(1.),uAccent*2.2,.14+uDark*.2),1.-fr);",
    "  vec3 col=base*tint*ao;",
    "  col+=fr*.25*mix(vec3(1.),uAccent*2.,uDark*.6);",
    "  float glow=uMode>.5?smoothstep(.96,1.,uProg):0.;",
    "  col=mix(col,col+uAccent*.9,glow*.35);",
    "  col=pow(col,vec3(.92));",
    "  gl_FragColor=vec4(col,1.);",
    "}"
  ].join("\n");

  function makeGL(canvas) {
    var gl;
    try { gl = canvas.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: true }); } catch (e) { gl = null; }
    if (!gl) return null;
    function sh(type, src) {
      var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) return null;
      return s;
    }
    var v = sh(gl.VERTEX_SHADER, VS), f = sh(gl.FRAGMENT_SHADER, FS);
    if (!v || !f) return null;
    var pr = gl.createProgram(); gl.attachShader(pr, v); gl.attachShader(pr, f); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr);
    var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var u = {};
    ["uRes", "uA", "uB", "uMix", "uRot", "uTilt", "uMode", "uProg", "uDark", "uAccent", "uGround"].forEach(function (n) { u[n] = gl.getUniformLocation(pr, n); });
    return { gl: gl, u: u };
  }

  function Scene(canvas) {
    var ctx = makeGL(canvas);
    var host = canvas.parentElement;
    if (!ctx) { host.classList.add("is-still"); return null; }
    var gl = ctx.gl, u = ctx.u;
    var dark = canvas.hasAttribute("data-dark") ? 1 : 0;
    var mode = canvas.getAttribute("data-3d") === "arch" ? 1 : 0;
    var state = { a: +(canvas.getAttribute("data-shape") || 0), b: 0, mix: 0, rot: -0.5, tilt: 0.18, prog: 1 };
    var target = { rot: state.rot, tilt: state.tilt };
    var lean = { x: 0, y: 0, tx: 0, ty: 0 };
    var accent = cssColor("--accent", [0.43, 0.12, 0.14]);
    var ground = cssColor(dark ? "--ink" : "--ivory", [0.97, 0.96, 0.95]);
    var visible = false, dirty = true, raf = 0;

    function size() {
      var r = canvas.getBoundingClientRect();
      var base = window.devicePixelRatio || 1;
      var dpr = window.innerWidth < 700 ? Math.min(base, 1.75) : Math.min(2, Math.max(1.6, base * 1.4));
      var w = Math.max(2, Math.round(r.width * dpr)), h = Math.max(2, Math.round(r.height * dpr));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; dirty = true; }
    }
    function draw() {
      raf = 0;
      if (!visible) return;
      var k = reduce ? 1 : 0.1;
      state.rot += (target.rot - state.rot) * k;
      lean.x += (lean.tx - lean.x) * 0.08; lean.y += (lean.ty - lean.y) * 0.08;
      if (Math.abs(target.rot - state.rot) > 0.0005 || Math.abs(lean.tx - lean.x) > 0.0005 || Math.abs(lean.ty - lean.y) > 0.0005) { dirty = true; raf = requestAnimationFrame(draw); }
      if (!dirty) return;
      dirty = false;
      size();
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(u.uRes, canvas.width, canvas.height);
      gl.uniform1f(u.uA, state.a); gl.uniform1f(u.uB, state.b); gl.uniform1f(u.uMix, state.mix);
      gl.uniform1f(u.uRot, state.rot + lean.x); gl.uniform1f(u.uTilt, state.tilt + lean.y);
      gl.uniform1f(u.uMode, mode); gl.uniform1f(u.uProg, state.prog); gl.uniform1f(u.uDark, dark);
      gl.uniform3fv(u.uAccent, accent); gl.uniform3fv(u.uGround, ground);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      host.classList.add("is-drawn");
    }
    function kick() { dirty = true; if (!raf) raf = requestAnimationFrame(draw); }
    new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible) kick(); }, { rootMargin: "100px" }).observe(canvas);
    window.addEventListener("resize", kick, { passive: true });
    if (!reduce && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      var zone = canvas.closest("[data-pin]") || host;
      zone.addEventListener("pointermove", function (e) {
        var r = canvas.getBoundingClientRect();
        lean.tx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (window.innerWidth / 2))) * 0.38;
        lean.ty = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (window.innerHeight / 2))) * 0.16;
        kick();
      }, { passive: true });
      zone.addEventListener("pointerleave", function () { lean.tx = 0; lean.ty = 0; kick(); });
    }
    canvas.addEventListener("webglcontextlost", function (e) { e.preventDefault(); host.classList.add("is-still"); });
    return {
      morph: function (a, b, m, rot) { state.a = a; state.b = b; state.mix = m; target.rot = rot; kick(); },
      build: function (p, rot) { state.prog = p; target.rot = rot; kick(); }
    };
  }

  /* ------------------------------------------------------------------ pinned sections */
  function pinned(section, onProgress) {
    var steps = section.querySelectorAll("[data-step]");
    var n = steps.length;
    var bar = section.querySelectorAll("[data-pin-bar] span");
    section.classList.add("is-pinned");
    section.style.setProperty("--pin-steps", n);
    var last = -1;
    function update() {
      var r = section.getBoundingClientRect();
      var span = section.offsetHeight - window.innerHeight;
      var p = span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 0;
      var f = p * n, i = Math.min(n - 1, Math.floor(f));
      if (i !== last) {
        steps.forEach(function (s, k) { s.classList.toggle("is-active", k === i); s.classList.toggle("is-past", k < i); s.setAttribute("aria-hidden", k === i ? "false" : "true"); });
        last = i;
      }
      bar.forEach(function (b, k) { b.style.setProperty("--fill", Math.min(1, Math.max(0, f - k))); });
      section.style.setProperty("--pin-p", p.toFixed(3));
      onProgress(p, f, i, n);
    }
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update, { passive: true });
    update();
  }

  function initScenes() {
    if (reduce) {
      // Reduced motion: no pinning, every step listed; each object drawn once, at rest.
      doc.querySelectorAll("canvas[data-3d]").forEach(function (canvas) {
        var s = Scene(canvas);
        if (!s) return;
        if (canvas.getAttribute("data-3d") === "arch") s.build(1, -0.3);
        else s.morph(4, 4, 0, -0.5);
      });
      return;
    }
    doc.querySelectorAll("[data-pin]").forEach(function (section) {
      var canvas = section.querySelector("canvas[data-3d]");
      var scene = canvas ? Scene(canvas) : null;
      var kind = canvas ? canvas.getAttribute("data-3d") : "";
      pinned(section, function (p, f, i, n) {
        if (!scene) return;
        if (kind === "arch") { scene.build(Math.min(1, p * 1.08), -0.7 + p * 1.05); return; }
        var local = f - i, m = i < n - 1 ? Math.min(1, Math.max(0, (local - 0.62) / 0.38)) : 0;
        m = m * m * (3 - 2 * m);
        scene.morph(i, Math.min(n - 1, i + 1), m, -0.52 - (i + m) * 6.2832 + Math.sin(local * 3.1416) * 0.12);
      });
    });
  }

  /* ------------------------------------------------------------------ dotted globe */
  function initGlobe(el) {
    var canvas = el.querySelector("canvas");
    var c2 = canvas && canvas.getContext("2d");
    if (!c2) return;
    var ink = getComputedStyle(doc.documentElement).getPropertyValue("--ink").trim() || "#1a1714";
    var accent = getComputedStyle(doc.documentElement).getPropertyValue("--accent").trim() || "#6e1f24";
    // Coarse outlines (lon, lat) of the land a visitor sees from Europe. Dots on land are drawn in ink, sea stays faint.
    var LAND = [
      [-9,37,-9,43,-1.5,43.5,-4.5,48.5,2,51,4,53.5,8.5,54,8.5,57,10.5,57.5,10,54.5,14,54.5,19,54.5,21,57,24,59.5,30,60,40,66,60,68,60,55,50,46,40,47,37,45,33,46,29,45,28,41,24,40.5,23,38,22,37,20,40,19,42,14,45.5,12.5,44,16,41.5,18.5,40,16,38,15.5,40,12,42.5,9,44.5,3,43.3,0,40,-0.5,38,-2,36.7,-5.5,36],
      [5,58.5,5,62,12,66,15,69,25,71,30,70,31,62,28,60.5,23,60,21,60.5,21,63,24,65.5,21,65,17,61,18.5,59.5,16.5,56.5,13,55.5,11,59],
      [-5.5,50,-3,51.5,-5,53.5,-3,55,-5.5,56,-6,58,-3,58.7,-2,57,0,53,1.7,52.7,1,51,-1,50.7],
      [-10,52,-9.5,54.5,-7,55.2,-6,54,-6.2,52.2],
      [-24,65,-22,66.4,-15,66.3,-13.5,65,-18,63.4,-22,63.8],
      [-17,21,-17,14.5,-13,9,-8,4.5,4,6,9,4,9,-1,13,-6,12,-17,15,-27,18,-34.5,26,-34,33,-27,35,-24,40,-15,39,-5,42,-1,51,11.5,43,11.5,39,16,35,24,32.5,30,32,31.5,25,32,20,31,10,33.5,10,37,-1,35.5,-6,35.5,-10,31],
      [28,41,27,37,36,36.5,35.5,33,34.5,31,35,28,43,13,52,16.5,59,22.5,56,26,50,30,57,25.5,67,25,72,21,77,8,80,15,88,22,92,21,98,8,104,1.5,109,12,109,21,122,30,122,40,130,42,141,52,160,60,179,66,179,70,100,77,60,68,60,55,50,46,40,47,41,41],
      [-45,60,-53,66,-58,75,-70,77,-60,82,-30,83,-18,80,-20,72,-35,66],
      [-80,25.5,-81,31,-75,35.5,-70,42,-66,45,-60,46,-65,49,-56,52,-62,58,-78,62,-95,68,-125,70,-165,66,-165,60,-150,60,-130,55,-124,47,-124,40,-117,32.5,-105,20,-97,16,-97,26,-90,30,-84,30,-82,27],
      [-80,9,-72,12,-60,8.5,-50,0,-35,-6,-39,-17,-48,-27,-57,-37,-66,-45,-70,-54,-75,-50,-72,-30,-70,-18,-81,-5]
    ];
    function onLand(lon, lat) {
      for (var g = 0; g < LAND.length; g++) {
        var P = LAND[g], inside = false;
        for (var a = 0, b = P.length - 2; a < P.length; b = a, a += 2) {
          if ((P[a + 1] > lat) !== (P[b + 1] > lat) && lon < (P[b] - P[a]) * (lat - P[a + 1]) / (P[b + 1] - P[a + 1]) + P[a]) inside = !inside;
        }
        if (inside) return true;
      }
      return false;
    }
    var N = 5200, pts = [];
    for (var k = 0; k < N; k++) {
      var y = 1 - (k + 0.5) / N * 2, rr = Math.sqrt(1 - y * y), th = k * 2.39996;
      var px = Math.cos(th) * rr, pz = Math.sin(th) * rr;
      pts.push([px, y, pz, onLand(Math.atan2(px, pz) * 57.29578, Math.asin(y) * 57.29578)]);
    }
    function ll(lat, lon) { var a = lat * Math.PI / 180, b = lon * Math.PI / 180; return [Math.cos(a) * Math.sin(b), Math.sin(a), Math.cos(a) * Math.cos(b)]; }
    var marks = [ll(52.37, 4.9), ll(51.92, 4.48), ll(52.09, 5.12), ll(51.22, 4.4), ll(51.05, 3.72), ll(53.22, 6.57), ll(51.44, 5.48)];
    var restLon = -12 * Math.PI / 180, lon = reduce ? restLon : restLon + 2.4, tilt = 0.72;
    var start = 0, dur = 3200, t0 = 0;
    function draw(now) {
      var dpr = Math.min(window.devicePixelRatio || 1, 2), r = canvas.getBoundingClientRect();
      canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
      var W = canvas.width, H = canvas.height, R = Math.min(W, H) * 0.46, cx = W / 2, cy = H / 2;
      c2.clearRect(0, 0, W, H);
      var cl = Math.cos(lon), sl = Math.sin(lon), ct = Math.cos(tilt), st = Math.sin(tilt);
      function proj(p) {
        var x = p[0] * cl + p[2] * sl, z = -p[0] * sl + p[2] * cl, y = p[1];
        var y2 = y * ct - z * st, z2 = y * st + z * ct;
        return [cx + x * R, cy - y2 * R, z2];
      }
      c2.fillStyle = ink;
      for (var i = 0; i < N; i++) {
        var q = proj(pts[i]);
        if (q[2] <= 0) continue;
        var land = pts[i][3];
        c2.globalAlpha = land ? 0.3 + q[2] * 0.6 : 0.07 + q[2] * 0.07;
        c2.beginPath(); c2.arc(q[0], q[1], (land ? 1.5 : 0.9) * dpr * (0.6 + q[2] * 0.4), 0, 6.283); c2.fill();
      }
      var pulse = reduce ? 0 : Math.max(0, 1 - ((now - t0) % 1800) / 1800);
      var rounds = reduce ? 0 : Math.floor((now - t0) / 1800);
      c2.fillStyle = accent;
      marks.forEach(function (m) {
        var q = proj(m); if (q[2] <= 0) return;
        c2.globalAlpha = 1; c2.beginPath(); c2.arc(q[0], q[1], 3.2 * dpr, 0, 6.283); c2.fill();
        if (t0 && rounds < 3) { c2.globalAlpha = pulse * 0.45; c2.beginPath(); c2.arc(q[0], q[1], (3.2 + (1 - pulse) * 14) * dpr, 0, 6.283); c2.fill(); }
      });
      c2.globalAlpha = 1;
    }
    function frame(now) {
      if (!start) start = now;
      var k = Math.min(1, (now - start) / dur), e = 1 - Math.pow(1 - k, 3);
      lon = restLon + 2.4 * (1 - e);
      if (k >= 1 && !t0) t0 = now;
      draw(now);
      if (k < 1 || (now - t0) < 1800 * 3) requestAnimationFrame(frame);
    }
    if (reduce) { draw(0); window.addEventListener("resize", function () { draw(0); }); return; }
    var io = new IntersectionObserver(function (es) {
      if (es[0].isIntersecting) { io.disconnect(); requestAnimationFrame(frame); }
    }, { threshold: 0.35 });
    draw(0); io.observe(el);
    window.addEventListener("resize", function () { draw(performance.now()); }, { passive: true });
  }

  /* ------------------------------------------------------------------ typed line */
  function initType(el) {
    var phrases = (el.getAttribute("data-type") || "").split("|").filter(Boolean);
    var out = el.querySelector("[data-type-out]");
    if (!out || phrases.length < 2 || reduce) return;
    var i = 0, j = phrases[0].length, del = false, rounds = 0;
    el.classList.add("is-typing");
    function tick() {
      var p = phrases[i];
      if (!del) {
        j++; out.textContent = p.slice(0, j);
        if (j >= p.length) {
          if (rounds >= phrases.length && i === 0) { el.classList.remove("is-typing"); return; } // one round, then rest on the first
          del = true; return setTimeout(tick, 1900);
        }
        return setTimeout(tick, 42 + Math.random() * 40);
      }
      j--; out.textContent = p.slice(0, j);
      if (j <= 0) { del = false; i = (i + 1) % phrases.length; rounds++; return setTimeout(tick, 300); }
      setTimeout(tick, 22);
    }
    setTimeout(function () { del = true; tick(); }, 2400);
  }

  function boot() {
    initScenes();
    doc.querySelectorAll("[data-globe]").forEach(initGlobe);
    doc.querySelectorAll("[data-type]").forEach(initType);

    // The header draws its hairline once the page has moved under it.
    var header = doc.querySelector(".site-header");
    if (header) {
      var onScroll = function () { header.classList.toggle("is-scrolled", window.scrollY > 8); };
      onScroll(); window.addEventListener("scroll", onScroll, { passive: true });
    }
    // One-time "seen" flag for the few blocks whose content plays once (never hides content without it).
    var seen = doc.querySelectorAll("[data-seen]");
    if (seen.length && "IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("is-seen"); io.unobserve(e.target); } });
      }, { threshold: 0.4 });
      seen.forEach(function (el) { if (!reduce) el.classList.add("will-play"); io.observe(el); });
    }
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", boot); else boot();
})();
