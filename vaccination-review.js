/* Prevent Well — educational adult vaccine-record review.
 * Schedule references: Ontario routine immunization schedule and Canadian
 * Immunization Guide (CIG), reviewed 2026-12-23. CVX groups: CDC IIS.
 * This is not a clinical forecasting engine; absence of a record is not absence
 * of immunization. No medical or public-funding eligibility is determined.
 */
(function(root,factory){
  const api=factory();
  if(typeof module==="object"&&module.exports) module.exports=api;
  if(root) root.PreventWellVaccines=api;
})(typeof window!=="undefined"?window:null,function(){
  "use strict";
  const reviewed="2026-12-23";
  const sources={
    ontario:"https://www.ontario.ca/page/ontarios-routine-immunization-schedule",
    adults:"https://www.ontario.ca/page/vaccines-adults",
    canada:"https://www.canada.ca/en/public-health/services/publications/healthy-living/canadian-immunization-guide-part-1-key-immunization-information/page-13-recommended-immunization-schedules.html",
    pneumo:"https://www.canada.ca/en/public-health/services/publications/healthy-living/canadian-immunization-guide-part-4-active-vaccines/page-16-pneumococcal-vaccine.html",
    shingles:"https://www.ontario.ca/page/shingles-vaccine",
    respiratory:"https://www.ontario.ca/page/covid-19-vaccines",
    cvx:"https://www2a.cdc.gov/vaccines/iis/iisstandards/vaccines.asp?rpt=vg"
  };
  // Selected validated CVX groups, not an exhaustive terminology service.
  // Only adult Td/Tdap codes count toward the routine booster interval.
  const cvx={
    td:["09","113","115","138","139"],tdap:["115"],
    flu:["15","16","88","111","135","140","141","144","150","151","153","155","158","161","168","171","185","186","194","205","231","320","331","333","337","338"],
    covid:["207","208","210","211","212","213","217","218","219","221","227","228","229","230","300","301","302","308","309","310","311","312","313","334","500","501","502","503","504","505","506","507","508","509","510","511","512","513","514","515","516","517","518","519","520","521"],
    rzv:["187"],zoster:["121","187","188"],
    pneumo:["33","100","109","133","152","177","215","216","327"],pneumoNew:["216","327"],
    rsv:["303","305","314","326"],
    hpv:["62","118","137","165"],mmr:["03","94"]
  };
  function dateOnly(x){
    if(typeof x!=="string"||!/^\d{4}-\d{2}-\d{2}(?:$|T)/.test(x))return null;
    const s=x.slice(0,10),date=new Date(s+"T00:00:00Z");
    return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===s?date:null;
  }
  function iso(d){return d?d.toISOString().slice(0,10):null;}
  function addMonths(d,n){
    const y=d.getUTCFullYear(),m=d.getUTCMonth()+n,day=d.getUTCDate();
    const first=new Date(Date.UTC(y,m,1)),last=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate();
    return new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth(),Math.min(day,last)));
  }
  function ageAt(b,d){
    if(!b||!d||b>d)return null;
    let years=d.getUTCFullYear()-b.getUTCFullYear();
    if(addMonths(b,years*12)>d)years--;
    return years;
  }
  function codesOf(record){
    return (record?.vaccineCode?.coding||[]).filter(c=>c.system==="http://hl7.org/fhir/sid/cvx"||c.system==="urn:oid:2.16.840.1.113883.12.292").map(c=>String(c.code||"").padStart(2,"0"));
  }
  function inGroup(r,group){return codesOf(r).some(c=>cvx[group].includes(c));}
  function review(patient,records,options={}){
    const today=dateOnly(options.today||new Date().toISOString().slice(0,10));
    const birth=dateOnly(patient?.birthDate),age=ageAt(birth,today);
    if(options.failed)return {rows:[],age,blocked:"Immunization records could not be retrieved. No gaps can be assessed.",unmapped:0};
    if(age===null)return {rows:[],age,blocked:"A complete, valid date of birth is needed for age-based review.",unmapped:0};
    if(age<18)return {rows:[],age,blocked:"This prototype reviews adult schedules (age 18 and older). Pediatric and catch-up schedules require a separate validated rule set.",unmapped:0};
    // Only completed events are evidence. Undated/future/duplicate records cannot
    // satisfy date-based criteria. Deduplicate by CVX + recorded administration day.
    const completed=(Array.isArray(records)?records:[]).filter(r=>r?.status==="completed");
    const unmapped=completed.filter(r=>!codesOf(r).some(c=>Object.values(cvx).some(g=>g.includes(c)))).length;
    function matching(group){
      return completed.filter(r=>inGroup(r,group));
    }
    function dated(group){
      const days=new Map();
      matching(group).forEach(r=>{
        const d=dateOnly(r.occurrenceDateTime||r.occurrenceString);
        if(d&&d<=today&&d>=birth&&!days.has(iso(d)))days.set(iso(d),{date:d,record:r});
      });
      return [...days.values()].sort((a,b)=>b.date-a.date);
    }
    function last(group){return dated(group)[0]?.date||null;}
    function row(id,label,criterion,kind,status,evidence,next,source,note=""){return {id,label,criterion,kind,status,evidence,next,source,note};}
    function noMatch(id,label,criterion,group,source,note=""){
      return row(id,label,criterion,matching(group).length?"review":"missing",matching(group).length?"Date needs review":"No record found",matching(group).length?"Matching vaccine record without a usable administration date.":"No matching completed CVX-coded event in available records.",null,source,note);
    }
    const results=[];
    // Routine booster schedule applies to previously immunized adults. A documented
    // date can identify elapsed interval but never proves completion of the primary series.
    const td=last("td");
    const tdNote="The 10-year interval assumes the primary series was completed. Wound care, incomplete series and other clinical exceptions are not assessed.";
    if(!td)results.push(noMatch("td","Tetanus & diphtheria","Adult booster every 10 years","td",sources.adults,tdNote));
    else{
      const next=addMonths(td,120),near=addMonths(today,6);
      const kind=today>=next?"review":next<=near?"soon":"documented";
      results.push(row("td","Tetanus & diphtheria","Adult booster every 10 years",kind,today>=next?"Booster interval reached":next<=near?"Upcoming review":"Within interval","Last documented Td/Tdap: "+iso(td),iso(next),sources.adults,tdNote));
    }
    const adultTdap=dated("tdap").find(x=>ageAt(birth,x.date)>=18);
    const tdapNote="One adult Tdap dose is a routine recommendation; pregnancy-specific doses and clinical exceptions are not assessed.";
    if(adultTdap) results.push(row("tdap","Pertussis (Tdap)","One dose in adulthood","documented","Adult dose documented","Recorded: "+iso(adultTdap.date),null,sources.adults,tdapNote));
    else if(matching("tdap").length)results.push(row("tdap","Pertussis (Tdap)","One dose in adulthood","review","Adult dose not confirmed","Tdap record exists, but no dated adult dose was identified.",null,sources.adults,tdapNote));
    else results.push(noMatch("tdap","Pertussis (Tdap)","One dose in adulthood","tdap",sources.adults,tdapNote));
    // Fall-to-summer window is a simple comparison convention, not clinical eligibility.
    const seasonYear=today.getUTCMonth()>=8?today.getUTCFullYear():today.getUTCFullYear()-1;
    const seasonStart=new Date(Date.UTC(seasonYear,8,1));
    const seasonText=seasonYear+"–"+String(seasonYear+1).slice(2);
    for(const [id,label,group] of [["flu","Influenza (flu)","flu"],["covid","COVID-19","covid"]]){
      const recent=last(group),within=recent&&recent>=seasonStart;
      const note="The Sep 1–Aug 31 review window is a record-screening convention, not a clinical campaign start date or dose-spacing rule. Individual recommendations can differ.";
      if(seasonYear!==2026)results.push(row(id,label,"Annual fall review","review","Guidance update needed",recent?"Last documented: "+iso(recent):"No dated record found.",null,sources.respiratory,"This seasonal rule was verified for 2026–27 only."));
      else if(within)results.push(row(id,label,"Annual fall review ("+seasonText+")","documented","Seasonal dose documented","Recorded: "+iso(recent),null,sources.respiratory,note));
      else if(recent)results.push(row(id,label,"Annual fall review ("+seasonText+")","review","No current-season record","Last documented: "+iso(recent),null,sources.respiratory,note));
      else results.push(noMatch(id,label,"Annual fall review ("+seasonText+")",group,sources.respiratory,note));
    }
    // Catch-up review only; prior immunity, course validity and special risks unknown.
    if(age<=26){
      const hpv=dated("hpv"),note="National recommendations vary by age at vaccination and immune status. This app does not validate HPV dose intervals or funding.";
      if(hpv.length) results.push(row("hpv","HPV","National routine age review: 18–26","review","Series review",hpv.length+" distinct documented vaccination date(s); latest: "+iso(hpv[0].date),null,sources.canada,note));
      else results.push(noMatch("hpv","HPV","National routine age review: 18–26","hpv",sources.canada,note));
    }
    if(age>=50){
      const doses=dated("rzv").sort((a,b)=>a.date-b.date);
      const note="Canadian guidance recommends recombinant zoster vaccine from age 50; Ontario's publicly funded series is generally for eligible adults aged 65–70. Other products, prior funding, immune status and dose exceptions need clinician review.";
      const criterion="Age 50+ · two-dose recombinant series";
      if(!doses.length){
        if(matching("zoster").length)results.push(row("zoster","Shingles",criterion,"review","Product or date review","Zoster record exists; no dated recombinant dose identified.",null,sources.canada,note));
        else results.push(noMatch("zoster","Shingles",criterion,"rzv",sources.canada,note));
      }else if(doses.length===1){
        const first=doses[0].date,next=addMonths(first,2),end=addMonths(first,6);
        results.push(row("zoster","Shingles",criterion,today>=next?"review":"soon",today>=end?"Second dose not documented":today>=next?"Series review":"Upcoming review","One recombinant dose: "+iso(first),iso(next),sources.canada,note+" Usual interval is 2–6 months; the displayed date is the standard earliest review point, not a prescription."));
      }else{
        const valid=doses.some((d,i)=>i>0&&d.date>=addMonths(doses[0].date,2));
        results.push(row("zoster","Shingles",criterion,valid?"documented":"review",valid?"Two dated doses found":"Dose spacing review",doses.length+" distinct recombinant dates; first: "+iso(doses[0].date)+", latest: "+iso(doses[doses.length-1].date),null,sources.canada,note+" This checks a standard two-month interval only, not complete clinical validity."));
      }
    }
    if(age>=65){
      const recent=last("pneumo"),newer=dated("pneumoNew").find(x=>ageAt(birth,x.date)>=65);
      const criterion="Age 65+ · pneumococcal review";
      const note="National guidance includes Pneu-C-20 or Pneu-C-21. Prior products, intervals, risk factors and Ontario funding criteria require clinical review.";
      if(newer)results.push(row("pneumo","Pneumococcal",criterion,"documented","PCV20/21 dose documented","Recorded at age 65 or older: "+iso(newer.date),null,sources.pneumo,note));
      else if(matching("pneumo").length)results.push(row("pneumo","Pneumococcal",criterion,"review","Product or timing review",recent?"Most recent pneumococcal record: "+iso(recent):"Pneumococcal record without a usable date.",null,sources.pneumo,note));
      else results.push(noMatch("pneumo","Pneumococcal",criterion,"pneumo",sources.pneumo,note));
    }
    if(age>=75){
      const rsv=last("rsv"),note="Ontario routine review begins at age 75. Some younger adults qualify based on risk; this app does not assess those factors, product validity, or additional dose needs.";
      if(rsv)results.push(row("rsv","RSV","Age 75+ · RSV vaccine review","documented","Vaccine documented","Recorded: "+iso(rsv),null,sources.adults,note));
      else results.push(noMatch("rsv","RSV","Age 75+ · RSV vaccine review","rsv",sources.adults,note));
    }
    const order={review:0,missing:1,soon:2,documented:3};
    results.sort((a,b)=>order[a.kind]-order[b.kind]);
    return {age,rows:results,unmapped,blocked:null};
  }
  return {review,reviewed,sources,dateOnly,ageAt};
});
