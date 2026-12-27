import test from 'node:test'
import assert from 'node:assert/strict'
import { chooseBotMove, delayReply, replyTime } from '../src/core/engine'
import { initial } from '../src/core/chess'

test('Bot reply includes a natural pause at 10+0 and adapts to player preference and position',()=>{
  const base={minutes:10,left:600000,pace:1}
  for(let level=0;level<6;level++) {
    const slow=replyTime(base,level,1,20,false,()=>1)
    const fast=replyTime(base,level,1,20,false,()=>0)
    assert.ok(fast>=1200 && slow>fast+750 && slow<=2300)
    assert.ok(replyTime({...base,pace:0},level,1,20,false,()=>1)<fast)
    assert.ok(replyTime({...base,pace:2},level,1,20,false,()=>1)>slow)
    assert.ok(replyTime({...base,minutes:1},level,1,20,false,()=>1)<1000)
    assert.ok(replyTime({...base,left:2000},level,1,20,false,()=>1)<=160)
    assert.ok(replyTime({...base,spent:2100},level,1,20,false,()=>0)<=200)
    assert.ok(replyTime(base,level,1,1,true,()=>0)<fast)
  }
})
test('Pausing or undoing promptly cancels even a ready bot reply',async()=>{
  const job=new AbortController()
  const wait=delayReply(5000,job.signal)
  const bot=chooseBotMove(initial,[],0,job.signal)
  job.abort()
  const all=await Promise.allSettled([wait,bot,delayReply(5000,job.signal)])
  for(const entry of all){
    assert.equal(entry.status,'rejected')
    if(entry.status==='rejected')assert.equal(entry.reason.name,'AbortError')
  }
})
