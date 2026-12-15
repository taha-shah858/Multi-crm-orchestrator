// Disposable local fixtures; Gemini responses are intercepted. No live AI/CRM calls.
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),assert=require('node:assert/strict'),ts=require('typescript');
const root=path.resolve(__dirname,'..');
require('dotenv').config({path:path.join(root,'.env.local'),quiet:true});
process.env.GEMINI_API_KEY='fixture-key';
process.env.GEMINI_CONTENT_MODEL='fixture-model';
delete process.env.FALLBACK_LLM_URL;
delete process.env.FALLBACK_LLM_API_KEY;
delete process.env.FALLBACK_LLM_MODEL;
const resolve=Module._resolveFilename,load=Module._load;
let mode='valid',calls=[];
const sdk={GoogleGenAI:class{constructor(options){assert.equal(options.apiKey,'fixture-key');this.models={generateContent:async request=>{
  calls.push(request);
  if(mode==='failure')throw Error('Provider failure');
  if(mode==='invalid')return {text:'not JSON'};
  const headings=request.config.responseJsonSchema.properties.sections.items.properties.heading.enum;
  const text='We should clarify the current workflow and the business outcome before recommending a scope. Ask which step causes the most friction, who is involved in approving a change, and what evidence would show useful progress. Treat the delivery plan as a recommendation for review, with responsibilities and assumptions to confirm together.';
  const sections=headings.map(heading=>({heading,text:headings.length===1?'Hi Morgan, this is [Your name] from Fixture Brand. Would reviewing the integration requirements together help us agree on a useful next step?':text}));
  if(mode==='short')sections.forEach(s=>s.text='Too short');
  if(mode==='money')sections[0].text+=' The price is $5000.';
  return {text:JSON.stringify({sections}),candidates:[{finishReason:mode==='truncated'?'MAX_TOKENS':'STOP'}]};
}}}}};
Module._resolveFilename=function(n,p,m,o){return resolve.call(this,n.startsWith('@/')?path.join(root,'src',n.slice(2)):n,p,m,o)};
Module._load=function(n,p,m){return n==='server-only'?{}:n==='@google/genai'?sdk:load.call(this,n,p,m)};
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const {prisma}=require('../src/lib/db/prisma.ts');
const scripts=require('../src/lib/scripts/sales-script-service.ts'),documents=require('../src/lib/documents/document-service.ts');
const {generateGeminiContent}=require('../src/lib/ai/gemini-content.ts');
global.fetch=async()=>{throw Error('Live network forbidden')};
console.info=()=>{};
const marker='content-'+Date.now();let checks=0;
const pass=message=>{checks++;console.log('PASS '+message)};
async function main(){try{
  await prisma.organization.create({data:{id:marker,name:marker}});
  const user=await prisma.user.create({data:{organizationId:marker,name:'Fixture Agent',email:marker+'@example.test',role:'AGENT',status:'ACTIVE'}});
  const a=await prisma.clientAccount.create({data:{organizationId:marker,name:'Client A',brandName:'Fixture Brand'}});
  const b=await prisma.clientAccount.create({data:{organizationId:marker,name:'Client B',brandName:'Private Brand'}});
  await prisma.clientAssignment.create({data:{clientAccountId:a.id,userId:user.id}});
  // All agency contacts can be stored under one import client: company determines the AI client projection.
  const contact=await prisma.contact.create({data:{organizationId:marker,clientAccountId:b.id,firstName:'Morgan',lastName:'Reed',company:'Client A'}});
  const other=await prisma.contact.create({data:{organizationId:marker,clientAccountId:a.id,firstName:'Private',lastName:'Person',company:'Client B'}});
  const agency=await prisma.integrationConnection.create({data:{organizationId:marker,ownershipType:'COMPANY',ownershipKey:'company:'+marker,provider:'HUBSPOT',status:'CONNECTED'}});
  await prisma.externalRecord.createMany({data:[contact,other].map(row=>({clientAccountId:row.clientAccountId,contactId:row.id,connectionId:agency.id,externalId:row.id,objectType:'CONTACT'}))});
  const {listAiClientContacts}=require('../src/lib/ai/client-contacts.ts');
  assert.deepEqual((await listAiClientContacts({user,activeClientAccountId:a.id})).map(row=>row.id),[contact.id]);
  pass('AI contacts use company relationship instead of the import storage client');
  await prisma.interaction.create({data:{organizationId:marker,clientAccountId:a.id,contactId:contact.id,type:'NOTE',source:'MANUAL',body:'Need the pipeline integration; confirm the approval process.',occurredAt:new Date()}});
  await prisma.interaction.create({data:{organizationId:marker,clientAccountId:b.id,contactId:other.id,type:'NOTE',source:'MANUAL',body:'NEVER_SHARE_OTHER_CLIENT',occurredAt:new Date()}});
  const context={user,activeClientAccountId:a.id};
  for(const channel of ['CALL','EMAIL','SMS']){
    const script=await scripts.generateSalesScript(context,{contactId:contact.id,channel,purpose:'Review integration needs',brief:'Friendly and practical'},marker);
    assert.equal(script.source,'GENERATED');assert.equal(script.contextSnapshot.generation.provider,'GEMINI');
    assert.equal(calls.at(-1).model,'fixture-model');assert.ok(calls.at(-1).contents.includes('pipeline integration'));assert.ok(!calls.at(-1).contents.includes('NEVER_SHARE_OTHER_CLIENT'));
    if(channel==='CALL')assert.ok(script.content.includes('Objection handling'));
    pass(channel+' uses Gemini with selected conversation context and saved provenance');
  }
  const account=await scripts.generateSalesScript(context,{channel:'SMS',purpose:'Initial outreach'},marker);
  assert.equal(account.contextSnapshot.interactionCount,0);assert.ok(!calls.at(-1).contents.includes('pipeline integration'));
  pass('Account-level generation does not borrow unrelated prospect conversations');
  let before=calls.length;
  await assert.rejects(scripts.generateSalesScript(context,{contactId:other.id,channel:'CALL',purpose:'Denied'},marker));
  await assert.rejects(documents.generateDocument(context,{contactId:other.id,type:'PROPOSAL'},marker));
  await assert.rejects(scripts.generateSalesScript({...context,activeClientAccountId:b.id},{channel:'CALL',purpose:'Denied'},marker));
  await assert.rejects(documents.generateDocument(context,{type:'PROPOSAL',brief:'x'.repeat(4001)},marker));
  const {createLeadAnalysis}=require('../src/lib/ai/lead-analysis-service.ts');
  const wrongInteraction=await prisma.interaction.create({data:{organizationId:marker,clientAccountId:a.id,contactId:other.id,type:'NOTE',source:'MANUAL',body:'Wrong client relationship',occurredAt:new Date()}});
  await assert.rejects(createLeadAnalysis(context,{interactionId:wrongInteraction.id,transcript:'Do not analyze another client'},marker));
  const wrongAnalysis=await prisma.leadAnalysis.create({data:{organizationId:marker,clientAccountId:a.id,contactId:other.id,source:'MANUAL_TRANSCRIPT',provider:'RULES_ENGINE',transcript:'Old incorrect link',summary:'Old incorrect link',leadScore:30,temperature:'Cold',dealProbability:20}});
  await assert.rejects(scripts.generateSalesScript(context,{leadAnalysisId:wrongAnalysis.id,channel:'CALL',purpose:'Denied indirect context'},marker));
  await assert.rejects(documents.generateDocument(context,{leadAnalysisId:wrongAnalysis.id,type:'PROPOSAL'},marker));
  const wrongScript=await prisma.salesScript.create({data:{organizationId:marker,clientAccountId:a.id,contactId:other.id,channel:'EMAIL',source:'MANUAL',title:'Legacy wrong client',purpose:'Historical fixture',content:'Do not expose this as Client A context'}});
  const wrongDocument=await prisma.document.create({data:{organizationId:marker,clientAccountId:a.id,contactId:other.id,type:'PROPOSAL',source:'MANUAL',title:'Legacy wrong client',content:'Do not expose this as Client A context'}});
  const analysisService=require('../src/lib/ai/lead-analysis-service.ts');
  assert.ok(!(await analysisService.listLeadAnalyses(context)).some(row=>row.id===wrongAnalysis.id));
  assert.ok(!(await scripts.listSalesScripts(context)).some(row=>row.id===wrongScript.id));
  assert.ok(!(await documents.listDocuments(context)).some(row=>row.id===wrongDocument.id));
  await assert.rejects(analysisService.updateLeadAnalysis(context,wrongAnalysis.id,{summary:'Denied edit'},marker));
  await assert.rejects(scripts.updateSalesScript(context,wrongScript.id,{content:'Denied edit'},marker));
  await assert.rejects(documents.updateDocument(context,wrongDocument.id,{content:'Denied edit'},marker));
  assert.equal(calls.length,before);pass('Client permissions, contact scope and oversized brief rejected before provider access');
  const proposal=await documents.generateDocument(context,{type:'PROPOSAL',contactId:contact.id,brief:'Propose discovery before implementation'},marker);
  assert.equal(proposal.contextSnapshot.generation.provider,'GEMINI');assert.ok(proposal.content.includes('Commercial terms'));assert.ok(proposal.content.includes('Price: [To confirm]'));assert.equal(proposal.status,'DRAFT');
  const selectedCall=await prisma.interaction.create({data:{organizationId:marker,clientAccountId:a.id,contactId:contact.id,type:'CALL',source:'MANUAL',body:'SPECIFIC_CALL_OUTCOME: declined a demo and requested written details only.'}});
  for(const type of ['FOLLOW_UP_EMAIL','FOLLOW_UP_MESSAGE'])assert.equal((await documents.generateDocument(context,{type,contactId:contact.id,interactionId:selectedCall.id},marker)).contextSnapshot.generation.provider,'GEMINI');
  assert.ok(calls.at(-1).contents.includes('SPECIFIC_CALL_OUTCOME'));
  assert.ok(!calls.at(-1).contents.includes('pipeline integration'));
  const otherCall=await prisma.interaction.create({data:{organizationId:marker,clientAccountId:b.id,contactId:other.id,type:'CALL',source:'MANUAL',body:'PRIVATE_CALL_OUTCOME'}});
  const differentCall=await prisma.interaction.create({data:{organizationId:marker,clientAccountId:a.id,contactId:contact.id,type:'CALL',source:'MANUAL',body:'Different discussion'}});
  const linkedAnalysis=await prisma.leadAnalysis.create({data:{organizationId:marker,clientAccountId:a.id,contactId:contact.id,interactionId:differentCall.id,source:'MANUAL_TRANSCRIPT',provider:'RULES_ENGINE',transcript:'Different discussion',summary:'Different discussion',leadScore:30,temperature:'Cold',dealProbability:20}});
  let selectedCalls=calls.length;
  await assert.rejects(documents.generateDocument(context,{type:'FOLLOW_UP_EMAIL',interactionId:wrongInteraction.id},marker));
  await assert.rejects(documents.generateDocument(context,{type:'FOLLOW_UP_EMAIL',contactId:other.id,interactionId:selectedCall.id},marker));
  await assert.rejects(documents.generateDocument(context,{type:'FOLLOW_UP_EMAIL'},marker));
  await assert.rejects(documents.generateDocument(context,{type:'FOLLOW_UP_EMAIL',interactionId:otherCall.id},marker));
  await assert.rejects(documents.generateDocument(context,{type:'FOLLOW_UP_EMAIL',interactionId:selectedCall.id,leadAnalysisId:linkedAnalysis.id},marker));
  assert.equal(calls.length,selectedCalls);
  pass('Proposal and follow-ups use Gemini; commercial terms are application-controlled drafts');
  const edited=await scripts.updateSalesScript(context,account.id,{content:'Human revision stays intact'},marker);
  await documents.updateDocument(context,proposal.id,{content:'Human proposal revision'},marker);
  mode='failure';
  const fallback=await scripts.generateSalesScript(context,{channel:'CALL',purpose:'Fallback'},marker);
  assert.equal(fallback.source,'TEMPLATE');assert.equal(fallback.contextSnapshot.generation.provider,'TEMPLATE');
  const savedCount=await prisma.document.count({where:{organizationId:marker}});
  await assert.rejects(documents.generateDocument(context,{type:'PROPOSAL'},marker));
  assert.equal(await prisma.document.count({where:{organizationId:marker}}),savedCount);
  const fallbackDocument=await documents.generateDocument(context,{type:'PROPOSAL',engine:'TEMPLATE'},marker);
  assert.equal(fallbackDocument.contextSnapshot.generation.provider,'TEMPLATE');
  assert.ok(!fallbackDocument.content.includes('Indicative investment: $'));
  assert.equal((await prisma.salesScript.findUniqueOrThrow({where:{id:edited.id}})).content,'Human revision stays intact');
  assert.equal((await prisma.document.findUniqueOrThrow({where:{id:proposal.id}})).content,'Human proposal revision');
  pass('Documents fail explicitly, templates require selection, and human edits are preserved');
  for(mode of ['invalid','short','truncated','money']){
    assert.equal((await generateGeminiContent('PROPOSAL',{})).generation.provider,'TEMPLATE');
    await assert.rejects(generateGeminiContent('PROPOSAL',{}, {strict:true}));
  }
  delete process.env.GEMINI_API_KEY;before=calls.length;
  assert.equal((await generateGeminiContent('CALL',{})).generation.provider,'TEMPLATE');assert.equal(calls.length,before);
  await assert.rejects(generateGeminiContent('PROPOSAL',{}, {strict:true}));assert.equal(calls.length,before);
  pass('Malformed, incomplete, truncated, unapproved pricing and missing-key cases fall back truthfully');
  const file=new File(['%PDF-1.4\nfixture PDF bytes'], 'proposal.pdf',{type:'application/pdf'});
  const upload=await documents.uploadPdfDocument(context,{file,contactId:contact.id},marker);
  const download=await documents.downloadDocument(context,upload.id);
  assert.equal(Buffer.from(download.fileData).toString(),'%PDF-1.4\nfixture PDF bytes');
  await assert.rejects(documents.downloadDocument({...context,activeClientAccountId:b.id},upload.id));
  await assert.rejects(documents.updateDocument(context,upload.id,{content:'No text editing of PDF'},marker));
  await assert.rejects(documents.uploadPdfDocument(context,{file:new File(['fake'],'fake.pdf',{type:'application/pdf'})},marker));
  await assert.rejects(documents.uploadPdfDocument(context,{file:new File([new Uint8Array(5*1024*1024+1)],'large.pdf',{type:'application/pdf'})},marker));
  pass('PDF byte round trip, client denial, invalid bytes/size and uploaded-file text-edit denial');
  const {resolveFallbackChatUrl}=require('../src/lib/ai/gemini-content.ts');
  const {generationLabel}=require('../src/lib/ai/content-provenance.ts');
  assert.equal(resolveFallbackChatUrl('https://demo.trycloudflare.com'),'https://demo.trycloudflare.com/v1/chat/completions');
  assert.equal(resolveFallbackChatUrl('https://demo.trycloudflare.com/v1/'),'https://demo.trycloudflare.com/v1/chat/completions');
  assert.equal(resolveFallbackChatUrl('https://demo.trycloudflare.com/v1/chat/completions'),'https://demo.trycloudflare.com/v1/chat/completions');
  assert.equal(resolveFallbackChatUrl('ftp://invalid.example.com'),null);
  let fallbackCalls=[];
  const origFetch=global.fetch;
  try{
    process.env.GEMINI_API_KEY='fixture-key';
    process.env.FALLBACK_LLM_URL='https://colab-demo.trycloudflare.com/v1';
    process.env.FALLBACK_LLM_API_KEY='colab-secret-token';
    process.env.FALLBACK_LLM_MODEL='colab-script-v1';
    let fallbackMode='valid';
    global.fetch=async(url,init)=>{
      fallbackCalls.push({url,init});
      assert.equal(url,'https://colab-demo.trycloudflare.com/v1/chat/completions');
      assert.equal(init.headers.Authorization,'Bearer colab-secret-token');
      assert.equal(init.headers['ngrok-skip-browser-warning'],'1');
      if(fallbackMode==='offline')throw Error('Connection refused');
      const body=JSON.parse(init.body);
      assert.equal(body.model,'colab-script-v1');
      if(fallbackMode==='http503')return {ok:false,status:503,json:async()=>({})};
      if(fallbackMode==='invalid')return {ok:true,status:200,json:async()=>({choices:[{finish_reason:'stop',message:{content:'not json'}}]})};
      const smsContent=JSON.stringify({sections:[{heading:'Message',text:'Hi Morgan, this is [Your name] from Fixture Brand. Would a short call to review integration needs work for you?'}]});
      return {ok:true,status:200,json:async()=>({choices:[{finish_reason:'stop',message:{content:'```json\n'+smsContent+'\n```'}}]})};
    };
    // Priority check: when Gemini succeeds, fallback LLM must NEVER be called.
    mode='valid';
    const geminiFirst=await scripts.generateSalesScript(context,{contactId:contact.id,channel:'SMS',purpose:'Priority test'},marker);
    assert.equal(geminiFirst.contextSnapshot.generation.provider,'GEMINI');
    assert.equal(fallbackCalls.length,0);
    // Failover check: when Gemini fails, fallback LLM takes over with truthful provenance.
    mode='failure';
    const failover=await scripts.generateSalesScript(context,{contactId:contact.id,channel:'SMS',purpose:'Failover test'},marker);
    assert.equal(fallbackCalls.length,1);
    assert.equal(failover.source,'GENERATED');
    assert.equal(failover.contextSnapshot.generation.provider,'FALLBACK_LLM');
    assert.equal(failover.contextSnapshot.generation.model,'colab-script-v1');
    assert.equal(generationLabel(failover),'Our LLM draft');
    // Direct Our LLM mode: skips Gemini even when Gemini would succeed.
    mode='valid';
    const geminiBeforeDirect=calls.length;
    const directOurLlm=await scripts.generateSalesScript(context,{contactId:contact.id,channel:'SMS',purpose:'Direct Our LLM test',engine:'FALLBACK_LLM'},marker);
    assert.equal(calls.length,geminiBeforeDirect);
    assert.equal(fallbackCalls.length,2);
    assert.equal(directOurLlm.contextSnapshot.generation.provider,'FALLBACK_LLM');
    mode='failure';
    // Double failure: when fallback LLM is offline or invalid, scripts fall back to TEMPLATE and strict docs fail.
    for(fallbackMode of ['offline','http503','invalid']){
      const tpl=await scripts.generateSalesScript(context,{channel:'SMS',purpose:'Offline fallback'},marker);
      assert.equal(tpl.contextSnapshot.generation.provider,'TEMPLATE');
      await assert.rejects(generateGeminiContent('PROPOSAL',{},{strict:true}));
    }
    pass('Fallback LLM stays secondary to Gemini, activates on Gemini failure with truthful provenance, and degrades safely when offline');
  }finally{
    global.fetch=origFetch;
    delete process.env.FALLBACK_LLM_URL;
    delete process.env.FALLBACK_LLM_API_KEY;
    delete process.env.FALLBACK_LLM_MODEL;
  }
  console.log(checks+' content checks passed; no live AI calls.');
}finally{await prisma.organization.deleteMany({where:{id:marker}});await prisma.$disconnect();}}
main().catch(error=>{console.error(error);process.exitCode=1});
