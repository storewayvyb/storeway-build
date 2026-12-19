import { it } from 'vitest';
import assert from 'node:assert/strict';
import { formatMinor, parseMajorToMinor, slugify, uniqueHandle } from '@storeway/utilities';
import { ComponentRegistry, CORE_COMPONENTS, insertNode } from '@storeway/builder-sdk';
import type { PageDocument } from '@storeway/builder-sdk';
import { comboKey, countCombinations, generateCombinations, validateOptions, variantTitle } from '../src/modules/products/utils/variants';
import { validateProductCreate, validateProductPatch, validateVariantCreate, validateVariantPatch } from '../src/modules/products/validators/product.validators';
import { available, canReserve, pickLocation, planAdjustment, transition } from '../src/modules/inventory/utils/stock';
import { validateAdjust } from '../src/modules/inventory/validators/inventory.validators';
import { validateCollection, validateProductIds } from '../src/modules/collections/validators/collection.validators';
import { collectGridCollections } from '../src/modules/storefront/utils/grid-collections';

it('money: exact minor units, no floats', () => {
  assert.equal(parseMajorToMinor('1500'), 150000);
  assert.equal(parseMajorToMinor('1500.5'), 150050);
  assert.equal(parseMajorToMinor('19.99'), 1999);
  assert.equal(parseMajorToMinor(19.99), 1999);        // 19.99 * 100 is 1998.9999999999998 in floating point
  assert.equal(parseMajorToMinor(0.1 + 0.2), 30);       // float noise (0.30000000000000004) still means 0.30
  assert.equal(parseMajorToMinor(0.015), null);         // a real third decimal is refused
  for (const bad of ['1,500', '-5', '1e3', '1.234', '', 'abc', '99999999999', ' ']) assert.equal(parseMajorToMinor(bad), null);
  assert.equal(parseMajorToMinor(-1), null);
  assert.equal(parseMajorToMinor(NaN), null);
  assert.ok(formatMinor(150050, 'NGN').includes('1,500.50'));
  assert.equal(formatMinor(1000, 'NOPE'), 'NOPE 10.00');   // unknown currency falls back instead of throwing
});

it('handles: slugify and uniqueness', () => {
  assert.equal(slugify('Ankara Dress (Blue)!'), 'ankara-dress-blue');
  assert.equal(slugify('  Café   Crème  '), 'cafe-creme');
  assert.equal(slugify('!!!'), 'item');
  assert.equal(slugify('a'.repeat(200)).length, 80);
  assert.equal(uniqueHandle('shirt', new Set()), 'shirt');
  assert.equal(uniqueHandle('shirt', new Set(['shirt', 'shirt-2'])), 'shirt-3');
});

it('options and variant combinations', () => {
  const ok = validateOptions([{ name: 'Size', values: ['S', 'M', 'L'] }, { name: 'Colour', values: ['Red', 'Blue'] }]);
  assert.ok(ok.ok);
  const opts = ok.ok ? ok.value : [];
  const combos = generateCombinations(opts);
  assert.equal(combos.length, 6);
  assert.equal(countCombinations(opts), 6);
  assert.equal(variantTitle(combos[0], opts), 'S / Red');
  assert.notEqual(comboKey(combos[0], opts), comboKey(combos[1], opts));
  assert.deepEqual(generateCombinations([]), [{}]);
  assert.equal(variantTitle({}, []), 'Default');
  assert.ok(!validateOptions([{ name: 'A', values: ['1'] }, { name: 'a', values: ['1'] }]).ok);           // duplicate name
  assert.ok(!validateOptions([{ name: 'A', values: ['x', 'X'] }]).ok);                                    // duplicate value
  assert.ok(!validateOptions([{ name: 'A', values: [] }]).ok);
  assert.ok(!validateOptions('nope').ok);
  assert.ok(!validateOptions([1, 2, 3, 4].map((n) => ({ name: 'o' + n, values: ['a'] }))).ok);            // more than 3
  const big = [{ name: 'A', values: Array.from({ length: 11 }, (_, i) => 'a' + i) }, { name: 'B', values: Array.from({ length: 10 }, (_, i) => 'b' + i) }];
  assert.ok(!validateOptions(big).ok);                                                                    // 110 combinations
});

