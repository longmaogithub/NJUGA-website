import test from 'node:test';
import assert from 'node:assert/strict';
import {renderRichHTML} from './rich-html.mjs';
import {renderSections,hasArticleContent,resolvePageLinks} from './sections.mjs';
import {validateEntry} from './content.mjs';
import {validateSections,pageFile} from '../shared/sections.mjs';

test('Xiumi static formatting survives while executable content and unsafe CSS are removed',()=>{
  const html=renderRichHTML('<section style="padding:20px;background-color:#650052;color:#fff;position:fixed;background-image:url(https://bad.test);"><p style="text-align:center;font-size:18px;line-height:1.8">地理协会<strong>旅行</strong></p><img data-src="https://mmbiz.qpic.cn/sample.jpg" onerror="alert(1)"><script>alert(1)</script><svg onload="alert(1)"></svg><a href="javascript:alert(1)">链接</a></section>');
  assert(html.includes('padding:20px')&&html.includes('background-color:#650052'));
  assert(html.includes('text-align:center')&&html.includes('font-size:18px'));
  assert(html.includes('https://mmbiz.qpic.cn/sample.jpg'));
  assert(!/position|background-image|onerror|javascript:|<script|<svg/.test(html));
});
test('page sections can be reordered, hidden and omitted, with safe links and layouts',()=>{
  const blocks=[{type:'text',title:'第二块',body:'正文'},{type:'cards',title:'第一块',columns:2,items:[{title:'策划',body:'内容'}]},{type:'text',enabled:false,title:'隐藏'}];
  validateSections(blocks);const html=renderSections(blocks);
  assert(html.indexOf('第二块')<html.indexOf('第一块'));assert(!html.includes('隐藏'));assert(html.includes('--columns:2'));
  assert.equal(renderSections([]),'');
  assert(!renderSections([{type:'links',items:[{link:'javascript:alert(1)',label:'危险'}]}]).includes('javascript:'));
  assert.throws(()=>validateSections([{type:'unknown'}]));assert.throws(()=>validateSections([{type:'cards',columns:99}]));
});
test('new page routes preserve built-in URLs and allow deletion without dead internal links',()=>{
  assert.equal(pageFile({slug:'about'}),'about.html');assert.equal(pageFile({slug:'constructor'}),'page-constructor.html');assert.equal(pageFile({slug:'new-page'}),'page-new-page.html');
  const html=resolvePageLinks('<a href="about.html">关于</a><a href="page-new-page.html">专题</a>',new Set(['page-new-page.html']));
  assert.equal(html,'关于<a href="page-new-page.html">专题</a>');
});
test('HTML articles and block-only pages do not require a duplicate Markdown body',()=>{
  const a={slug:'new',title:'文章',summary:'摘要',published:true,date:'2026-12-01',author:'地协',category:'其他',cover:'/assets/images/logo.png',bodyHtml:'<p>正文</p>'};
  validateEntry(a,'articles');assert(hasArticleContent(a));
  validateEntry({slug:'new-page',title:'页面',summary:'简介',published:true,showInNav:true,sections:[{type:'text',body:'内容'}]},'pages');
  const output=renderSections([{type:'organizers'},{type:'body'},{type:'itinerary'}],{entry:{body:'介绍',organizers:[{names:'张三'}],itinerary:{meetingPoint:'南门'}}});
  assert(output.indexOf('张三')<output.indexOf('介绍')&&output.indexOf('介绍')<output.indexOf('南门'));
});

test('saving default layout keeps external-only articles external',()=>{
 assert(!hasArticleContent({url:'https://example.com',sections:[{type:'body'}]}));
 assert(hasArticleContent({bodyHtml:'<p>正文</p>',sections:[{type:'body'}]}));
 assert(hasArticleContent({sections:[{type:'text',body:'专题'}]}));
 validateSections([{type:'cards',width:'',columns:'',position:'',limit:''}]);
});

test('omitted activity sections leave no empty spacing',()=>{
 assert.equal(renderSections(['body','itinerary','precautions','organizers'].map(type=>({type})),{entry:{}}),'');
});
