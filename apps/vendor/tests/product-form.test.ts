import { it } from 'vitest';
import assert from 'node:assert/strict';
import { emptyForm, parseOptionRows, splitTags, syncVariants, toCreatePayload, toPatchPayload, variantFields } from '../src/features/products/form';
import type { ProductForm } from '../src/features/products/form';
import { minorToMajor, parseMajorToMinor } from '@storeway/utilities';

it('vendor product form: options, variants, payloads', () => {
  assert.equal(minorToMajor(150050), '1500.50');
  assert.equal(minorToMajor(150000), '1500');
  assert.equal(minorToMajor(5), '0.05');
  for (const n of [0, 1, 99, 100, 101, 150050, 2_000_000_000]) assert.equal(parseMajorToMinor(minorToMajor(n)), n);

  assert.deepEqual(parseOptionRows([{ name: ' Size ', valuesText: 'S, M ,S,,m' }, { name: '', valuesText: '' }]), [{ name: 'Size', values: ['S', 'M'] }]);
  assert.deepEqual(splitTags(' a, ,b '), ['a', 'b']);

  // a simple product
  let form: ProductForm = { ...emptyForm(), title: ' Ankara Dress ' };
  form.variants = [{ ...form.variants[0], price: '15000', stock: '4', sku: ' AD-1 ' }];
  const simple = toCreatePayload(form);
  assert.ok(simple.ok);
  if (simple.ok) {
    const p = simple.payload as { title: string; variants: Record<string, unknown>[]; options: unknown[]; status: string };
    assert.equal(p.title, 'Ankara Dress');
    assert.equal(p.status, 'draft');
    assert.deepEqual(p.options, []);
    assert.deepEqual(p.variants[0], { optionValues: {}, priceMinor: 1500000, sku: 'AD-1', trackInventory: true, initialStock: 4 });
  }

  // adding options regenerates the variants and they inherit the first price
  form = { ...form, options: [{ name: 'Size', valuesText: 'S, M' }, { name: 'Colour', valuesText: 'Red, Blue' }] };
  form.variants = syncVariants(form);
  assert.equal(form.variants.length, 4);
  assert.deepEqual(form.variants.map((v) => v.title), ['S / Red', 'S / Blue', 'M / Red', 'M / Blue']);
  assert.ok(form.variants.every((v) => v.price === '15000'));
  // what the merchant typed survives later changes, new combinations are added, removed ones disappear
  form.variants[1] = { ...form.variants[1], price: '16000', sku: 'S-BLUE' };
  form = { ...form, options: [{ name: 'Size', valuesText: 'S, M, L' }, { name: 'Colour', valuesText: 'Red, Blue' }] };
  form.variants = syncVariants(form);
  assert.equal(form.variants.length, 6);
  assert.equal(form.variants.find((v) => v.title === 'S / Blue')!.price, '16000');
  assert.equal(form.variants.find((v) => v.title === 'S / Blue')!.sku, 'S-BLUE');
  form = { ...form, options: [{ name: 'Size', valuesText: 'S' }, { name: 'Colour', valuesText: 'Red, Blue' }] };
  form.variants = syncVariants(form);
  assert.equal(form.variants.length, 2);
  // half-typed options (no name yet) leave the rows alone
  const before = form.variants;
  assert.equal(syncVariants({ ...form, options: [{ name: '', valuesText: 'a, b' }] }), before);

  const multi = toCreatePayload({ ...form, title: 'Shirt' });
  assert.ok(multi.ok);
  if (multi.ok) {
    const p = multi.payload as { options: unknown[]; variants: { optionValues: Record<string, string>; sku?: string }[] };
    assert.equal(p.options.length, 2);
    assert.deepEqual(p.variants[1].optionValues, { Size: 'S', Colour: 'Blue' });
    assert.equal(p.variants[1].sku, 'S-BLUE');
  }

  // friendly errors
  const bad = toCreatePayload({ ...emptyForm(), variants: [{ ...emptyForm().variants[0], price: '12,5', stock: '-1' }] });
  assert.ok(!bad.ok && bad.errors.length === 3);   // title, price, stock
  const cmp = variantFields({ price: '100', compareAt: '90', sku: '', trackInventory: true }, 'v');
  assert.ok(!cmp.ok && cmp.errors[0].includes('higher'));
  const okv = variantFields({ price: '100', compareAt: '150.5', sku: ' ', trackInventory: false }, 'v');
  assert.ok(okv.ok && okv.payload.compareAtPriceMinor === 15050 && okv.payload.sku === null && okv.payload.trackInventory === false);

  // patch body
  const patch = toPatchPayload({ title: ' New ', description: '', vendor: ' ', status: 'active', tagsText: 'a, b', images: [{ url: ' https://x.com/a.jpg ', alt: ' hi ' }, { url: ' ', alt: '' }] });
  assert.ok(patch.ok && JSON.stringify(patch.payload) === JSON.stringify({ title: 'New', description: null, vendor: null, status: 'active', tags: ['a', 'b'], images: [{ url: 'https://x.com/a.jpg', alt: 'hi' }] }));
  assert.ok(!toPatchPayload({ title: ' ', description: '', vendor: '', status: 'draft', tagsText: '', images: [] }).ok);
});
