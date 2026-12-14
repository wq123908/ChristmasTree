// 大气散射与天体位置共用于天空和海面。方向采样允许抬头和环顾四周。
export const air = /* glsl */ `
  uniform sampler2D uNoise;
  uniform float uTime, uNight;
  float n(vec2 p) {
    vec2 f=fract(p);
    return texture2D(uNoise,(floor(p)+.5+f*f*(3.-2.*f))/256.).r;
  }
  float fb(vec2 p) {
    mat2 rot=mat2(1.71,1.14,-1.14,1.71);
    float s=.52*n(p);
    p=rot*p; s+=.255*n(p);
    p=rot*p; s+=.13*n(p);
    p=rot*p; s+=.065*n(p)+.03*n(rot*p);
    return s;
  }
  vec3 sunRay() {
    return normalize(vec3(-.192,.129-.28*uNight,-1.));
  }
  const vec3 moonDir=vec3(.458,.302,-.836);
  float daylight() { return 1.-smoothstep(.15,.925,uNight); }
  vec3 atmosphere(vec3 d) {
    float h=max(.0,d.y);
    float r=length(d-sunRay());
    float m=length(d-normalize(moonDir));
    vec3 day=mix(vec3(.004,.014,.062),vec3(.031,.088,.2),exp(-3.85*h));
    day+=vec3(.68,.082,.019)*exp(-8.7*h);
    day+=vec3(1.43,.261,.018)*exp(-6.7*r);
    day+=vec3(1.47,.328,.027)*exp(-abs(h-.029)*23.)*exp(-1.8*r);
    day+=vec3(.9,.107,.009)*exp(-max(.0,r-.088)*14.);
    vec3 night=vec3(.0014,.0028,.017);
    night+=vec3(.039,.112,.255)*exp(-8.1*h);
    night+=vec3(.083,.013,.089)*exp(-4.3*r);
    night+=vec3(.098,.225,.42)*exp(-7.5*m);
    day=mix(day,day*vec3(.38,.8,1.04)+vec3(.001,.004,.028),smoothstep(.22,.57,h));
    return mix(night,day,daylight());
  }

  // 大气中的双尾火流星，越过银河后碎裂。倒影使用同一路径。
  vec3 meteor(vec3 d) {
    float elapsed=mod(uTime,52.)-8.3;
    if(elapsed<0. || elapsed>24. || d.z>-.13) return vec3(0.);
    float age=mod(elapsed,14.);
    if(age>8.) return vec3(0.);
    vec2 p=d.xy/max(.1,-d.z);
    if(elapsed>14.) p=vec2(-p.x,p.y-.042);
    float along=-.91+.308*age;
    float delta=along-p.x;
    float y=p.y-(.265-.246*p.x+.076*p.x*p.x);
    float tail=max(.0,delta);
    float head=length(vec2(y,delta));
    float debris=n(vec2(61.*p.x-2.4*age,17.*p.y));
    float curtain=exp(-3.3*tail)*smoothstep(-.004,.017,delta);
    float thickness=.0017+.018*tail;
    float whip=exp(-abs(y)/thickness);
    float split=exp(-abs(y+.088*tail*(.7+.2*debris)+.38*tail*tail)/(.001+.008*tail));
    vec3 fire=vec3(.395,.737,1.6)*(3.42*whip+.39*exp(-abs(y)/(.025+.041*tail)));
    fire+=vec3(1.9,.47,.092)*split;
    fire*=curtain*(.6+.8*debris);
    fire+=vec3(1.,.813,.62)*(10.*exp(-200.*head)+1.38*exp(-39.*head));
    float flare=exp(-abs(y-.246*delta)*643.)*exp(-17.*abs(delta));
    fire+=vec3(2.,.93,.34)*flare;
    return fire*smoothstep(0.,.58,age)*(1.-smoothstep(4.32,6.18,age));
  }
`

export const SKY_VERT=/* glsl */ `
  varying vec3 vRay;
  void main() {
    vRay=position;
    vec4 clip=projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.);
    gl_Position=clip.xyww;
  }
`

