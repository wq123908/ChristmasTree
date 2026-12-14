const moonlight = /* glsl */ `
  uniform float uTime, uHeart, uPulse, uPixels;
  uniform vec3 uPoint, uCenter, uRight, uUp;
  const vec3 moon = vec3(-.395, .349, -.85);
  float hash(vec2 p) {
    vec3 t = fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
    t += dot(t,t.yzx+33.33);
    return fract((t.x+t.y)*t.z);
  }
  float field(vec2 p) {
    vec2 f = fract(p), i = floor(p);
    f = f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
  }
  float shadow(vec2 p) {
    float s = length((p-vec2(4.7,-8.3))*vec2(.24,.18));
    return mix(.44,1.,smoothstep(.38,1.25,s));
  }
  vec3 air(vec3 c, vec3 p) {
    vec3 d = p-cameraPosition;
    float halo = max(0.,dot(normalize(d),moon));
    float fog = 1.-exp(-.026*max(0.,length(d)-7.));
    vec3 mist = vec3(.026,.032,.108)+vec3(.046,.112,.32)*pow(halo,12.);
    float back = smoothstep(0.,.94,halo)*exp(-abs(p.y-1.6)*.44);
    vec3 haze = vec3(.026,.047,.15)*back;
    return mix(c,mist,fog)+haze*smoothstep(7.,25.,length(d));
  }
  vec3 bloom(float tint) {
    if (tint<.32) return vec3(.065,.31,.97);
    if (tint<.45) return vec3(.052,.56,.94);
    if (tint<.64) return vec3(.38,.11,.91);
    if (tint<.81) return vec3(1.08,.19,.49);
    return vec3(1.09,.51,.25);
  }
  float tide(vec2 p) {
    float d = length(p*vec2(.68,1.)-vec2(3.6,-10.8));
    float wave=sin(1.03*d-uTime*.98+.8*cos(.78*p.x+.5*p.y));
    float age = uTime-uHeart;
    float burst=smoothstep(0.,.68,age)*(1.-smoothstep(1.6,4.35,age));
    return .08 + 1.19*pow(.5+.5*wave,5.) + .68*burst;
  }
`

export const skyVertex = /* glsl */ `
  varying vec3 vRay;
  void main() {
    vRay = position;
    vec4 clip = projectionMatrix * viewMatrix * vec4(cameraPosition + position,1.);
    gl_Position = clip.xyww;
  }
`
export const skyFragment = /* glsl */ moonlight + `
  varying vec3 vRay;
  float clouds(vec2 p) {
    mat2 m=mat2(1.76,1.15,-1.15,1.76);
    float cloud=.5*field(p);
    p=m*p;
    cloud+=.26*field(p);
    p=m*p;
    return cloud+.15*field(p)+.09*field(m*p);
  }
  void main(){
    vec3 d=normalize(vRay);
    float h=max(.001,d.y);
    vec3 lunar=normalize(moon);
    float r=length(d-lunar);
    vec3 sky=vec3(.0012,.0021,.014)+vec3(.033,.044,.191)*exp(-h*4.);
    sky+=vec3(.32,.067,.137)*exp(-h*10.);
    vec2 p=d.xz*(2.1/(h+.17))+vec2(.016,.007)*uTime;
    float n=clouds(p);
    float mist=clouds(p*vec2(.43,1.85)+1.7*n);
    float edge=smoothstep(.45,.74,n*.54+mist*.46);
    sky+=vec3(.034,.029,.106)*edge*(1.-.65*h);
    float bank = dot(d,normalize(vec3(-.44,.78,.28)))+.22*(n-.47);
    float dust=clouds((d.xy+d.zz*.33)*vec2(41.,72.));
    sky+=vec3(.081,.036,.119)*exp(-bank*bank*33.)*dust*dust;
    // 新月、地照与月晕。细碎薄云掠过发光的月缘。
    vec3 blue=vec3(.28,.57,1.);
    vec3 east=normalize(cross(lunar,vec3(0.,1.,0.)));
    vec2 q=vec2(dot(d,east),dot(d,cross(east,lunar)))/.059;
    float phase=smoothstep(.986,1.,length(q-vec2(.435,.295)));
    sky+=blue*(.32*exp(-r*7.)+.127*exp(-r*21.)+.21*edge*exp(-r*5.));
    float brightness=.69+.63*clouds(q*4.);
    vec3 lunarSea=.54*sky+vec3(.002,.006,.018)*brightness;
    vec3 disk=mix(lunarSea,vec3(1.77,2.25,3.52)*brightness*(1.-.54*edge),phase);
    sky=mix(sky,disk,1.-smoothstep(.058,.0595,r));
    sky+=blue*exp(-abs(r-.059)*125.)*.13;
    // 群山留出一条月光下的峡谷。
    for(int i=0;i<3;i++) {
      float layer=float(i);
      vec2 u=normalize(d.xz+.0001)*(5.+layer*3.);
      float ridge=.158-.035*layer+.159*(clouds(u)-.45)+.018*field(u*4.);
      ridge-=.104*exp(-r*4.);
      vec3 rock=mix(vec3(.053,.039,.122),vec3(.012,.019,.072),layer*.5);
      rock+=blue*exp(-r*3.)*(.31-.086*layer);
      rock+=vec3(.11,.035,.083)*smoothstep(0.,.076,ridge-d.y);
      sky=mix(sky,rock,1.-smoothstep(ridge-.003,ridge+.003,d.y));
    }
    sky+=vec3(.45,.175,.136)*exp(-abs(d.y-.117)*12.)*exp(-r*3.0);
    gl_FragColor=vec4(sky,1.);
  }
`

