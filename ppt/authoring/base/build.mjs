import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const { Presentation, PresentationFile } = await import(process.env.BUSFLOW_ARTIFACT_TOOL || '@oai/artifact-tool');

const work = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(work, '../../..');
const assets = path.join(root, 'capstone-showcase/public/showcase-assets');
const { projectData: data } = await import(new URL('../../../capstone-showcase/src/data/projectData.js', import.meta.url));
const deck = Presentation.create({slideSize:{width:1280,height:720}});
const C = {paper:'#F7F2E6', white:'#FFFCF5', navy:'#142D36', ink:'#192F37', slate:'#465C60', green:'#006B70', lime:'#EACB54', light:'#C4D9D7', rule:'#D5CDBA', darkRule:'#496267'};
const font = 'Arial';
const clear = {fill:'none',width:0};
const ref = 'BusFlow 3D showcase, capstone-showcase/src/slides';
const report = 'Capstone report, Chapter 5 (Implementation and Results)';
const design = 'Capstone report, Chapters 3–4 (Methodology and Design)';

function put(s,value,x,y,w,h,style={}) {
  const {size=24,color=s.ink,bold=false,align='left',motion,name, middle=false} = style;
  const node=s.slide.shapes.add({name:name||[motion&&'Motion '+motion,value.replaceAll('\n',' ').slice(0,72)].filter(Boolean).join(' '),geometry:'textbox',position:{left:x,top:y,width:w,height:h},line:clear,fill:'none'});
  node.text=value;
  node.text.style={typeface:font,fontSize:size,bold,color,alignment:align,verticalAlignment:middle?'middle':'top',autoFit:'none',wrap:'square',insets:0};
  return node;
}
function band(s,x,y,w,h,fill,name='Divider') {
  return s.slide.shapes.add({name,geometry:'rect',position:{left:x,top:y,width:w,height:h},fill,line:clear});
}
function line(s,x,y,w){ band(s,x,y,w,1,s.dark?C.darkRule:C.rule); }
function group(s,title,body,x,y,w,motion,options={}) {
  put(s,title,x,y,w,37,{size:options.headSize??29,bold:true,color:s.accent,motion});
  put(s,body,x,y+41,w,options.bodyHeight??81,{size:options.bodySize??24,color:s.ink,motion});
}
function scene(title,subtitle,duration,notes,sources,{dark=false,cover=false}={}) {
  const slide=deck.slides.add();
  const n=deck.slides.items.length;
  const s={slide,n,dark,ink:dark?C.white:C.ink,muted:dark?C.light:C.slate,accent:dark?C.lime:C.green};
  slide.background.fill=dark?C.navy:C.paper;
  if(!cover){
    put(s,title,58,47,1164,62,{size:50,bold:true,align:'center'});
    put(s,subtitle,72,116,1136,52,{size:24,color:s.muted,align:'center'});
  }
  line(s,64,663,1152);
  put(s,'BUSFLOW    /    CPG 2026-50',64,675,430,27,{size:15,bold:true,color:s.muted});
  put(s,String(n).padStart(2,'0')+' / 18',1060,674,156,28,{size:16,bold:true,color:s.muted,align:'right'});
  slide.speakerNotes.text=[duration?'Suggested pacing '+duration:'Reference appendix. No presentation time allocated.',notes,'Sources: '+sources.join(' / ')];
  return s;
}
async function image(s,p,x,y,w,h,alt,{fit='contain',motion,name}={}) {
  const node=s.slide.images.add({blob:new Uint8Array(await fs.readFile(p)),contentType:p.toLowerCase().endsWith('.jpg')?'image/jpeg':'image/png',alt,fit,position:{left:x,top:y,width:w,height:h}});
  node.name=name||[motion&&'Motion '+motion,alt].filter(Boolean).join(' ');
  return node;
}
async function still(s,key,x,y,w,h,alt,options={}) {
  return image(s,path.join(work,key+'.jpg'),x,y,w,h,alt,options);
}
async function asset(s,key,x,y,w,h,alt,options={}) {
  return image(s,path.join(assets,key+'.png'),x,y,w,h,alt,options);
}
function entryRows(s,rows,{y=193,labelW=360,rightX=454,rightW=744,gap=102}={}) {
  rows.forEach(([title,body],i)=>{
    const rowY=y+i*gap;
    line(s,80,rowY-13,1120);
    put(s,title,80,rowY,labelW,gap-17,{size:28,bold:true,color:s.accent,motion:1+Math.floor(i/2)});
    put(s,body,rightX,rowY,rightW,gap-15,{size:24,motion:1+Math.floor(i/2)});
  });
}
function block(s,title,lines,x,y,w,h,fill) {
  const node=band(s,x,y,w,h,fill,title+' block');
  put(s,title,x+14,y+21,w-28,41,{size:27,color:s.accent,bold:true,align:'center',motion:1});
  lines.forEach((label,i)=>put(s,label,x+14,y+78+i*44,w-28,40,{size:23,color:s.ink,align:'center',motion:1}));
  return node;
}
function connect(s,a,b) {
  s.slide.shapes.connect(a,b,{kind:'straight',fromSide:'right',toSide:'left',line:{fill:C.green,width:3,style:'solid'},tail:{type:'triangle',width:'med',length:'med'}});
}
function table(s,values,x,y,width,height,widths) {
  const t=s.slide.tables.add({rows:values.length,columns:values[0].length,left:x,top:y,width,height,columnWidths:widths,values});
  t.styleOptions={headerRow:false,bandedRows:false};
  t.borders.assign({width:1,fill:C.rule,style:'solid'});
  values.forEach((row,r)=>{
    t.rows[r].height = height/values.length;
    row.forEach((_v,k)=>{
      t.cells.block({row:r,column:k,rowCount:1,columnCount:1}).assign({
        fill:r===0?C.navy:(r%2?C.white:C.paper),
        textStyle:{typeface:font,fontSize:r===0?21:23,bold:r===0||k===0,color:r===0?C.white:C.ink},
        margins:{left:15,right:12,top:5,bottom:5},anchor:'center',
      });
    });
  });
  return t;
}