it('product validation', () => {
  const good = validateProductCreate({
    title: ' Ankara Dress ', status: 'active', tags: ['Sale', 'sale', 'New'],
    options: [{ name: 'Size', values: ['S', 'M'] }],
    variants: [
      { optionValues: { Size: 'S' }, priceMinor: 1500000, sku: 'AD-S', initialStock: 5 },
      { optionValues: { Size: 'M' }, priceMinor: 1500000, compareAtPriceMinor: 2000000, sku: 'AD-M' },
    ],
    images: [{ url: 'https://cdn.example.com/a.jpg', alt: 'Front' }],
  });
  assert.ok(good.ok);
  if (good.ok) {
    assert.equal(good.value.title, 'Ankara Dress');
    assert.deepEqual(good.value.tags, ['sale', 'new']);
    assert.equal(good.value.variants[0].initialStock, 5);
    assert.equal(good.value.variants[0].trackInventory, true);
  }
  const bad = (b: unknown) => { const r = validateProductCreate(b); assert.ok(!r.ok, JSON.stringify(b)); };
  const v = { optionValues: {}, priceMinor: 100 };
  bad({ variants: [v] });                                                              // no title
  bad({ title: 'x', variants: [] });                                                   // no variants
  bad({ title: 'x', variants: [{ ...v, priceMinor: 12.5 }] });                         // fractional minor units
  bad({ title: 'x', variants: [{ ...v, priceMinor: -1 }] });
  bad({ title: 'x', variants: [{ ...v, priceMinor: 3_000_000_000 }] });                // over cap
  bad({ title: 'x', variants: [{ ...v, priceMinor: 100, compareAtPriceMinor: 50 }] });
  bad({ title: 'x', variants: [{ ...v, sku: 'has space' }] });
  bad({ title: 'x', variants: [v, v] });                                               // two variants, no options
  bad({ title: 'x', status: 'live', variants: [v] });
  bad({ title: 'x', variants: [v], images: [{ url: 'http://insecure.com/a.jpg' }] });
  bad({ title: 'x', variants: [v], images: [{ url: 'javascript:alert(1)' }] });
  bad({ title: 'x', variants: [v], handle: 'Bad Handle' });
  bad({ title: 'x', options: [{ name: 'Size', values: ['S'] }], variants: [{ optionValues: { Size: 'XL' }, priceMinor: 1 }] }); // value not offered
  bad({ title: 'x', options: [{ name: 'Size', values: ['S'] }], variants: [{ optionValues: {}, priceMinor: 1 }] });
  bad({ title: 'x', options: [{ name: 'Size', values: ['S', 'M'] }], variants: [{ optionValues: { Size: 'S' }, priceMinor: 1 }, { optionValues: { Size: 'S' }, priceMinor: 1 }] });
  bad({ title: 'x', options: [{ name: 'Size', values: ['S', 'M'] }], variants: [{ optionValues: { Size: 'S' }, priceMinor: 1, sku: 'a' }, { optionValues: { Size: 'M' }, priceMinor: 1, sku: 'A' }] }); // sku twice
  bad(null);

  assert.ok(validateProductPatch({ title: 'New', status: 'archived' }).ok);
  assert.ok(!validateProductPatch({ options: [] }).ok);
  assert.ok(!validateProductPatch({ variants: [] }).ok);
  assert.ok(!validateProductPatch({ status: 'nope' }).ok);
  assert.ok(validateVariantPatch({ priceMinor: 500, sku: null }).ok);
  assert.ok(!validateVariantPatch({ optionValues: {} }).ok);
  assert.ok(!validateVariantPatch({ initialStock: 5 }).ok);
  const opts = [{ name: 'Size', values: ['S'] }];
  assert.ok(validateVariantCreate({ optionValues: { Size: 'S' }, priceMinor: 100 }, opts).ok);
  assert.ok(!validateVariantCreate({ optionValues: { Size: 'Q' }, priceMinor: 100 }, opts).ok);
});