export const valleyVertex = /* glsl */ moonlight + `
  varying vec3 vColor, vWorld;
  #ifdef WOOD
    attribute vec4 aInk;
    varying vec3 vBark;
  #endif
  #if defined(GRASS) || defined(FLOWER)
    attribute vec3 aRoot, aTraits;
  #endif
  #ifdef FLOWER
    varying vec3 vFlower;
  #endif
  void main() {
    vec3 p=position;
    #ifdef WOOD
      p.z+=aInk.a*.107*sin(1.61*uTime+step(2.,p.x)*.76);
      float rose=exp(-.039*dot(p.xz-vec2(3.6,-10.8),p.xz-vec2(3.6,-10.8)));
      vBark=normal;
      vColor=aInk.rgb*vec3(.08,.19,.48);
      vColor+=vec3(.045,.004,.017)*rose*smoothstep(.0,4.6,p.y);
      if(aInk.a>.01) vColor+=vec3(.21,.088,.018)*(.74+.36*sin(p.y*7.+uTime));
    #elif defined(GRASS) || defined(FLOWER)
      vec3 base=aRoot;
      float seed=aTraits.x;
      float lengthY=abs(aTraits.y);
      float focus=smoothstep(.39,3.6,distance(base.xz,cameraPosition.xz));
      lengthY*=.63+.37*focus;
      float age=uTime-uPulse;
      float amount=1.;
      if(aTraits.y<0.){
        base+=uPoint;
        amount=smoothstep(0.,.91,age-length(aRoot.xz)*.4)*(1.-smoothstep(4.,6.,age));
        if(amount<.001){ gl_Position=vec4(2.,2.,2.,1.); return; }
      }
      float a=seed*6.2831853;
      vec2 side=vec2(cos(a),sin(a));
      mat2 spin=mat2(side,vec2(-side.y,side.x));
      float wind=.072+.054*sin(1.56*uTime+.64*base.x+.27*base.z)+.022*sin(3.*uTime+a);
      float wave=length(base.xz-uPoint.xz)-age*2.34;
      float wake=exp(-wave*wave*2.4-age*.36);
      float k=min(1.,p.y);
      float light=(.71+.35*seed)*shadow(base.xz);
      vec2 offset=side*.07+vec2(wind,.27*wind)+normalize(base.xz-uPoint.xz+.001)*.16*wake;
      vec3 leaf=vec3(.006,.027,.061)*(.34+.8*aTraits.z);
      vColor=mix(vec3(.003,.005,.012),leaf,k)*light;
      #ifdef FLOWER
        vFlower=vec3(0.);
        if(p.y>1.) {
          float rad=length(p.xz);
          float tint=aTraits.z;
          float size=(.039+.038*seed)*(.69+.31*focus);
          vFlower=vec3(p.xz,1.);
          float tilt=.36+.81*fract(seed*12.3);
          vec3 disk=vec3(p.x,p.y-2.,p.z);
          if(tint<.32) disk.xz*=.72;
          if(tint>.68) disk.y*=.58;
          disk.yz=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*disk.yz;
          p=disk*size;
          p.y+=lengthY;
          float energy=(.11+tide(base.xz)*(.51+.73*seed))*(.35+.65*focus);
          vec3 petal=bloom(tint)*(.24+rad*rad)*energy;
          vColor=petal*(.71+.29*dot(side,p.xz)/size);
          vColor+=vec3(.37,.072,.018)*exp(-.23*dot(base.xz-vec2(.42,-10.3),base.xz-vec2(.42,-10.3)))*rad*seed;
          vColor+=vec3(1.1,.46,1.31)*wake*2.3;
          if(aTraits.y<0.) vColor+=vec3(1.77,.19,.27)*amount;
        } else p.y*=lengthY;
      #else
        p.y*=lengthY;
        vColor+=vec3(.008,.043,.123)*k*k*seed*(.18+tide(base.xz));
      #endif
      p.xz=spin*p.xz+k*k*offset;
      p=base+amount*p;
    #else
      vColor=vec3(max(.22,dot(normal,normalize(moon+vec3(0.,.36,0.)))))*shadow(p.xz);
    #endif
    vWorld=p;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }
`
export const valleyFragment = /* glsl */ moonlight + `
  varying vec3 vColor,vWorld;
  #ifdef FLOWER
    varying vec3 vFlower;
  #endif
  #ifdef WOOD
    varying vec3 vBark;
  #endif
  void main() {
    vec3 c=vColor;
    #ifdef TERRAIN
      vec2 p=vWorld.xz;
      float dots=field(p*24.);
      float bank=field(p*.36)+.25*field(p*.83);
      vec3 base=mix(vec3(.007,.012,.03),vec3(.023,.046,.11),bank);
      vec3 flower=bloom(field(p*.11)*.45+.27)*.18;
      c*=mix(base,flower,smoothstep(.59,1.,bank)*smoothstep(.36,.94,dots));
      c*=.6+.64*dots;
      c+=vec3(.003,.005,.013);
    #elif defined(FLOWER)
      if(vFlower.z>.5) {
        float edge=length(vFlower.xy);
        float ray=cos(8.*atan(vFlower.y,vFlower.x));
        float width=.82+.18*ray;
        if(edge>width) discard;
        float veins=.78+.23*ray+.06*cos(ray*17.);
        c*=veins*(.56+smoothstep(.5,1.,edge));
        c+=vec3(.45,.21,.068)*exp(-edge*edge*31.);
      }
    #elif defined(WOOD)
      c*=.65+.47*field(vWorld.xz*54.+vWorld.y*2.);
      vec3 n=normalize(vBark);
      float contour=1.-abs(dot(n,normalize(cameraPosition-vWorld)));
      float exposure=max(0.,dot(n,moon));
      float proximity=1.-smoothstep(3.,8.,length(vWorld.xz-vec2(3.6,-10.8)));
      vec3 rim=vec3(.047,.097,.226)*exposure+vec3(.118,.021,.023)*max(.0,n.y);
      c+=rim*(.29+1.07*contour*contour)*proximity;
    #endif
    gl_FragColor=vec4(air(c,vWorld),1.);
  }
`

