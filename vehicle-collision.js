export const containerDimensions={width:2.49,cabFront:2.65,hinge:1.45,trailerRear:11.25,trailerAxle:9.57};

export function mixVehicleAngle(from,to,t) {
  const delta=to-from;
  return from+Math.atan2(Math.sin(delta),Math.cos(delta))*t;
}

export function mixVehiclePose(from,to,t) {
  const height=from.y??0;
  return {
    x:from.x+(to.x-from.x)*t,
    y:height+((to.y??height)-height)*t,
    z:from.z+(to.z-from.z)*t,
    yaw:mixVehicleAngle(from.yaw,to.yaw,t),
  };
}

function boxAt(p,front,rear,width) {
  const cos=Math.cos(p.yaw),sin=Math.sin(p.yaw);
  const middle=(front-rear)/2,halfLength=(front+rear)/2;
  return {x:p.x+middle*cos,y:p.y??0,z:p.z+middle*sin,cos,sin,halfLength,halfWidth:width/2,
    radius:Math.hypot(halfLength,width/2)};
}

export function vehicleBodies(p,model,trailerAngle=0) {
  const bodies=[boxAt(p,model.front,model.rear,model.width)];
  if(model.mirrors) bodies.push(boxAt(p,model.mirrors.front,-model.mirrors.rear,model.mirrors.width));
  if(!model.trailer) return bodies;
  const {hinge,trailerRear,width}=containerDimensions;
  const trailer={x:p.x-Math.cos(p.yaw)*hinge,y:p.y,z:p.z-Math.sin(p.yaw)*hinge,yaw:p.yaw-trailerAngle};
  bodies.push(boxAt(trailer,.44,trailerRear,width));
  return bodies;
}

function penetration(a,b) {
  const x=b.x-a.x,z=b.z-a.z;
  if(Math.abs(a.y-b.y)>2.05 || x*x+z*z>(a.radius+b.radius)**2) return 0;
  let depth=Infinity;
  for(const [dx,dz] of [[a.cos,a.sin],[-a.sin,a.cos],[b.cos,b.sin],[-b.sin,b.cos]]) {
    const r=a.halfLength*Math.abs(dx*a.cos+dz*a.sin)+a.halfWidth*Math.abs(-dx*a.sin+dz*a.cos)+
      b.halfLength*Math.abs(dx*b.cos+dz*b.sin)+b.halfWidth*Math.abs(-dx*b.sin+dz*b.cos);
    depth=Math.min(depth,r-Math.abs(x*dx+z*dz));
    if(depth<=0) return 0;
  }
  return depth;
}

export function vehiclesOverlap(a,b) {
  return a.some(body=>b.some(other=>penetration(body,other)>.001));
}

// Sweep the body between fixed steps, including steering and articulated trailers.
export function vehicleMotionFraction(from,to,model,obstacles,angles=[0,0],sampleMotion) {
  if(!obstacles.length) return 1;
  const hull=vehicleBodies(from,model,angles[0]);
  const distance=Math.hypot(to.x-from.x,to.z-from.z);
  const turning=Math.abs(mixVehicleAngle(from.yaw,to.yaw,1)-from.yaw)+
    Math.abs(mixVehicleAngle(angles[0],angles[1],1)-angles[0]);
  const travel=distance+turning*(model.trailer?12:Math.max(model.front,model.rear));
  if(travel<.00001) return 1;
  const close=obstacles.filter(other=>hull.some(body=>
    Math.hypot(body.x-other.x,body.z-other.z)<=body.radius+other.radius+travel));
  if(!close.length) return 1;
  const limits=close.map(other=>hull.map(body=>penetration(body,other)));
  const blocked=t=>{
    const sample=sampleMotion?.(t);
    const bodies=vehicleBodies(sample?.pose??mixVehiclePose(from,to,t),model,
      sample?.angle??mixVehicleAngle(angles[0],angles[1],t));
    return close.some((other,index)=>bodies.some((body,j)=>penetration(body,other)>limits[index][j]+.000001));
  };
  const steps=Math.max(1,Math.ceil(travel/.24));
  for(let i=1;i<=steps;i++) {
    if(!blocked(i/steps)) continue;
    let lo=(i-1)/steps,hi=i/steps;
    for(let n=0;n<6;n++) {
      const mid=(lo+hi)/2;
      if(blocked(mid)) hi=mid;
      else lo=mid;
    }
    return lo;
  }
  return 1;
}