it('inventory rules', () => {
  const lvl = { onHand: 10, reserved: 4 };
  assert.equal(available(lvl), 6);
  assert.deepEqual(planAdjustment(lvl, 5), { ok: true, onHand: 15 });
  assert.deepEqual(planAdjustment(lvl, -6), { ok: true, onHand: 4 });
  const cut = planAdjustment(lvl, -7);                                       // would dip into reserved units
  assert.ok(!cut.ok && cut.error.includes('6'));
  assert.ok(!planAdjustment(lvl, 0).ok);
  assert.ok(!planAdjustment(lvl, 1.5).ok);
  assert.equal(canReserve(lvl, 6, false), true);
  assert.equal(canReserve(lvl, 7, false), false);
  assert.equal(canReserve(lvl, 7, true), true);                              // backorder allowed
  assert.equal(canReserve(lvl, 0, true), false);
  assert.equal(canReserve(lvl, -1, true), false);
  assert.equal(transition('active', 'commit'), 'committed');
  assert.equal(transition('active', 'release'), 'released');
  assert.equal(transition('active', 'expire'), 'expired');
  for (const s of ['committed', 'released', 'expired'] as const) assert.equal(transition(s, 'commit'), null); // settle once only
  const levels = [
    { locationId: 'a', onHand: 2, reserved: 0, isDefault: true },
    { locationId: 'b', onHand: 20, reserved: 5, isDefault: false },
  ];
  assert.equal(pickLocation(levels, 2, false), 'a');        // default has enough
  assert.equal(pickLocation(levels, 5, false), 'b');        // default too small, b has 15 free
  assert.equal(pickLocation(levels, 50, false), null);
  assert.equal(pickLocation(levels, 50, true), 'a');        // backorder lands on the default location
  assert.equal(pickLocation([], 1, true), null);
  assert.ok(validateAdjust({ delta: -3, reason: 'damaged', note: ' broken ' }).ok);
  assert.ok(!validateAdjust({ delta: 0, reason: 'received' }).ok);
  assert.ok(!validateAdjust({ delta: 1.5, reason: 'received' }).ok);
  assert.ok(!validateAdjust({ delta: 5, reason: 'sold' }).ok);               // "sold" is only created by checkout
  assert.ok(!validateAdjust({ delta: 5, reason: 'received', idempotencyKey: 'short' }).ok);
  assert.ok(!validateAdjust({ delta: 10_000_000, reason: 'received' }).ok);
});

it('collections and storefront grids', () => {
  const c = validateCollection({ title: 'Summer Sale' });
  assert.ok(c.ok && c.value.handle === 'summer-sale' && c.value.published === undefined);
  assert.ok(!validateCollection({}).ok);
  assert.ok(validateCollection({ published: true }, true).ok);
  assert.ok(!validateCollection({ published: 'yes' }, true).ok);
  assert.ok(!validateProductIds('x').ok);
  const ids = validateProductIds(['a', 'b', 'a']);
  assert.ok(ids.ok && ids.value.length === 2);

  let n = 0; const id = () => 'g' + ++n;
  const reg = new ComponentRegistry(CORE_COMPONENTS);
  let doc: PageDocument = { schemaVersion: 1, id: 'p', root: reg.create('page', id) };
  const sec = reg.create('section', id); doc = insertNode(doc, reg, doc.root.id, 0, sec);
  const mk = (collection: unknown, limit: unknown) => { const g = reg.create('product-grid', id); g.props = { collection, limit }; return g; };
  doc = insertNode(doc, reg, sec.id, 0, mk('summer', 4));
  doc = insertNode(doc, reg, sec.id, 1, mk('summer', 12));
  doc = insertNode(doc, reg, sec.id, 2, mk('', 9999));
  doc = insertNode(doc, reg, sec.id, 3, mk(undefined, 'abc'));
  const need = collectGridCollections(doc);
  assert.equal(need.get('summer'), 12);
  assert.equal(need.get('all'), 48);
  assert.equal(need.size, 2);
  let big = doc;
  for (let i = 0; i < 30; i++) big = insertNode(big, reg, sec.id, 0, mk('c' + i, 4));
  assert.ok(collectGridCollections(big).size <= 10);
});