export const petalVertex = /* glsl */ moonlight + `
  attribute float aSeed;
  varying vec3 vColor;
  varying float vAngle;
  void main() {
    vec3 p=position;
    float size=.17;
    vAngle=13.*p.x+16.*p.z;
    #ifdef CROWN
      size=.125+.135*fract(vAngle);
      p.x+=.047*sin(uTime*1.6+p.z*.82+p.y*.8);
      float rim=smoothstep(.56,.99,aSeed);
      float flow=sin(p.x*1.82+p.z*1.45+uTime*.88)*.5+.5;
      float backlight=smoothstep(.12,.99,aSeed+.11*cos(p.y*3.61+p.z*.23));
      vec3 c=mix(vec3(.083,.002,.026),vec3(1.11,.082,.26),backlight*backlight);
      c+=vec3(2.01,.87,.51)*rim*rim;
      vColor=air(c*(.27+.88*flow),p);
    #elif defined(DISTANT)
      size=.067+.057*fract(vAngle);
      vColor=bloom(aSeed)*(.037+.23*tide(p.xz))*(.41+.72*fract(vAngle*5.));
      p.x+=.062*sin(uTime*1.5+.73*p.z);
    #else
      float t=uTime;
      float age=t-uPulse-position.z*.34;
      size=.022+.036*position.y;
      vColor=mix(vec3(1.39,.11,.23),vec3(1.83,.81,.57),position.z);
      if(aSeed<.37){
        p.x=mod(p.x*26.+t*.54,26.)-13.;
        p.y=mod(p.y*8.-t*.53,8.);
        p.z=p.z*25.-13.;
        p.xz+=vec2(sin(1.46*t+position.z*72.),cos(.92*t+position.x*100.))*.45;
        if(aSeed<.21){size*=.31; vColor=vec3(3.45,1.81,.55);}
        size*=smoothstep(.44,2.4,distance(cameraPosition,p));
      } else if(aSeed<.54) {
        if(age<0.||age>4.){gl_Position=vec4(2.,2.,2.,1.);return;}
        float angle=position.x*6.283+age*1.19;
        p=uPoint+vec3(cos(angle)*(.18+age*.31),age*(.9+.72*position.y)-.235*age*age,sin(angle)*(.18+age*.31));
        size*=smoothstep(0.,.29,age)*(1.-smoothstep(2.,4.,age));
      } else {
        age=t-uHeart-position.z*.55;
        if(age<0.||age>6.){gl_Position=vec4(2.,2.,2.,1.);return;}
        float a=position.x*6.283+.23*age;
        float s=sin(a);
        vec2 q=vec2(16.*s*s*s,13.*cos(a)-5.*cos(2.*a)-2.*cos(3.*a)-cos(4.*a))*.074;
        vec3 dest=uCenter+uRight*q.x+uUp*q.y;
        vec3 from=uCenter+uRight*(position.z-.5)*5.;
        from.y=.02;
        float fade=smoothstep(3.37,6.,age);
        p=mix(from,dest,smoothstep(0.,1.49,age));
        p+=vec3(sin(7.*a),.48*cos(a*9.),sin(a*7.))*(.034+.024*position.y+fade*1.68);
        p.y+=fade*1.6;
        size*=1.-fade;
        vColor*=1.8;
      }
      vAngle+=uTime*2.9;
    #endif
    vec4 mv=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*mv;
    gl_PointSize=clamp(size*uPixels/max(.42,-mv.z),1.,68.);
  }
`

