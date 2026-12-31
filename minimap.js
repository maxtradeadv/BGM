import { directionPose, network, novotelRoundabout, panoramaPoints, perumnasJunction, perumnasNorth, projectOnRoad, roadsideDirections } from './corridor.js';
import { point } from './mission.js';

const signMarkers=roadsideDirections.map(directionPose);
const drivableRoads=network.filter(road=>!road.closed);
const bounds = network.flatMap(road => road.points);
const left = Math.min(...bounds.map(p => p.x));
const right = Math.max(...bounds.map(p => p.x));
const top = Math.min(...bounds.map(p => p.z));
const bottom = Math.max(...bounds.map(p => p.z));

export function createMinimap(canvas) {
  const pen = canvas.getContext('2d');
  const scale = Math.min((canvas.width-26)/(right-left),(canvas.height-26)/(bottom-top));
  const offsetX=(canvas.width-(left+right)*scale)/2;
  const offsetY=(canvas.height-(top+bottom)*scale)/2;
  const baseX=p=>p.x*scale+offsetX;
  const baseY=p=>p.z*scale+offsetY;
  let zoom=1,panX=0,panY=0;
  const maxZoom=5;
  const x=p=>baseX(p)*zoom+panX;
  const y=p=>baseY(p)*zoom+panY;
  const toll = new Path2D(), route = new Path2D();
  const junction = new Path2D();
  for(const outline of [perumnasJunction.outline,perumnasJunction.crossing]) {
    for (const [i,[east,south]] of outline.entries()) {
      const p={x:east,z:south};
      if(i===0) junction.moveTo(baseX(p),baseY(p));
      else junction.lineTo(baseX(p),baseY(p));
    }
    junction.closePath();
  }
  const roundabout=new Path2D();
  roundabout.arc(baseX(novotelRoundabout.center),baseY(novotelRoundabout.center),novotelRoundabout.radius*scale,0,Math.PI*2);
  const fields=new Path2D();
  for (const plot of perumnasNorth.paddies) {
    const cos=Math.cos(plot.yaw),sin=Math.sin(plot.yaw);
    const corners=[[-1,-1],[1,-1],[1,1],[-1,1]];
    for(const [i,[a,b]] of corners.entries()) {
      const p={x:plot.x+a*plot.width/2*cos-b*plot.depth/2*sin,z:plot.z+a*plot.width/2*sin+b*plot.depth/2*cos};
      if(i===0) fields.moveTo(baseX(p),baseY(p));
      else fields.lineTo(baseX(p),baseY(p));
    }
    fields.closePath();
  }
  for (const road of network) {
    const path = road.closed ? toll : route;
    const first = road.points[0];
    path.moveTo(baseX(first),baseY(first));
    for (const p of road.points.slice(1)) path.lineTo(baseX(p),baseY(p));
  }

  function dot(p,color,r) {
    pen.fillStyle=color;
    pen.beginPath();
    pen.arc(x(p),y(p),r,0,Math.PI*2);
    pen.fill();
  }

  function mapPixel(event) {
    const rect=canvas.getBoundingClientRect();
    const xRatio=canvas.width/rect.width, yRatio=canvas.height/rect.height;
    return {x:(event.clientX-rect.left)*xRatio,y:(event.clientY-rect.top)*yRatio,xRatio,yRatio};
  }

  function clampPan() {
    panX=Math.max(canvas.width*(1-zoom),Math.min(0,panX));
    panY=Math.max(canvas.height*(1-zoom),Math.min(0,panY));
  }

  function zoomAt(factor,event) {
    const cursor=event?mapPixel(event):{x:canvas.width/2,y:canvas.height/2};
    const next=Math.min(maxZoom,Math.max(1,zoom*factor));
    panX=cursor.x-(cursor.x-panX)*next/zoom;
    panY=cursor.y-(cursor.y-panY)*next/zoom;
    zoom=next;
    clampPan();
  }

  function pan(dx,dy) {
    const rect=canvas.getBoundingClientRect();
    panX+=dx*canvas.width/rect.width;
    panY+=dy*canvas.height/rect.height;
    clampPan();
  }

  function pick(event,expanded) {
    const {x:mapX,y:mapY,xRatio,yRatio}=mapPixel(event);
    const touch=event.pointerType==='touch';
    let mark=null, distance=touch?12:7;
    for(const p of panoramaPoints) {
      const pin=expanded?p.label:p.point;
      const gap=Math.hypot((x(pin)-mapX)/xRatio,(y(pin)-mapY)/yRatio);
      if(gap<distance) { mark=p; distance=gap; }
    }
    if(mark) return {mark};

    const clicked={x:((mapX-panX)/zoom-offsetX)/scale,z:((mapY-panY)/zoom-offsetY)/scale};
    let nearest=null;
    for(const road of drivableRoads) {
      const match=projectOnRoad(road,clicked);
      if(!nearest || match.distance<nearest.distance) nearest=match;
    }
    const radius=(touch?11:6)*Math.min(xRatio,yRatio)/(scale*zoom);
    return nearest.distance<=radius?nearest:null;
  }

  function draw(driver,cars,barriers,expanded,selected) {
    pen.fillStyle='#202e25';
    pen.fillRect(0,0,canvas.width,canvas.height);
    pen.strokeStyle='#304237';
    pen.lineWidth=.7;
    pen.beginPath();
    for (let k=0;k<canvas.height;k+=25) {
      pen.moveTo(0,k);
      pen.lineTo(canvas.width,k);
    }
    for (let k=0;k<canvas.width;k+=25) {
      pen.moveTo(k,0);
      pen.lineTo(k,canvas.height);
    }
    pen.stroke();
    pen.save();
    pen.setTransform(zoom,0,0,zoom,panX,panY);
    pen.fillStyle='#405b38';
    pen.fill(fields);
    pen.lineCap='round';
    pen.lineJoin='round';
    pen.strokeStyle='#5a7980';
    pen.lineWidth=3.2/zoom;
    pen.stroke(toll);
    pen.strokeStyle='#e1b96b';
    pen.lineWidth=(expanded?1.75:3.2)/zoom;
    pen.stroke(route);
    pen.stroke(roundabout);
    pen.fillStyle='#e1b96b8c';
    pen.fill(junction);
    pen.restore();
    if (expanded) {
      for (const p of signMarkers) {
        pen.fillStyle='#63c49b';
        pen.fillRect(x(p)-2,y(p)-2,4,3);
      }
      for (const p of panoramaPoints) {
        const active=selected?.no===p.no;
        pen.strokeStyle=active?'#72ead8':'#bfc4a9aa';
        pen.lineWidth=active?1.3:.7;
        pen.beginPath();
        pen.moveTo(x(p.point),y(p.point));
        pen.lineTo(x(p.label),y(p.label));
        pen.stroke();
        dot(p.label,active?'#73e8db':'#f7edca',5.05);
        pen.fillStyle='#1c2920';
        pen.textAlign='center';
        pen.textBaseline='middle';
        pen.font='bold 7px sans-serif';
        pen.fillText(p.no,x(p.label),y(p.label)+.3);
      }
    } else for (const p of panoramaPoints) {
      const active=selected?.no===p.no;
      dot(p.point,active?'#73e8db':'#f7edca',active?3.9:2.65);
    }
    if(selected && selected.no==null) dot(selected.point,'#73e8db',4.1);
    for (const car of cars) dot(point(car),car.speed<2?'#ee8953':'#b5c7b1',.8);
    for (const barrier of barriers) dot(barrier,'#ffcb55',1.6);
    pen.save();
    pen.translate(x(driver),y(driver));
    pen.rotate(driver.yaw);
    pen.fillStyle='#50ece0';
    pen.strokeStyle='#233c37';
    pen.lineWidth=1;
    pen.beginPath();
    pen.moveTo(6,0);
    pen.lineTo(-4,-4.1);
    pen.lineTo(-2.1,0);
    pen.lineTo(-4,4.1);
    pen.closePath();
    pen.stroke();
    pen.fill();
    pen.restore();
  }

  return {draw,pick,zoomAt,pan,canZoomIn:()=>zoom<maxZoom,canZoomOut:()=>zoom>1};
}
