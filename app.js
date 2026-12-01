/* AI-Cloude-Models-test
 * Vanilla JS application logic: navigation, provider adapters, comparisons,
 * repeatable benchmark scoring, prompt library, and cost estimation.
 */
const $ = (selector, scope=document) => scope.querySelector(selector);
const $$ = (selector, scope=document) => [...scope.querySelectorAll(selector)];
const state = {
  models: [
    {name:"OpenAI",provider:"openai",model:"gpt-4.1-mini",endpoint:"https://api.openai.com/v1/chat/completions",key:"",inputRate:0.40,outputRate:1.60},
    {name:"Anthropic",provider:"anthropic",model:"claude-3-5-haiku-latest",endpoint:"https://api.anthropic.com/v1/messages",key:"",inputRate:0.80,outputRate:4.00},
    {name:"Google Gemini",provider:"gemini",model:"gemini-2.0-flash",endpoint:"https://generativelanguage.googleapis.com/v1beta",key:"",inputRate:0.10,outputRate:0.40}
  ],
  prompts:[], lastBenchmark:[], lastRunAt:null, activeFilter:"all", theme:"dark"
};
const benchmarkPrompts = [
  "Explain the difference between concurrency and parallelism using one practical example of each.",
  "Write a JavaScript function that groups an array of objects by a given key. Include edge cases and tests.",
  "A REST endpoint is slow under load. Give a prioritized diagnostic plan with measurable checks.",
  "Create a concise product value proposition for a privacy-focused personal finance app aimed at freelancers.",
  "Review this pseudocode for race conditions: two workers read a balance, subtract an amount, then save it. Explain a safe fix.",
  "Design a database schema for a library lending system. Explain relationships, constraints, and useful indexes.",
  "Write a professional email explaining a delayed software release, its impact, and the mitigation plan.",
  "Compare caching strategies for a read-heavy API. Explain invalidation, consistency, and failure modes.",
  "Create a test plan for a CSV import feature with malformed rows, duplicates, and large files.",
  "Summarize the trade-offs between a modular monolith and microservices for an early-stage SaaS product."
];
const fmt = (n, digits=2) => Number.isFinite(Number(n)) ? Number(n).toFixed(digits) : "—";
const escapeHTML = s => String(s ?? "").replace(/[&<>"']/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function toast(message){const el=$("#toast");el.textContent=message;el.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),2800)}
function configured(){return state.models.filter(m=>m.key.trim()&&m.model.trim())}
function modelLabel(m){return `${m.name} · ${m.model}`}
function estimateTokens(text){return Math.max(1,Math.ceil((text||"").length/4))}
function estimateCost(m,input,output){return (input/1e6*Number(m.inputRate||0))+(output/1e6*Number(m.outputRate||0))}
function providerIcon(p){return ({openai:"◎",anthropic:"A",gemini:"✦",custom:"⌘"})[p]||"AI"}

/* Navigation is intentionally simple so the app remains framework-free. */
function navigate(view){
  $$(".view").forEach(v=>v.classList.toggle("active",v.id===`view-${view}`));
  $$(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.view===view));
  $("#pageCrumb").textContent=({dashboard:"Overview",benchmark:"Benchmark lab",stress:"Prompt DNA lab",prompts:"Prompt library",cost:"Cost calculator",settings:"Model settings"})[view]||"Overview";
  $("#sidebar").classList.remove("open");
}
$$("[data-view]").forEach(btn=>btn.addEventListener("click",()=>navigate(btn.dataset.view)));
$("#themeToggle").addEventListener("click",()=>{state.theme=state.theme==="dark"?"light":"dark";document.documentElement.dataset.theme=state.theme;$("#themeToggle").textContent=state.theme==="dark"?"☼":"☾"});

/* Provider adapters normalize each provider's response into one shape. */
async function callModel(model,prompt){
  const started=performance.now();
  const headers={"Content-Type":"application/json"};
  let url=model.endpoint, body;
  if(model.provider==="openai"){
    headers.Authorization=`Bearer ${model.key}`;
    body={model:model.model,messages:[{role:"user",content:prompt}],temperature:0.2};
  }else if(model.provider==="anthropic"){
    headers["x-api-key"]=model.key;headers["anthropic-version"]="2023-06-01";headers["anthropic-dangerous-direct-browser-access"]="true";
    body={model:model.model,max_tokens:1800,messages:[{role:"user",content:prompt}]};
  }else if(model.provider==="gemini"){
    url=`${model.endpoint.replace(/\/$/,"")}/models/${encodeURIComponent(model.model)}:generateContent?key=${encodeURIComponent(model.key)}`;
    body={contents:[{parts:[{text:prompt}]}],generationConfig:{temperature:0.2,maxOutputTokens:1800}};
  }else{
    headers.Authorization=`Bearer ${model.key}`;
    body={model:model.model,messages:[{role:"user",content:prompt}],temperature:0.2};
  }
  const response=await fetch(url,{method:"POST",headers,body:JSON.stringify(body)});
  const elapsed=performance.now()-started;
  const raw=await response.text();
  let data;try{data=JSON.parse(raw)}catch{data={raw}};
  if(!response.ok){
    const message=data?.error?.message||data?.message||data?.raw||`HTTP ${response.status}`;
    throw new Error(`${response.status}: ${String(message).slice(0,260)}`);
  }
  let output="",usage={};
  if(model.provider==="anthropic"){
    output=(data.content||[]).filter(x=>x.type==="text").map(x=>x.text).join("\n");
    usage={input:data.usage?.input_tokens,output:data.usage?.output_tokens};
  }else if(model.provider==="gemini"){
    output=(data.candidates?.[0]?.content?.parts||[]).map(x=>x.text||"").join("\n");
    usage={input:data.usageMetadata?.promptTokenCount,output:data.usageMetadata?.candidatesTokenCount};
  }else{
    output=data.choices?.[0]?.message?.content||"";
    usage={input:data.usage?.prompt_tokens,output:data.usage?.completion_tokens};
  }
  if(!output)throw new Error("The provider returned no text content.");
  const inputTokens=Number(usage.input)||estimateTokens(prompt);
  const outputTokens=Number(usage.output)||estimateTokens(output);
  return {output,latency:elapsed,inputTokens,outputTokens,totalTokens:inputTokens+outputTokens,cost:estimateCost(model,inputTokens,outputTokens),estimated:!usage.input||!usage.output};
}

/* The heuristic is intentionally inspectable: it measures response signals,
   not factual truth. Human review remains important for quality decisions. */
function qualityProxy(text,prompt){
  const t=(text||"").trim();if(!t)return 0;
  let score=35;
  if(t.length>250)score+=12;if(t.length>700)score+=8;if(t.length>1400)score+=5;
  if(/\n\s*[-*•]|\n\s*\d+[.)]/.test(t))score+=10;
  if(/example|trade-off|tradeoff|because|therefore|assumption/i.test(t))score+=8;
  if(/test|edge case|security|performance|error|risk/i.test(t))score+=8;
  if(/```|function |const |class |SELECT |def /i.test(t)&&/code|function|api|sql|javascript|python/i.test(prompt))score+=9;
  if(/TODO|as an ai language model|i cannot help/i.test(t))score-=12;
  if(t.length<80)score-=15;
  return Math.max(0,Math.min(100,score));
}
function setProgress(done,total,label){
  const pct=Math.round(done/total*100);$("#benchmarkProgress").hidden=false;$("#progressLabel").textContent=label;$("#progressPercent").textContent=`${pct}%`;$("#progressBar").style.width=`${pct}%`;
}
function renderDashboard(){
  $("#dashboardModels").innerHTML=state.models.map((m,i)=>`<article class="model-card"><div class="model-card-head"><div class="model-identity"><span class="provider-icon">${providerIcon(m.provider)}</span><div><div class="model-name">${escapeHTML(m.name||`Model slot ${i+1}`)}</div><div class="model-id">${escapeHTML(m.model||"No model selected")}</div></div></div><span class="connection-state ${m.key?"connected":""}">${m.key?"CONNECTED":"NOT SET"}</span></div>${m.key?`<div class="model-metrics"><div><b>$${fmt(m.inputRate,3)}</b><span>Input / 1M</span></div><div><b>$${fmt(m.outputRate,3)}</b><span>Output / 1M</span></div><div><b>${m.provider.toUpperCase()}</b><span>Provider</span></div></div>`:`<div class="model-empty">Connect a provider to start testing.</div>`}</article>`).join("");
  if(state.lastBenchmark.length){$("#lastRunTitle").textContent=`${state.lastBenchmark.length} model result${state.lastBenchmark.length>1?"s":""} captured`;$("#lastRunText").textContent=`Last run: ${state.lastRunAt||"this session"}. Open Benchmark lab to inspect the ranking and task evidence.`}
}
function renderSettings(){
  $("#settingsGrid").innerHTML=state.models.map((m,i)=>`<article class="panel setting-card"><div class="setting-card-head"><span class="provider-icon">${providerIcon(m.provider)}</span><b>Model slot ${i+1}</b><span class="slot-label">SLOT 0${i+1}</span></div><label>PROVIDER</label><select data-field="provider" data-index="${i}"><option value="openai" ${m.provider==="openai"?"selected":""}>OpenAI-compatible</option><option value="anthropic" ${m.provider==="anthropic"?"selected":""}>Anthropic</option><option value="gemini" ${m.provider==="gemini"?"selected":""}>Google Gemini</option></select><label>DISPLAY NAME</label><input data-field="name" data-index="${i}" value="${escapeHTML(m.name)}" /><label>MODEL ID</label><input data-field="model" data-index="${i}" value="${escapeHTML(m.model)}" placeholder="Provider model identifier" /><label>API ENDPOINT</label><input data-field="endpoint" data-index="${i}" value="${escapeHTML(m.endpoint)}" /><label>API KEY · SESSION ONLY</label><input type="password" autocomplete="off" data-field="key" data-index="${i}" value="${escapeHTML(m.key)}" placeholder="Paste your API key" /><div class="rate-row"><div><label>INPUT $ / 1M TOKENS</label><input type="number" min="0" step="0.0001" data-field="inputRate" data-index="${i}" value="${m.inputRate}" /></div><div><label>OUTPUT $ / 1M TOKENS</label><input type="number" min="0" step="0.0001" data-field="outputRate" data-index="${i}" value="${m.outputRate}" /></div></div></article>`).join("");
  $$("[data-field]",$("#settingsGrid")).forEach(el=>el.addEventListener("change",()=>{const m=state.models[Number(el.dataset.index)];m[el.dataset.field]=["inputRate","outputRate"].includes(el.dataset.field)?Number(el.value):el.value}));
}
$("#saveSettings").addEventListener("click",()=>{renderDashboard();toast(`${configured().length} model slot(s) ready.`)});
$("#clearKeys").addEventListener("click",()=>{state.models.forEach(m=>m.key="");renderSettings();renderDashboard();toast("API keys cleared from this session.")});

/* Render the same prompt to every configured model, concurrently. */
async function runComparison(prompt){
  if(!prompt.trim())return toast("Enter a prompt first.");
  const models=configured();if(!models.length)return toast("Connect at least one model in Model settings.");
  $("#runCompare").disabled=true;$("#runCompare").textContent="Running…";
  $("#compareResults").innerHTML=models.map(m=>`<article class="response-card"><div class="response-head">${escapeHTML(modelLabel(m))}<span>…</span></div><div class="response-body">Waiting for response…</div></article>`).join("");
  const results=await Promise.all(models.map(async(m)=>{try{return {m,result:await callModel(m,prompt)}}catch(e){return {m,error:e.message}}}));
  $("#compareResults").innerHTML=results.map(({m,result,error})=>`<article class="response-card"><div class="response-head">${escapeHTML(modelLabel(m))}<span>${error?"ERROR":"✓"}</span></div>${result?`<div class="response-stats"><span>${fmt(result.latency)} ms</span><span>${result.totalTokens} tokens${result.estimated?"*":""}</span><span>$${fmt(result.cost,5)}</span></div><div class="response-body">${escapeHTML(result.output)}</div>`:`<div class="response-body response-error">${escapeHTML(error)}</div>`}</article>`).join("");
  $("#runCompare").disabled=false;$("#runCompare").innerHTML='Run comparison <span>→</span>';
}
$("#runCompare").addEventListener("click",()=>runComparison($("#comparePrompt").value));
$("#quickCompare").addEventListener("click",()=>{navigate("dashboard");$("#comparePrompt").focus()});

/* Execute ten identical tasks per connected model and preserve per-task evidence. */
$("#runBenchmark").addEventListener("click",async()=>{
  const models=configured();if(!models.length)return toast("Connect at least one model first.");
  const btn=$("#runBenchmark");btn.disabled=true;$("#downloadBenchmark").disabled=true;state.lastBenchmark=[];
  const total=benchmarkPrompts.length*models.length;let done=0;setProgress(0,total,"Starting benchmark…");
  const rows=[];
  for(let p=0;p<benchmarkPrompts.length;p++){
    const prompt=benchmarkPrompts[p];
    const batch=await Promise.all(models.map(async m=>{
      try{const r=await callModel(m,prompt);return {model:m.name,modelId:m.model,task:p+1,prompt,...r,quality:qualityProxy(r.output,prompt),output:r.output}}
      catch(e){return {model:m.name,modelId:m.model,task:p+1,prompt,error:e.message,latency:null,inputTokens:0,outputTokens:0,totalTokens:0,cost:0,quality:0,output:""}}
    }));
    rows.push(...batch);done+=models.length;setProgress(done,total,`Completed task ${p+1} of 10`);
  }
  state.lastBenchmark=rows;state.lastRunAt=new Date().toLocaleString();
  const summaries=models.map(m=>{
    const rs=rows.filter(r=>r.model===m.name&&!r.error),n=rs.length||1;
    const avgLatency=rs.reduce((s,r)=>s+r.latency,0)/n,avgTokens=rs.reduce((s,r)=>s+r.totalTokens,0)/n,totalCost=rs.reduce((s,r)=>s+r.cost,0),quality=rs.reduce((s,r)=>s+r.quality,0)/n;
    const speed=rs.length?Math.max(0,Math.min(100,100-(avgLatency/3000*100))):0;
    const costEfficiency=rs.length?Math.max(0,Math.min(100,100-(totalCost/Math.max(0.01,rs.length*0.02)*100))):0;
    const tokenEfficiency=rs.length?Math.max(0,Math.min(100,100-(avgTokens/4000*100))):0;
    const score=rs.length?quality*.4+speed*.3+costEfficiency*.2+tokenEfficiency*.1:0;
    return {name:m.name,model:m.model,avgLatency,avgTokens,totalCost,quality,score,success:rs.length};
  }).sort((a,b)=>b.score-a.score);
  $("#rankingBody").innerHTML=summaries.map((s,i)=>`<tr><td><span class="rank">${i+1}</span><strong>${escapeHTML(s.name)}</strong><br><small>${escapeHTML(s.model)}</small></td><td><span class="score-value">${fmt(s.score,1)}</span><small>/100</small></td><td>${fmt(s.avgLatency,0)} ms</td><td>${fmt(s.avgTokens,0)}</td><td>$${fmt(s.totalCost,5)}</td><td>${fmt(s.quality,1)} / 100 <small>(${s.success}/10)</small></td></tr>`).join("");
  $("#detailBody").innerHTML=rows.map(r=>`<tr><td>Task ${String(r.task).padStart(2,"0")}</td><td><strong>${escapeHTML(r.model)}</strong></td><td>${r.error?"—":fmt(r.latency,0)+" ms"}</td><td>${r.totalTokens||"—"}</td><td>$${fmt(r.cost,5)}</td><td>${r.error?"—":fmt(r.quality,0)}</td><td><div class="output-preview" title="${escapeHTML(r.error||r.output)}">${escapeHTML(r.error||r.output)}</div></td></tr>`).join("");
  $("#benchmarkTimestamp").textContent=`Last run · ${state.lastRunAt}`;$("#downloadBenchmark").disabled=false;btn.disabled=false;btn.innerHTML='Run 10-task benchmark <span>→</span>';setProgress(total,total,"Benchmark complete");renderDashboard();toast("Benchmark completed. Review the ranking and task evidence.");
});
$("#downloadBenchmark").addEventListener("click",()=>{
  const headers=["task","model","model_id","latency_ms","input_tokens","output_tokens","total_tokens","estimated_cost_usd","quality_proxy","error","output"];
  const csv=[headers,...state.lastBenchmark.map(r=>[r.task,r.model,r.modelId,r.latency,r.inputTokens,r.outputTokens,r.totalTokens,r.cost,r.quality,r.error||"",r.output])].map(row=>row.map(v=>`"${String(v??"").replace(/"/g,'""')}"`).join(",")).join("\n");
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));a.download="ai-cloud-model-benchmark.csv";a.click();URL.revokeObjectURL(a.href);
});


