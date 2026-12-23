// ui/art-skins.js — living themes: the same tree, drawn in 3D by the graphics card.
// app.js keeps the layout, the live data, the labels and the state marks; when the chosen skin has `art`,
// it hands the geometry over (trunk samples, branches, nodes with their state) and this file draws the picture
// under the 2D canvas. State colours come from the skin, so green/amber/red/blue keep their meaning.
// No WebGL2, a shader error or a lost context => `on()` is false and the original 2D drawing takes over.
(function (g) {
  'use strict';

  const COMMON = `#version 300 es
precision highp float;precision highp int;
uniform float tm;uniform vec2 res;uniform vec3 pA,pB,pC;uniform vec2 par;
float h1(float x){return fract(sin(x*127.1)*43758.5453);}
float h2(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
vec2 h22(vec2 p){return vec2(h2(p),h2(p+17.17));}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n2(p);p=p*2.03+7.1;a*=.5;}return s;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
vec3 iri(float t){return .5+.5*cos(6.2832*(t+vec3(0.,.33,.67)));}
float lin(float d,float w){return smoothstep(w,0.,abs(d));}
`;
  // ---- per theme GLSL: fund(uv px, centred) = background; prof = tube silhouette; tub = tube surface;
  // nod = node; q in radii, y down. Colours are premultiplied; alpha 0 = pure light.
  const T = {};

  // 1. Romanian blouse: embroidery on dark cloth. Trunk = stitched cord, branches = twisted yarn, nodes = rosettes.
  T.ie = {
    bob: 'abs(q.x)+abs(q.y)', vant: 0.6, gros: 1.22,
    glsl: `
float romb(vec2 c,float p){vec2 m=abs(vec2(mod(c.x+p*.5,p)-p*.5,mod(c.y+p*.5,p)-p*.5));return m.x+m.y;}
vec3 motiv(vec2 c,out float on){float d=romb(c,14.);float e=romb(c+7.,14.);on=0.;vec3 k=vec3(0);
 if(d<1.5){k=pC;on=1.;}else if(d>2.5&&d<4.5){k=pA;on=1.;}else if(d>5.5&&d<6.5){k=pB;on=.8;}
 if(e<.8){k=pB;on=1.;}return k;}
vec3 fund(vec2 p,vec2 uv){vec2 q=p+par*6.;float w=sin(q.x*1.55)*sin(q.y*1.55);float f=fbm(q*.004);
 vec3 c=mix(vec3(.030,.010,.016),vec3(.070,.020,.030),f)*(1.+.22*w);c+=vec3(.085,.030,.022)*exp(-dot(p,p)/(res.y*res.y*.16));
 vec2 cel=floor(q/5.);vec2 lc=fract(q/5.)-.5;float x=smoothstep(.20,.05,min(abs(lc.x-lc.y),abs(lc.x+lc.y)));float on;vec3 m=motiv(cel,on);
 float band=abs(abs(cel.x)-floor(res.x*.11/5.)*1.);float inb=smoothstep(8.,7.,band)*step(0.,1.);
 float lum=.12+.20*pow(.5+.5*sin(cel.y*.10-tm*.5),6.);c+=m*on*x*inb*lum;
 float on2;vec3 m2=motiv(cel*1.+vec2(0,3),on2);float jos=smoothstep(res.y*.40,res.y*.47,p.y);c+=m2*on2*x*jos*.16;return c;}
float prof(float s,float w,float k){return k<.5?1.+.05*sin(s/w*.898):.9+.1*sin(s*.55);}
vec4 tub(vec3 N,float v,float s,float w,vec3 col,float e,float k,float fl,float sd){vec3 K=normalize(vec3(-.45,-.6,.66));float nl=max(dot(N,K),0.),a=asin(clamp(v,-1.,1.));vec3 c;
 if(k<.5){float ce=max(3.6,w*.27);vec2 g=vec2(a*w/ce+tm*.35*step(.5,fl),s/ce);vec2 ci=floor(g),l=fract(g)-.5;float x=smoothstep(.30,.10,min(abs(l.x-l.y),abs(l.x+l.y)));float on;vec3 m=motiv(ci,on);
  vec3 baza=vec3(.055,.018,.024);float unda=pow(.5+.5*sin(s*.045-tm*4.2),8.)*fl;vec3 fir=mix(vec3(.17,.12,.10),m,on);fir=mix(fir,col*1.2,.62*unda*e*on);
  c=mix(baza,fir*(1.+.75*e),x)*(.24+1.1*nl)+col*x*on*e*(.05+1.2*unda)+col*pow(1.-N.z,2.6)*e*1.1;}
 else{float t=sin(s*.55+a*2.2);float f=.75+.25*sin(s*3.1+a*9.);vec3 y=mix(vec3(.80,.70,.55)*.55,col*.85,smoothstep(-.15,.15,t));c=y*f*(.18+1.05*nl)*(.45+.75*e);float u=pow(.5+.5*sin(s*.09-tm*5.),10.)*fl;c+=col*u*1.4;}
 return vec4(c,1.);}
vec4 nod(vec2 q,vec3 col,float st,float en,float sd,float ki,float px){float r=length(q),a=atan(q.y,q.x);vec4 o=vec4(0);float run=step(2.5,st)*step(st,3.5);
 if(r<1.06){float A=a+run*tm*.35;float z=sqrt(max(0.,1.-r*r*.86));vec3 N=normalize(vec3(q*.9,z));vec3 K=normalize(vec3(-.45,-.6,.66));float nl=max(dot(N,K),0.);
  float s8=cos(mod(A+.3927,.7854)-.3927);float s8b=cos(mod(A,.7854)-.3927);float stea=r*(s8*1.25-s8b*.42);float pet=abs(sin(A*4.));
  float fir=.72+.28*sin(A*(ki<.5?88.:56.)+r*14.);float inel=.74+.26*sin(A*(ki<.5?120.:80.));
  vec3 c=vec3(.055,.018,.024);c=mix(c,pB*.75*fir,smoothstep(.80,.74,r/(.55+.35*pet))*step(.30,r));c=mix(c,pA*1.1*fir,smoothstep(.03,-.03,r-(.34+.16*pet)));c=mix(c,pC*fir,smoothstep(.03,-.03,r-.17));
  c*=mix(.62,1.,en);float rg=smoothstep(.80,.84,r)*smoothstep(1.05,1.,r);c=mix(c,col*inel*(.55+.6*en),rg);c+=col*exp(-r*r*5.)*en*(.30+.35*run*(.5+.5*sin(tm*5.+sd*9.)));c*=.32+.95*nl;c+=col*rg*en*.35;c+=vec3(1,.95,.85)*pow(max(dot(reflect(-K,N),vec3(0,0,1)),0.),22.)*.16;o=vec4(c,1.)*smoothstep(1.06,1.06-1.5*px,r);}
 float dg=step(1.,r)*smoothstep(1.34,1.28,r)*step(.0,sin(a*24.+run*tm*3.))*step(1.16,r);o.rgb+=col*dg*(.18+.55*en);return o;}`,
    fx: `if(ty<.5){float d=length(q*vec2(.35,1.6));a=exp(-d*d*4.);k=mix(pC,vec3(1,.9,.7),.4)*.5;}else{float b=smoothstep(.95,.7,abs(q.x))*smoothstep(.16*(1.-.7*q.x),.0,abs(q.y));a=b;k=mix(vec3(1,.95,.85),k,.25)*1.3;k+=col*exp(-dot(q,q)*2.)*.6;a=max(b,exp(-dot(q,q)*3.)*.4);}`,
  };

  // 2. Deep sea: nodes are pulsing jellyfish, branches their tentacles, fine threads of light carry the work.
  T.adanc = {
    bob: 'length(q)', vant: 1.9,
    glsl: `
vec3 fund(vec2 p,vec2 uv){float y=uv.y;vec3 c=mix(vec3(.012,.085,.125),vec3(.002,.012,.028),smoothstep(0.,.85,y));vec2 q=p/res.y;float a=atan(q.x+par.x*.03,q.y+1.05);
 float ra=n2(vec2(a*9.+tm*.05,tm*.11))*n2(vec2(a*21.-tm*.07,3.));c+=vec3(.05,.30,.36)*ra*pow(1.-y,2.2)*1.1;
 float f=fbm(q*3.+vec2(tm*.02,-tm*.03)+par*.05);c+=vec3(.004,.05,.07)*f*f*1.2;float ca=pow(1.-abs(n2(q*7.+tm*.16)-n2(q*7.3-tm*.13+4.)),14.);c+=vec3(.05,.32,.34)*ca*pow(1.-y,3.)*.45;
 float d=smoothstep(.80,1.,y+.05*fbm(vec2(q.x*5.,2.)));c=mix(c,vec3(.001,.006,.012),d*.9);for(int i=0;i<5;i++){float fi=float(i);vec2 o=vec2(fract(h1(fi+3.)+tm*.004*(1.+fi*.3))*2.4-1.2,-.36+.62*h1(fi+9.)+.03*sin(tm*.3+fi));vec2 z=(q-o)*(9.+5.*h1(fi+5.));float pu=1.+.12*sin(tm*1.2+fi*2.);z.x/=pu;float bl=length(z*vec2(1.,1.25));float bell=smoothstep(1.,.80,bl)*smoothstep(.20,-.02,z.y+.05*cos(z.x*15.))*(.25+1.1*pow(min(bl,1.),3.));float te=smoothstep(.09,.0,abs(fract(z.x*2.6+.18*sin(z.y*3.-tm*1.3+fi))-.5)-.02)*smoothstep(.02,.25,z.y)*smoothstep(2.4,.1,z.y)*smoothstep(.80,.55,abs(z.x));c+=mix(vec3(.05,.35,.45),vec3(.25,.15,.5),h1(fi))*(bell*.16+te*.05);}return c;}
float prof(float s,float w,float k){return k<.5?1.+.07*sin(s*.05-tm*1.1):.85+.22*pow(.5+.5*sin(s*.22-tm*.8),3.);}
vec4 tub(vec3 N,float v,float s,float w,vec3 col,float e,float k,float fl,float sd){float a=asin(clamp(v,-1.,1.)),rim=pow(1.-N.z,1.6);vec3 K=normalize(vec3(-.2,-.85,.5));vec3 H=normalize(K+vec3(0,0,1));float sp=pow(max(dot(N,H),0.),40.);vec3 c;float al;
 if(k<.5){float can=exp(-v*v*7.);float un=pow(.5+.5*sin(s*.040-tm*3.6+sin(s*.013)*1.5),6.);c=pA*.05+mix(pA*.35,col,.55)*rim*(.45+.8*e)+col*can*(.10+.55*e+1.5*un*fl);
  float rn=0.;for(int i=-1;i<2;i++){float b=a-float(i)*.72;rn+=smoothstep(.13,.0,abs(b))*smoothstep(.25,.6,sin(s*.85));}c+=iri(s*.012-tm*.55+a*.2)*rn*(.16+.55*e);c+=vec3(.7,1.,1.)*sp*.5;c+=pB*step(.90,h2(floor(vec2(a*5.,s*.20))))*.10;al=.62+.3*rim;}
 else{float m=pow(.5+.5*sin(s*.22-tm*.8),3.);c=mix(pA*.4,col,.6)*(rim*.6+.12)*(.4+.8*e)+col*m*(.12+.75*e)*exp(-v*v*2.)+vec3(.7,1.,1.)*sp*.35;float u=pow(.5+.5*sin(s*.075-tm*5.),12.)*fl;c+=col*u*1.8;al=.55;}
 return vec4(c,al);}
vec4 nod(vec2 q,vec3 col,float st,float en,float sd,float ki,float px){float run=step(2.5,st)*step(st,3.5);float sp=run>.5?3.6:st>5.5?.5:1.25;float ph=tm*sp+sd*20.;float pu=sin(ph);vec4 o=vec4(0);
 if(ki>2.5){float r=length(q);float z=sqrt(max(0.,1.-r*r));if(r<1.){vec3 N=vec3(q,z);float rim=pow(1.-z,1.8);float f=fbm(q*3.+vec2(0,tm*.3));vec3 c=col*(rim*1.1+.15)+col*exp(-r*r*3.)*(.7+.5*f)+iri(atan(q.y,q.x)*.5+tm*.1)*smoothstep(.1,.0,abs(r-.82))*.3;c+=vec3(.8,1.,1.)*pow(max(dot(N,normalize(vec3(-.3,-.7,.8))),0.),40.)*.7;o=vec4(c,.9)*smoothstep(1.,1.-1.5*px,r);}return o;}
 vec2 b=q;b.y+=.12*pu;float lat=1.02-.10*pu;b.x/=lat;float mar=.34+.05*sin(b.x*16.+sd*9.)*step(-.5,b.y);float r=length(b*vec2(1.,b.y<0.?1.02:1.9));float in1=smoothstep(1.,1.-2.*px,r)*smoothstep(mar+2.*px,mar,b.y);
 if(in1>0.){float z=sqrt(max(0.,1.-r*r));vec3 N=normalize(vec3(b.x,b.y*1.1,z+.05));float rim=pow(1.-z,1.7);float ven=pow(abs(cos(atan(b.x,-b.y+.5)*7.)),18.);vec3 c=mix(pA*.8,col,.30+.45*en)*(.13+rim*.95)*(.62+.58*en)+col*ven*.35*en*(1.-r)+mix(pA,col,.7)*ven*.06;
  float or=0.;for(int i=0;i<4;i++){float x=(float(i)-1.5)*.30;or+=exp(-pow(length((b-vec2(x,-.18-.06*cos(x*3.)))*vec2(1.,.8))*5.2,2.));}c+=mix(col,vec3(1),.25)*or*(.18+1.0*en);c+=vec3(.8,1.,1.)*pow(max(dot(N,normalize(vec3(-.35,-.75,.6))),0.),26.)*.55;c+=col*smoothstep(.10,.0,abs(b.y-mar+.05))*(.2+.7*en);o=vec4(c,.60+.3*rim)*in1;}
 float ty=q.y-.22;if(ty>0.&&ty<2.6&&o.a<.5){float t=0.;for(int i=0;i<6;i++){float fi=float(i);float x=(fi-2.5)*.27*lat;float L=1.5+.9*h1(fi+sd*7.);float w=x+(.10+.10*ty)*sin(ty*2.6-ph*1.0+fi*1.3+sd*9.)*min(1.,ty*1.4);t+=smoothstep(.055+px,.0,abs(q.x-w))*smoothstep(L,L*.2,ty)*(.55+.45*sin(ty*13.-tm*4.*(run+.2)));}o.rgb+=mix(pA*.7,col,.30+.4*en)*t*(.26+.54*en)*(1.-o.a);o.a+=min(.25,t*.2)*(1.-o.a);}return o;}`,
    fx: `if(ty<.5){a=exp(-dot(q,q)*4.);k=pA*.55;}`,
  };

  // 3. Alien mind: a nervous system. Trunk = nerve with sheaths, nodes = living cells, thoughts = sparks.
  T.minte = {
    bob: 'length(q)', vant: 0.8,
    glsl: `
vec2 vor(vec2 p){vec2 i=floor(p),f=fract(p);float a=8.,b=8.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 o=vec2(x,y);vec2 r=o+.5+.42*sin(tm*.12+6.28*h22(i+o))-f;float d=dot(r,r);if(d<a){b=a;a=d;}else if(d<b)b=d;}return vec2(sqrt(a),sqrt(b));}
vec3 fund(vec2 p,vec2 uv){vec2 q=p/res.y;vec3 c=mix(vec3(.012,.005,.030),vec3(.034,.012,.070),fbm(q*2.2+tm*.012));float gl=exp(-dot(q,q)*3.);c+=vec3(.045,.012,.085)*gl;
 for(int i=0;i<3;i++){float fi=float(i),sc=3.2+fi*2.6;vec2 z=q*sc+par*(.10+.10*fi)+fi*13.+vec2(fbm(q*3.+fi),fbm(q*3.+9.+fi))*.8;vec2 w=vor(z);float ed=w.y-w.x;float l=smoothstep(.075,.0,ed);float im=pow(.5+.5*sin(length(z)*2.2-tm*(1.1+fi*.3)+6.28*n2(z*.6)),14.);float nu=exp(-w.x*w.x*60.);float at=.55/(1.+fi*.9);c+=mix(pA,pB,n2(z*.5+4.))*(l*(.030+.34*im)+nu*(.05+.5*im))*at;}return c;}
float prof(float s,float w,float k){if(k<.5){float x=abs(fract(s/(w*4.6))-.5)*2.;return .70+.36*smoothstep(1.,.72,x);}return .62+.45*n2(vec2(s*.11,3.))+.22*pow(.5+.5*sin(s*.31),8.);}
vec4 tub(vec3 N,float v,float s,float w,vec3 col,float e,float k,float fl,float sd){float a=asin(clamp(v,-1.,1.)),rim=pow(1.-N.z,1.9);vec3 K=normalize(vec3(-.45,-.6,.66));float nl=max(dot(N,K),0.);float sp=pow(max(dot(N,normalize(K+vec3(0,0,1))),0.),36.);vec3 c;
 if(k<.5){float fb=n2(vec2(a*5.5+sin(s*.02)*1.2,s*.030));float fi=smoothstep(.42,.62,fb);vec3 piele=mix(vec3(.10,.045,.16),vec3(.26,.10,.30),fi);c=piele*(.22+.85*nl)+mix(pA,col,.6)*rim*(.35+.75*e)+vec3(1,.85,1)*sp*.30;float x=abs(fract(s/(w*4.6))-.5)*2.;float nd=smoothstep(.80,1.,x);c+=col*nd*(.15+.95*e);
  float L=170.;float d=mod(s-tm*230.,L)-L*.5;float im=exp(-d*d*.0022);c+=mix(col,vec3(1,.95,1.),.25*im)*im*fl*(.80+.55*fi);c+=col*fi*e*.24*(.6+.4*sin(tm*3.+s*.04));}
 else{float fb=n2(vec2(a*3.5,s*.07));c=mix(vec3(.12,.05,.18),vec3(.28,.12,.34),fb)*(.25+.8*nl)*(.55+.5*e)+col*rim*(.18+.7*e)+vec3(1)*sp*.18;float L=95.;float d=mod(s-tm*150.-sd*60.,L)-L*.5;float im=exp(-d*d*.010);c+=mix(col,vec3(1),.5*im)*im*fl*2.;}
 return vec4(c,1.);}
vec4 nod(vec2 q,vec3 col,float st,float en,float sd,float ki,float px){float r=length(q),a=atan(q.y,q.x);float run=step(2.5,st)*step(st,3.5);vec4 o=vec4(0);float ca=cos(a),sa=sin(a);vec2 u=vec2(ca,sa);
 float sil=.86+.20*(n2(u*1.7+sd*40.+tm*.10)-.5)*2.*.8+.05*sin(tm*(run>.5?5.:1.1)+sd*9.);float br=n2(u*4.3+sd*60.);float den=smoothstep(.58,.86,br);float Lg=sil+den*(.55+.35*sin(tm*.7+a*3.));
 if(r<sil){float z=sqrt(max(0.,1.-(r*r)/(sil*sil)));vec3 N=normalize(vec3(q/sil,z));vec3 K=normalize(vec3(-.45,-.6,.66));float nl=max(dot(N,K),0.);float t=fbm(q*3.2+sd*20.+vec2(0,tm*.12));float cu=smoothstep(.07,.0,abs(t-.47));
  vec3 c=mix(vec3(.10,.04,.16),vec3(.30,.12,.36),t)*(.25+.95*nl)*(.55+.5*en);c+=col*pow(1.-z,2.)*(.35+.9*en);vec2 nq=q-vec2(.12,-.06);float nu=exp(-dot(nq,nq)*(8.-3.*run));c+=mix(col,vec3(1),.35*run)*nu*(.22+1.25*en);c+=col*cu*(.08+.45*en)*(run>.5?.6+.4*sin(tm*7.+t*30.):1.);c+=vec3(1,.9,1)*pow(max(dot(N,normalize(K+vec3(0,0,1))),0.),40.)*.5;o=vec4(c,1.)*smoothstep(sil,sil-2.*px,r);}
 if(r>sil*.96&&r<2.3){float ta=smoothstep(Lg+.25,sil,r)*smoothstep(.50,.80,n2(u*(4.3+2.*r)+sd*60.+.15*sin(r*6.-tm)));float im=run*pow(.5+.5*sin(r*7.-tm*6.),6.);o.rgb+=(mix(vec3(.20,.09,.28),col,.35+.5*en)*ta*(.55+.5*en)+col*ta*im*1.3)*(1.-o.a);o.a+=ta*.75*(1.-o.a);}return o;}`,
    fx: `if(ty<.5){a=exp(-dot(q,q)*5.);k=mix(pA,pB,seed)*.6;}else{float d=length(q*vec2(.55,1.8));a=exp(-d*d*5.)+.9*exp(-dot(q,q)*26.);k=mix(k,vec3(1),.35)*1.3;}`,
  };

  // 4. Light of Ra: crystal column with a golden double helix, branches like feathers of light.
  T.ra = {
    bob: 'length(q)*(1.-.22*cos(6.*atan(q.y,q.x)))', vant: 0.9,
    glsl: `
vec3 fund(vec2 p,vec2 uv){vec2 q=p/res.y;vec2 so=vec2(par.x*.015,-.30);vec2 d=q-so;float r=length(d),a=atan(d.y,d.x);vec3 c=mix(vec3(.006,.010,.045),vec3(.018,.030,.105),exp(-r*r*1.6));
 float ra=.5+.5*sin(a*24.+sin(tm*.10)*2.);float rb=.5+.5*sin(a*37.-tm*.12);c+=vec3(.36,.27,.12)*(pow(ra,5.)*.35+pow(rb,8.)*.25)*exp(-r*2.7)*.42;c+=vec3(.95,.78,.42)*(exp(-r*r*90.)*.22+smoothstep(.004,.0,abs(r-.125))*.11);
 for(int i=1;i<8;i++){float R=.125+.082*float(i);float l=smoothstep(.0022,.0,abs(r-R-.003*sin(tm*.4+float(i))));vec3 oc=.5+.5*cos(6.2832*(float(i)/8.+vec3(.0,.62,.36)));c+=mix(vec3(.55,.5,.4),oc,.5)*l*.10*(1.+.8*pow(.5+.5*sin(tm*.7-float(i)*.8),6.));}
 vec2 g=q*46.+par*.6;vec2 gi=floor(g);float s=step(.965,h2(gi));float tw=.5+.5*sin(tm*1.5+h2(gi+3.)*40.);c+=vec3(.75,.85,1.)*s*tw*exp(-dot(fract(g)-.5,fract(g)-.5)*30.)*.55;float f=fbm(q*2.4+vec2(tm*.015,0));c+=vec3(.012,.022,.070)*f;return c;}
float prof(float s,float w,float k){return k<.5?1.:.46;}
vec4 tub(vec3 N,float v,float s,float w,vec3 col,float e,float k,float fl,float sd){vec3 K=normalize(vec3(-.45,-.6,.66));vec3 c;float al;
 if(k<.5){float a=asin(clamp(v,-1.,1.));float fa=floor(a*2.55+.5)/2.55;vec3 F=normalize(vec3(sin(fa),0.,cos(fa)));float nl=max(dot(F,normalize(vec3(-.55,0,.7))),0.);float mu=smoothstep(.10,.0,abs(fract(a*2.55)-.5)-.0);float ed=lin(abs(fract(a*2.55+.5)-.5)-.5,.07);float rim=pow(1.-N.z,2.2);
  float w1=s/w*.62;float x1=sin(w1)*.62,x2=sin(w1+3.1416)*.62;float z1=.55+.45*cos(w1),z2=.55-.45*cos(w1);float hx=exp(-pow((v-x1)*6.5,2.))*z1+exp(-pow((v-x2)*6.5,2.))*z2;float tr=smoothstep(.12,.0,abs(fract(w1/3.1416*2.)-.5)-.40)*0.;
  c=vec3(.020,.035,.105)+vec3(.10,.15,.36)*nl*.55+vec3(.55,.70,1.)*(ed*.22+rim*.45);c+=mix(pC,col,.55*e)*hx*(.10+1.0*e);float un=pow(.5+.5*sin(s*.038-tm*4.),8.);c+=col*(exp(-v*v*5.)*(.22*e+1.25*un*fl)+rim*e*.55);al=.88;}
 else{float av=abs(v);float ra=exp(-v*v*30.);c=mix(vec3(1.,.93,.75),col,.35)*ra*(.35+.75*e)+col*exp(-v*v*5.)*(.10+.35*e);float u=pow(.5+.5*sin(s*.08-tm*5.),12.)*fl;c+=col*u*ra*2.;al=ra*.7;}
 return vec4(c,al);}
vec3 pana(float v,float s,float w,vec3 col,float e,float fl){float av=abs(v);float m=smoothstep(3.6,.4,av);float b=pow(.5+.5*sin((s-av*w*1.15)*1.05),2.);vec3 c=mix(mix(vec3(.95,.85,.60),col,.45),pA,smoothstep(.6,3.,av));return c*b*m*(.10+.42*e)*(.8+.4*sin(s*.05-tm*3.*fl));}
vec4 nod(vec2 q,vec3 col,float st,float en,float sd,float ki,float px){float r=length(q);float run=step(2.5,st)*step(st,3.5);vec4 o=vec4(0);
 if(r<1.){float z=sqrt(1.-r*r);vec3 N=vec3(q,z);float t=tm*(run>.5?.9:.16)+sd*9.;vec3 M=N;M.xz*=rot(t);M.xy*=rot(.5+sd*3.);vec3 best=vec3(0);float bd=-1.,b2=-1.;for(int i=0;i<20;i++){float fi=float(i);float y=1.-(fi+.5)*.1;float a=fi*2.39996;vec3 f=vec3(cos(a)*sqrt(1.-y*y),y,sin(a)*sqrt(1.-y*y));float d=dot(M,f);if(d>bd){b2=bd;bd=d;best=f;}else if(d>b2)b2=d;}
  vec3 F=best;F.xy*=rot(-.5-sd*3.);F.xz*=rot(-t);vec3 K=normalize(vec3(-.45,-.6,.66));float nl=max(dot(F,K),0.);float sp=pow(max(dot(F,normalize(K+vec3(0,0,1))),0.),18.);float ed=smoothstep(.045,.0,bd-b2);float rim=pow(1.-z,2.);
  vec3 c=vec3(.022,.036,.11)+vec3(.12,.17,.40)*nl*.7+vec3(.75,.85,1.)*(ed*.20+sp*.55)+col*rim*(.25+.8*en);float nu=exp(-r*r*(5.-2.*run));c+=mix(col,vec3(1.,.95,.8),.30)*nu*(.14+1.25*en)*(.8+.35*h1(dot(best,vec3(13,57,91))));o=vec4(c,.95)*smoothstep(1.,1.-1.5*px,r);}
 float n=ki<.5?6.:ki>2.5?8.:3.;float a=atan(q.y,q.x)+tm*(run>.5?.5:.06)*(sd>.5?1.:-1.);for(int i=0;i<2;i++){float aa=a+float(i)*3.1416/n;float pg=r*cos(mod(aa,6.2832/n)-3.1416/n);o.rgb+=mix(pC,col,.5+.4*en)*smoothstep(.022+px,.0,abs(pg-1.22))*step(1.,r)*(.10+.55*en)*step(r,1.9);}
 o.rgb+=col*smoothstep(.02+px,.0,abs(r-1.62))*(.04+.25*en)*step(.0,sin(a*n*4.));return o;}`,
    fx: `if(ty<.5){a=exp(-dot(q,q)*5.);k=pC*.6;}else{float w=abs(q.y);float ar=.55*sin(tm*9.+seed*20.);float y=w-(.10+(-q.x+.2)*.0);float tr=smoothstep(.10,.0,abs(q.x+.15+w*.55-.18*sin(w*3.)))*smoothstep(.85,.1,w)*(.6+.4*ar);float co=exp(-pow(length(q*vec2(1.,3.4))*2.6,2.));a=max(tr,co);k=mix(vec3(1.,.95,.8),k,.35)*1.25;}`,
  };

  // 5. Beyond: the fourth dimension. Nodes are tesseracts turning through 4D, the trunk a corridor of nested cells.
  T.dincolo = {
    bob: 'max(abs(q.x),abs(q.y))*1.15', vant: 1.0,
    glsl: `
uniform vec3 VA[16];uniform vec3 VB[16];
vec3 fund(vec2 p,vec2 uv){vec2 q=p/res.y;q-=vec2(par.x*.05,-.06+par.y*.05);vec3 c=vec3(.004,.004,.011);float pa=length(q);
 for(int i=0;i<3;i++){float fi=float(i);float z=log(pa+.004)*1.0;vec2 e=q*rot(z*(.55-.45*fi)+tm*.03*(1.-fi)+fi*1.1);float d=mix(max(abs(e.x),abs(e.y)),length(e),.12);float L=log(d+.002)*(2.1+fi*.6)-tm*(.20-.06*fi)+fi*.37;float w=fwidth(L);float fr=abs(fract(L)-.5);float l=smoothstep(.030+w,.0,.5-fr);float di=smoothstep(.02,.0,abs(abs(e.x)-abs(e.y))/(d+.02)-.0);vec3 k=iri(L*.07+fi*.2+.55);c+=k*(l*.10+di*.022)*smoothstep(.02,.30,pa)*(1.-.25*fi);}
 c+=vec3(.02,.02,.05)*fbm(q*3.+tm*.02);c+=vec3(.10,.12,.22)*exp(-pa*pa*26.)*.6;vec2 g=q*rot(tm*.01)*38.;vec2 gi=floor(g);c+=step(.972,h2(gi))*exp(-dot(fract(g)-.5,fract(g)-.5)*40.)*vec3(.7,.75,1.)*.5;return c;}
float prof(float s,float w,float k){return k<.5?1.:.9;}
vec4 tub(vec3 N,float v,float s,float w,vec3 col,float e,float k,float fl,float sd){float rim=pow(1.-N.z,1.7);vec3 K=normalize(vec3(-.45,-.6,.66));float sp=pow(max(dot(N,normalize(K+vec3(0,0,1))),0.),40.);vec3 c=vec3(0);float al;
 if(k<.5){for(int i=0;i<3;i++){float o=(float(i)-1.)*.055;float vv=v*(1.+o);float y=s/w*.42+o*1.4;float cy=fract(y)-.5;float ad=.62+.38*cos(y*6.2832*.5);float cad=max(abs(vv)/.86,abs(cy)*2.);float l1=lin(cad-.92,.07),l2=lin(max(abs(vv)/.46,abs(cy)*3.8)-.92,.12)*ad;float dg=lin(abs(abs(vv)-.46-(.40)*(abs(cy)*3.8-1.)/1.0)*.9,.10)*step(.26,abs(cy))*step(abs(vv),.88);float x=l1+l2*.9+dg*.45;c[i]+=x;}
  float un=pow(.5+.5*sin(s*.040-tm*4.4),8.);c=mix(vec3(dot(c,vec3(.333))),c,.75)*mix(pA*.55,col,.35+.6*e)*(.35+.95*e+1.3*un*fl);c+=vec3(.010,.012,.030)+iri(v*.35+s*.004+tm*.05)*rim*.30+col*rim*e*.5+vec3(1)*sp*.45;c+=col*exp(-v*v*4.)*(.10*e+.7*un*fl);al=.90;}
 else{vec3 sh=vec3(exp(-pow((v+.38)*3.4,2.)),exp(-pow(v*3.4,2.)),exp(-pow((v-.38)*3.4,2.)));c=mix(sh*.75,col*(sh.g+.35*(sh.r+sh.b)),.62)*(.30+.80*e);float ce=step(.5,fract(s*.055-tm*.7*fl));c*=.62+.38*ce;float u=pow(.5+.5*sin(s*.08-tm*5.),12.)*fl;c+=col*u*1.5*sh.g;al=.5;}
 return vec4(c,al);}
float sg(vec2 p,vec2 a,vec2 b){vec2 e=b-a,w=p-a;return length(w-e*clamp(dot(w,e)/max(dot(e,e),1e-5),0.,1.));}
vec4 nod(vec2 q,vec3 col,float st,float en,float sd,float ki,float px){float r=length(q);if(r>2.1)return vec4(0);float run=step(2.5,st)*step(st,3.5);vec4 o=vec4(0);float z=sqrt(max(0.,1.-r*r*.72));if(r<1.17){float rim=pow(1.-z,1.8);o=vec4(vec3(.008,.009,.022)+iri(atan(q.y,q.x)*.16+tm*.05+sd)*rim*.28+col*exp(-r*r*3.2)*(.08+.55*en),.86)*smoothstep(1.17,1.17-2.*px,r);}
 vec2 p=q*rot(sd*1.57)*.86;float l=0.,g=0.;for(int i=0;i<16;i++)for(int b=0;b<4;b++){int j=i^(1<<b);if(j<i)continue;vec3 A=run>.5?VB[i]:VA[i],B=run>.5?VB[j]:VA[j];float d=sg(p,A.xy,B.xy);float ad=.5*(A.z+B.z);float w=.020+.030*ad+px*.6;l+=smoothstep(w,w*.25,d)*(.35+.75*ad);g+=.0035/(d*d+.012)*ad;}
 vec3 k=mix(mix(pA,vec3(1),.25)*.5,col,.45+.5*en);o.rgb+=k*(min(l,1.6)*(.42+.85*en)+min(g,1.2)*.28*en);o.a=max(o.a,min(1.,l)*.9);return o;}`,
    fx: `if(ty<.5){a=exp(-dot(q,q)*5.);k=iri(seed)*.5;}else{vec2 z=q*rot(tm*2.+seed*9.);float m=max(abs(z.x),abs(z.y));a=smoothstep(.10,.0,abs(m-.55))+smoothstep(.10,.0,abs(m-.26))*.9;k=mix(k,vec3(1),.3)*1.3;a+=exp(-dot(q,q)*3.)*.25;}`,
    patru: true,
  };

  const VS_FULL = 'void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}';
  const FS_BG = (t) => t.glsl + 'uniform vec2 fr;uniform vec2 ce;out vec4 o;void main(){vec2 uv=vec2(gl_FragCoord.x/fr.x,1.-gl_FragCoord.y/fr.y);vec2 p=uv*res-ce;vec3 c=fund(p,uv);c+=(h2(gl_FragCoord.xy+fract(tm))-.5)/255.;o=vec4(c,1.);}';
  const FS_COPY = 'uniform sampler2D a;out vec4 o;uniform vec2 fr;void main(){o=texture(a,gl_FragCoord.xy/fr);}';
  const VS_TUB = 'layout(location=0) in vec4 i0;layout(location=1) in vec4 i1;layout(location=2) in vec4 i2;layout(location=3) in vec4 i3;uniform vec4 cam;out vec4 a,b;out vec3 c;out vec2 nn;out float dm;void main(){a=i1;b=i2;c=i3.rgb;dm=i3.w;nn=i0.zw;vec2 p=(i0.xy*cam.z+cam.xy)/res;gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0.,1.);}';
  // a: v, s, halfW, kind | b: energy, flow, seed, dash
  const FS_TUB = (t) => t.glsl + (t === T.ra ? '' : 'vec3 pana(float v,float s,float w,vec3 col,float e,float fl){return vec3(0);}') + 'in vec4 a,b;in vec3 c;in vec2 nn;in float dm;out vec4 o;uniform vec4 cam;void main(){float w=a.z,k=a.w,s=a.y,e=b.x;float pr=prof(s,w,k);float v=a.x/pr;float av=abs(v);float px=1.2/(w*pr*cam.z*max(1.,res.x/res.x));o=vec4(0);if(k>1.5){float d=abs(a.x)*w,u=.7/cam.z,lin1=smoothstep(w+u,max(0.,w-u),d),z=(b.z-s)*b.y,pl=z<0.?exp(-z*z/30.):exp(-z/34.),ha=exp(-d*d/6.);vec3 f=c*lin1*(.30+.95*e)+c*ha*.16*e+mix(c,vec3(1),.72)*lin1*pl*1.15+c*ha*pl*.55;o=vec4(f,lin1*.82)*(1.-dm);return;}float ds=b.w>.5?smoothstep(.0,.12,abs(fract(s/(k<.5?20.:13.))-.5)-.17):1.;' +
    'float cut=b.w>.5?1.-smoothstep(.27,.30,abs(fract(s/(k<.5?22.:14.))-.5)):1.;if(av<1.){vec3 N=normalize(vec3(nn*v,sqrt(max(0.,1.-v*v))));o=tub(N,v,s,w,c,e,k,b.y,b.z)*smoothstep(1.,1.-px*1.6,av)*cut;}' +
    'float h=max(0.,av-1.)*w;o.rgb+=c*exp(-h*(k<.5?.16:.24))*(k<.5?.30:.26)*e*(av<1.?.12:1.)*cut*smoothstep(1.,.75,abs(a.x)/(k<.5?3.4:6.5))*(1.+.7*b.y);if(k>.5)o.rgb+=pana(v,s,w*pr,c,e,b.y)*cut;o*=1.-dm;}';
  const VS_NOD = 'layout(location=0) in vec4 i0;layout(location=1) in vec4 i1;layout(location=2) in vec4 i2;uniform vec4 cam;out vec2 q;out vec4 c,d;out float px,dm;void main(){dm=i0.w;vec2 u=vec2((gl_VertexID&1)*2-1,(gl_VertexID>>1)*2-1);q=u*3.4;c=i1;d=i2;px=1.1/(i0.z*cam.z);vec2 p=((i0.xy+q*i0.z)*cam.z+cam.xy)/res;gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0.,1.);}';
  // d: state code, seed, kind (0 step, 1 helper, 2 small, 3 server), archived
  const FS_NOD = (t) => t.glsl + 'in vec2 q;in vec4 c,d;in float px,dm;out vec4 o;void main(){float en=c.a*(d.w>.5?.65:1.);float r=length(q);o=nod(q,c.rgb,d.x,en,d.y,d.z,px);if(d.w>.5)o*=.82;float run=step(2.5,d.x)*step(d.x,3.5);float pu=.5+.5*sin(tm*(run>.5?4.2:d.x>4.5?3.:1.2)+d.y*20.);float ha=exp(-max(0.,r-.9)*2.3)*smoothstep(3.4,2.,r)*en*(.20+run*(.06+.5*max(0.,-d.w))+step(4.5,d.x)*(.12+.30*pu));o.rgb+=c.rgb*ha*(1.-o.a*.85);float ar=max(0.,-d.w);if(d.x>4.5||(run>.5&&ar>.02)){float f=run>.5?1.-ar:fract(tm*.8+d.y);o.rgb+=c.rgb*smoothstep(.07,.0,abs(r-1.1-f*1.7))*(1.-f)*(1.-f)*.55*en;}o*=1.-dm;}';
  const VS_FX = 'layout(location=0) in vec4 i0;layout(location=1) in vec4 i1;layout(location=2) in vec4 i2;uniform vec4 cam;uniform float fundal;out vec2 q;out vec3 c;out float ty,seed,al;void main(){vec2 u=vec2((gl_VertexID&1)*2-1,(gl_VertexID>>1)*2-1);q=u;c=i1.rgb;ty=i1.a;seed=i2.x;al=i2.y;float a=i0.w;vec2 v=mat2(cos(a),sin(a),-sin(a),cos(a))*(u*vec2(1.,i2.z))*i0.z;vec2 p=((i0.xy+v)*cam.z+cam.xy)/res;gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0.,1.);}';
  const FS_FX = (t) => 'in vec2 q;in vec3 c;in float ty,seed,al;out vec4 o;void main(){vec3 col=c,k=c;float a=0.;if(ty>.5&&ty<1.5){float d=' + t.bob + ';a=exp(-d*d*5.2);k=c*(.8+1.1*exp(-d*d*13.))+vec3(.62)*exp(-d*d*24.);}else{' + t.fx + '}a=clamp(a,0.,1.4)*al*smoothstep(1.,.8,max(abs(q.x),abs(q.y)));o=vec4(k*a,ty>.5&&ty<1.5?a*.55:0.);}';

  // the glass behind a panel: dark enough for text, clear enough for the living background. pn: alpha, header height, lit, radius
  const FS_PAN = 'uniform vec2 fr;uniform vec4 box,pn;out vec4 o;void main(){vec2 p=vec2(gl_FragCoord.x/fr.x,1.-gl_FragCoord.y/fr.y)*res;vec2 h=box.zw*.5;vec2 q=abs(p-box.xy-h)-h+pn.w;float d=length(max(q,0.))+min(max(q.x,q.y),0.)-pn.w;float m=smoothstep(.7,-.7,d);' +
    'float y=(p.y-box.y)/max(1.,box.w);float cap=pn.y>0.?smoothstep(.7,-.7,p.y-box.y-pn.y):0.;float mg=exp(d*.055);vec3 k=pA*(.012+.050*mg+.05*cap+.05*pn.z*mg)+pB*.020*(1.-y);o=vec4(k,min(.94,pn.x+.16*cap+.05*mg))*m;}';

  const COD = { unknown: 0, idle: 0, skipped: 1, pending: 2, jumped: 2, running: 3, ok: 4, warn: 5, fail: 6 };
  const EN = { unknown: 0.28, idle: 0.36, skipped: 0.26, pending: 0.4, jumped: 0.4, running: 1, ok: 0.7, warn: 1, fail: 1 };

  // the other panels name the same states in their own words
  const STATE = { thinking: 'running', streaming: 'running', tool_wait: 'running', waiting: 'pending', queued: 'pending', cooldown: 'warn', limited: 'warn', half_open: 'warn', stale: 'warn', busy: 'warn', error: 'fail', contention: 'fail', done: 'ok', free: 'ok', up: 'ok' };
  const api = { THEMES: Object.keys(T), COD, EN, reason: '' };
  api._src = (n) => ({ bg: [VS_FULL, FS_BG(T[n])], copy: [VS_FULL, FS_COPY], tub: [VS_TUB, FS_TUB(T[n])], nod: [VS_NOD, FS_NOD(T[n])], fx: [VS_FX, FS_FX(T[n])], pan: [VS_FULL, FS_PAN] });
  api._common = COMMON;
  if (typeof module !== 'undefined' && module.exports) module.exports = Object.assign(api, { _themes: T });
  g.WTArt = api;
  if (typeof document === 'undefined') return;

  let gl = null, cv = null, theme = null, id = '', P = {}, failed = false, bgF = null, bgAt = -1, live = false;
  let W = 0, H = 0, dpr = 1, tN = 0, nN = 0, fN = 0, now0 = 0, active = 0, S = null, tree = null, scenes = [];
  const tubes = new Float32Array(16 * 26000), nods = new Float32Array(12 * 160), fx = new Float32Array(12 * 2600);
  const vaos = {}, mouse = { x: 0, y: 0, sx: 0, sy: 0 }, colCache = new Map(), smooth = new Map();

  function stop(why) {
    failed = true; api.reason = String(why || '').slice(0, 400);
    if (cv) cv.style.display = 'none';
    if (typeof document !== 'undefined') delete document.documentElement.dataset.art;
    if (live) { live = false; setTimeout(relayout, 0); }
    try { console.warn('[art] back to the 2D drawing: ' + api.reason); } catch (_) { /* no console */ }
  }
  function prog(vs, fs) {
    const p = gl.createProgram(), sh = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([type, src]) => { const s = gl.createShader(type); gl.shaderSource(s, COMMON + src); gl.compileShader(s); gl.attachShader(p, s); return s; });
    gl.linkProgram(p); // the result is read in ready(): asking for it here would freeze the window while the driver works
    const loc = {};
    return { p, sh, u: (n) => (n in loc ? loc[n] : (loc[n] = gl.getUniformLocation(p, n))) };
  }
  function vao(name, data, stride, sizes, inst) {
    const a = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    let o = 0; sizes.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride * 4, o); if (inst) gl.vertexAttribDivisor(i, 1); o += n * 4; });
    gl.bindVertexArray(null); vaos[name] = { a, b, data, stride };
  }
  addEventListener('mousemove', (e) => { mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  // Lets go of the picture and the graphics card, so another theme can start in the same page (no reload).
  api.reset = function () {
    const oldCanvas = cv, oldGl = gl;
    cv = gl = null; id = ''; live = failed = false; bgF = null; bgAt = -1; api.reason = ''; api.frames = 0; P = {}; colCache.clear(); smooth.clear();
    delete document.documentElement.dataset.art;
    if (oldCanvas) oldCanvas.remove();
    const x = oldGl && oldGl.getExtension('WEBGL_lose_context'); if (x) x.loseContext();
  };
  function init(themeId) {
    id = themeId; theme = T[themeId]; if (!theme) return stop('unknown theme ' + themeId);
    try {
      cv = document.createElement('canvas'); cv.id = 'art-canvas';
      cv.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;z-index:0;pointer-events:none;display:block';
      gl = cv.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
      if (!gl) return stop('no WebGL2');
      P = {}; for (const [k, v] of Object.entries(api._src(themeId))) P[k] = prog(v[0], v[1]);
      vao('tub', tubes, 16, [4, 4, 4, 4], false); vao('nod', nods, 12, [4, 4, 4], true); vao('fx', fx, 12, [4, 4, 4], true); vaos.gol = { a: gl.createVertexArray() };
      const me = cv; cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (cv === me) stop('context lost'); });
      const host = document.getElementById('canvas'); cv.style.display = 'none'; host.parentNode.insertBefore(cv, host);
      const par = gl.getExtension('KHR_parallel_shader_compile'), t0 = performance.now(), wait = () => { if (failed || cv !== me) return; if (par && !Object.values(P).every((x) => gl.getProgramParameter(x.p, par.COMPLETION_STATUS_KHR))) return setTimeout(wait, 60); ready(t0); };
      setTimeout(wait, 0);
    } catch (e) { stop(e && e.message || e); }
  }
  // The first start on a machine can take the driver seconds; until then the 2D drawing stays on screen.
  function ready(t0) {
    for (const x of Object.values(P)) if (!gl.getProgramParameter(x.p, gl.LINK_STATUS)) return stop(x.sh.map((q) => gl.getShaderInfoLog(q)).join(' ') + gl.getProgramInfoLog(x.p));
    live = true; api.readyMs = Math.round(performance.now() - t0); cv.style.display = 'block'; document.documentElement.dataset.art = id; relayout();
  }
  const relayout = () => dispatchEvent(new Event('resize')); // node sizes differ between the two drawings
  // true when the current skin is a living theme and the graphics card can draw it
  api.on = function () {
    const S = g.WTSkins && g.WTSkins.current; const want = S && S.art;
    if (!want || failed) return false;
    if (id !== want) init(want);
    return live && !failed;
  };
  api.wind = () => theme.vant;
  api.info = () => ({ id, failed, reason: api.reason, frames: api.frames || 0, readyMs: api.readyMs, scenes: scenes.length, nodes: scenes.reduce((a, q) => a + q.nods.length, 0), w: cv && cv.width, h: cv && cv.height });

  function color(rgb) {
    if (typeof rgb === 'string') { const n = parseInt(rgb.slice(1, 7), 16); rgb = [n >> 16 & 255, n >> 8 & 255, n & 255]; }
    const k = (rgb[0] | 0) << 16 | (rgb[1] | 0) << 8 | (rgb[2] | 0); let c = colCache.get(k); if (c) return c;
    const n = g.WTSkins.remapRgb(g.WTSkins.current, rgb[0] | 0, rgb[1] | 0, rgb[2] | 0);
    c = [n.r, n.g, n.b].map((v) => Math.pow(v / 255, 1.35)); if (colCache.size > 4000) colCache.clear(); colCache.set(k, c); return c;
  }
  // energies grow and fade instead of jumping
  function ease(key, v, dt) { const o = smooth.get(key); const n = o == null ? v : o + (v - o) * Math.min(1, (dt || 16) * 0.005); smooth.set(key, n); return n; }

  const scene = (clip, o) => ({ clip, cam: (o && o.cam) || [0, 0, 1], pan: (o && o.panel) || null, geo: [], runs: [], nods: [], braids: [], beads: !o || o.beads !== false });
  api.begin = function (o) { W = o.W; H = o.H; dpr = o.dpr; tN = nN = fN = 0; tree = S = scene(null, null); scenes = []; active = 0; now0 = o.now; };
  // Everything drawn between open() and close() belongs to one panel: clip = [x, y, w, h] in window px;
  // o.cam = its own [x, y, scale]; o.panel = {alpha, head, lit, radius} lays the glass first.
  api.open = function (clip, o) { S = scene(clip, o); scenes.push(S); return S; };
  api.close = function () { S = tree; };

  function vertex(q, v, kind, c, e, fl, sd, ds, dm) {
    if (tN >= 25990) return; const k = tN++ * 16;
    tubes[k] = q.x + q.nx * q.w * v; tubes[k + 1] = q.y + q.ny * q.w * v; tubes[k + 2] = q.nx; tubes[k + 3] = q.ny; tubes[k + 4] = v; tubes[k + 5] = q.s; tubes[k + 6] = q.w; tubes[k + 7] = kind;
    tubes[k + 8] = e; tubes[k + 9] = fl; tubes[k + 10] = sd; tubes[k + 11] = ds; tubes[k + 12] = c[0]; tubes[k + 13] = c[1]; tubes[k + 14] = c[2]; tubes[k + 15] = dm;
  }
  // Strands that turn around each other: every point brings its own colour, energy, width and distance;
  // the pieces are laid from far to near, so they really pass over and under. [{pts:[{x,y,z,w,rgb,energy,flow,dim}], seed}]
  function braid(list) {
    const seg = [];
    for (const o of list) {
      const L = o.pts, n = L.length; let s = 0;
      for (let i = 0; i < n; i++) { const q = L[i], a = L[Math.max(0, i - 1)], b = L[Math.min(n - 1, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1; q.nx = -(b.y - a.y) / l; q.ny = (b.x - a.x) / l; if (i) s += Math.hypot(q.x - a.x, q.y - a.y); q.s = s; q.c = color(q.rgb); }
      for (let i = 0; i < n - 1; i++) seg.push([L[i], L[i + 1], o.seed || 0, (L[i].z + L[i + 1].z) / 2]);
    }
    seg.sort((a, b) => b[3] - a[3]);
    const p = (q, v, sd) => vertex(q, v * 6.5, 1, q.c, q.energy, q.flow || 0, sd, 0, q.dim || 0);
    for (const [a, b, sd] of seg) { p(a, -1, sd); p(a, 1, sd); p(b, -1, sd); p(b, -1, sd); p(a, 1, sd); p(b, 1, sd); }
  }
  api.braid = function (list) { S.braids.push(list); };
  // Nothing in a living world is ruler-straight: the same slow swell, tied to the place on the screen, moves every line,
  // so neighbours breathe together. ph = phase; half a turn apart, two lines on one way wind around each other.
  const swell = (at, ph) => { const t = now0 * 0.001; return 0.68 * Math.sin(at * 0.052 + t * 1.15 + ph) + 0.42 * Math.sin(at * 0.021 - t * 0.6 + ph * 1.7); };
  api.organic = function (P, amp, ph) {
    let L = 0; for (let i = 1; i < P.length; i++) L += Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y);
    if (!(L > 24)) return P;
    const n = Math.min(260, Math.ceil(L / 6)), A = [P[0]]; let i = 1, done = 0;
    for (let j = 1; j < n; j++) { const s = L * j / n; let l = Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y); while (done + l < s && i < P.length - 1) { done += l; i++; l = Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y); } const u = l ? (s - done) / l : 0; A.push({ x: P[i - 1].x + (P[i].x - P[i - 1].x) * u, y: P[i - 1].y + (P[i].y - P[i - 1].y) * u }); }
    A.push(P[P.length - 1]);
    for (let k = 0; k < 10; k++) for (let j = 1, px = A[0].x, py = A[0].y; j < n; j++) { const q = A[j], x = q.x, y = q.y; A[j] = { x: (px + 2 * x + A[j + 1].x) / 4, y: (py + 2 * y + A[j + 1].y) / 4 }; px = x; py = y; }
    const m = amp * Math.max(1, Math.min(1.35, theme.vant));
    return A.map((q, j) => { const a = A[Math.max(0, j - 2)], b = A[Math.min(n, j + 2)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1, s = L * j / n, k = m * Math.min(1, s / 34, (L - s) / 34) * swell(q.x + q.y, ph || 0); return { x: q.x - (b.y - a.y) / l * k, y: q.y + (b.x - a.x) / l * k }; });
  };
  // A frame of living thread around a box (cards, panels, buttons). o: {w, rgb, energy, flow, r, dash, dim, seed}
  api.frame = function (x, y, w, h, o) {
    const r = Math.min(o.r == null ? 8 : o.r, w / 2, h / 2), pts = [], sway = (o.sway || 0) * Math.max(1, theme.vant), sd = (o.seed || 0) * 9;
    const add = (px, py, nx, ny) => { const k = sway ? sway * swell(px + py, sd) : 0; pts.push({ x: px + nx * k, y: py + ny * k }); };
    const side = (x0, y0, x1, y1, nx, ny) => { const l = Math.hypot(x1 - x0, y1 - y0), n = sway ? Math.max(1, Math.round(l / 15)) : 1; for (let i = 0; i <= n; i++) add(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, nx, ny); };
    const turn = (cx, cy, a0) => { for (let i = 1; i < 5; i++) { const a = a0 + i * Math.PI / 10; add(cx + Math.cos(a) * r, cy + Math.sin(a) * r, Math.cos(a), Math.sin(a)); } };
    side(x + r, y, x + w - r, y, 0, -1); turn(x + w - r, y + r, -Math.PI / 2); side(x + w, y + r, x + w, y + h - r, 1, 0); turn(x + w - r, y + h - r, 0); side(x + w - r, y + h, x + r, y + h, 0, 1); turn(x + r, y + h - r, Math.PI / 2); side(x, y + h - r, x, y + r, -1, 0); turn(x + r, y + r, Math.PI); pts.push(Object.assign({}, pts[0]));
    S.geo.push({ k: 1, o: { pts, w0: o.w, w1: o.w, rgb: o.rgb, energy: o.energy * 0.55, // frames stay behind the threads
      dash: o.dash, dim: o.dim, seed: sd } });
  };
  // Threads on a way that is drawn elsewhere (the trunk): see threads()
  api.flow = function (o) { active = 1; S.runs.push(o); };

  // One continuous tube through parts [{pts,w0,w1,rgb,energy,flow,dash,seed}] that follow each other: the directions
  // are smoothed over the joints, so the glow does not fold where two parts meet. kind 0 trunk | 1 branch.
  function tube(parts, kind) {
    const L = [];
    parts.forEach((o) => { const n = o.pts.length - 1, c = color(o.rgb); o.pts.forEach((q, i) => { const e = L[L.length - 1]; if (e && Math.hypot(q.x - e.x, q.y - e.y) < (i ? 1.5 : 10)) { if (!i) { e.x = (e.x + q.x) / 2; e.y = (e.y + q.y) / 2; } return; } L.push({ x: q.x, y: q.y, w: Math.max(0.8, (o.w0 + (o.w1 - o.w0) * i / n) / 2), o, c }); }); });
    const n = L.length, ext = kind ? 6.5 : 3.4, R = kind && !(parts[0].smooth) ? 1 : 3; if (n < 2) return; let s = 0;
    if (!kind) for (let k = 0; k < 3; k++) { let px = L[0].x, py = L[0].y; for (let i = 1; i < n - 1; i++) { const q = L[i], x = q.x, y = q.y; q.x = (px + 2 * x + L[i + 1].x) / 4; q.y = (py + 2 * y + L[i + 1].y) / 4; px = x; py = y; } }
    L.forEach((q, i) => { const a = L[Math.max(0, i - R)], b = L[Math.min(n - 1, i + R)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1; q.nx = -(b.y - a.y) / l; q.ny = (b.x - a.x) / l; if (i) s += Math.hypot(q.x - L[i - 1].x, q.y - L[i - 1].y); q.s = s; });
    const put = (q, side, o, c) => vertex(q, side * ext, kind, c, o.energy, o.flow ? 1 : 0, o.seed || 0, o.dash ? 1 : 0, o.dim || 0);
    for (let i = 0; i < n - 1; i++) { const a = L[i], b = L[i + 1], o = b.o, c = b.c; put(a, -1, o, c); put(a, 1, o, c); put(b, -1, o, c); put(b, -1, o, c); put(a, 1, o, c); put(b, 1, o, c); }
  }
  api.stem = function (o) { if (o.flow) active = Math.max(active, 1); S.geo.push({ k: 0, o }); };
  // o.wave = how far the line may sway from its way (px)
  api.link = function (o) { if (o.wave) o = Object.assign({}, o, { pts: api.organic(o.pts, o.wave, o.phase == null ? (o.seed || 0) * 9 : o.phase), smooth: true }); if (o.flows && o.flows.length) { active = 1; S.runs.push({ pts: o.pts, flows: o.flows, leg: o.leg, back: o.back, dim: o.dim, lane: o.lane, thin: o.thin }); o = Object.assign({}, o, { energy: Math.min(o.energy, 0.16) }); } S.geo.push({ k: 1, o: o.flow ? Object.assign({}, o, { flow: false }) : o }); };
  api.node = function (o) {
    if (S !== tree) { S.nods.push(o); return; }
    knot(o);
  };
  function knot(o) {
    if (nN >= 158) return; const st = STATE[o.state] || o.state, c = color(o.rgb), q = st === 'running' && typeof o.rgb === 'string' && g.WTFlow ? g.WTFlow.look(o.flow || o.rgb) : null, e = ease('n' + o.id, q ? 0.34 + 0.36 * q.energy : EN[st] == null ? 0.2 : EN[st], o.dt) + (q ? 0.3 * q.arrive : 0), k = nN++ * 12;
    nods[k] = o.x; nods[k + 1] = o.y; nods[k + 2] = o.r; nods[k + 3] = o.dim || 0; nods[k + 4] = c[0]; nods[k + 5] = c[1]; nods[k + 6] = c[2]; nods[k + 7] = e; nods[k + 8] = COD[st] || 0; nods[k + 9] = o.seed; nods[k + 10] = o.kind; nods[k + 11] = o.archived ? 1 : q ? -q.arrive : 0;
  }
  function part(x, y, r, ang, c, ty, seed, al, asp) { if (fN >= 2598) return; const k = fN++ * 12; fx[k] = x; fx[k + 1] = y; fx[k + 2] = r; fx[k + 3] = ang; fx[k + 4] = c[0]; fx[k + 5] = c[1]; fx[k + 6] = c[2]; fx[k + 7] = ty; fx[k + 8] = seed; fx[k + 9] = al; fx[k + 10] = asp == null ? 1 : asp; }
  const h = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  // One thread per working session, side by side like fibres in a cable: count the threads and you know how many work.
  // A thread is as bright as its session is recent, and one short light runs through it when the session did something.
  // r: {pts, flows: [colour], leg: [from, to] = this part of the pulse's road, lane: px between threads, thin: half width,
  //     back: the pulse runs from the end to the start, look: a ready look instead of the colour's own (an ended run)}
  function threads(r) {
    const Q = r.pts, n = Q.length, all = g.WTFlow, cols = r.flows; if (n < 2 || !all) return;
    const leg = r.leg || [0.12, 0.36], gap = r.lane || 3.2, hw = r.thin || 0.95, ext = 6.5, L = [];
    let s = 0;
    for (let i = 0; i < n; i++) { const a = Q[Math.max(0, i - 2)], b = Q[Math.min(n - 1, i + 2)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1; if (i) s += Math.hypot(Q[i].x - Q[i - 1].x, Q[i].y - Q[i - 1].y); L.push({ x: Q[i].x, y: Q[i].y, nx: -(b.y - a.y) / l, ny: (b.x - a.x) / l, w: hw, s }); }
    cols.forEach((rgb, ci) => {
      const q = r.look || all.look(rgb); if (!q || !(q.reach > 0)) return;
      const c = color(rgb), lane = (r.at == null ? ci - (cols.length - 1) / 2 : r.at) * gap, p = q.way(leg[0], leg[1]), head = p < 0 ? -1e4 : (r.back ? 1 - p : p) * s, e = q.energy * (r.alpha == null ? 1 : r.alpha);
      const T = L.map((v) => { const k = lane * Math.min(1, v.s / 26, (s - v.s) / 26); return Object.assign({}, v, { x: v.x + v.nx * k, y: v.y + v.ny * k }); });
      const put = (v, side) => vertex(v, side * ext, 2, c, e, r.back ? -1 : 1, head, 0, r.dim || 0);
      for (let i = 0; i < n - 1 && T[i].s <= s * q.reach; i++) { const a = T[i], b = T[i + 1]; put(a, -1); put(a, 1); put(b, -1); put(b, -1); put(a, 1); put(b, 1); }
    });
  }

  function upload(name, count) { const v = vaos[name]; gl.bindBuffer(gl.ARRAY_BUFFER, v.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, v.data, 0, count * v.stride); gl.bindVertexArray(v.a); }
  function setup(p, tm, cam) {
    gl.useProgram(p.p); gl.uniform1f(p.u('tm'), tm); gl.uniform2f(p.u('res'), W, H); gl.uniform2f(p.u('par'), mouse.sx, mouse.sy); if (cam) gl.uniform4f(p.u('cam'), cam[0], cam[1], cam[2], 0);
    const h3 = g.WTSkins.current.tint; ['pA', 'pB', 'pC'].forEach((n, i) => gl.uniform3f(p.u(n), h3[i][0], h3[i][1], h3[i][2]));
  }
  // 16 corners of a tesseract, turned in two 4D planes and projected twice; z = nearness
  function hyper(t) {
    const out = new Float32Array(48), c1 = Math.cos(t), s1 = Math.sin(t), c2 = Math.cos(t * 0.7), s2 = Math.sin(t * 0.7), c3 = Math.cos(t * 0.31 + 0.6), s3 = Math.sin(t * 0.31 + 0.6);
    for (let i = 0; i < 16; i++) { let x = i & 1 ? 1 : -1, y = i & 2 ? 1 : -1, z = i & 4 ? 1 : -1, w = i & 8 ? 1 : -1, q; q = x * c1 - w * s1; w = x * s1 + w * c1; x = q; q = y * c2 - z * s2; z = y * s2 + z * c2; y = q; q = x * c3 - z * s3; z = x * s3 + z * c3; x = q; const k = 1.55 / (2.9 - w), d = 2.6 / (3.6 - z * k); out[i * 3] = x * k * d * 0.82; out[i * 3 + 1] = y * k * d * 0.82; out[i * 3 + 2] = Math.max(0, Math.min(1, 0.5 + 0.28 * w + 0.2 * z)); }
    return out;
  }

  // cam = [x, y, scale] of the tree; clip = [x, y, w, h] in css px or null when the tree is hidden; centre = where the picture is centred
  api.end = function (o) {
    if (!gl || failed) return;
    try {
      const calm = g.matchMedia && g.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.2 : 1, tm = (now0 * 0.001 * calm) % 3600, cam = o.cam, rs = Math.min(1.5, dpr) * (W * H > 3.2e6 ? 0.8 : 1), cw = Math.max(2, Math.round(W * rs)), ch = Math.max(2, Math.round(H * rs));
      mouse.sx += (mouse.x - mouse.sx) * 0.05; mouse.sy += (mouse.y - mouse.sy) * 0.05;
      if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; if (bgF) { gl.deleteTexture(bgF.t); gl.deleteFramebuffer(bgF.f); } const bw = Math.max(2, cw >> 1), bh = Math.max(2, ch >> 1), t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, bw, bh); [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach((x) => gl.texParameteri(gl.TEXTURE_2D, x[0], x[1])); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); bgF = { t, f, w: bw, h: bh }; bgAt = -1; }
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
      if (bgAt < 0 || now0 - bgAt > 30) { // the background moves slowly: half the pixels, half the frames
        gl.bindFramebuffer(gl.FRAMEBUFFER, bgF.f); gl.viewport(0, 0, bgF.w, bgF.h); setup(P.bg, tm); gl.uniform2f(P.bg.u('fr'), bgF.w, bgF.h); gl.uniform2f(P.bg.u('ce'), o.centre[0], o.centre[1]); gl.bindVertexArray(vaos.gol.a); gl.drawArrays(gl.TRIANGLES, 0, 3); bgAt = now0;
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cw, ch); setup(P.copy, tm); gl.uniform2f(P.copy.u('fr'), cw, ch); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, bgF.t); gl.uniform1i(P.copy.u('a'), 0); gl.bindVertexArray(vaos.gol.a); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      // far particles, in window space
      const up = id === 'ie' || id === 'adanc' ? -1 : -1, tint = g.WTSkins.current.tint, wx = W, n = 90;
      for (let i = 0; i < n; i++) { const a = h(i), b = h(i + 50), c = h(i + 100), sp = 6 + 16 * c, y = (((b * H + up * tm * sp * (id === 'ie' ? -0.6 : 1)) % H) + H) % H, x = (a * wx + 22 * Math.sin(tm * 0.3 + i) + mouse.sx * -14 * c + wx) % wx; part(x, y, id === 'ie' ? 5 + 5 * c : 1.6 + 2.8 * c, id === 'ie' ? tm * 0.4 * (a - 0.5) + i : 0, tint[0], 0, a, (0.25 + 0.6 * h(i + 7)) * (0.55 + 0.45 * Math.sin(tm * 1.1 + i * 1.7)), 1); }
      if (fN) { setup(P.fx, tm, [0, 0, 1]); upload('fx', fN); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, fN); fN = 0; }
      tree.clip = o.clip; tree.cam = cam;
      if (o.clip && nN) paint(tree, tm, cw, ch);
      for (const q of scenes) { tN = nN = fN = 0; q.nods.forEach(knot); paint(q, tm, cw, ch); }
      gl.disable(gl.SCISSOR_TEST);
      gl.bindVertexArray(null); api.frames = (api.frames || 0) + 1;
      if (api.frames === 2) { const e = gl.getError(); if (e) stop('gl error ' + e); }
    } catch (e) { stop(e && e.message || e); }
  };
  function paint(sc, tm, cw, ch) {
    const q = sc.clip, cam = sc.cam, k = cw / W, geo = sc.geo; if (!(q[2] > 0 && q[3] > 0)) return;
    gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.round(q[0] * k), Math.round((H - q[1] - q[3]) * k), Math.max(0, Math.round(q[2] * k)), Math.max(0, Math.round(q[3] * k)));
    if (sc.pan) { const b = sc.pan.box || q; setup(P.pan, tm); gl.uniform2f(P.pan.u('fr'), cw, ch); gl.uniform4f(P.pan.u('box'), b[0], b[1], b[2], b[3]); gl.uniform4f(P.pan.u('pn'), sc.pan.alpha, sc.pan.head || 0, sc.pan.lit || 0, sc.pan.radius || 0); gl.bindVertexArray(vaos.gol.a); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    // branches first, the trunk over them, working ones last
    sc.braids.forEach(braid);
    const L = geo.filter((x) => x.k === 1).sort((a, b) => (a.o.flow ? 1 : 0) - (b.o.flow ? 1 : 0)); L.forEach((x) => tube([x.o], 1));
    const gros = theme.gros || 1, trunk = geo.filter((x) => x.k === 0).map((x) => Object.assign({}, x.o, { w0: x.o.w0 * gros, w1: x.o.w1 * gros })); let from = 0;
    trunk.forEach((t, i) => { const e = trunk[i + 1], a = t.pts[t.pts.length - 1]; if (!e || Math.hypot(e.pts[0].x - a.x, e.pts[0].y - a.y) > 14) { tube(trunk.slice(from, i + 1), 0); from = i + 1; } });
    sc.runs.forEach(threads);
    if (tN) { setup(P.tub, tm, cam); if (theme.patru) hyperSet(P.tub, tm); upload('tub', tN); gl.drawArrays(gl.TRIANGLES, 0, tN); }
    if (nN) { setup(P.nod, tm, cam); if (theme.patru) hyperSet(P.nod, tm); upload('nod', nN); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nN); }
    if (fN) { setup(P.fx, tm, cam); upload('fx', fN); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, fN); }
  }
  function hyperSet(p, tm) { gl.uniform3fv(p.u('VA'), hyper(tm * 0.35)); gl.uniform3fv(p.u('VB'), hyper(tm * 1.25)); }
})(typeof globalThis !== 'undefined' ? globalThis : this);