{
const s=scene('','','0:20','Introduce BusFlow as a prototype for seeing where a bus is, when it may arrive and how many people are on board. Identify the two evidence levels: the edge counter and portal build have been verified in scoped tests, while full fleet deployment is a design and acceptance effort.',[ref+'/slide01_title.js','capstone-showcase/src/data/projectData.js'],{dark:true,cover:true});
await asset(s,'tiet_logo',65,57,76,73,'Official Thapar Institute logo');
put(s,'Thapar Institute of Engineering and Technology, Patiala',156,66,672,42,{size:22,bold:true});
put(s,'Computer Science and Engineering Department',156,97,665,37,{size:19,color:C.light});
put(s,data.meta.shortTitle,65,150,643,91,{size:83,bold:true,color:C.lime,motion:1});
put(s,'Smart Bus Monitoring and\nCamera-Based Occupancy\nIntelligence System',68,252,625,155,{size:43,bold:true,motion:1});
put(s,'Mentor  '+data.meta.mentor+'\nCo-mentor  '+data.meta.coMentor,70,425,645,70,{size:23,color:C.light,motion:2});
['yash','manthan','rohan','piyush'].forEach((id,i)=>{
  const p=data.team.find(item=>item.id===id);
  put(s,p.name+'   '+p.rollNo,70+(i%2)*305,516+Math.floor(i/2)*39,292,38,{size:19,bold:true,motion:2});
});
put(s,'UCS794 Capstone Project  /  December 2026',70,611,635,31,{size:19,color:C.light});
await still(s,'cover',742,114,453,489,'Original 3D paper bus and transit stop from the showcase');
}

{
const s=scene('Table of contents','Presentation route', '0:15','Preview the route through the project. Spend the most time on the deployment boundary, the directional doorway methodology and what the results do and do not establish.',[ref+'/slide02_toc.js','Presentation Poster and Video Guidelines, §1.0']);
const agenda=[['03–05','Background, scope and objectives'],['06–07','Literature survey'],['08–10','Architecture, tools and prototype views'],['11–14','Doorway vision, ETA, roles and results'],['15–17','Deliverables, learning and team roles']];
agenda.forEach(([n,body],i)=>{
  const y=203+i*76;
  line(s,68,y-12,565);
  put(s,n,68,y,92,35,{size:25,bold:true,color:C.green,motion:1+Math.floor(i/3)});
  put(s,body,164,y,451,66,{size:25,bold:true,motion:1+Math.floor(i/3)});
});
await still(s,'route',654,224,557,324,'Route map from the BusFlow showcase');
}

