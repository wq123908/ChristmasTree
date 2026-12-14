import { air } from './sky'

export const SEA_VERT = /* glsl */ `
  uniform float uTime;
  varying vec3 vP;
  varying vec4 vSurface;
  void main(){
    vec2 p=position.xy;
    p=p*(14.+p*p*p*p*166.);
    float t=uTime;
    float y=.074*min(5.8,p.y) + .011*sin(.81*p.x+.6*p.y)+.037*sin(.73*p.x-.5);
    vec2 toe=vec2(abs(p.x)-7.,p.y-.32);
    y+=.41*exp(-.18*dot(toe,toe));
    y+=max(0.,p.y-11.)*(.19+.052*sin(.32*p.x)+.042*sin(.6*p.x+.22*p.y));
    float offshore=smoothstep(.1,10.,-p.y);
    float bay=sin(p.x*.87+.38*sin(p.y*.61)+.119*t);
    float wave=p.y*1.356-.914*t+.48*bay+.342*sin(p.x*1.83-.24*p.y-.24*t)+.42*cos(p.x*.23+.34*p.y);
    float swell=sin(.71*p.y-.53*t+.16*p.x+.375*bay);
    float detail=cos(3.34*p.y-.17*p.x-1.86*t+bay);
    float peak=pow(.5+.5*cos(wave),4.);
    float level=.024+.044*cos(.88*t+.26*bay)+.034*swell+.008*detail;
    float water=level+offshore*(.042*swell+.17*peak+.02*detail+.116*sin(.49*p.y-.38*t-.19*p.x));
    water*=1.-smoothstep(12.,56.,-p.y);
    float depth=water-y;
    vP=vec3(p.x,max(water,y),p.y);
    vSurface=vec4(depth,wave,swell,peak);
    gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
  }
`

