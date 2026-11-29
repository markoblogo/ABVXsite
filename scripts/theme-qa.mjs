import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {chromium} from 'playwright';
import {createQaPage} from './qa-browser.mjs';
import {withQaServer} from './qa-server.mjs';

// Interaction coverage for the shared shell; no content writes or analytics.
await withQaServer(async base=>{
 mkdirSync('exports/theme',{recursive:true});
 const browser=await chromium.launch({headless:true});
 const receipts=[];
 try {
  const page=await createQaPage(browser,{colorScheme:'dark'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'/books',{waitUntil:'networkidle'});
  await page.waitForFunction(()=>document.documentElement.classList.contains('light'));
  assert.equal(await page.locator('.theme-toggle').getAttribute('aria-pressed'),'false','light by default, independent of OS');
  const media=await page.locator('main img').evaluateAll(nodes=>nodes.map(n=>({src:n.getAttribute('src'),filter:getComputedStyle(n).filter,opacity:getComputedStyle(n).opacity,blend:getComputedStyle(n).mixBlendMode})));
  await page.locator('.theme-toggle').click();await page.waitForFunction(()=>document.documentElement.classList.contains('dark'));
  assert.equal(await page.evaluate(()=>localStorage.getItem('abvx-theme')),'dark');
  assert.deepEqual(await page.locator('main img').evaluateAll(nodes=>nodes.map(n=>({src:n.getAttribute('src'),filter:getComputedStyle(n).filter,opacity:getComputedStyle(n).opacity,blend:getComputedStyle(n).mixBlendMode}))),media,'media colors and source preserved');
  await page.reload({waitUntil:'domcontentloaded'});
  assert.equal(await page.locator('html').getAttribute('class'),'dark','saved theme restored before hydration');
  await page.waitForFunction(()=>document.querySelector('.theme-toggle')?.getAttribute('aria-pressed')==='true');
  for(const route of ['/','/books','/systems','/focus','/writing','/work-with-me','/fr/work-with-me','/uk/about','/work/framewright','/books/burgers-lipstick-underwear']){
   await page.goto(base+route,{waitUntil:'domcontentloaded'});
   for(const width of [390,768,1440]){
    await page.setViewportSize({width,height:1000});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),route+' overflow '+width);
    const box=await page.locator('.theme-toggle').boundingBox();assert.ok(box&&box.width>=44&&box.height>=44&&box.x+box.width<=width,route+' visible toggle');
    const palette=await page.evaluate(()=>({background:getComputedStyle(document.body).backgroundColor,ink:getComputedStyle(document.body).color,filter:getComputedStyle(document.body).filter,htmlFilter:getComputedStyle(document.documentElement).filter}));
    assert.equal(palette.background,'rgb(17, 16, 13)');assert.equal(palette.ink,'rgb(243, 239, 228)');assert.equal(palette.filter,'none');assert.equal(palette.htmlFilter,'none');
    await page.mouse.move(0,0);
    await page.waitForFunction(()=>[...document.querySelectorAll('main img')].filter(n=>{const r=n.getBoundingClientRect();return r.top<innerHeight&&r.bottom>0}).every(n=>n.complete),{timeout:10000}).catch(()=>{});
    await page.waitForTimeout(180);
    if(width!==768&&['/','/books','/work-with-me','/work/framewright'].includes(route))await page.screenshot({path:'exports/theme/'+(route==='/'?'home':route.slice(1).replaceAll('/','-'))+'-dark-'+width+'.png',fullPage:route==='/work-with-me'});
    receipts.push({route,width,theme:'dark',overflow:false});
   }
  }
  await page.goto(base+'/work-with-me',{waitUntil:'domcontentloaded'});
  await page.locator('.theme-toggle').focus();await page.keyboard.press('Enter');
  await page.waitForFunction(()=>document.documentElement.classList.contains('light'));
  assert.equal(await page.evaluate(()=>localStorage.getItem('abvx-theme')),'light');
  await page.setViewportSize({width:1440,height:1000});await page.screenshot({path:'exports/theme/wwm-light-1440.png'});
  const peer=await page.context().newPage();await peer.goto(base+'/books');
  await page.locator('.theme-toggle').click();await peer.waitForFunction(()=>document.documentElement.classList.contains('dark'));
  await page.emulateMedia({reducedMotion:'reduce'});await page.reload({waitUntil:'networkidle'});assert.equal(await page.locator('.floating-geometry span').count(),0);
  assert.deepEqual(errors,[],'no hydration or runtime errors');
  writeFileSync('exports/theme/browser-qa.json',JSON.stringify({status:'PASS',observedAt:new Date().toISOString(),receipts,persistence:true,keyboard:true,crossTab:true,mediaUnchanged:true,reducedMotion:true},null,2));
  console.log('Theme QA PASS: default light, saved dark, keyboard, cross-tab, unchanged media, reduced motion, 30 responsive layouts.');
 }finally{await browser.close()}
});
