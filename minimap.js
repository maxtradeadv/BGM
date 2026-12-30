import { directionPose, network, novotelRoundabout, panoramaPoints, perumnasJunction, perumnasNorth, roadsideDirections } from './corridor.js';
import { point } from './mission.js';

const signMarkers=roadsideDirections.map(directionPose);
const bounds = network.flatMap(road => road.points);
const left = Math.min(...bounds.map(p => p.x));
const right = Math.max(...bounds.map(p => p.x));
const top = Math.min(...bounds.map(p => p.z));
const bottom = Math.max(...bounds.map(p => p.z));

export function createMinimap(canvas) {
  const pen = canvas.getContext('2d');
  const scale = Math.min((canvas.width-26)/(right-left),(canvas.height-26)/(bottom-top));
  const x = p => p.x*scale+(canvas.width-(left+right)*scale)/2;
  const y = p => p.z*scale+(canvas.height-(top+bottom)*scale)/2;
  const toll = new Path2D(), route = new Path2D();
  const junction = new Path2D();
  for (const [i,[east,south]] of perumnasJunction.outline.entries()) {
    const p={x:east,z:south};
    if(i===0) junction.moveTo(x(p),y(p));
    else junction.lineTo(x(p),y(p));
  }
  junction.closePath();
  const roundabout=new Path2D();
  roundabout.arc(x(novotelRoundabout.center),y(novotelRoundabout.center),novotelRoundabout.radius*scale,0,Math.PI*2);
  const fields=new Path2D();
  for (const plot of perumnasNorth.paddies) {
    const cos=Math.cos(plot.yaw),sin=Math.sin(plot.yaw);
    const corners=[[-1,-1],[1,-1],[1,1],[-1,1]];
    for(const [i,[a,b]] of corners.entries()) {
      const p={x:plot.x+a*plot.width/2*cos-b*plot.depth/2*sin,z:plot.z+a*plot.width/2*sin+b*plot.depth/2*cos};
      if(i===0) fields.moveTo(x(p),y(p));
      else fields.lineTo(x(p),y(p));
    }
    fields.closePath();
  }
  for (const road of network) {
    const path = road.closed ? toll : route;
    const first = road.points[0];
    path.moveTo(x(first),y(first));
    for (const p of road.points.slice(1)) path.lineTo(x(p),y(p));
  }

  function dot(p,color,r) {
    pen.fillStyle=color;
    pen.beginPath();
    pen.arc(x(p),y(p),r,0,Math.PI*2);
    pen.fill();
  }

  return function draw(driver,cars,barriers,expanded,selected) {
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
    pen.fillStyle='#405b38';
    pen.fill(fields);
    pen.lineCap='round';
    pen.lineJoin='round';
    pen.strokeStyle='#5a7980';
    pen.lineWidth=3.2;
    pen.stroke(toll);
    pen.strokeStyle='#e1b96b';
    pen.lineWidth=expanded?1.75:3.2;
    pen.stroke(route);
    pen.stroke(roundabout);
    pen.fillStyle='#e1b96b8c';
    pen.fill(junction);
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
    }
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
  };
}
