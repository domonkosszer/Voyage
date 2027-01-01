export const WATER_FRAGMENT_SHADER = `varying vec2 uv0;
uniform sampler2D lightMap;
uniform vec2 res, head;
uniform float time, distanceM, dive, rate;
float grain(vec2 p) {return fract(52.982 * fract(dot(p,vec2(.06711056,.00583715))));}
vec2 wave(vec2 p){
  return texture2D(lightMap,p*.124+time*vec2(.026,.013)).gb - .5
         + .45*(texture2D(lightMap,p.yx*.26-time*vec2(.021,.017)).bg-.5);
}
float sun(vec2 p){
  vec2 d=wave(p*.66);
  float ca=texture2D(lightMap,.177*p+.043*d+vec2(.008,-.012)*time).r;
  float cb=texture2D(lightMap,.297*p.yx-.034*d+vec2(-.011,.005)*time).r;
  return ca*.83+cb*.59+ca*cb*.74;
}
float stripe(float x,float w,float aa){return 1.-smoothstep(w-aa,w+aa,x);}
void main(){
  vec2 q=(uv0-.5)*vec2(res.x/res.y,1.);
  float t=time;
  float stroke=distanceM*2.15;
  float wobble=sin(stroke);
  float roll=.017*wobble-.019*head.x;
  q=mat2(cos(roll),-sin(roll),sin(roll),cos(roll))*q;
  float focal=mix(.47,.80,smoothstep(.45,1.7,res.x/res.y))-.082*rate;
  float tilt=.19+.013*sin(2.*stroke+.3)+head.y*.052+.09*(1.-dive);
  vec3 ray=normalize(vec3(q.x+head.x*.055, q.y*cos(tilt)-focal*sin(tilt), focal*cos(tilt)+q.y*sin(tilt)));
  float h=1.94+.033*sin(stroke*2.);
  float ceiling=2.46-h;
  vec2 eye=vec2(.065*wobble+.14*head.x,distanceM);
  float L=2.28;
  vec3 deep=vec3(.009,.10,.227);
  vec3 color=deep;
  float hit=80.;
  if(ray.y<0.){
    hit=min(85.,h/max(.0001,-ray.y));
    vec2 p=eye+ray.xz*hit;
    vec2 width=clamp(fwidth(p),.0008,1.);
    float x=abs(mod(p.x+L*.5,L)-L*.5);
    float z=mod(p.y+3.,8.);
    float mid=stripe(x,.103,width.x);
    float crossbar=stripe(x,.592,width.x)*stripe(abs(z-6.1),.105,width.y);
    float paint=max(mid,crossbar);
    vec2 uvTile=p*vec2(12./L,5.);
    vec2 seam=abs(fract(uvTile)-.5);
    vec2 fw=clamp(fwidth(uvTile),.003,2.);
    vec2 grout=smoothstep(.485-fw*.63,.485+fw*.63,seam)*(1.-smoothstep(vec2(.20),vec2(.95),fw));
    float vary=grain(floor(uvTile))-.5;
    float shine=sun(p);
    vec3 cyan=vec3(.016,.527,.683)+vec3(.34,.537,.486)*shine+vec3(.27,.18,.11)*smoothstep(.68,1.5,shine);
    vec3 ink=vec3(.003,.051,.131)+vec3(.008,.102,.127)*shine;
    color=mix(cyan,ink,paint);
    color*=(1.-.24*max(grout.x,grout.y)+.07*vary);
    color*=1.-.24*smoothstep(.83,1.14,x);
    color*=.955+.045*cos(p.y*1.52+sin(p.x*.62+t*.18));
    float f=1.-exp(-.094*max(0.,hit-2.));
    color=mix(color,mix(vec3(.004,.24,.47),deep,smoothstep(7.,24.,hit)),f);
  }else{
    hit=min(82.,ceiling/max(.001,ray.y));
    vec2 top=eye+ray.xz*hit;
    vec2 ripples=wave(top*vec2(1.0,2.1));
    float sky=smoothstep(.07,.38,ray.y+.35*ripples.x);
    float shimmer=sun(top+vec2(.24,.09)*ripples);
    color=mix(vec3(.008,.137,.292),vec3(.018,.58,.716),sky);
    color+=vec3(.14,.37,.45)*shimmer;
    float mirror=abs(mod(top.x*(1.+h/ceiling)+ripples.x*.52+L*.5,L)-L*.5);
    color*=1.-.60*stripe(mirror,.106,.1);
    color=mix(color,deep,1.-exp(-.128*hit));
  }
  // Buoyant lane dividers. Intersect the actual sight line with the cylinders along z.
  if(ray.y>0. && abs(ray.x)>.002){
    for(int lane=0;lane<5;lane++){
      float ropeX=sign(ray.x)*L*(.5+float(lane))-eye.x;
      float z=ray.z*ropeX/ray.x;
      float axis=ceiling-.060+.012*sin(2.2*(z+eye.y)+t*1.33+float(lane));
      float side=(ray.y*ropeX-ray.x*axis)/length(ray.xy)*sign(ray.x);
      float a=abs(side);
      float radius=.087;
      float aa=clamp(1.3*z/res.y,.001,.04);
      if(a<radius+aa&&z<36.){
        float front=sqrt(max(0.,radius*radius-a*a));
        float u=z+eye.y-front*ray.z/max(length(ray.xy),.01);
        float seg=fract(u*8.);
        float bright=1.-smoothstep(.70,.77,fract(u*.8));
        float rib=.67+.33*sin(3.14159*seg);
        vec3 line=mix(vec3(.30,.75,.86),vec3(.008,.074,.20),bright);
        line*=rib*(.44+.51*front/radius+.22*side/radius);
        line+=vec3(.08,.13,.14)*smoothstep(.30,.98,side/radius);
        color=mix(color,mix(line,deep,1.-exp(-z*.096)),stripe(a,radius,aa));
      }
    }
  }
  color+=vec3(.021,.087,.107)*exp(-abs(ray.y)*10.)*(.65+.35*sin(16.*ray.x+time*.43));
  color*=1.-.30*dot(uv0-.5,uv0-.5);
  color+=(grain(gl_FragCoord.xy)-.5)*.032;
  float crest=dive*1.28-.14+.046*sin(q.x*6.+t*1.7)+.031*sin(q.x*10.-t)+.048*wave(vec2(q.x*1.7,t*.12)).y;
  float dy=uv0.y-crest;
  float alpha=1.-smoothstep(-.066,.066,dy);
  color+=vec3(.09,.18,.18)*exp(-abs(dy)*54.);
  gl_FragColor=vec4(color,alpha);
}`;