export const petalFragment = /* glsl */ `
  varying vec3 vColor;
  varying float vAngle;
  void main(){
    vec2 q=gl_PointCoord*2.-1.;
    float r=length(q);
    #ifdef DISTANT
      if(r>1.) discard;
      vec3 c=vColor;
      gl_FragColor=vec4(c*(1.-smoothstep(.15,.99,r)),1.);
    #elif defined(CROWN)
      float petal=cos(5.*atan(q.y,q.x)+vAngle);
      if(r>.81+.16*petal) discard;
      vec3 c=vColor*(.69+.23*petal+.59*r);
      gl_FragColor=vec4(c*(.83+.21*r),1.);
    #else
      q=mat2(cos(vAngle),sin(vAngle),-sin(vAngle),cos(vAngle))*q;
      q.y*=1.72+.61*cos(2.*vAngle);
      q.y-=.17*q.x*q.x;
      if(length(q)>.91) discard;
      vec3 c=vColor*(.78+.27*q.x);
      gl_FragColor=vec4(c,1.-smoothstep(.55,.91,length(q)));
    #endif
  }
`

export const butterflyVertex = /* glsl */ moonlight + `
  varying vec2 vWing;
  varying float vID;
  void main(){
    float id=floor(position.z*.5);
    float side=mod(position.z,2.)*2.-1.;
    float t=uTime+id*3.24;
    float a=t*(.68+.11*sin(id));
    vec3 p=vec3(1.69*cos(a)+.22*id-.98,1.09+.24*sin(t*1.24)+.062*sin(t*5.4),-.54-.69*id+.72*sin(a*1.6));
    float age=uTime-uPulse;
    if(id>=8. && age<5.){
      float turn=id*2.4+age*1.44;
      vec3 flight=uPoint+vec3(cos(turn)*(.25+.22*age),.66+.48*age+.26*cos(turn),sin(turn)*(.26+.19*age));
      p=mix(p,flight,smoothstep(0.,1.,age)*(1.-smoothstep(3.,5.,age)));
    }
    float flap=.38+.94*sin(t*(27.+.25*id));
    vec3 wing=vec3(position.x*cos(flap),abs(position.x)*sin(flap),-position.y);
    float tilt=.72+.54*cos(a*2.);
    wing.yz=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*wing.yz;
    float heading=.92*sin(a);
    wing.xz=mat2(cos(heading),sin(heading),-sin(heading),cos(heading))*wing.xz;
    float focus=smoothstep(.59,1.83,distance(p,cameraPosition));
    p+=wing*(.083+.017*cos(4.13*id))*focus;
    vWing=vec2(position.x*side,position.y);
    vID=id;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }
`
export const butterflyFragment = /* glsl */ `
  varying vec2 vWing;
  varying float vID;
  void main(){
    vec2 p=vWing;
    vec2 q=p-vec2(.47,.31);
    vec2 w=p-vec2(.36,-.27);
    float front=length(vec2(q.x+.61*q.y,q.x*.83-q.y)*vec2(1.48,2.91));
    float back=length(vec2(w.x-.37*w.y,w.x*.37+w.y)*vec2(2.69,2.13));
    float radius=min(front,back);
    bool body=p.x<.04 && abs(p.y)<.53;
    if(radius>1. && !body) discard;
    float angle=atan(p.y,p.x);
    vec3 tint=mod(vID,2.)<1. ? vec3(1.65,.41,.043) : vec3(1.61,.96,.51);
    float ink=smoothstep(.75,.82,radius)+1.-smoothstep(.07,.18,abs(sin(11.*angle)));
    vec3 c=mix(tint,vec3(.036,.015,.022),min(1.,ink));
    if(radius>.85 && radius<.94 && sin(27.*angle)>.56) c=vec3(1.6,1.32,.88);
    gl_FragColor=vec4(body ? vec3(.047,.017,.018) : c,1.);
  }
`

