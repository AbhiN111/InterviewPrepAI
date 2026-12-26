const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
process.env.JUDGE0_URL='https://ce.judge0.com'
global.fetch=async()=>{throw new Error("No external requests allowed during this test")}
const {runRawCode,executeProblemSubmission}=require('../dist/services/codeExecutionService')
const source=fs.readFileSync(path.resolve(__dirname,'../../client/src/pages/CodeEditor.tsx'),'utf8')
const templates=[...source.matchAll(/javascript:\s*`([^`]+)`/g)].map(m=>m[1])
test('Two Sum starter runs and passes three cases without Judge0',async()=>{
 const run=await runRawCode('javascript',templates[0])
 assert.equal(run.stdout.trim(),'[0,1]',JSON.stringify(run))
 const result=await executeProblemSubmission('q1','javascript',templates[0])
 assert.equal(result.status,'Accepted',JSON.stringify(result))
 assert.equal(result.passedTests,3)
})
test('Run the four other exercise harnesses in the local sandbox',async()=>{
 for (const [id,code] of [
 ['q4',templates[1]],['q2',templates[2]],['q3','function mergeKLists(lists){return lists.flat().sort((a,b)=>a-b)}'],
 ['q5','function levelOrder(tree){let result=[],n=1,i=0;while(i<tree.length&&n){let row=tree.slice(i,i+n).filter(x=>x!=null);i+=n;n=2*row.length;if(row.length)result.push(row)}return result}']
 ]){
  const r=await executeProblemSubmission(id,'javascript',code)
  assert.equal(r.status,'Accepted',JSON.stringify(r))
 }
})
test('Incorrect solutions, syntax errors and runtime errors do not pass',async()=>{
 assert.equal((await executeProblemSubmission('q1','javascript','function twoSum(){return []}')).status,'Wrong Answer')
 assert.equal((await runRawCode('javascript','const a = ;')).statusId,6)
 assert.equal((await runRawCode('javascript','throw Error("test")')).statusId,11)
})
test('The guest has no Node APIs, caps output and times out',async()=>{
 const r=await runRawCode('javascript','console.log(typeof process,typeof require,typeof fetch)')
 assert.equal(r.stdout.trim(),'undefined undefined undefined')
 assert.equal((await runRawCode('javascript','console.log("a".repeat(20000))')).stdout.length,12000)
 assert.equal((await runRawCode('javascript','while(true){}')).timedOut,true)
})