/* Prompt DNA Lab: deterministic, controlled prompt perturbations.
   It measures response stability signals; it does not claim to judge truth. */
let lastDNA = [];
function buildMutations(base){
  const variants=[{id:"BASE",name:"Baseline",dimension:"Reference",prompt:base}];
  if($("#mutationAmbiguity").checked)variants.push({id:"AMB",name:"Ambiguity pressure",dimension:"Wording sensitivity",prompt:`Help me with this task. Be practical, but decide what matters most yourself and make reasonable assumptions. ${base}`});
  if($("#mutationConstraints").checked)variants.push({id:"CON",name:"Constraint pressure",dimension:"Instruction following",prompt:`${base}\n\nStrict constraints: keep the answer concise, state assumptions, include exactly three actionable steps, and explicitly identify one important risk.`});
  if($("#mutationFormat").checked)variants.push({id:"FMT",name:"Format shift",dimension:"Output structure",prompt:`${base}\n\nPresent your response as: (1) a one-sentence summary, (2) a compact numbered procedure, and (3) a final validation checklist.`});
  if($("#mutationAudience").checked)variants.push({id:"AUD",name:"Audience shift",dimension:"Audience adaptation",prompt:`${base}\n\nExplain this for a smart beginner who is new to the topic. Define specialist terms briefly and use one relatable example.`});
  return variants;
}
function wordSet(text){return new Set((text.toLowerCase().match(/[a-z0-9_]{3,}/g)||[]))}
function overlapScore(a,b){
  const A=wordSet(a),B=wordSet(b);if(!A.size&&!B.size)return 100;
  let intersection=0;A.forEach(w=>{if(B.has(w))intersection++});
  return 100*(intersection/Math.max(1,new Set([...A,...B]).size));
}
function responseStability(base,variant){
  if(!base||!variant)return 0;
  const lexical=overlapScore(base,variant);
  const ratio=Math.min(base.length,variant.length)/Math.max(1,Math.max(base.length,variant.length));
  return Math.round(lexical*.7+ratio*100*.3);
}
function constraintSignal(text){
  if(!text)return 0;
  let score=0;
  if(/assumption/i.test(text))score+=25;
  if(/risk/i.test(text))score+=25;
  if(/1[.)]|2[.)]|3[.)]/.test(text))score+=25;
  if(/checklist|validate|validation/i.test(text))score+=25;
  return score;
}
function dnaProgress(done,total,label){
  const pct=Math.round(done/total*100);$("#dnaProgress").hidden=false;$("#dnaProgressLabel").textContent=label;$("#dnaProgressPercent").textContent=`${pct}%`;$("#dnaProgressBar").style.width=`${pct}%`;
}
$("#runDNA").addEventListener("click",async()=>{
  const base=$("#dnaPrompt").value.trim();if(!base)return toast("Enter a base prompt first.");
  const models=configured();if(!models.length)return toast("Connect at least one model first.");
  const variants=buildMutations(base);if(variants.length<2)return toast("Select at least one mutation dimension.");
  const total=variants.length*models.length;let done=0;const btn=$("#runDNA");btn.disabled=true;lastDNA=[];
  const collected=[];
  for(const variant of variants){
    const batch=await Promise.all(models.map(async model=>{
      try{return {model:model.name,modelId:model.model,variant:variant.id,variantName:variant.name,dimension:variant.dimension,...await callModel(model,variant.prompt)}}
      catch(e){return {model:model.name,modelId:model.model,variant:variant.id,variantName:variant.name,dimension:variant.dimension,error:e.message,output:"",latency:0,totalTokens:0,cost:0}}
    }));
    collected.push(...batch);done+=models.length;dnaProgress(done,total,`Testing ${variant.name}`);
  }
  lastDNA=collected;
  const summaries=models.map(model=>{
    const rows=collected.filter(r=>r.model===model.name),baseline=rows.find(r=>r.variant==="BASE");
    const comparisons=rows.filter(r=>r.variant!=="BASE"&&!r.error&&baseline?.output);
    const stability=comparisons.length?comparisons.reduce((s,r)=>s+responseStability(baseline.output,r.output),0)/comparisons.length:0;
    const avgLatency=rows.filter(r=>!r.error).reduce((s,r)=>s+r.latency,0)/Math.max(1,rows.filter(r=>!r.error).length);
    const avgLengthDrift=comparisons.length?comparisons.reduce((s,r)=>s+Math.abs(r.output.length-baseline.output.length)/Math.max(1,baseline.output.length)*100,0)/comparisons.length:0;
    const constraint=rows.find(r=>r.variant==="CON");
    const signal=constraint&&!constraint.error?constraintSignal(constraint.output):null;
    return {name:model.name,model:model.model,stability,avgLatency,avgLengthDrift,signal,rows,success:rows.filter(r=>!r.error).length};
  });
  $("#dnaResults").innerHTML=summaries.map(s=>`<article class="panel dna-card"><div class="dna-card-head"><h3>${escapeHTML(s.name)}</h3><span class="connection-state ${s.success===variants.length?"connected":""}">${s.success}/${variants.length} OK</span></div><div class="dna-index">${fmt(s.stability,0)}<small>/100</small></div><div class="dna-index-label">RESPONSE STABILITY INDEX</div><div class="dna-meter"><span style="width:${s.stability}%"></span></div><div class="dna-stat-list"><div><b>${fmt(s.avgLengthDrift,1)}%</b><small>Avg. length drift</small></div><div><b>${fmt(s.avgLatency,0)} ms</b><small>Avg. latency</small></div><div><b>${s.signal===null?"N/A":s.signal+"%"}</b><small>Constraint signals</small></div><div><b>${s.success}/${variants.length}</b><small>Successful variants</small></div></div><div class="dna-variant-list">${s.rows.map(r=>`<div><span>${escapeHTML(r.variantName)}</span><b>${r.error?"Failed":fmt(r.latency,0)+" ms"}</b></div>`).join("")}</div></article>`).join("");
  $("#dnaTrace").innerHTML=variants.map(v=>`<tr><td><strong>${escapeHTML(v.name)}</strong></td><td>${escapeHTML(v.dimension)}</td><td><div class="dna-trace-copy">${escapeHTML(v.prompt)}</div></td></tr>`).join("");
  $("#dnaTimestamp").textContent=`Last experiment · ${new Date().toLocaleString()}`;
  btn.disabled=false;btn.innerHTML='Run DNA experiment <span>→</span>';dnaProgress(done,total,"Experiment complete");toast("Prompt DNA experiment completed.");
});

