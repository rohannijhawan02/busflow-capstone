import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const {Presentation, PresentationFile, FileBlob} = await import(process.env.BUSFLOW_ARTIFACT_TOOL || '@oai/artifact-tool');
import {projectData as data,architectureDetails} from '../../../capstone-showcase/src/data/projectData.js';
const work=path.dirname(fileURLToPath(import.meta.url)), root=path.resolve(work,'../../..'), old=path.join(work,'../base'), assets=path.join(root,'capstone-showcase/public/showcase-assets');
const reference=await PresentationFile.importPptx(await FileBlob.load(path.join(root,'ppt/CPG_2026-50_BusFlow_Submission_Static.pptx')));
if(reference.slides.items.length!==18 && reference.slides.items.length!==19)throw new Error('Unexpected source deck');
const source=JSON.parse(await fs.readFile(path.join(work,'source.json'),'utf8'));
const d=Presentation.create({slideSize:{width:1280,height:720}});
const P='#FAF6E9',W='#FFFFFF',I='#102B33',T='#00616C',M='#36535A',G='#F8C738',A='#86E1DE',R='#C2CDC7',D='#11333C',pale='#E2F2ED',light='#F4F0E2',font='Segoe UI',head='Bahnschrift';
const clear={fill:'none',width:0};
function rect(s,x,y,w,h,fill,name='Divider'){return s.slide.shapes.add({name,geometry:'rect',position:{left:x,top:y,width:w,height:h},line:clear,fill});}
function txt(s,v,x,y,w,h,o={}){const node=s.slide.shapes.add({name:(o.step?'Motion '+o.step+' ':'')+(o.name||v.slice(0,70)),geometry:'textbox',position:{left:x,top:y,width:w,height:h},line:clear,fill:'none'});node.text=v;node.text.style={typeface:o.face||font,fontSize:o.size||28,bold:!!o.bold,italic:!!o.italic,color:o.color||s.ink,alignment:o.align||'left',verticalAlignment:'top',autoFit:'none',wrap:'square',insets:0};return node;}
async function pic(s,file,x,y,w,h,alt,step=0){const blob=new Uint8Array(await fs.readFile(file));const im=s.slide.images.add({blob,contentType:file.endsWith('.png')?'image/png':'image/jpeg',alt,fit:'contain',position:{left:x,top:y,width:w,height:h}});im.name=(step?'Motion '+step+' ':'')+alt;return im;}
function rule(s,x,y,w){rect(s,x,y,w,2,s.dark?'#46626A':R);}
function row(s,a,b,x,y,w,step){txt(s,a,x,y,w,43,{face:head,bold:true,size:33,color:s.accent,step});txt(s,b,x,y+44,w,92,{size:29,step});}
function notes(s,id,extra=''){const detail={
2:'The six map stops cover the problem, literature, architecture, edge vision, ETA and roles, and results and handover.',
3:'Mixed traffic, stop dwell and bunching complicate arrival predictions. The Authority capture showed 5,716 vehicle locations, without direct onboard counts for those vehicles.',
4:'A campus shuttle is the planned first acceptance setting; broader city and GTFS-RT scaling are design scenarios. Count JSON is published once per second. Fares, automated physical dispatch and biometric tracking are outside scope.',
5:data.objectives.map(o=>o.id+' '+o.title+' ? '+o.measure).join(' / '),
6:data.literatureCitations.map(v=>v.focus+' ('+v.key+'). '+v.limitation).join(' / '),
9:data.architectureTiers.map(v=>v.name+': '+v.chosen+'. '+v.specs.join(', ')+'.').join(' / '),
10:'Passenger tracking showed DL51EV4391 on route 264 and Qamruddin Nagar as the next stop. Driver showed DL51EV3847 on route 1616, stop order, count/capacity and emergency alert. Authority showed 5,716 live and 0 stale at capture. See slide 11 for the fourth webpage snapshot (the actual edge replay) and slide 18 for Pi setup.',
11:'The webpage plays normal, scarf-occluded and crowded-doorway scenarios. Predicted positions maintain continuity; observed positions confirm far-side crossing. Density is a research overlay. The Pi profile uses discrete v6 ONNX tracks. An audited label mistook a bag for a head.',
12:'Four ETA modes: live, degraded live, schedule and unavailable. The webpage illustrates boarding surge, mixed traffic and monsoon, with peak and off-peak variants.',
13:'The driver submits a one-person count adjustment; the passenger view polls every five seconds and also listens for updates. The driver emergency control opens the dialer and posts an alert. Authority subscribes to alert:emergency.',
14:'Additional research branch: the nine-frame density MAEs were 0.545, 0.589 and 0.504 for neck epoch 17, Bayesian epoch 3 and epoch 7. On five empty frames, false mass fell from 0.159 to 0.0124; on four frontal frames MAE rose from 0.998 to 1.104. Density was not used for pilot directional counts.',
15:'Handover paths: deploy/raspberry_pi/README.md and report/main.tex. The edge handover includes the calibrated profile, 12.14 MB ONNX model, event CSV and an offline ARM64 setup.',
16:[...data.learnings.technical,...data.learnings.professional].map(v=>v.lesson).join(' '),
17:data.team.map(v=>v.name+': '+v.ownedModules.join(', ')+'. '+v.learningOutcomes.join(' ')).join(' / ')
}[id];s.slide.speakerNotes.text=[...source.notes[id-1],...(detail?[detail]:[]),...(extra?[extra]:[])];}
function page(label,title,{dark=false,blank=false}={}){const slide=d.slides.add(),n=d.slides.items.length,s={slide,n,dark,ink:dark?W:I,accent:dark?G:T,muted:dark?'#CFE5E2':M};slide.background.fill=dark?D:P;
if(!blank){txt(s,label.toUpperCase(),64,39,1080,34,{size:21,face:head,bold:true,color:s.accent});txt(s,title,61,82,1160,84,{size:53,bold:true,face:head});}
if(!blank){rule(s,64,664,1152);txt(s,'BusFlow   /   CPG 2026-50',64,674,600,32,{size:17,bold:true,color:s.muted});txt(s,String(n).padStart(2,'0')+' / 19',1075,674,141,32,{size:17,bold:true,color:s.muted,align:'right'});}
if(n<=17)notes(s,n);return s;}
function table(s,arr,x,y,widths,heights,{size=26}={}){let t=s.slide.tables.add({rows:arr.length,columns:arr[0].length,left:x,top:y,width:widths.reduce((a,b)=>a+b),height:heights.reduce((a,b)=>a+b),columnWidths:widths,values:arr});t.borders.assign({width:1,fill:'#B9C9C3',style:'solid'});t.styleOptions={headerRow:false,bandedRows:false};arr.forEach((row,r)=>{t.rows[r].height=heights[r];row.forEach((_,c)=>t.cells.block({row:r,column:c,rowCount:1,columnCount:1}).assign({fill:r===0?D:r%2?W:'#EAF3EF',textStyle:{typeface:r===0?head:font,fontSize:r===0?23:size,bold:r===0||c===0,color:r===0?W:c===0?T:I},margins:{top:5,bottom:5,left:14,right:12},anchor:'center'}));});return t;}
function strip(s,label,text,y=570){rect(s,64,y,1152,73,s.dark?'#204952':pale);txt(s,label,83,y+17,245,41,{size:26,bold:true,face:head,color:s.accent});txt(s,text,292,y+10,900,64,{size:25,color:s.ink});}
const still=(s,k,...args)=>pic(s,path.join(old,k+'.jpg'),...args);
const rev=(s,k,...args)=>pic(s,path.join(work,k+'.jpg'),...args);
const asset=(s,k,...args)=>pic(s,path.join(assets,k+'.png'),...args);
{
const s=page('','',{blank:true});rect(s,0,0,709,720,D,'Cover colour field');
await still(s,'cover',719,40,550,628,'Paper bus at a transit stop');
txt(s,'BusFlow',54,97,630,130,{face:'Georgia',size:110,bold:true,italic:true,color:G});
txt(s,'Smart Bus Monitoring and\nCamera-Based Occupancy\nIntelligence System',61,238,635,161,{size:45,bold:true,face:head,color:W});
txt(s,'UCS794 CAPSTONE PROJECT   /   CPG 2026-50',62,53,630,30,{size:20,bold:true,color:'#A9E5E1'});
txt(s,'Mentor   Dr. Sumit Kumar Aggarwal\nCo-mentor   Dr. Jyoti Maggu',64,426,620,79,{size:25,color:W});
for(const [i,id] of ['yash','manthan','rohan','piyush'].entries()){const p=data.team.find(p=>p.id===id),x=64+(i%2)*314,y=537+Math.floor(i/2)*54;txt(s,p.name+'  '+p.rollNo,x,y,311,42,{size:21,bold:true,color:W});}
await asset(s,'tiet_logo',755,629,63,59,'Thapar Institute logo');txt(s,'Thapar Institute of Engineering and Technology, Patiala\nComputer Science and Engineering Department',835,635,405,68,{size:16,bold:true,color:D});
txt(s,'December 2026',63,662,620,34,{size:20,color:'#B8D7D5'});
}
{
const s=page('Table of contents','The presentation route');
const ranges=[['03–05','The problem, scope and objectives'],['06–07','Prior work and research gaps'],['08–10','Architecture, tools and prototype'],['11','Doorway counting'],['12–13','Arrival estimates and portal updates'],['14–18','Results, team and field validation']];
ranges.forEach(([a,b],i)=>{const y=177+i*72;rule(s,65,y-7,573);txt(s,a,64,y+7,100,43,{size:25,bold:true,color:T,face:head,step:1+Math.floor(i/3)});txt(s,b,164,y+4,483,60,{size:27,bold:true,step:1+Math.floor(i/3)});});
await still(s,'route',655,175,570,367,'Six stops on the showcase route map');txt(s,'19',64,617,85,36,{size:23,bold:true,color:T,face:head});txt(s,'References',164,615,463,38,{size:24,color:M});
}
{
const s=page('Project background','When will the bus arrive, and is there room?');
row(s,'Passenger','Traffic and time at stops make the timetable unreliable.',65,183,510,1);
row(s,'Driver and conductor','At a busy door, boarding and alighting happen together.',65,332,510,2);
row(s,'Transport authority','A location pin shows where a bus is. Its load and the age of that count also matter.',65,477,523,3);
await still(s,'background',602,169,613,390,'Rush-hour bus passes a crowded stop');txt(s,'Longer stops can let the following bus catch up.',617,545,585,80,{size:27,bold:true,color:T});
}
{
const s=page('Scope and utility','What the bus measures and shares');
await rev(s,'roof',63,174,568,407,'Cutaway of the onboard camera and doorway');txt(s,'Overhead RGB camera at the doorway',68,582,566,54,{size:25,bold:true,color:T});
row(s,'On the bus','Count entries and exits locally. Camera frames stay onboard.',665,173,548,1);
row(s,'Across the service','Combine counts with separate location fixes to support arrival and load views.',665,318,548,2);
row(s,'Outside the project','Fare collection, biometric tracking, cloud video and automated dispatch.',665,471,548,3);
}
{
const s=page('Project objectives','Seven objectives across four workstreams');
table(s,[['Objectives','Workstream','Evidence or status'],['O3','Doorway counting','v6 matched six reviewed boardings.'],['O1, O2','Location and arrival time','GNSS, Delhi OTD and route-based ETA specified.'],['O5, O6','Shared service and portals','Service contracts documented. Three portals built.'],['O4, O7','Pi packaging and testing','ARM64 bundle checked. All 83 tests passed.']],64,182,[169,391,592],[58,90,90,90,90],{size:28});
}
{
const s=page('Literature survey   /   1 of 2','Counting passengers and predicting arrivals');
const rows=[['Doorway sensors','Side-by-side boarding can defeat a beam. Overhead head tracks can distinguish two people and their direction. [1–3]'],['Crowd density','Density estimates how crowded a frame is. Crossing the doorway requires following a person over time. [3, 4]'],['Arrival prediction','A route model needs stop dwell and link travel time. Learned models also need historical arrivals on that route. [6–8]'],['Transit platforms','Separate applications can display the same count in different units. The three roles need a common definition.']];
rows.forEach(([a,b],i)=>{const y=176+i*116;rule(s,64,y,1150);txt(s,a,65,y+20,331,78,{size:31,face:head,bold:true,color:T,step:1+Math.floor(i/2)});txt(s,b,405,y+14,808,99,{size:28,step:1+Math.floor(i/2)});});
}
{
const s=page('Literature survey   /   2 of 2','How the design addresses the gaps');
table(s,[['Design question','BusFlow approach','Evidence'],['Retrofit hardware','Pi 4/5 with an overhead RGB camera','Offline ARM64 package'],['Crowding at the door','Head tracks and a calibrated gate','6 of 6 on one clip'],['Stop-specific ETA','Route progress, link pace and dwell','Estimator design'],['External services','Local video and no paid directions calls','Edge build and ETA design'],['Access across roles','One bus snapshot with separate timestamps','Three portal builds']],64,169,[302,482,368],[54,72,72,72,72,72],{size:25});
notes(s,7,'Edge computing [5], map matching [6], spatial filtering [7], route-specific ETA [8], and open transit feeds [9] inform the comparison. The UI uses OSM/CARTO tiles.');
}
{
const s=page('System architecture','How a bus update reaches the portals',{dark:true});
const xs=[64,459,854],nodes=[];const cols=[['Onboard edge','Camera and head tracker\nCalibrated doorway gate\n1 Hz JSON count updates','Packaged'],['Central service','MQTT-to-HTTP bridge\nGNSS and Delhi OTD fixes\nRoute matching and ETA','Design specified'],['Web portals','Passenger tracking\nDriver operations\nAuthority fleet monitoring','Build verified']];
cols.forEach(([a,b,c],i)=>{const x=xs[i],node=rect(s,x,204,362,273,i===1?'#23535A':'#1B414B','Motion '+(i+1)+' '+a+' block');nodes.push(node);txt(s,a,x+18,225,334,60,{size:34,face:head,bold:true,color:G,step:i+1});txt(s,b,x+18,305,338,140,{size:25,color:W,step:i+1});txt(s,c,x,501,361,45,{size:27,face:head,bold:true,color:A,step:i+1});});
for(let i=0;i<2;i++){const con=s.slide.shapes.connect(nodes[i],nodes[i+1],{kind:'straight',fromSide:'right',toSide:'left',line:{fill:G,width:3,style:'solid'},tail:{type:'triangle',width:'med',length:'med'}});if(con)con.name='Motion '+(i+2)+' connector';}
strip(s,'Bus snapshot','One revision for REST and Socket.IO, with separate timestamps for position, count and ETA.',568);
notes(s,8,architectureDetails.map(v=>v.title+' — '+v.sections.map(p=>p[1]).join(' ')).join('\n'));
}
{
const s=page('Techniques and tools','The stack behind the prototype');
const layers=[['Vision','YOLOv8n at 416 × 416, ONNX Runtime CPU, OpenCV and ByteTrack-style association.'],['Travel time','A temporal Kalman filter estimates route progress and speed. A spatial filter estimates link pace.'],['Service design','NestJS and PostgreSQL with optional Redis. MQTT carries counts and HTTPS carries location fixes.'],['Web client','React, TypeScript and Vite, with Leaflet maps, Socket.IO updates and hosted Setu sign-in.']];
layers.forEach(([a,b],i)=>{const y=178+i*117;rule(s,64,y,1152);txt(s,a,65,y+20,301,67,{face:head,bold:true,size:33,color:T,step:1+Math.floor(i/2)});txt(s,b,369,y+14,844,97,{size:29,step:1+Math.floor(i/2)});});
}
{
const s=page('Prototype snapshots','Three views of the BusFlow prototype');
const shots=[['Passenger','passenger','Route 264','The bus is near Nangloi. The saved screen showed no ETA.'],['Driver','driver','Route 1616','The driver can adjust the count against a capacity of 50.'],['Authority','authority','Delhi NCR','The saved view reported 5,716 live markers and zero stale.']];
for(let i=0;i<3;i++){const [role,k,title,body]=shots[i],x=64+i*390;txt(s,role,x,176,369,52,{size:34,face:head,bold:true,color:T,step:i+1});await rev(s,k,x,235,369,244,role+' detail cropped from the archived portal capture',i+1);txt(s,title,x,501,369,44,{size:30,bold:true,face:head,step:i+1});txt(s,body,x,551,370,99,{size:25,step:i+1});}
}
{
const s=page('Doorway counting methodology','How a track becomes an entry or exit');
await asset(s,'panel_vision_tracking',65,179,647,347,'Actual doorway replay with track 42, inward arrow and research density inset');txt(s,'Reference replay with track 42 and the calibrated doorway gate.',66,542,634,90,{size:27,bold:true,color:T});
row(s,'1   Detect and track','Associate head detections across frames.',746,174,468,1);row(s,'2   Confirm direction','Observe the starting side, a gate traversal and two far-side observations.',746,307,468,2);row(s,'3   Update occupancy','Add an entry or exit. A U-turn before confirmation adds zero.',746,470,468,3);
}
{
const s=page('Stop-to-stop ETA design','Arrival time includes the intermediate stop');
await rev(s,'corridor',64,237,650,160,'Simulated bus corridor with intermediate stop B');
txt(s,'Off-peak boarding example',67,179,660,46,{size:28,bold:true,face:head,color:T});
txt(s,'4.7 min',67,459,277,80,{size:58,bold:true,face:head,color:T,step:1});txt(s,'running time',68,533,282,50,{size:28,step:1});
txt(s,'+ 1.4 min',338,459,356,80,{size:58,bold:true,face:head,color:T,step:2});txt(s,'dwell at stop B',346,533,348,50,{size:28,step:2});
txt(s,'Off-peak illustration. Field ETA error is unmeasured.',67,604,682,42,{size:22,color:M});
row(s,'Match the fix','Place GNSS or Delhi OTD fixes on the directed route.',750,170,465,1);row(s,'Estimate travel time','Filter progress and speed, then estimate the pace on each remaining link.',750,305,465,2);row(s,'Publish the forecast','6.1 min in this example. Publish the source and freshness of each ETA.',750,463,466,3);
notes(s,12,'The webpage boarding-surge off-peak example uses 2.3 min to stop B, 1.4 min at B and 2.4 min to C. These are illustrative values. The design uses 25 m arrival and 40 m exit radii, up to 10 s coasting, 800 m spatial correlation, and 15 s GNSS / 30 s OTD expiry. Source: slide12_examples.js and projectData.js.');
}
{
const s=page('Three-role workflow','One boarding, three different views',{dark:true});
await still(s,'roles',63,189,635,284,'Original paper theatre showing the three simulated role views');
txt(s,'25 riders / 50 seats = 50%',64,506,640,70,{size:41,bold:true,face:head,color:G,step:3});txt(s,'The walkthrough exposed a passenger view that displayed 25%.',65,574,625,67,{size:25,color:W,step:3});
row(s,'Passenger','Follows the selected bus, next stop, ETA and occupancy.',748,172,467,1);row(s,'Driver','Adjusts the count or raises an emergency alert.',748,325,467,2);row(s,'Authority','Monitors fleet positions, stale updates and incoming alerts.',748,468,467,3);
}
{
const s=page('Results and performance','v6 counted all six reference boardings');
txt(s,'Entries on the same 1,499-frame clip',64,175,687,55,{face:head,size:29,bold:true,color:T});
const chart=s.slide.charts.add('bar',{position:{left:59,top:244,width:688,height:281},categories:['Narrow\ngate','v5','Early v6','Final v6\nPyTorch','Final v6\nONNX'],series:[{name:'Boardings',values:[2,5,7,6,6],fill:T}],barOptions:{direction:'column',grouping:'clustered',gapWidth:65},hasLegend:false,xAxis:{textStyle:{typeface:font,fontSize:20,fill:I},line:{width:1,fill:M}},yAxis:{min:0,max:8,majorUnit:2,textStyle:{typeface:font,fontSize:18,fill:M},majorGridlines:{width:1,fill:R}},chartFill:P,plotAreaFill:P,dataLabels:{showValue:true,position:'outEnd',textStyle:{typeface:head,fontSize:25,bold:true,fill:I}}});
txt(s,'Controls',65,555,120,39,{face:head,size:26,bold:true,color:T});txt(s,'Empty doorway: 0 events\nReverse replay: 6 exits',192,552,555,90,{size:27});
row(s,'10.71 / 9.22 FPS','Processing and end-to-end speed on a Windows CPU.',782,174,427,1);
row(s,'0.7665 / 0.3129','mAP50 and mAP50–95 on the 216-image detector test.',782,320,427,2);
row(s,'0 of 5 exits','v6 missed all five labeled exits in a separate alighting clip.',782,472,427,3);
notes(s,14,'Additional bench evidence from the showcase. v6/v7 mAP50 was 0.7665/0.7530 on the 216-image public test (640 px), and 0.5729/0.7874 on the 500-image Part B test (416 px). v7 counted 7 on the 6-entry reference clip. The detector-image result and the crossing-event result answer different questions. Published ETA comparisons are study-specific: Petersen historical average, LSTM and ConvLSTM MAE 3.23, 2.48 and 1.99 minutes; Paliwal and Biyani Delhi R1 LSTM/CNN MAE 38.59/30.40 seconds. These are literature results; BusFlow field MAE and RMSE remain unmeasured. See projectData.js, visionBenchmarks and etaBenchmarks.');
}
{
const s=page('Key deliverables','What the team can hand over');
await still(s,'release',64,178,571,298,'Showcase retrofit crate with the four deliverable packing slips');
txt(s,'83 / 83',65,485,550,81,{size:75,face:head,bold:true,color:T,step:3});txt(s,'automated tests passed in 4.67 seconds',67,573,555,68,{size:28,step:3});
row(s,'Edge counter and Pi release','v6 ONNX model, 11 ARM64 wheels, 36 file hashes and a calibration guide.',665,167,549,1);
row(s,'Location and ETA design','Dual-source location, route matching, dwell and fallback contracts.',665,332,549,2);
row(s,'Three-role web app','Production build in 8.31 seconds, with 272.62 kB of gzipped JavaScript.',665,482,549,3);
}
{
const s=page('Technical and professional learning','What changed after testing');
const list=[['Evaluate crossings','A bag label needed correction. The team checked event direction and order against video.'],['Hold out whole recordings','66 source-video groups appeared in both training and test sets after file deduplication.'],['Agree on units and time','Share rider count, capacity and observation time. Keep stop dwell separate from running time.'],['Test the target device','Match the Pi OS and Python ABI, verify checksums, then test the mounted camera.']];
list.forEach(([a,b],i)=>{const x=64+(i%2)*586,y=188+Math.floor(i/2)*223;rule(s,x,y,557);txt(s,a,x,y+22,552,50,{size:34,face:head,bold:true,color:T,step:i<2?1:2});txt(s,b,x,y+82,548,126,{size:29,step:i<2?1:2});});
}
{
const s=page('Individual roles and learning outcomes','The BusFlow team',{dark:true});
const people=[['Yash Agarwal','102306045','Edge vision and density','Audited head labels and checked crossing direction on replay.'],['Manthan Jain','102353005','Backend, ETA and Delhi OTD','Separated route progress, link pace and dwell.'],['Rohan Nijhawan','102303203','Raspberry Pi, GNSS and MQTT','Matched ARM64 packages and verified ONNX replay parity.'],['Piyush Raj','102303618','Portals, testing and documentation','Verified role views and clarified count and capacity fields.']];
people.forEach(([name,id,role,learn],i)=>{const x=64+(i%2)*588,y=175+Math.floor(i/2)*236;rule(s,x,y,547);txt(s,name,x,y+18,363,54,{size:38,bold:true,face:head,color:G,step:i+1});txt(s,id,x+359,y+32,188,38,{size:21,bold:true,color:A,align:'right',step:i+1});txt(s,role,x,y+85,550,50,{size:28,bold:true,color:W,step:i+1});txt(s,learn,x,y+135,543,83,{size:26,color:'#D2E6E3',step:i+1});});
}
{
const s=page('Field validation and Q&A','What a connected field test must prove');
await rev(s,'bench',64,181,568,306,'Paper bus at the project evidence bench');txt(s,'Verified on the host',65,512,568,54,{size:34,bold:true,face:head,color:T});txt(s,'Reference replay, package checks and the three-portal production build.',65,564,559,79,{size:27});
row(s,'Mounted counter','Measure Pi throughput and temperature. Check entries, exits and U-turns on a new recording.',670,169,545,1);
row(s,'Connected portals','Time one count update from the bus to all three portals.',670,340,545,2);
row(s,'Arrival accuracy','Record each prediction before the bus arrives. Compare it with the observed stop time.',670,489,545,3);
s.slide.speakerNotes.text=['Suggested pacing 0:20','For Q&A, show the archived doorway replay and portal captures. Connect USB/CSI, check the frame size, calibrate and confirm the interior side. The GNSS receiver needs its own uplink and the bus identity must agree across the broker, bridge and client. At handoff, use deploy/raspberry_pi/README.md and report/main.tex. The webpage launchpad provides those repository paths and an optional camera preview. No mounted camera or public live demonstration was verified.','Sources: BusFlow showcase stops 14–17, src/data/handoff.js, projectData.hardwareRunbook and capstone report Chapters 5–6.'];
}
{
const s=page('References','Sources cited in the presentation');
source.citations.forEach((c,i)=>{const col=i>=5?1:0,r=col?i-5:i,x=64+col*588,y=175+r*97;const [_,num,rest]=c.match(/^\[(\d+)\]\s*(.*)$/);txt(s,num.padStart(2,'0'),x,y,44,36,{face:head,bold:true,size:24,color:T});txt(s,rest,x+52,y,501,92,{size:20});});notes(s,18);
}
await (await PresentationFile.exportPptx(d)).save(path.join(work,'candidate.pptx'));