{
const s=scene('Project background','Waiting riders need to know when a bus will arrive and whether they can board.','0:35','Describe the three users at the same stop. Traffic and dwell change arrival time. A position feed can locate the bus, but the passenger still needs current load, and the operator needs the ages of different measurements. The frontend capture is a prototype view rather than evidence of operating fleet coverage.',[ref+'/slide03_background.js','Capstone report, Chapter 1'],{dark:true});
group(s,'Passenger','Compare likely arrival time and available space before deciding which bus to take.',68,197,515,1);
group(s,'Driver and conductor','Keep track of onboard load when boarding and alighting overlap at a busy stop.',68,335,515,1);
group(s,'Transport authority','See which vehicles are current and which measurements have gone stale.',68,473,515,2);
await still(s,'background',605,217,608,356,'Showcase scene of a crowded stop beside a yellow bus');
}

{
const s=scene('Scope and utility','Onboard counting, a service design for arrivals, and three role-based portals.','0:35','Explain the privacy boundary. The onboard unit processes the frames locally and publishes counts, with GNSS positions arriving independently. Use a campus shuttle as the first acceptance setting. The architecture accommodates city feeds, but field scaling was not benchmarked.',[ref+'/slide04_scope.js','Capstone report, Chapters 1–2']);
group(s,'Included','An overhead counter tracks directional crossings. The service design specifies two location sources and route-aware ETA.',68,183,535,1,{bodyHeight:112});
group(s,'Intended utility','Seat and arrival information for riders, stop and load controls for crew, and freshness monitoring for authorities.',68,347,535,1,{bodyHeight:104});
group(s,'Project boundary','Fare collection, biometric identification, continuous cloud video and automated dispatch are outside the scope.',68,493,535,2,{bodyHeight:103});
await still(s,'scope',635,218,563,293,'The showcase bus and city stop during its telemetry scene');
put(s,'Camera frames stay onboard. The counter publishes count data.',654,537,518,66,{size:24,bold:true,color:C.green,align:'center',motion:2});
}

{
const s=scene('Project objectives','Status reflects the evidence available for each objective.','0:35','Group the objectives into onboard counting, service design and portal delivery. The host evidence includes event replay, package checks, automated tests and the build. The next validation step is to connect a mounted Pi, a working service and authorized feeds.',[ref+'/slide05_objectives.js',report+' §§5.4–5.7']);
table(s,[['Objective','Evidence or current status'],['O1   Ingest GNSS and Delhi OTD positions','Source normalization and ingestion specified'],['O2   Estimate stop-specific arrivals','Map matching, Kalman filters and fallback specified'],['O3   Count directional doorway crossings','Final v6 matched all six reference boardings'],['O4   Package the Raspberry Pi runtime','ARM64 bundle checked, ONNX parity on Windows'],['O5   Unify telemetry and serving','Bridge, REST and Socket.IO contracts specified'],['O6   Build the three role portals','Passenger, Driver and Authority production build passed'],['O7   Verify and benchmark','83 automated tests passed and host replay was timed']],76,179,1128,450,[474,654]);
}

{
const s=scene('Literature survey · Vision and edge computing','Boarding and alighting require directional events tied to tracks.','0:45','Explain why the team used head annotations and tested event direction in addition to detector scores. ByteTrack associates low-score observations, but the crossing state machine defines the event. Crowd density research estimates mass. Local processing keeps image data off the uplink and motivates measurement of target-device throughput.',[ref+'/slide06_lit1.js','Capstone report, §2.1; references [1]–[5]']);
entryRows(s,[
['Head detection [1], [2]','Head benchmarks inform supervision. Doorway viewpoints, occlusions and headwear still require target recordings.'],
['Multi-object tracking [3]','Association holds a track through weak detections. A finite calibrated gate decides whether the track completed a crossing.'],
['Crowd density [4]','Density estimates crowd mass. BusFlow evaluated density as a research signal alongside directional track evidence.'],
['Edge processing [5]','Run vision onboard and send count telemetry. Evaluate throughput on the target Pi under real camera load.'],
]);
}

