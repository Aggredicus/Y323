// Run: node --test FanoPet/tests/core.test.cjs
"use strict";
const {readFileSync}=require("node:fs");
const {join}=require("node:path");
const vm=require("node:vm");
const test=require("node:test");
const assert=require("node:assert/strict");
const html=readFileSync(join(__dirname,"..","index.html"),"utf8");
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
new vm.Script(script);
const core=vm.runInNewContext(script.slice(0,script.indexOf("const $=id"))+"\nCore;");
for(const c of core.tests())test(c.name,()=>assert.equal(c.pass,true));
test("all static element ids are unique and script ids exist",()=>{
 const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(x=>x[1]);
 assert.equal(new Set(ids).size,ids.length);
 for(const m of script.matchAll(/\$\("([^"]+)"\)/g))assert.ok(ids.includes(m[1]),"missing id: "+m[1]);
});
test("no external scripts, network APIs, or unsafe HTML sinks",()=>{
 assert.doesNotMatch(html,/<script\b[^>]*\bsrc\s*=/i);
 assert.doesNotMatch(script,/\b(?:fetch|XMLHttpRequest|WebSocket)\s*\(|\.innerHTML\s*=|\beval\s*\(/);
});

const acoustic=vm.runInNewContext(script.slice(script.indexOf("function acousticFeatures"),script.indexOf("const bandLabels"))+"\nacousticFeatures;");
test("silence does not drive the pet",()=>{
 const a=acoustic(new Float32Array(2048),new Uint8Array(1024),48000,4);
 assert.equal(a.level,0);assert.ok(a.drive.every(x=>x===0));
});
test("1000Hz spectral fixture drives the corresponding complex mode",()=>{
 const bins=new Uint8Array(1024);bins[43]=255;bins[44]=255;
 const a=acoustic(new Float32Array(2048).fill(.1),bins,48000,4);
 assert.ok(a.level>0&&a.bands[4]>0&&a.drive.length===14);
 const state=core.step(Array(14).fill(0),a.drive,"adaptive");
 assert.ok(state.some(x=>Math.abs(x)>.001));
});