export const SEA_FRAG = /* glsl */ `
  ${air}
  uniform vec4 uRings[6];
  uniform sampler2D uLace;
  varying vec3 vP;
  varying vec4 vSurface;
  void main(){
    vec2 p=vP.xz;
    float t=uTime;
    float depth=vSurface.x;
    float dist=distance(vP,cameraPosition);
    vec3 eye=normalize(cameraPosition-vP);
    vec2 flow=vec2(.031,-.21)*t;
    vec2 drift=texture2D(uNoise,(p*vec2(1.07,2.46)+flow*1.6)/256.).rb-.5;
    vec2 detail=texture2D(uNoise,(p*vec2(3.4,9.)+drift*1.4+flow*3.1)/256.).ga-.5;
    vec2 cap=texture2D(uNoise,(p*vec2(11.,45.)+drift*.93+flow*6.52)/256.).ba-.5;
    vec2 slope=drift*vec2(.065,.108)+detail*vec2(.048,.104)+cap*vec2(.042,.102);
    float wake=0.;
    for(int i=0;i<6;i++){
      vec4 ring=uRings[i];
      float age=uTime-ring.z;
      if (age<0.||age>5.)continue;
      vec2 v=p-ring.xy;
      float radius=length(v);
      float front=radius-(.72+.31*ring.w)*age;
      float amp=ring.w*exp(-.89*age-6.*front*front);
      float ripple=cos(23.*front);
      slope+=.14*v/max(.01,radius)*amp*ripple;
      wake+=amp*(.13+.87*pow(max(ripple,0.),3.))+ring.w*exp(-13.*radius*radius-.9*age);
    }
    float wet=1.-smoothstep(.037,.25,-depth);
    float shore=depth+.013*drift.x+.005*detail.y+.003*cap.x;
    float sea=smoothstep(-.002,.008,shore);
    float offshore=smoothstep(.1,6.,-p.y);
    float front=vSurface.y+.24*drift.y+.092*detail.x;
    float crest=pow(.5+.5*cos(front),6.);
    float slopeZ=.16*offshore*crest*sin(front)-.053*cos(.71*p.y-.53*t+.16*p.x);
    vec3 normal=normalize(vec3(.0,1.,slopeZ*sea)+vec3(slope.x,0.,slope.y)*(.037+.963*sea));
    vec3 back=reflect(-eye,normal);
    float f=pow(1.-clamp(dot(eye,normal),0.,1.),3.);
    float night=1.-daylight();
    float facing=smoothstep(.0,.26,back.y);
    vec3 reflection=atmosphere(vec3(back.x,max(.13,back.y),back.z));
    reflection*=.11+.49*facing;
    float r=length(back-sunRay());
    float m=length(back-normalize(moonDir));
    float sun=1.-smoothstep(.07,.122,r);
    float streak=exp(-26.*abs(back.x-sunRay().x)-6.*r);
    vec3 shine=vec3(2.65,.52,.006)*(sun+1.34*streak)*daylight();
    shine+=night*vec3(.8,1.45,2.36)*(.24*exp(-13.*m)+1.43*exp(-38.*m));
    shine+=meteor(back)*.48;
    float ripples=clamp(.51+slopeZ*3.+slope.y*1.8,0.,1.);
    vec3 water=mix(vec3(.002,.023,.044),vec3(.002,.012,.049),night);
    water+=vec3(.0,.048,.074)*ripples*mix(1.,.35,night);
    water=mix(water,reflection,.08+.32*f)+shine*(.22+1.21*ripples);
    water+=vec3(.017,.004,.009)*(1.-night)*ripples;
    // 船在浪面上方的剪影与暖灯在浪谷间断续出现。
    vec3 vessel=vec3(6.+.6*sin(.19*t),0.,-29.);
    float projected=(vessel.z-vP.z)/min(-.02,back.z);
    vec3 boat=vP+projected*back-vessel;
    float hull=(1.-smoothstep(1.18,1.56,abs(boat.x)))*(1.-smoothstep(.24,.42,abs(boat.y)));
    float sail=(1.-smoothstep(1.13,1.28,abs(boat.x)+.51*max(.0,boat.y-.38)))*step(.0,boat.y);
    float light=exp(-8.*abs(boat.y-.29)-.75*abs(boat.x));
    if(projected>0. && back.z<0.)water=mix(water,vec3(.007,.015,.024),.74*max(hull,sail))+vec3(2.6,.84,.15)*light;
    float grains=n(p*308.)*.53+n(p*46.)*.26+n(p*4.)*.21;
    float ridges=cos(p.y*37.+2.*sin(p.x*3.6)+5.*n(p*3.));
    vec3 sand=mix(vec3(.266,.117,.083),vec3(.014,.013,.041),night)*(.65+.68*grains+.06*ridges);
    vec2 shade=vec2(abs(p.x)-.81,p.y-9.1)*vec2(1.78,.87);
    sand+=vec3(.16,.047,.009)*exp(-.14*dot(p-vec2(0.,9.6),p-vec2(0.,9.6)));
    sand*=1.-.82*exp(-dot(shade,shade));
    vec2 root=vec2(abs(p.x)-6.7,p.y+.31)*vec2(1.54,.83);
    sand*=1.-.7*exp(-dot(root,root));
    sand*=1.-.74*wet;
    sand+=wet*(reflection*(.23+.35*f)+shine*.5);
    vec3 color=mix(sand,water,sea);

    // 浪尖是细碎、并不连续的发光层。下方的泡沫空腔受两股不同速度的流场拉伸。
    vec2 uv=p*vec2(1.04,1.76)+.24*drift+.081*detail+.047*cap;
    vec2 foamTex=texture2D(uLace,(uv+.026*flow)*.518).rg;
    float cells=texture2D(uLace,(uv-.029*flow)*1.43).r;
    float lace=.38*foamTex.x+.29*cells+.33*foamTex.y;
    float rain=texture2D(uLace,(uv-.071*flow)*1.09).b;
    float edge=shore+.016*(lace-.47);
    float line=exp(-abs(edge)*192.);
    float swash=smoothstep(-.001,.007,edge)*(1.-smoothstep(.002,.067,edge));
    float wash=swash*(.33+.67*foamTex.y)+.85*line;
    float breakage=clamp(.68+.33*vSurface.z+.52*drift.x+.23*detail.y,0.,1.);
    float breaker=crest*breakage*sea*(.21+.79*offshore);
    breaker*=.24+1.31*n(p*vec2(1.5,4.)+2.18*drift+1.5*flow);
    float chain=wash+breaker;
    float foam=smoothstep(.12,.81,chain*(.23+1.84*lace));
    color=mix(color,vec3(.18,.33,.48),foam*.21);
    float spark=max(.0,rain-.022)*(.52+.48*cos(t*3.+8.73*drift.x+4.18*detail.y));
    float pulse=.74+.23*sin(1.65*p.x+.91*p.y+.58*t+1.2*drift.y);
    float farFade=1.-smoothstep(7.,35.,dist);
    float edgeFlash=chain*(.09+1.84*lace*lace)+.34*line;
    float dust=(.113*wet+.25*sea*max(0.,vSurface.z)+chain)*spark;
    float blue=(edgeFlash*pulse+.035*swash+4.82*dust)*(.88+.32*night)*farFade;
    color+=vec3(.002,1.18,2.33)*(blue+wake*(.81+2.7*spark));
    color+=vec3(.006,1.44,1.08)*blue*pow(foamTex.x,2.)*.86;
    color+=vec3(.142,.89,.91)*line*pulse*farFade;
    color+=vec3(.009,.094,.31)*wet*exp(-90.*abs(shore))*farFade;
    color=mix(color,atmosphere(-eye)*.17,.66*smoothstep(20.,100.,dist));
    gl_FragColor=vec4(color,1.);
  }
`
