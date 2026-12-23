import test from 'node:test';
import assert from 'node:assert/strict';
import {popupGeometry,positionPopup} from '../js/ui/popup-position.js';
for(const width of [320,375,430])for(const height of [568,667,800])test(`popup fits ${width}x${height} viewport`,()=>{
 const rect={right:width-20,bottom:49};const g=popupGeometry(rect,width,height);
 assert.ok(g.left>=8&&g.left+g.width<=width-8);
 assert.ok(g.top>=8&&g.top+g.maxHeight<=height-8);
 assert.ok(g.maxHeight>200);
});
test('geometry supports narrow screens without horizontal overflow',()=>{const g=popupGeometry({right:100,bottom:40},240,400);assert.equal(g.width,220);assert.equal(g.left,8);});
test('popup is fixed and receives a viewport-constrained maximum height',()=>{const menu={style:{}},trigger={getBoundingClientRect:()=>({right:310,bottom:45})};const g=positionPopup(menu,trigger,{innerWidth:320,innerHeight:568});assert.equal(menu.style.position,'fixed');assert.equal(menu.style.maxHeight,`${g.maxHeight}px`);});
test('popup is portaled and outside click checks popup itself',async()=>{const fs=await import('node:fs/promises');const app=await fs.readFile(new URL('../js/app.js',import.meta.url),'utf8');const css=await fs.readFile(new URL('../css/style.css',import.meta.url),'utf8');assert.match(app,/document\.body\.appendChild\(menu\)/);assert.match(app,/menu\.contains\(event\.target\)/);assert.match(css,/overflow-y:auto/);assert.match(css,/touch-action:pan-y/);assert.match(css,/z-index:1000/);});