/** 高地的月光照在薄雾上。每层雾有自己的位置、风速和高度，地形会遮住近侧雾带。 */
export const mistVertex = /* glsl */ `
  uniform float uTime;
  attribute vec4 aMist;
  varying vec3 vLight;
  varying vec2 vOffset;
  varying vec2 vUV;
  void main() {
    vec3 p=aMist.xyz;
    float w=aMist.w;
    p.x+=.44*sin(uTime*.12+p.z);
    p.y+=.11*sin(uTime*.27+p.x);
    vec4 mv=viewMatrix*vec4(p,1.);
    vec3 d=normalize(p-cameraPosition);
    float silver=pow(max(0.,dot(d,normalize(vec3(-.395,.349,-.85)))),7.);
    float rose=exp(-.14*length(p.xz-vec2(3.6,-10.8)));
    float fade=smoothstep(1.,4.,-mv.z);
    vLight=(vec3(.004,.011,.036)+silver*vec3(.048,.088,.19)+rose*vec3(.27,.027,.035))*fade;
    vOffset=p.xz+vec2(-uTime*.083,.0);
    vUV=position.xy;
    mv.xy+=position.xy*vec2(w,.19*w);
    gl_Position=projectionMatrix*mv;
  }
`
export const mistFragment = /* glsl */ moonlight + `
  varying vec3 vLight;
  varying vec2 vOffset;
  varying vec2 vUV;
  void main() {
    float r=dot(vUV,vUV);
    if(r>1.) discard;
    vec2 a=vUV*vec2(3.7,2.35)+vOffset;
    float n=field(a)*.55+field(a*2.8)*.33+field(a*6.)*.12;
    float density=smoothstep(.26,.79,n)*(1.-smoothstep(.0,.94,r));
    gl_FragColor=vec4(vLight*density,1.);
  }
`
