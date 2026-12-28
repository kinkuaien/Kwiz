// The cloud merger is a pure browser script. Run it against artificial study records only.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {test}=require('node:test')
const merge=Function(fs.readFileSync(require.resolve('../private-site/merge.js'),'utf8')+'\nreturn mergeCloudData')()
const copy=structuredClone
const empty=()=>({
  questions:[{bioId:'Q',ok:true,stage:1,due:10,errors:1,book:true},{bioId:'T'}],
  history:[],attempts:[],run:{runId:'X',items:[0,1],scores:[],pos:0,flags:[],picks:[],pick:'',elapsed:0}
})
function mark(d,k,ok,time){
  const q=d.questions[k]
  q.ok=ok
  q.stage=ok?1:0
  q.due=ok?10:5
  if(!ok){q.errors=(q.errors||0)+1;q.book=true}
  const r=d.run
  r.scores[k]=ok
  r.picks[k]=ok?'B':'A'
  r.attemptIds??=[]
  r.attemptIds[k]=d.attempts.length
  d.attempts.push({id:k,ok,pick:r.picks[k],time,eventId:String(time)})
}
function finish(d){
  d.run.pos=2
  d.run.no=1
  d.run.at=87
  d.reports=[copy(d.run)]
  d.history=['1']
  d.run=null
}
function both(d,a,b,check){
  const label=r=>String(r.scores.filter(x=>x!=null).length)
  const before=JSON.stringify([d,a,b])
  check(merge(d,a,b,label))
  check(merge(d,b,a,label))
  assert.equal(JSON.stringify([d,a,b]),before)
}
test('一端移出错题本，另一端再答错，保留新错题',()=>{
  const d=empty(),a=copy(d),b=copy(d)
  a.questions[0].book=false
  mark(b,0,false,50)
  both(d,a,b,result=>{assert.equal(result.questions[0].errors,2);assert.equal(result.questions[0].book,true)})
})
test('最新成绩和到期日即使与旧值相同，也优先于较早的补传记录',()=>{
  const d=empty(),a=copy(d),b=copy(d)
  mark(a,0,false,30);mark(b,0,true,35)
  both(d,a,b,result=>{
    assert.deepEqual(result.questions[0],{bioId:'Q',ok:true,errors:2,stage:1,due:10,book:true})
    assert.equal(result.run.scores[0],true)
    assert.equal(result.attempts[result.run.attemptIds[0]].time,35)
    assert.equal(result.attempts.length,2)
  })
})
test('两次真实错题合并只累加一次，重试不会重复累计',()=>{
  const d=empty(),a=copy(d),b=copy(d)
  mark(a,0,false,35);mark(b,0,false,47)
  both(d,a,b,r=>{
    assert.equal(r.questions[0].errors,3)
    assert.equal(merge(d,a,r).questions[0].errors,3)
    assert.equal(merge(d,b,r).attempts.length,2)
  })
})
test('同组分头做题，一端先交卷，另一端的已判分作答要进入同一份记录',()=>{
  const d=empty(),a=copy(d),b=copy(d)
  mark(a,0,true,40);mark(b,1,false,47);finish(a)
  both(d,a,b,r=>{
    assert.equal(r.reports.length,1)
    assert.deepEqual(r.reports[0].scores,[true,false])
    assert.deepEqual(r.history,['2'])
    assert(r.reports[0].attemptIds.every((v,k)=>r.attempts[v].id===k))
    assert(!r.run||r.run.pos===2)
  })
})
test('保持打开的交卷报告也能接收迟到的作答',()=>{
  const d=empty(),a=copy(d),b=copy(d)
  mark(a,0,true,40);mark(b,1,false,47);finish(a)
  a.run=copy(a.reports[0])
  both(d,a,b,r=>{
    assert.deepEqual(r.reports[0].scores,[true,false])
    assert.deepEqual(r.run.scores,r.reports[0].scores)
    assert.deepEqual(r.history,['2'])
  })
})
test('相同题目的两份独立简答草稿均可找回，排除项与选项互斥',()=>{
  const d=empty(),a=copy(d),b=copy(d)
  a.run.responses=['第一种解法'];b.run.responses=['另一种解法']
  a.run.eliminated=['','BD'];b.run.eliminated=['','A'];b.run.picks[1]='B'
  both(d,a,b,r=>{
    assert(r.run.responses[0].includes('第一种解法'))
    assert(r.run.responses[0].includes('另一种解法'))
    assert.equal(r.run.eliminated[1],'AD')
  })
})
test('高分笔记的阅读位置按更新时间合并',()=>{
  const d=empty(),a=copy(d),b=copy(d)
  a.reading={positions:[5,4,6],volume:0,updated:100}
  b.reading={positions:[8,4,6],volume:0,updated:150}
  both(d,a,b,r=>assert.deepEqual(r.reading,b.reading))
})

test('手机和电脑各读不同的书，保留两边页码，重开旧页不覆盖另一端',()=>{
  const d=empty()
  d.reading={positions:[23,80,301],volume:0,updated:10,pageTimes:[10,7,8]}
  const a=copy(d),b=copy(d)
  a.reading={positions:[40,80,301],volume:0,updated:24,pageTimes:[24,7,8]}
  b.reading={positions:[23,61,301],volume:0,updated:30,pageTimes:[10,28,8]}
  both(d,a,b,r=>assert.deepEqual(r.reading,{positions:[40,61,301],volume:0,updated:30,pageTimes:[24,28,8]}))
})
test('同一本书允许向前回读，不按最大页数合并，时间相同的并发写入也会收敛',()=>{
  const d=empty(),a=copy(d),b=copy(d)
  a.reading={positions:[100,4,6],volume:0,updated:100,pageTimes:[100,0,0]}
  b.reading={positions:[20,4,6],volume:0,updated:120,pageTimes:[120,0,0]}
  both(d,a,b,r=>assert.deepEqual(r.reading,b.reading))
  b.reading.pageTimes[0]=b.reading.updated=100
  both(d,a,b,r=>assert.deepEqual(r.reading,a.reading))
})
test('旧书签与分书记录一起同步，保留旧版真正读过的页码',()=>{
  const d=empty()
  d.reading={positions:[5,4,6],volume:0,updated:1}
  const a=copy(d),b=copy(d)
  a.reading={positions:[267,154,301],volume:2,updated:31}
  b.reading={positions:[23,80,6],volume:1,updated:24,pageTimes:[15,24,0]}
  both(d,a,b,r=>assert.deepEqual(r.reading,{positions:[23,80,301],volume:2,updated:31,pageTimes:[15,24,31]}))
})