{
const s=scene('Literature survey · ETA and transit data','The design separates route progress, link running time and dwell at stops.','0:45','Map matching anchors fixes to a trip occurrence. Spatial ETA literature addresses link-to-link travel-time variation. Learned ETA models provide published comparators, but the local estimator has no measured project ETA error. Feed structure and remaining implementation work matter as much as estimator choice.',[ref+'/slide07_lit2.js','Capstone report, §2.1; references [6]–[9]']);
entryRows(s,[
['Map matching [6]','Use a plausible directed route position with heading and progress continuity to resolve nearby branches.'],
['Spatial Kalman filtering [7]','Update link pace along the route. Treat time spent dwelling at a stop as a separate component.'],
['Route-specific learning [8]','Published Delhi experiments motivate route-level baselines. A learned rollout needs route history and held-out arrivals.'],
['Transit feeds [9]','Combine ordered GTFS stops with timestamped vehicle fixes. Publish the age and origin of each estimate.'],
]);
}

{
const s=scene('System architecture','Independent count and location streams meet at a versioned bus snapshot.','0:50','Trace the camera to the head tracker, gate and JSON output, then explain the proposed MQTT-to-HTTP bridge. GNSS and Delhi OTD updates carry separate timestamps. In the central design, route matching and dwell-aware estimation produce ETA. One snapshot revision serves REST and Socket.IO. The edge and UI build are the implemented boundaries shown here.',[ref+'/slide08_architecture.js','Capstone report, system architecture and deployment diagrams',design]);
const a=block(s,'Onboard edge',['Overhead RGB camera','Head detection and tracking','Finite gate and JSON counts','Independent GNSS fixes'],66,225,346,270,'#FFF9E9');
const b=block(s,'Central service design',['MQTT-to-HTTP count bridge','GNSS + Delhi OTD + GTFS','Map matching and ETA','Versioned bus snapshot'],467,225,346,270,'#E6EFE9');
const c=block(s,'BusFlow web portals',['Passenger tracking','Driver operations','Authority fleet monitoring','REST + Socket.IO'],868,225,346,270,'#FFF9E9');
connect(s,a,b);
connect(s,b,c);
put(s,'Packaged edge counter',66,527,346,42,{size:22,bold:true,color:C.green,align:'center',motion:2});
put(s,'Integration specified',467,527,346,42,{size:22,bold:true,color:C.green,align:'center',motion:2});
put(s,'Production build verified',868,527,346,42,{size:22,bold:true,color:C.green,align:'center',motion:2});
put(s,'The snapshot carries separate timestamps for position, occupancy and ETA.',87,598,1106,37,{size:24,color:C.slate,align:'center',motion:2});
}

{
const s=scene('Techniques and tools','The runtime and web stack support distinct parts of the system.','0:35','Give the practical reason for each choice. ONNX permits a CPU-only target bundle. The gate assigns meaning to tracked points. The backend design records provenance and revisions. The browser build combines REST refreshes and live updates for selected-bus tracking.',[ref+'/slide09_techniques.js',design,'Raspberry Pi deployment README; frontend FRONTEND.md']);
entryRows(s,[
['Vision and deployment','Head-only YOLOv8n with a 416 × 416 input, ONNX Runtime CPU, OpenCV and ByteTrack-style association.'],
['ETA design','Metric map matching, a temporal Kalman filter for progress and speed, and a spatial Kalman filter for link pace.'],
['Services and storage','NestJS and PostgreSQL, with optional Redis. MQTT carries counts and HTTPS carries position fixes.'],
['Frontend','React, TypeScript and Vite, with Leaflet maps and Socket.IO updates alongside REST.'],
]);
}

{
const s=scene('Prototype snapshots','Archived captures from the Passenger, Driver and Authority portals.','0:35','Point out the visible route and next stop in Passenger, the ordered stop list and manual count controls in Driver, and the mapping and freshness summaries in Authority. Passenger ETA was unavailable in that captured state. The three captures document interface behavior. Production build verification is recorded separately.',[ref+'/slide10_snapshots.js',report+' §§5.3.3–5.3.4','Project assets: panel_passenger_tracking.png, panel_driver_dashboard.png, panel_authority_map.png']);
const views=[
 ['Passenger','panel_passenger_tracking','Route 264 tracking','Next stop and occupancy are shown. ETA is unavailable in this capture.'],
 ['Driver','panel_driver_dashboard','Route 1616 operations','Stop order, onboard count, capacity and manual controls.'],
 ['Authority','panel_authority_map','Delhi NCR fleet view','Vehicle positions and data freshness for fleet monitoring.'],
];
for(const [i,[role,key,head,body]] of views.entries()){
  const x=65+i*389;
  put(s,role,x,185,372,42,{size:32,bold:true,color:C.green,align:'center',motion:1});
  band(s,x,239,372,221,'#ECE7D9','Screenshot matte');
  await asset(s,key,x+3,242,366,215,role+' portal prototype screenshot');
  put(s,head,x+6,486,360,35,{size:24,bold:true,align:'center',motion:2});
  put(s,body,x+8,529,356,77,{size:23,color:C.slate,align:'center',motion:2});
}
}