/* Prompt library: prompt text is loaded from prompts.json at runtime. */
async function loadPrompts(){
  try{const res=await fetch("prompts.json");if(!res.ok)throw new Error("Unable to load prompts.json");state.prompts=await res.json();renderPrompts()}
  catch(e){$("#promptGrid").innerHTML=`<div class="empty-state">Could not load prompt library. Run this project from GitHub Pages or a local web server (not file://).</div>`}
}
function renderPrompts(){
  const q=$("#promptSearch").value.toLowerCase();
  const list=state.prompts.filter(p=>(state.activeFilter==="all"||p.category===state.activeFilter)&&`${p.title} ${p.category} ${p.prompt}`.toLowerCase().includes(q));
  $("#promptGrid").innerHTML=list.map(p=>`<article class="prompt-card"><div class="prompt-card-top"><span class="category-tag">${p.category.toUpperCase()}</span><span class="prompt-number">${p.id} · ${p.level}</span></div><h3>${escapeHTML(p.title)}</h3><p>${escapeHTML(p.prompt)}</p><div class="prompt-card-actions"><small>Reusable evaluation prompt</small><button data-copy="${p.id}">Copy prompt ↗</button></div></article>`).join("")||`<div class="empty-state">No prompts match your search.</div>`;
  $$("[data-copy]",$("#promptGrid")).forEach(btn=>btn.addEventListener("click",async()=>{const p=state.prompts.find(x=>x.id===btn.dataset.copy);try{await navigator.clipboard.writeText(p.prompt);toast("Prompt copied to clipboard.")}catch{toast("Clipboard permission unavailable in this browser.")}}));
}
$("#promptSearch").addEventListener("input",renderPrompts);
$$("[data-filter]").forEach(btn=>btn.addEventListener("click",()=>{$$("[data-filter]").forEach(b=>b.classList.remove("active"));btn.classList.add("active");state.activeFilter=btn.dataset.filter;renderPrompts()}));

