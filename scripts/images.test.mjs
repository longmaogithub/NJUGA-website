import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, mkdir, readFile, writeFile, rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import {buildImages, responsiveImages} from './images.mjs';

test('image pipeline preserves originals, transparency, orientation and animation', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'njuga-images-'));
  try {
    await mkdir(path.join(root, 'assets/images'), {recursive:true});
    const source = await sharp({create:{width:900,height:600,channels:4,background:'#65005288'}}).png().toBuffer();
    await writeFile(path.join(root, 'assets/images/测试 & cover.png'), source);
    await writeFile(path.join(root, 'assets/images/logo.png'), source);
    const oriented = await sharp({create:{width:500,height:300,channels:3,background:'#650052'}}).jpeg().withMetadata({orientation:6}).toBuffer();
    await writeFile(path.join(root, 'assets/images/oriented.jpg'), oriented);
    // Two pages, rather than a single still frame.
    const pixels = Buffer.concat([Buffer.alloc(40*40*3,0),Buffer.alloc(40*40*3,255)]);
    const animation = await sharp(pixels,{raw:{width:40,height:80,channels:3,pageHeight:40}}).gif({delay:[100,100]}).toBuffer();
    await writeFile(path.join(root, 'assets/images/animated.gif'), animation);
    const out = path.join(root, 'dist');
    const manifest = await buildImages(root, out);
    assert.deepEqual(await readFile(path.join(root, 'assets/images/测试 & cover.png')), source);
    assert(!manifest.has('assets/images/logo.png'));
    assert.equal((await sharp(animation).metadata()).pages,2);
    assert(!manifest.has('assets/images/animated.gif'));
    const record = manifest.get('assets/images/测试 & cover.png');
    assert(record.variants.length > 0);
    for (const variant of record.variants) {
      assert(variant.width <= 900 && variant.bytes < source.length);
      const meta = await sharp(await readFile(path.join(out, variant.url))).metadata();
      assert.equal(meta.width, variant.width);
      assert.equal(meta.hasAlpha, true);
    }
    const rotated = manifest.get('assets/images/oriented.jpg');
    assert.equal(rotated.width, 300); assert.equal(rotated.height, 500);
    const html = responsiveImages('<img src="assets/images/%E6%B5%8B%E8%AF%95%20%26%20cover.png" alt="文字 &amp; 图片" loading="lazy"><img src="https://example.com/a.jpg" alt="外部">', manifest);
    assert(html.includes('srcset=') && html.includes('width="900"'));
    assert(html.includes('loading="lazy"') && html.includes('alt="文字 &amp; 图片"'));
    assert(html.includes('src="https://example.com/a.jpg"'));
    assert(!html.includes('src="assets/images/%'));
    const eager = responsiveImages('<img src="assets/images/测试 &amp; cover.png" alt="封面" sizes="100vw" fetchpriority="high">', manifest);
    assert(eager.includes('sizes="100vw"') && !eager.includes('loading="lazy"'));
    const again = await buildImages(root, out);
    assert.equal(again.get('assets/images/测试 & cover.png').variants[0].url, record.variants[0].url);
  } finally { await rm(root, {recursive:true,force:true}); }
});
