#!/usr/bin/env node
const BASE_URL = "http://localhost:5000";
const HOSTEL_ID = "c0e0d7be-80f3-4403-b937-cc419a5b01db";
const TARGET_ROOM = "A-A-2-001";
const DELAY = 50;
const R="\x1b[31m",G="\x1b[32m",Y="\x1b[33m",C="\x1b[36m",B="\x1b[1m",D="\x1b[2m",X="\x1b[0m";
let tt=0,pass=0,fail=0;
const fails=[],bIds=[],gEmails=new Set();
let token=null;
const dly=ms=>new Promise(r=>setTimeout(r,ms));
async function get(path){
  const h={};if(token)h.Authorization="Bearer "+token;
  const r=await fetch(BASE_URL+path,{headers:h});
  return{status:r.status,body:await r.json().catch(()=>null)};
}
async function post(path,data){
  const h={"Content-Type":"application/json"};if(token)h.Authorization="Bearer "+token;
  const r=await fetch(BASE_URL+path,{method:"POST",headers:h,body:JSON.stringify(data)});
  return{status:r.status,body:await r.json().catch(()=>null)};
}
function mkPay(rid,ci,co,n){
  const p=String(n).padStart(3,"0"),em="stress"+p+"@test.com";
  gEmails.add(em);
  return{hostelId:HOSTEL_ID,roomId:rid,checkInDate:ci,checkOutDate:co,
    guestDetails:{fullName:"Stress Test User "+p,email:em,phoneCountryCode:"+91",
      phoneNumber:"90000"+p+"00",idProofType:"Aadhar",idProofNumber:"1234-5678-"+p,
      address:"Stress Test Address",organization:"Stress Test Org",designation:"Tester"},
    bookingDetails:{bookingType:"Guest",purpose:"Stress Testing",specialRequests:"",numberOfGuests:1},
    totalAmount:0,nights:Math.max(1,Math.round((new Date(co)-new Date(ci))/86400000))};
}
async function bk(rid,ci,co,n){
  await dly(DELAY);
  const r=await post("/api/bookings/public",mkPay(rid,ci,co,n));
  if(r.body?.data?.id)bIds.push(r.body.data.id);
  return r;
}
function ok(name,cond,actual,expected){
  tt++;
  if(cond){pass++;console.log("  "+G+"PASS"+X+" "+name);}
  else{fail++;console.log("  "+R+"FAIL"+X+" "+name+"  (expected="+expected+", actual="+actual+")");
    fails.push({name,expected,actual});}
}
function hdr(t){console.log("");console.log(C+B+"=".repeat(70)+X);console.log(C+B+"  "+t+X);console.log(C+B+"=".repeat(70)+X);}
function sub(t){console.log("\n"+Y+"  --- "+t+" ---"+X);}
async function login(){
  console.log(D+"  Logging in as admin..."+X);
  const r=await post("/api/auth/login",{email:"admin@nitc.ac.in",password:"Admin@123"});
  if(r.status===200&&r.body?.data?.accessToken){token=r.body.data.accessToken;console.log(G+"  Authenticated."+X);return true;}
  console.log(R+"  Auth failed: "+r.status+X);return false;
}
async function phase1(rid){
  hdr("PHASE 1: Overlap Rejection Tests on Room "+TARGET_ROOM);
  console.log("  Room ID: "+rid);
  console.log("  Known existing booking: Feb 20-22, 2026 (Pending)");
  let gc=100,r;
  sub("Test 1: Exact same dates (Feb 20-22)");
  r=await bk(rid,"2026-02-20","2026-02-22",gc++);
  ok("Exact overlap returns 409",r.status===409,r.status,409);
  sub("Test 2: Overlap at start (Feb 19-21)");
  r=await bk(rid,"2026-02-19","2026-02-21",gc++);
  ok("Start overlap returns 409",r.status===409,r.status,409);
  sub("Test 3: Overlap at end (Feb 21-23)");
  r=await bk(rid,"2026-02-21","2026-02-23",gc++);
  ok("End overlap returns 409",r.status===409,r.status,409);
  sub("Test 4: Fully enclosing (Feb 18-25)");
  r=await bk(rid,"2026-02-18","2026-02-25",gc++);
  ok("Enclosing overlap returns 409",r.status===409,r.status,409);
  sub("Test 5: Contained (Feb 20-21)");
  r=await bk(rid,"2026-02-20","2026-02-21",gc++);
  ok("Contained overlap returns 409",r.status===409,r.status,409);
  sub("Test 6: After checkout (Feb 22-24)");
  r=await bk(rid,"2026-02-22","2026-02-24",gc++);
  ok("After checkout returns 201",r.status===201,r.status,201);
  sub("Test 7: Before checkin (Feb 18-20)");
  r=await bk(rid,"2026-02-18","2026-02-20",gc++);
  ok("Before checkin returns 201",r.status===201,r.status,201);
  sub("Test 8: Verify new (22-24) blocks");
  r=await bk(rid,"2026-02-23","2026-02-25",gc++);
  ok("Overlap with new booking (22-24) returns 409",r.status===409,r.status,409);
  sub("Test 9: Verify new (18-20) blocks");
  r=await bk(rid,"2026-02-19","2026-02-20",gc++);
  ok("Overlap with new booking (18-20) returns 409",r.status===409,r.status,409);
}
async function phase2(rooms){
  hdr("PHASE 2: Mass Booking Stress Test");
  const sel=rooms.filter(r=>r.roomNumber!==TARGET_ROOM).slice(0,10);
  console.log("  Selected "+sel.length+" rooms");
  sel.forEach(r=>console.log("    "+r.roomNumber+" ("+r.id+")"));
  let gc=200,ta=0,su=0,rj=0,er=0;
  for(let i=0;i<sel.length;i++){
    const room=sel[i];
    sub("Room "+(i+1)+"/"+sel.length+": "+room.roomNumber);
    const good=[["2026-03-01","2026-03-03"],["2026-03-04","2026-03-06"],["2026-03-07","2026-03-09"],["2026-03-10","2026-03-12"],["2026-03-13","2026-03-15"]];
    for(const[ci,co]of good){
      const r=await bk(room.id,ci,co,gc++);ta++;
      if(r.status===201){su++;console.log("    "+G+"+"+X+" "+ci+" to "+co+" ("+r.body?.bookingNumber+")");}
      else{er++;console.log("    "+R+"!"+X+" Unexpected "+r.status+" for "+ci+"-"+co);}
    }
    const bad=[["2026-03-02","2026-03-04"],["2026-03-05","2026-03-08"],["2026-03-01","2026-03-15"],["2026-03-11","2026-03-14"],["2026-03-08","2026-03-10"]];
    for(const[ci,co]of bad){
      const r=await bk(room.id,ci,co,gc++);ta++;
      if(r.status===409){rj++;console.log("    "+G+"x"+X+" Rejected "+ci+" to "+co);}
      else if(r.status===201){er++;console.log("    "+R+"!!!"+X+" SHOULD HAVE BEEN REJECTED: "+ci+"-"+co);}
      else{er++;console.log("    "+R+"?"+X+" Unexpected "+r.status);}
    }
    const after=[["2026-03-16","2026-03-18"],["2026-03-19","2026-03-21"]];
    for(const[ci,co]of after){
      const r=await bk(room.id,ci,co,gc++);ta++;
      if(r.status===201){su++;console.log("    "+G+"+"+X+" "+ci+" to "+co+" ("+r.body?.bookingNumber+")");}
      else{er++;console.log("    "+R+"!"+X+" Unexpected "+r.status+" for "+ci+"-"+co);}
    }
  }
  ok("Mass: "+su+" successful (expect ~70)",su>=60&&su<=80,su,"60-80");
  ok("Mass: "+rj+" rejected (expect ~50)",rj>=40&&rj<=60,rj,"40-60");
  ok("Mass: "+er+" errors (expect 0)",er===0,er,0);
  console.log("\n  "+B+"Phase 2 Summary:"+X);
  console.log("    Total: "+ta+", "+G+"OK: "+su+X+", "+Y+"409: "+rj+X+", "+(er>0?R:G)+"Err: "+er+X);
}
async function phase3(rooms){
  hdr("PHASE 3: Status-Based Testing (Cancel/Re-book)");
  const rm=rooms.find(r=>r.roomNumber==="A-A-0-013")||rooms[12];
  if(!rm){console.log(R+"  No room"+X);return;}
  console.log("  Room: "+rm.roomNumber+" ("+rm.id+")");
  let gc=500,r;
  sub("Step 1: Create booking (Apr 1-3)");
  r=await bk(rm.id,"2026-04-01","2026-04-03",gc++);
  ok("Initial booking (201)",r.status===201,r.status,201);
  const id1=r.body?.data?.id;
  console.log("    "+r.body?.bookingNumber+" ("+id1+")");
  sub("Step 2: Verify overlap blocked (Apr 2-4)");
  r=await bk(rm.id,"2026-04-02","2026-04-04",gc++);
  ok("Overlap blocked (409)",r.status===409,r.status,409);
  sub("Step 3: Cancel booking");
  if(id1&&token){
    r=await post("/api/bookings/"+id1+"/cancel",{reason:"Stress test"});
    ok("Cancel OK",r.status===200,r.status,200);
    console.log("    Status: "+r.body?.data?.status);
  }else console.log(Y+"  Skip cancel"+X);
  sub("Step 4: Re-book after cancel (Apr 1-3)");
  r=await bk(rm.id,"2026-04-01","2026-04-03",gc++);
  ok("Re-book after cancel (201)",r.status===201,r.status,201);
  const id2=r.body?.data?.id;
  sub("Step 5: Verify blocks again (Apr 2-4)");
  r=await bk(rm.id,"2026-04-02","2026-04-04",gc++);
  ok("New booking blocks (409)",r.status===409,r.status,409);
  sub("Step 6: Check-in and test overlap");
  if(id2&&token){
    r=await post("/api/bookings/"+id2+"/check-in",{});
    ok("Check-in OK",r.status===200,r.status,200);
    console.log("    Status: "+r.body?.data?.status);
    r=await bk(rm.id,"2026-04-02","2026-04-04",gc++);
    if(r.status===409)ok("CheckedIn blocks (409)",true,409,409);
    else if(r.status===201){
      console.log("    "+Y+"NOTE: CheckedIn (no space) not in overlap query status list"+X);
      console.log("    "+Y+"BUG: checked-in rooms can be double-booked!"+X);
      ok("CheckedIn blocks (409) -- KNOWN GAP",false,201,409);
    }else ok("CheckedIn check",false,r.status,"409 or 201");
  }else console.log(Y+"  Skip check-in"+X);
  sub("Step 7: Check-out and verify freed");
  if(id2&&token){
    r=await post("/api/bookings/"+id2+"/check-out",{});
    ok("Check-out OK",r.status===200,r.status,200);
    console.log("    Status: "+r.body?.data?.status);
    await dly(100);
    r=await bk(rm.id,"2026-04-01","2026-04-03",gc++);
    ok("CheckedOut frees dates (201)",r.status===201,r.status,201);
  }else console.log(Y+"  Skip check-out"+X);
}
async function phase4(){
  hdr("PHASE 4: Room Availability API");
  sub("Test 1: Busy period (Mar 1-15)");
  let r=await get("/api/rooms?hostelId="+HOSTEL_ID+"&checkInDate=2026-03-01&checkOutDate=2026-03-15");
  ok("Rooms API 200 with dates",r.status===200,r.status,200);
  const rms=r.body?.data||r.body||[];
  const rv=rms.filter(x=>x.status==="Reserved"),av=rms.filter(x=>x.status==="Available");
  console.log("    Total: "+rms.length+", Reserved: "+rv.length+", Available: "+av.length);
  ok("Some rooms Reserved",rv.length>0,rv.length,">0");
  sub("Test 2: Empty period (May 1-3)");
  r=await get("/api/rooms?hostelId="+HOSTEL_ID+"&checkInDate=2026-05-01&checkOutDate=2026-05-03");
  ok("Rooms API 200",r.status===200,r.status,200);
  const may=r.body?.data||r.body||[];
  const mr=may.filter(x=>x.status==="Reserved");
  console.log("    Total: "+may.length+", Reserved: "+mr.length);
  ok("No rooms reserved in May",mr.length===0,mr.length,0);
  sub("Test 3: No date filter");
  r=await get("/api/rooms?hostelId="+HOSTEL_ID);
  ok("Rooms API 200 no filter",r.status===200,r.status,200);
  const all=r.body?.data||r.body||[];
  console.log("    Total: "+all.length+", Reserved: "+all.filter(x=>x.status==="Reserved").length);
}
async function phase5(rooms){
  hdr("PHASE 5: Edge Cases");
  const rm=rooms.find(r=>r.roomNumber==="A-A-0-014")||rooms[13];
  if(!rm){console.log(R+"  No room"+X);return;}
  console.log("  Room: "+rm.roomNumber+" ("+rm.id+")");
  let gc=700,r;
  sub("Edge 1: Same-day (Jun 1 to Jun 1)");
  r=await bk(rm.id,"2026-06-01","2026-06-01",gc++);
  console.log("    Status: "+r.status);
  if(r.status===201){
    ok("Same-day accepted",true,201,201);
    r=await bk(rm.id,"2026-06-01","2026-06-01",gc++);
    console.log("    Duplicate: "+r.status);
    ok("Same-day dup also OK (zero-extent)",r.status===201,r.status,201);
  }else ok("Same-day handled",r.status>=200&&r.status<500,r.status,"2xx/4xx");
  sub("Edge 2: Single night (Jun 5-6)");
  r=await bk(rm.id,"2026-06-05","2026-06-06",gc++);
  ok("Single night OK (201)",r.status===201,r.status,201);
  r=await bk(rm.id,"2026-06-05","2026-06-06",gc++);
  ok("Duplicate blocked (409)",r.status===409,r.status,409);
  r=await bk(rm.id,"2026-06-06","2026-06-07",gc++);
  ok("Adjacent OK (201)",r.status===201,r.status,201);
  sub("Edge 3: 30-night stay (Jun 10 - Jul 10)");
  r=await bk(rm.id,"2026-06-10","2026-07-10",gc++);
  ok("30-night OK (201)",r.status===201,r.status,201);
  r=await bk(rm.id,"2026-06-25","2026-06-26",gc++);
  ok("Mid-stay blocked (409)",r.status===409,r.status,409);
  r=await bk(rm.id,"2026-07-10","2026-07-12",gc++);
  ok("After 30-night OK (201)",r.status===201,r.status,201);
  sub("Edge 4: Back-to-back bookings");
  const rm2=rooms.find(r=>r.roomNumber==="A-A-0-015")||rooms[14];
  if(!rm2){console.log(Y+"  No room"+X);return;}
  console.log("  Room: "+rm2.roomNumber+" ("+rm2.id+")");
  const b2b=[["2026-07-01","2026-07-03"],["2026-07-03","2026-07-05"],["2026-07-05","2026-07-07"],["2026-07-07","2026-07-09"],["2026-07-09","2026-07-11"]];
  let allOk=true;
  for(const[ci,co]of b2b){
    r=await bk(rm2.id,ci,co,gc++);
    if(r.status!==201){allOk=false;console.log("    "+R+"FAIL"+X+" "+ci+"-"+co+": "+r.status);}
    else console.log("    "+G+"OK"+X+" "+ci+"-"+co+": "+r.body?.bookingNumber);
  }
  ok("All 5 back-to-back OK",allOk,allOk,true);
  r=await bk(rm2.id,"2026-07-02","2026-07-04",gc++);
  ok("Cross-boundary blocked (409)",r.status===409,r.status,409);
  sub("Edge 5: Rapid-fire concurrent (10 requests)");
  const rm3=rooms.find(r=>r.roomNumber==="A-A-0-012")||rooms[11];
  if(!rm3){console.log(Y+"  No room"+X);return;}
  console.log("  Room: "+rm3.roomNumber+" ("+rm3.id+")");
  const proms=[];
  for(let i=0;i<10;i++){
    const pay=mkPay(rm3.id,"2026-08-01","2026-08-03",gc++);
    proms.push(post("/api/bookings/public",pay).then(r=>{if(r.body?.data?.id)bIds.push(r.body.data.id);return r;}));
  }
  const rr=await Promise.all(proms);
  const rok=rr.filter(x=>x.status===201).length;
  const rno=rr.filter(x=>x.status===409).length;
  console.log("    "+rok+" accepted, "+rno+" rejected, "+(10-rok-rno)+" other");
  if(rok===1){ok("Rapid: exactly 1 accepted",true,1,1);ok("Rapid: 9 rejected",rno===9,rno,9);}
  else if(rok>1){console.log("    "+Y+"WARN: "+rok+" accepted (race condition)"+X);ok("Rapid: "+rok+" accepted (want 1)",false,rok,1);}
  else ok("Rapid: at least 1",false,rok,">=1");
}
async function phase6(){
  hdr("PHASE 6: Cleanup");
  if(!token){console.log(Y+"  Logging in for cleanup..."+X);await login();}
  if(!token){console.log(R+"  No auth for cleanup"+X);bIds.forEach(id=>console.log("    "+id));return;}
  console.log("  Cancelling "+bIds.length+" bookings...");
  let c=0,g=0,e=0;
  for(const id of bIds){
    try{
      const r=await post("/api/bookings/"+id+"/cancel",{reason:"Stress test cleanup"});
      if(r.status===200)c++;else if(r.status===404)g++;
      else{e++;if(e<=5)console.log("    "+Y+id+": "+r.status+X);}
      await dly(20);
    }catch(err){e++;if(e<=5)console.log("    "+R+err.message+X);}
  }
  console.log("\n  "+G+"Cancelled: "+c+X);
  if(g>0)console.log("  "+D+"Gone: "+g+X);
  if(e>0)console.log("  "+Y+"Issues: "+e+X);
  console.log("\n  "+D+"Bookings set to Cancelled (not deleted). Do NOT block overlaps."+X);
  console.log("  "+D+"Guests created: "+gEmails.size+" (stress*@test.com)"+X);
}
async function main(){
  console.log(B+C);
  console.log("  +============================================================+");
  console.log("  |   HostelOps Double-Booking Prevention Stress Test           |");
  console.log("  |   Target: http://localhost:5000                             |");
  console.log("  +============================================================+");
  console.log(X);
  const t0=Date.now();
  try{const h=await fetch(BASE_URL+"/health");if(h.status!==200)throw new Error(""+h.status);}
  catch(e){console.log(R+"  Server unreachable: "+e.message+X);process.exit(1);}
  console.log(G+"  Server OK"+X);
  await login();
  console.log(D+"  Fetching rooms..."+X);
  const rr=await get("/api/rooms?hostelId="+HOSTEL_ID);
  if(rr.status!==200){console.log(R+"  Failed to fetch rooms"+X);process.exit(1);}
  const allRooms=rr.body?.data||rr.body||[];
  console.log(G+"  Found "+allRooms.length+" rooms"+X);
  const target=allRooms.find(r=>r.roomNumber===TARGET_ROOM);
  if(!target){console.log(R+"  Target room not found"+X);process.exit(1);}
  console.log("  Target: "+target.roomNumber+" ("+target.id+")");
  if(token){
    const br=await get("/api/bookings");
    if(br.status===200){const b=br.body||[];console.log("  Existing bookings: "+(Array.isArray(b)?b.length:"?"));}
  }
  try{
    await phase1(target.id);
    await phase2(allRooms);
    await phase3(allRooms);
    await phase4();
    await phase5(allRooms);
    await phase6();
  }catch(err){
    console.log("\n"+R+"  FATAL: "+err.message+X);
    console.log(err.stack);
    try{await phase6();}catch(e){}
  }
  const sec=((Date.now()-t0)/1000).toFixed(1);
  console.log("");
  console.log(B+C+"=".repeat(70)+X);
  console.log(B+C+"  FINAL RESULTS"+X);
  console.log(B+C+"=".repeat(70)+X);
  console.log("  Tests:    "+tt);
  console.log("  "+G+"Passed:  "+pass+X);
  console.log("  "+(fail>0?R:G)+"Failed:  "+fail+X);
  console.log("  Time:     "+sec+"s");
  console.log("  Bookings: "+bIds.length);
  if(fails.length>0){
    console.log("\n  "+R+B+"Failures:"+X);
    fails.forEach((f,i)=>{console.log("    "+(i+1)+". "+f.name);console.log("       Want: "+f.expected+", Got: "+f.actual);});
  }
  const pct=tt>0?((pass/tt)*100).toFixed(1):0;
  console.log("\n  Pass rate: "+pct+"%");
  if(fail===0)console.log("\n  "+G+B+"ALL TESTS PASSED!"+X);
  else console.log("\n  "+R+B+fail+" TEST(S) FAILED"+X);
  console.log("");
}
main().catch(e=>{console.error(R+"Error: "+e.message+X);console.error(e.stack);process.exit(1);});