{
const s=scene('Doorway counting methodology','A track becomes an event when it completes a crossing of the calibrated gate.','0:55','The camera watches a finite doorway strip in source coordinates. Detect heads, associate detections to stable IDs, then check the track entered the band and was confirmed on the other side. Two confirmations suppress late or jittery observations. A U-turn that falls back before confirmation leaves counts unchanged. The annotated frame shows the actual reference doorway. The report documents its calibrated geometry at x=300 to 1810, y=309 to 490, interior above.',[ref+'/slide11_edge_vision.js',report+' §§5.1–5.2','Project assets: fig_13_doorway_geometry_overlay.png']);
group(s,'1. Detect and associate','Head-only v6 detections feed the tracker. Track centers are mapped back to source pixels.',68,190,503,1);
group(s,'2. Confirm the crossing','A track enters the finite strip and reaches the opposite side in two confirmed observations.',68,321,503,1);
group(s,'3. Update occupancy','A confirmed crossing contributes +1 IN or +1 OUT. An incomplete U-turn contributes zero.',68,451,503,2);
await still(s,'doorway',587,211,618,312,'Reference doorway and calibrated gate in the actual replay camera frame');
put(s,'Reference doorway and calibrated gate',587,527,618,38,{size:20,color:C.slate,align:'center'});
}

{
const s=scene('Stop-to-stop ETA design','The estimator budgets travel along route links and dwell at intervening stops.','0:55','Explain the sequence using the stop-to-stop scene. Accept timestamped GNSS or Delhi OTD fixes. Match to directed geometry and estimate along-route progress and speed. Update link pace with the spatial filter, then add separate dwell estimates. Publish ETA source and freshness, using a valid schedule or unavailable state when source quality requires it. The field test freezes predictions ahead of independently observed stop arrivals.',[ref+'/slide12_eta.js',design,report+' §§5.6–5.7']);
group(s,'1. Match the incoming fix','Locate the bus along the directed trip geometry using heading and continuity.',69,184,532,1);
group(s,'2. Estimate progress and pace','Use temporal filtering for progress and speed. Update expected pace across links.',69,314,532,1);
group(s,'3. Account for stop dwell','Combine the remaining running and dwell time. Publish the ETA mode and freshness.',69,443,532,2);
await still(s,'eta',613,216,591,282,'Stop-to-stop ETA corridor from the showcase');
put(s,'Live, degraded live, schedule or unavailable',621,510,575,37,{size:22,bold:true,color:C.green,align:'center',motion:2});
put(s,'Estimator specified. Field ETA error awaits validation.',621,554,575,53,{size:21,color:C.slate,align:'center',motion:2});
}

{
const s=scene('Three-role workflow','The showcase simulation illustrates how a count reaches different views.','0:45','Use the example of an accepted boarding event. The service design advances the same bus snapshot revision for all roles. Staff may adjust an occupancy count through a separate request. Count, optional capacity and measurement age remain separate: 25 riders on a 50-seat bus is 50%, so the documented 25% rendering is a unit inconsistency to resolve before connected field acceptance.',[ref+'/slide13_roles.js',report+' §§5.3–5.4'],{dark:true});
group(s,'Passenger','Tracks a selected bus and sees stop, arrival and load information when available.',70,188,480,1);
group(s,'Driver','Checks count and stop order, adjusts occupancy or sends an emergency alert.',70,313,480,1);
group(s,'Authority','Monitors fleet position, stale updates and alerts across buses.',70,441,480,2);
await still(s,'roles',561,206,641,311,'Original 3D simulation of the Passenger, Driver and Authority workflow');
put(s,'Simulation of the designed data flow',561,531,641,33,{size:20,color:C.light,align:'center'});
}

