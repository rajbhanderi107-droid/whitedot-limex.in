import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const root = 'public/case-study/';
const products = JSON.parse(read(root + 'data/products.json')).products;
const pages = ['index', 'product'].map(page => read(root + page + '.html'));
const sections = ['Feature', 'Page'].map(section => read('src/cinematic-v2/sections/CaseStudy' + section + '.tsx'));

for (const { id, slug, modelFile, status } of products) {
  if (status !== 'live') continue;
  test(slug + ' uses the same local model across case-study pages', () => {
    const file = JSON.parse(read(root + 'data/products/' + slug + '.json')).modelFile;
    assert.match(file, /^model\/[\w-]+\.glb$/);
    if (modelFile) assert.equal(modelFile, file);
    for (const html of pages) assert.ok(html.includes(id + ": './" + file + "'"), id + ' mapping missing');
    for (const section of sections) assert.ok(section.includes('/case-study/' + file), file + ' missing');
    const glb = readFileSync(new URL('../' + root + file, import.meta.url));
    assert.equal(glb.toString('ascii', 0, 4), 'glTF');
    assert.equal(glb.readUInt32LE(8), glb.length);
    const asset = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)));
    assert.ok(asset.meshes?.length > 0);
    if (id === 'soapStand') assert.ok(asset.animations?.some(clip => clip.name === 'Explode'));
  });
}
