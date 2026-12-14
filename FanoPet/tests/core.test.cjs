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
