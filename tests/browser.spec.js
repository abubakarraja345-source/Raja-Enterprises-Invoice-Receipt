import { test, expect } from '@playwright/test';
import { createCanvas } from '@napi-rs/canvas';
import fs from 'node:fs/promises';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
const button = (p, name) => p.getByRole('button', { name, exact: true }).first();
async function open(p) {
  p.on('pageerror', (err) => console.error(err));
  await p.addInitScript(() => {
    window.print = () => (window.printReady = true);
  });
  const external = [];
  p.on('request', (r) => {
    if (/^https?:/.test(r.url()) && !r.url().startsWith('http://127.0.0.1:4173/'))
      external.push(r.url());
  });
  p.on('close', () => expect(external).toEqual([]));
  await p.goto('/');
  await button(p, 'Create Invoice').click({ timeout: 10000 });
}
async function fill(p) {
  for (const [id, value] of Object.entries({
    'customer-name': 'Sample Co',
    'item-desc-0': 'Sample service',
    'item-qty-0': '2.5',
    'item-price-0': '12.50',
  }))
    await p.locator('#' + id).fill(value);
}
async function download(p, name) {
  const [d] = await Promise.all([
    p.waitForEvent('download', { timeout: 8000 }),
    button(p, name).click(),
  ]);
  return fs.readFile(await d.path());
}
async function extract(buffer, label) {
  const pdf = await getDocument({ data: new Uint8Array(buffer), useSystemFonts: true }).promise;
  let text = '';
  const sheet = label && createCanvas(160 * pdf.numPages, 227);
  for (let n = 1; n <= pdf.numPages; n++) {
    const page = await pdf.getPage(n);
    if (sheet) {
      const small = createCanvas(160, 227);
      await page.render({
        canvasContext: small.getContext('2d'),
        viewport: page.getViewport({ scale: 160 / page.view[2] }),
      }).promise;
      sheet.getContext('2d').drawImage(small, (n - 1) * 160, 0);
    }
    expect(page.view[2]).toBeCloseTo(595, -1);
    const items = (await page.getTextContent()).items.filter((i) => i.str?.trim());
    expect(items.length).toBeGreaterThan(1);
    for (const i of items) {
      expect(
        i.transform[5] > 0 &&
          i.transform[5] < 843 &&
          i.transform[4] >= 0 &&
          i.transform[4] + i.width < 598,
      ).toBeTruthy();
    }
    text += items.map((i) => i.str).join(' ');
  }
  if (sheet)
    await fs.writeFile(test.info().outputPath(label + '.png'), sheet.toBuffer('image/png'));
  await pdf.destroy();
  return text;
}
test('workflow, drafts, saved actions, print and offline', async ({ page: p, context }) => {
  await open(p);
  await button(p, 'Download PDF').click();
  await expect(p.getByText(/Save a valid invoice/)).toBeVisible();
  await fill(p);
  await button(p, 'Add Item').click();
  await button(p, 'Remove item 2').click();
  await p.locator('#discount-value').fill('5');
  await p.locator('#vat-toggle').check({ force: true });
  await p.locator('#amount-received').fill('10');
  await p.locator('#invoice-template').selectOption('minimal');
  await button(p, 'Saved Invoices').click();
  await p.reload();
  await button(p, 'Create Invoice').click();
  await expect(p.locator('#customer-name')).toHaveValue('Sample Co');
  await button(p, 'Save Invoice').click();
  await expect(button(p, 'Update Invoice')).toBeVisible();
  const pdf = await extract(await download(p, 'Download PDF'));
  expect(pdf).toContain('£31.50');
  expect(pdf).toContain('Partially Paid');
  await p.locator('#customer-name').fill('Updated Co');
  await button(p, 'Home').click();
  await p.reload();
  await button(p, 'Create Invoice').click();
  await expect(p.locator('#customer-name')).toHaveValue('Updated Co');
  await p.locator('#amount-received').fill('31.50');
  await button(p, 'Update Invoice').click();
  await expect(p.getByText(/Updated RE-000001 successfully/)).toBeVisible();
  expect(await extract(await download(p, 'Download PDF'))).toContain('Paid');
  await button(p, 'Saved Invoices').click();
  await p.getByLabel('Search invoices').fill('Updated');
  await button(p, 'Paid').click();
  await button(p, 'View RE-000001').click();
  await p.keyboard.press('Escape');
  await button(p, 'Print RE-000001').click();
  await p.waitForFunction(() => window.printReady);
  const print = await extract(await p.pdf({ preferCSSPageSize: true }));
  expect(print).toContain('Updated Co');
  expect(print).not.toContain('Saved Invoices');
  await button(p, 'Edit RE-000001').click();
  await button(p, 'Saved Invoices').click();
  await button(p, 'Duplicate RE-000001').click();
  await button(p, 'Delete RE-000002').click();
  await button(p, 'Delete Invoice').click();
  await expect(button(p, 'Delete RE-000002')).toHaveCount(0);
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await context.setOffline(true);
  await p.reload();
  await expect(button(p, 'Edit RE-000001')).toBeVisible();
});
test('responsive layout', async ({ page: p }) => {
  await open(p);
  await fill(p);
  for (const width of [320, 375, 390, 768, 1024, 1440, 844]) {
    await p.setViewportSize({ width, height: width === 844 ? 390 : 850 });
    if (width < 1024) await button(p, 'Preview').click();
    expect(
      await p.evaluate(() => document.documentElement.scrollWidth),
      String(width),
    ).toBeLessThanOrEqual(width);
    if (width < 1024) await button(p, 'Edit').click();
  }
});
test('two tabs cannot issue the same number', async ({ context, page: p }) => {
  await open(p);
  const q = await context.newPage();
  await open(q);
  await Promise.all([fill(p), fill(q)]);
  await q.locator('#invoice-number').fill(' re-000001 ');
  await Promise.all([p, q].map((tab) => button(tab, 'Save Invoice').click()));
  await expect
    .poll(
      async () =>
        (await button(q, 'Update Invoice').count()) + (await button(p, 'Update Invoice').count()),
    )
    .toEqual(1);
});