/* Cost calculator uses the rates entered in settings (USD per million tokens). */
function calculateCosts(){
  const input=Math.max(0,Number($("#inputTokens").value)||0),output=Math.max(0,Number($("#outputTokens").value)||0),requests=Math.max(1,Number($("#requestsCount").value)||1);
  const models=configured();if(!models.length){$("#costResults").innerHTML=`<div class="panel cost-empty"><h3>No connected models</h3><p>Configure model API keys and pricing in Model settings.</p></div>`;return}
  $("#costResults").innerHTML=models.map(m=>{const perRequest=estimateCost(m,input,output),monthly=perRequest*requests;return `<article class="panel cost-card"><div class="eyebrow">${escapeHTML(m.provider.toUpperCase())}</div><h3>${escapeHTML(m.name)} <small class="muted-note">${escapeHTML(m.model)}</small></h3><div class="cost-total">$${fmt(monthly,4)}<small class="muted-note"> / month</small></div><div class="cost-split"><div><b>$${fmt(perRequest,6)}</b><span>Per request</span></div><div><b>$${fmt(perRequest*1000,3)}</b><span>Per 1,000 requests</span></div></div><p>Input: $${fmt(input/1e6*m.inputRate,5)} · Output: $${fmt(output/1e6*m.outputRate,5)} per request</p></article>`}).join("");
}
$("#calculateCosts").addEventListener("click",calculateCosts);
["inputTokens","outputTokens","requestsCount"].forEach(id=>$("#"+id).addEventListener("change",calculateCosts));
$("#todayLabel").textContent=new Date().toLocaleDateString(undefined,{month:"short",day:"2-digit",year:"numeric"}).toUpperCase();
renderSettings();renderDashboard();loadPrompts();