{
const s=scene('Results and performance','Final v6 matched all six manually reviewed boardings on the reference clip.','1:20','The 1,499-frame reference clip had six IN and zero OUT. Final PyTorch and packaged ONNX matched at frames 344, 362, 421, 539, 646 and 709. Empty control had zero events and time reversal returned six OUT on the same trajectories. Early v6 returned seven IN. The independent PAMELA-UANDES alighting prefix exposed a transfer gap: v6 heads and COCO bodies each recovered zero of five. The public detector metrics used 216 images, 2,827 labeled heads and 640 px input. Host speed used ONNX Runtime on an Intel Core i7-12700H Windows machine. Mounted Pi speed and end-to-end acceptance are pending.',[ref+'/slide14_results.js',report+' §§5.4–5.7','Project assets: fig_15_detector_benchmarks.png, fig_16_reference_count_timeline.png']);
put(s,'Boardings counted on the same clip',65,190,708,36,{size:27,bold:true,align:'center',motion:1});
const bars=s.slide.charts.add('bar',{
 position:{left:68,top:238,width:695,height:268},categories:['Narrow gate','v5','Early v6','Final v6\nPyTorch','Final v6\nONNX'],
 series:[{name:'Boardings detected',values:[2,5,7,6,6],fill:C.green}],
 barOptions:{direction:'column',grouping:'clustered',gapWidth:60},hasLegend:false,
 xAxis:{textStyle:{typeface:font,fontSize:16,fill:C.ink},line:{width:1,fill:C.rule,style:'solid'}},
 yAxis:{min:0,max:8,majorUnit:2,numberFormatCode:'0',textStyle:{typeface:font,fontSize:15,fill:C.slate},majorGridlines:{width:1,fill:C.rule,style:'solid'}},
 chartFill:C.paper,plotAreaFill:C.paper,
 dataLabels:{showValue:true,position:'outEnd',textStyle:{typeface:font,fontSize:18,fill:C.ink,bold:true}},
});
put(s,'Manual reference: 6 IN, 0 OUT',67,520,695,35,{size:25,bold:true,color:C.green,align:'center',motion:1});
put(s,'Empty control: 0 events  /  Reverse playback: 6 OUT',67,567,695,58,{size:21,color:C.slate,align:'center',motion:2});
group(s,'10.71 / 9.22 FPS','Processing / end-to-end, Windows ONNX CPU replay.',801,192,400,2,{bodySize:23});
group(s,'0.7665 / 0.3129','mAP50 / mAP50–95 on the 216-image public v6 detector test.',801,323,400,2,{bodySize:23});
group(s,'0 of 5 exits','v6 recovered none in the separately labeled alighting prefix.',801,454,400,3,{bodySize:23});
}

{
const s=scene('Key deliverables','The edge release is packaged, the portals build, and the integration contracts are documented.','0:35','Describe the offline Raspberry Pi ARM64 archive with its manifest, dependency wheels, v6 ONNX model, calibrated reference profile and smoke test. Show the three-role frontend build and the reviewed outputs. The connected service and field acceptance are the next milestones, with new mounted data and frozen-before-arrival evaluation needed.',[ref+'/slide15_deliverables.js',report+' §§5.3–5.7','Raspberry Pi release README and package manifest']);
group(s,'Raspberry Pi ARM64 release','11 bundled wheels, 36 checked hashes, setup scripts, a calibrated profile and the v6 ONNX model.',69,181,550,1,{bodySize:23});
group(s,'BusFlow web application','Production build covers all three portals. Vite built in 8.31 s, with 272.62 kB of gzipped JavaScript.',69,309,550,1,{bodySize:23});
group(s,'Design and validation evidence','Telemetry and ETA contracts, operating instructions, 83 passing automated tests and replay evidence.',69,437,550,2,{bodySize:23});
await still(s,'release',636,216,566,286,'Retrofit crate scene showing the edge package and portal deliverables');
put(s,'Field acceptance still requires mounted Pi tests and connected portal checks.',642,519,554,77,{size:23,color:C.green,bold:true,align:'center',motion:2});
}