test('settings, backups, images, sharing fallback and paginated documents', async ({ page: p }) => {
  await p.addInitScript(() => {
    navigator.share = () => Promise.reject(Error());
    navigator.canShare = () => false;
  });
  await open(p);
  await button(p, 'Settings').click();
  for (const [id, value] of Object.entries({
    'bank-holder': 'Test Only',
    'bank-account': '00000000',
    'bank-sort': '00-00-00',
    'bank-instructions': 'Instructions '.repeat(370) + 'BANKEND',
    'biz-address': 'Sample Street '.repeat(32),
  }))
    await p.locator('#' + id).fill(value);
  for (const f of await p.locator('input[type=file]').all()) {
    if ((await f.getAttribute('accept'))?.includes('image')) {
      await f.setInputFiles('public/pwa-192x192.png');
      await expect(f.locator('xpath=../../..').locator('img').first()).toHaveAttribute(
        'src',
        /^data:image\/png/,
      );
    }
  }
  await button(p, 'Save Settings').click();
  await expect(p.getByText('Business settings saved locally.')).toBeVisible();
  await button(p, 'Create Invoice').click();
  await fill(p);
  await button(p, 'Save Invoice').click();
  await expect(button(p, 'Update Invoice')).toBeVisible();
  await download(p, 'Share');
  await button(p, 'Settings').click();
  const data = JSON.parse((await download(p, 'Export JSON Backup')).toString());
  expect(data.settings.logo && data.settings.signature).toBeTruthy();
  const seed = data.invoices[0];
  data.invoices = [];
  for (const template of ['classic', 'minimal', 'elegant'])
    for (const count of [1, 30, 100]) {
      const id = data.invoices.length + 1;
      const total = count * 31.25;
      data.invoices.push({
        ...seed,
        id,
        template,
        invoiceNumber: 'TEST-' + id,
        includeSignature: true,
        showBankDetails: true,
        customer: { ...seed.customer, address: 'Test Road '.repeat(40) },
        total,
        subtotal: total,
        balanceDue: total,
        notes: 'Example '.repeat(450) + 'NOTESEND',
        items: Array.from({ length: count }, (_, i) => ({
          ...seed.items[0],
          id: String(i),
          description: 'ROW' + String(i).padStart(3, '0') + ' ' + 'Sample '.repeat(16),
        })),
      });
    }
  await p
    .locator('input[type=file]')
    .last()
    .setInputFiles({
      name: 'test.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(data)),
    });
  await button(p, 'Restore Backup').click();
  await expect(p.getByText(/Restored 9 invoices/)).toBeVisible();
  await button(p, 'Saved Invoices').click();
  for (const i of data.invoices) {
    const pdf = await extract(
      await download(p, 'Download PDF ' + i.invoiceNumber),
      i.invoiceNumber,
    );
    for (const item of i.items) expect(pdf.includes('ROW' + item.id.padStart(3, '0'))).toBe(true);
    expect(pdf).toContain('£' + i.total.toLocaleString('en-GB', { minimumFractionDigits: 2 }));
    expect(pdf).toContain('BANKEND');
    expect(pdf).toContain('NOTESEND');
    expect(pdf).toContain('00000000');
    if (i.items.length === 100) {
      await p.evaluate(() => (window.printReady = false));
      await button(p, 'Print ' + i.invoiceNumber).click();
      await p.waitForFunction(() => window.printReady);
      const printed = await extract(
        await p.pdf({ preferCSSPageSize: true }),
        'print-' + i.template,
      );
      expect(printed).toContain('ROW099');
      expect(printed).toContain('BANKEND');
      await p.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    }
  }
});

