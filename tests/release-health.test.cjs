"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const vm = require("node:vm");

const source = readFileSync(join(__dirname,"..","release-health.js"),"utf8");
const { releaseSummary, checkReleases } = vm.runInNewContext(source+"\n;({ releaseSummary, checkReleases });");
const body = tag => ({tag_name:tag,draft:false,prerelease:tag.includes("rc"),assets:[{},{}]});
test("checks exactly seven fixed release tags",async()=>{
 const urls=[];
 const result=await checkReleases(async url=>{
  urls.push(url);
  const tag=decodeURIComponent(url.split("/").pop());
  return {ok:true,json:async()=>body(tag)};
 });
 assert.equal(urls.length,7);
 assert.equal(new Set(urls).size,7);
 assert.ok(urls.every(x=>x.startsWith("https://api.github.com/repos/harsh-h4x/")));
 assert.equal(result.length,7);
 assert.match(result[0].message,/prerelease · 2 listed asset/);
 assert.match(result[1].message,/release · 2 listed asset/);
});
test("malformed, wrong tag and draft are never treated as published",()=>{
 assert.match(releaseSummary(null,"v1"),/Unexpected/);
 assert.match(releaseSummary(body("v2"),"v1"),/Unexpected/);
 assert.match(releaseSummary({...body("v1"),draft:true},"v1"),/Unexpected/);
});
test("404 and ordinary network failures keep checks bounded",async()=>{
 const unavailable=await checkReleases(async()=>({ok:false,status:404}));
 assert.equal(unavailable.length,7);
 assert.match(unavailable[0].message,/unavailable/);
 const offline=await checkReleases(async()=>{throw new Error("offline");});
 assert.equal(offline.length,7);
 assert.match(offline[0].message,/Network/);
});
test("rate limit stops the remaining calls",async()=>{
 let calls=0;
 const results=await checkReleases(async()=>{calls++;return {ok:false,status:429};});
 assert.equal(calls,1);
 assert.equal(results.length,1);
 assert.match(results[0].message,/remaining checks skipped/);
});
