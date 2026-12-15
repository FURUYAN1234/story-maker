import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {diagnoseConnection} from '../src/api.js'
import {go} from '../src/providerClients.js'
test('Gemini authentication remains out of URLs in every client',async t=>{
 for(const file of ['api.js','providerClients.js']){
  const src=readFileSync(new URL('../src/'+file,import.meta.url),'utf8')
  assert.doesNotMatch(src,/[?&]key=/i)
  assert.equal(src.match(/x-goog-api-key/g)?.length,5)
 }
 const key='fixture-gemini-credential-for-testing',seen=[]
 t.mock.method(globalThis,'fetch',async (url,init)=>{
  seen.push([String(url),init])
  return Response.json({models:[]})
 })
 for(const fn of [diagnoseConnection,go])await fn(key)
 assert.equal(seen.length,2)
 for(const [url,init] of seen){
  assert.equal(url,'https://generativelanguage.googleapis.com/v1beta/models')
  assert.equal(new Headers(init.headers).get('x-goog-api-key'),key)
  assert.equal(init.redirect,'error')
  assert.equal(init.credentials,'omit')
  assert.equal(init.cache,'no-store')
 }
})
import {providerRequest} from '../src/providerRequest.js'
test('rejects off-site requests, strips echoed credentials and rejects redirects', async t => {
 const key = 'fixture-temporary-credential'
 const opts = {headers:{'x-goog-api-key':key}}
 const mock = t.mock.method(globalThis, 'fetch',async (url,options)=>{
   assert.equal(options.redirect,'error')
   return Response.json({error:{message:'rejected '+key}}, {status:403})
 })
 for(const bad of ['https://example.org/','http://generativelanguage.googleapis.com/v1beta/models','https://generativelanguage.googleapis.com/v1beta/models?other=1']){
   await assert.rejects(providerRequest(bad,opts), /Invalid provider/)
 }
 assert.equal(mock.mock.callCount(),0)
 for(const diagnose of [diagnoseConnection,go]){
   const result=await diagnose(key)
   assert.ok(result.includes('[redacted]')&&!result.includes(key))
 }
})