export const SKY_FRAG=/* glsl */ `
  ${air}
  varying vec3 vRay;
  // 等角天球上的稀疏高光，星核以像素为下限，镜头移动时不会成片闪烁。
  vec3 sparks(vec2 p,float threshold,float size,float seed) {
    vec3 key=textureLod(uNoise,(floor(p)+.5)/256.,0.).rgb;
    vec2 q=fract(p)-.16-.68*key.xy;
    float on=smoothstep(threshold,1.,key.b);
    float radius=max(.025*size,.67*length(dFdx(p)));
    float r2=dot(q,q)/(radius*radius);
    float flux=exp(-1.1*r2)*2.84+.095*exp(-.044*r2);
    if(size>1.5){
      vec2 rays=abs(q)/radius;
      flux+=.51*exp(-min(rays.x,rays.y)*3.-.23*max(rays.x,rays.y));
    }
    float blink=.82+.18*sin(seed+uTime*(1.+key.g)+key.r*103.);
    vec3 tint=mix(vec3(.45,.74,1.2),vec3(1.1,.72,.39),key.g*key.g);
    return tint*flux*on*blink;
  }
  vec3 galaxy(vec3 d) {
    vec2 uv=d.xz/(1.+max(.0,d.y));
    vec3 axis=normalize(vec3(-.47,.84,.177));
    float lat=dot(d,axis);
    float lon=dot(d,normalize(vec3(.88,.48,-.07)));
    vec2 plane=vec2(lon,lat);
    float knot=fb(plane*vec2(6.,12.)+1.);
    float filaments=fb(plane*vec2(27.,43.)+.81*knot);
    float dust=fb(plane*vec2(76.,131.)+3.4*filaments);
    float stream=lat+.092*(knot-.51)+.063*(filaments-.41)+.026*(dust-.51);
    float band=exp(-37.*stream*stream);
    float core=exp(-363.*stream*stream)*(.55+.93*exp(-3.*abs(lon)));
    float lane=exp(-3450.*pow(abs(lat+.044+.095*(filaments-.53)+.08*(dust-.52)),2.));
    vec3 glow=mix(vec3(.071,.128,.409),vec3(.387,.067,.305),smoothstep(.31,.82,knot));
    vec3 milky=glow*band*(.24+1.8*filaments*filaments);
    milky+=vec3(.62,.48,.421)*core*pow(max(.0,knot+filaments+dust-.99),2.);
    milky*=.89-.77*lane;
    vec3 stars=sparks(uv*34.,.902,1.9,.51)+.64*sparks(uv*91.,.84,1.,3.14);
    stars+=(.095+.382*band)*sparks(uv*248.,.75,.8,1.64);
    stars+=.21*core*sparks(uv*431.,.66,.5,5.17);
    return stars+milky;
  }
  void main(){
    vec3 d=normalize(vRay);
    float h=max(0.,d.y);
    vec3 s=sunRay();
    float r=length(d-s);
    float m=length(d-normalize(moonDir));
    float night=1.-daylight();
    float stars=.08+.92*smoothstep(.18,.99,uNight);
    vec3 c=atmosphere(d);
    float solarDisc=1.-smoothstep(.098,.0995,r);
    if(stars>.001) c+=galaxy(d)*stars*smoothstep(.0,.11,h)*smoothstep(.027,.064,m);
    // 金色光圈内有几缕低空层云，日面从赤红边缘向杏色过渡。
    float visibleSun=1.-smoothstep(.64,.86,uNight);
    vec3 photosphere=mix(vec3(3.61,.248,.003),vec3(5.9,2.74,.65),smoothstep(-.098,.086,d.y-s.y));
    c=mix(c,photosphere,solarDisc*visibleSun);
    float cloudLine=fb(d.xz*vec2(12.,1.)+vec2(.008*uTime,104.*d.y));
    c*=1.-.68*smoothstep(.535,.775,cloudLine)*exp(-5.*h)*daylight();
    // 月面明暗和柔光。
    vec2 moonUV=(d.xy-normalize(moonDir).xy)*31.;
    vec3 lunar=vec3(1.62,2.22,2.72)*(.51+.63*fb(moonUV*3.));
    c=mix(c,max(c,lunar),night*(1.-smoothstep(.029,.0307,m)));
    c+=night*vec3(.27,.62,.96)*exp(-max(.0,m-.03)*41.);
    // 多层积云。云底受余晖照亮，上缘在入夜后渐渐融入靛蓝天色。
    vec2 drift=vec2(uTime*.013,uTime*.002);
    vec2 p=d.xz*vec2(1.45,1.82)/(.179+h)+drift;
    float low=fb(p+vec2(6.39,.6));
    float billow=fb(p*vec2(4.31,3.12)+2.7*low+drift);
    float high=fb(p*vec2(9.43,15.8)+1.7*billow);
    float fill=.59*low+.28*billow+.13*high;
    float plume=smoothstep(.441,.612,fill)*smoothstep(.008,.127,h);
    plume*=smoothstep(.048,.24,r)*(.99-.76*night);
    float lining=exp(-abs(fill-.508)*23.);
    vec3 shade=mix(vec3(.048,.027,.077),vec3(.004,.009,.034),smoothstep(.497,.654,fill));
    shade*=.47+1.1*billow;
    vec3 lit=vec3(1.44,.31,.037)*exp(-r*5.1)+vec3(.47,.048,.024)*exp(-6.3*h);
    shade+=lit*(2.05*lining+.26*high);
    shade=mix(shade,vec3(.006,.014,.064)+vec3(.07,.17,.39)*lining*exp(-m*4.),night);
    c=mix(c,shade,plume);
    vec3 disc=d-s;
    float a=atan(disc.x,disc.y);
    float shaft=.53+.23*cos(17.*a)+.16*sin(43.*a)+.08*cos(30.*a);
    c+=vec3(1.06,.212,.021)*shaft*daylight()*exp(-6.6*r)*(1.-plume)*(1.-solarDisc);
    c+=vec3(1.87,.443,.092)*daylight()*exp(-299.*abs(disc.y))*exp(-4.*abs(disc.x));
    c+=meteor(d);
    gl_FragColor=vec4(c,1.);
  }
`