{
const s=scene('Technical and professional learning','The team learned to define acceptance across model, device and service boundaries.','0:30','Describe one example from each side. Correcting the head annotations and widening a calibrated gate changed event results. Device packaging required matching the target ABI. Cross-team usability required explicit occupancy units and time. Transfer evaluation now has a whole-recording holdout requirement.',[ref+'/slide16_learning.js',report+' §5.7','Capstone report, Chapter 6']);
put(s,'Technical',73,185,545,41,{size:33,bold:true,color:C.green,align:'center'});
put(s,'Professional',662,185,545,41,{size:33,bold:true,color:C.green,align:'center'});
line(s,84,241,1112);
group(s,'Evaluate events as well as boxes','Check direction and event order against the reviewed video. Hold out entire recordings when testing transfer.',89,270,511,1,{headSize:27,bodySize:24,bodyHeight:110});
group(s,'Make interfaces explicit','Agree early on count, capacity, source and measurement time across the edge, service and portals.',679,270,511,1,{headSize:27,bodySize:24,bodyHeight:110});
group(s,'Separate pace from dwell','Constrain position to route geometry. Track running time and stop time independently.',89,444,511,2,{headSize:27,bodySize:24,bodyHeight:110});
group(s,'Verify the deployment target','Match OS and Python ABI, verify package checksums and keep host replay evidence distinct from mounted tests.',679,444,511,2,{headSize:27,bodySize:24,bodyHeight:110});
}

{
const s=scene('Individual roles and learning outcomes','BusFlow capstone team', '0:30','Credit each contributor and their learning outcome. For Q&A, be ready to explain the evidence boundary around mounted Pi throughput, independent alighting transfer, and end-to-end acceptance. The team can walk through the reference replay or portal captures if asked.',[ref+'/slide17_crew.js','capstone-showcase/src/data/projectData.js team records'],{dark:true});
const who=[
 ['Yash Agarwal','102306045','Edge vision and density research','Audited head labels and evaluated directional events.'],
 ['Manthan Jain','102353005','Backend, ETA and Delhi OTD','Separated map-matched progress, link pace and dwell.'],
 ['Rohan Nijhawan','102303203','Raspberry Pi, GNSS and MQTT','Matched ARM64 dependencies and verified ONNX parity.'],
 ['Piyush Raj','102303618','Frontend, testing and documentation','Verified role views and clarified count and capacity fields.'],
];
who.forEach(([name,id,role,outcome],i)=>{
 const y=179+i*117;
 put(s,name+'   '+id,65,y,676,34,{size:27,bold:true,color:C.lime,motion:1+Math.floor(i/2)});
 put(s,role,65,y+34,676,33,{size:23,bold:true,motion:1+Math.floor(i/2)});
 put(s,outcome,65,y+67,676,40,{size:22,color:C.light,motion:1+Math.floor(i/2)});
});
await still(s,'crew',750,237,459,287,'Four crew passes and paper bus in the original 3D finale');
}

{
const s=scene('References','Works cited in the literature survey.','', 'See the capstone report and master reference registry for the wider bibliography.', ['report/MASTER_REFERENCES.md']);
const cites=[
 '[1] D. Peng et al., “Detecting heads using feature refine net and cascaded multi-scale architecture,” ICPR, 2018, pp. 2528–2533.',
 '[2] S. K. Wermuth et al., “PMOF: A dataset and benchmark for passenger monitoring using overhead fisheye cameras,” arXiv:2606.13910, 2026.',
 '[3] Y. Zhang et al., “ByteTrack: Multi-object tracking by associating every detection box,” ECCV, 2022, pp. 1–21.',
 '[4] Z. Ma et al., “Bayesian loss for crowd count estimation with point supervision,” ICCV, 2019, pp. 6142–6151.',
 '[5] P. Arthurs et al., “A taxonomy and survey of edge cloud computing for intelligent transportation systems and connected vehicles,” IEEE TITS, 2022.',
 '[6] P. Newson and J. Krumm, “Hidden Markov map matching through noise and sparseness,” ACM SIGSPATIAL, 2009, pp. 336–343.',
 '[7] A. Achar et al., “Bus arrival time prediction: A spatial Kalman filter approach,” IEEE TITS, 2020, doi: 10.1109/TITS.2019.2909314.',
 '[8] C. Paliwal and P. Biyani, “To each route its own ETA: A generative modeling framework for ETA prediction,” IEEE ITSC, 2019, pp. 3076–3081.',
 '[9] Transport Dept., Government of NCT of Delhi, and IIIT-Delhi, “Documentation,” Open Transit Data. otd.delhi.gov.in/documentation/.',
];
cites.forEach((citation,i)=>{
  const col=i<5?0:1;
  const row=i<5?i:i-5;
  put(s,citation,68+col*589,180+row*92,551,83,{size:20});
});
}

await (await PresentationFile.exportPptx(deck)).save(path.join(work,'busflow-editable-draft.pptx'));
console.log('Exported '+deck.slides.items.length+' editable slides.');