test('mobile preview, modal print, cancellation and destructive guards', async ({ page: p }) => {
  await p.addInitScript(() => {
    navigator.canShare = () => true;
    navigator.share = async () => {
      window.shared = true;
      throw new DOMException('Cancelled', 'AbortError');
    };
  });
  await open(p);
  await fill(p);
  await p.setViewportSize({ width: 375, height: 812 });
  await button(p, 'Save Invoice').click();
  await expect(button(p, 'Update Invoice')).toBeVisible();
  await button(p, 'Preview').click();
  await button(p, 'Print').click();
  await p.waitForFunction(() => window.printReady);
  await expect(p.locator('#invoice-print-area')).toHaveCount(1);
  await p.evaluate(() => {
    window.dispatchEvent(new Event('afterprint'));
    window.printReady = false;
  });
  let downloads = 0;
  p.on('download', () => downloads++);
  await button(p, 'Share').click();
  await p.waitForFunction(() => window.shared);
  await expect(button(p, 'Download PDF')).toBeEnabled();
  expect(downloads).toEqual(0);
  await button(p, 'Saved').click();
  await button(p, 'View').click();
  await button(p.locator('[role=dialog]'), 'Print').click();
  await p.waitForFunction(() => window.printReady);
  await p.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await p.keyboard.press('Escape');
  await button(p, 'Settings').click();
  await button(p, 'Clear All Data').click();
  await p.keyboard.press('Escape');
  await expect(p.getByRole('dialog')).toHaveCount(0);
  await button(p, 'Clear All Data').click();
  await button(p, 'Yes, Clear Everything').click();
  await expect(p.getByText(/All local invoices, drafts/)).toBeVisible();
});

test('choose status before pricing, change it before save and reopen a receipt as unpaid', async ({
  page: p,
}) => {
  await open(p);
  const group = p.getByRole('group', { name: 'Quick payment status toggle' });
  const unpaid = button(group, 'Unpaid'),
    paid = button(group, 'Paid');
  await expect(unpaid).toHaveAttribute('aria-pressed', 'true');
  await paid.click();
  await fill(p);
  await expect(p.locator('#amount-received')).toHaveValue('31.25');
  await unpaid.click();
  await expect(unpaid).toHaveAttribute('aria-pressed', 'true');
  await button(p, 'Save Invoice').click();
  await expect(button(p, 'Update Invoice')).toBeVisible();
  await expect(unpaid).toHaveAttribute('aria-pressed', 'true');
  await button(p, 'Receipt').click();
  await paid.click();
  await button(p, 'Update Invoice').click();
  await expect(p.getByText(/Updated RE-000001 successfully/)).toBeVisible();
  await button(p, 'Saved Invoices').click();
  p.once('dialog', (d) => d.accept());
  await button(p, 'Mark Unpaid').click();
  await expect(button(p, 'Mark Paid')).toBeVisible();
  await button(p, 'Edit RE-000001').click();
  await expect(unpaid).toHaveAttribute('aria-pressed', 'true');
  await expect(p.getByRole('heading', { name: /Edit Invoice RE-000001/ })).toBeVisible();
});

test('numeric columns and VAT share their headings and amount edge', async ({ page: p }) => {
  await open(p);
  await fill(p);
  await p.locator('#discount-value').fill('5');
  await p.locator('#vat-toggle').check({ force: true });
  await p.locator('#amount-received').fill('10');
  for (const template of ['classic', 'minimal', 'elegant']) {
    await p.locator('#invoice-template').selectOption(template);
    const figures = p.locator('.' + template + '-paper .invoice-figures:visible').first();
    await expect(figures.locator('.invoice-total-row')).toHaveCount(6);
    const edges = await figures.evaluate((block) => {
      function right(cell) {
        const range = document.createRange();
        range.selectNodeContents(cell);
        return range.getBoundingClientRect().right;
      }
      return {
        headers: [...block.querySelectorAll('th')].slice(1).map(right),
        values: [...block.querySelectorAll('td')].slice(1).map(right),
        totals: [...block.querySelectorAll('.invoice-total-row span:last-child')].map(right),
      };
    });
    edges.values.forEach((x, i) => expect(Math.abs(x - edges.headers[i])).toBeLessThan(1));
    edges.totals.forEach((x) => expect(Math.abs(x - edges.headers[2])).toBeLessThan(1));
  }
});
