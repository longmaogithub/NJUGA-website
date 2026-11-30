import {readFile, readdir, mkdir, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import sharp from 'sharp';

const widths = [400, 800, 1280, 1920];
const encodePath = value => value.split('/').map(encodeURIComponent).join('/');

// Originals remain available to the CMS and existing links. Generated files only
// live in dist; a content hash invalidates cached variants after an image edit.
export async function buildImages(root, out) {
  const manifest = new Map();
  const directory = path.join(root, 'assets/images');
  await mkdir(path.join(out, 'assets/generated'), {recursive: true});
  for (const name of (await readdir(directory)).sort()) {
    if (!/\.(png|jpe?g|webp|avif|gif)$/i.test(name) || name === 'logo.png') continue;
    const source = `assets/images/${name}`;
    const input = await readFile(path.join(directory, name));
    const meta = await sharp(input).metadata();
    // Do not flatten animated uploads into a still frame.
    if ((meta.pages ?? 1) > 1) continue;
    const rotated = [5, 6, 7, 8].includes(meta.orientation);
    const width = rotated ? meta.height : meta.width;
    const height = rotated ? meta.width : meta.height;
    const hash = createHash('sha256').update(input).update('webp-v1-q88-sharp0356').digest('hex').slice(0, 16);
    const variants = [];
    for (const target of [...new Set(widths.map(w => Math.min(w, width)))]) {
      const {data, info} = await sharp(input).rotate().resize({width: target, withoutEnlargement: true})
        .webp({quality: 88, effort: 5, smartSubsample: true}).toBuffer({resolveWithObject: true});
      // Never make a download larger just to change its format.
      if (data.length >= input.length) continue;
      const url = `assets/generated/${hash}-${info.width}.webp`;
      await writeFile(path.join(out, url), data);
      variants.push({url, width: info.width, bytes: data.length});
    }
    // Retain a full-resolution candidate when the original is already more
    // efficient than re-encoding it (common for existing WebP photographs).
    if (variants.length && width <= 1920 && variants.at(-1).width < width) {
      variants.push({url: source, width, bytes: input.length});
    }
    if (variants.length) manifest.set(source, {width, height, originalBytes: input.length, variants});
  }
  await writeFile(path.join(out, 'image-report.json'), JSON.stringify(Object.fromEntries(manifest), null, 2));
  return manifest;
}

// Applied after rich text sanitization so cover, gallery and Markdown images
// share the same pipeline. No changes are made to links to original files.
export function responsiveImages(html, manifest) {
  return html.replace(/<img\b[^>]*>/g, tag => {
    const match = tag.match(/\bsrc="([^"]+)"/);
    if (!match) return tag;
    let source;
    try { source = decodeURIComponent(match[1].replaceAll('&amp;', '&')).replace(/^\//, ''); }
    catch { return tag; }
    const image = manifest.get(source);
    if (!image) return tag;
    const fallback = image.variants.find(v => v.width >= 1280) ?? image.variants.at(-1);
    const srcset = image.variants.map(v => `${encodePath(v.url)} ${v.width}w`).join(', ');
    let result = tag.replace(match[0], `src="${encodePath(fallback.url)}"`);
    const additions = [`srcset="${srcset}"`];
    if (!/\bsizes=/.test(result)) additions.push('sizes="(min-width: 796px) 740px, calc(100vw - 56px)"');
    if (!/\bwidth=/.test(result)) additions.push(`width="${image.width}"`);
    if (!/\bheight=/.test(result)) additions.push(`height="${image.height}"`);
    return result.replace(/\s*\/?>$/, ` ${additions.join(' ')}>`);
  });
}
