// Second Look: one sample Bill from upload to Dispute Letter, on the live site.
// Each capture run starts one Sandcovery sandbox (about 45 s) and makes two
// Claude calls (read the bill, word the letter). Nothing is stored, so there is
// no reset recipe.
import {fileURLToPath} from 'node:url';

const BASE = 'https://3000-d-6a70686f7879504f6f4f4772.proxy.boxlite.ai';
const SAMPLE_PDF = fileURLToPath(new URL('../../public/sample-bill.pdf', import.meta.url));

const center = (selector) => async (page) => {
  await page.locator(selector).first().evaluate((el) => el.scrollIntoView({block: 'center'}));
};

export default {
  title: 'Second Look',
  template: 'walkthrough',
  colorScheme: 'light',
  brand: '#b42318',
  caption: {theme: 'pill', size: 'md', position: 'bottom', highlight: 'wipe'},

  intro: {
    title: 'Second Look',
    subtitle: 'A second pair of eyes on your medical bill',
    layout: 'split',
    script:
      "Hi, this is Second Look. If you've ever opened a medical bill, seen a wall of codes, and just paid it, this one's for you. I'll upload a bill, show you what it catches, and finish with a letter you can actually send.",
  },
  outro: {
    title: 'Second Look',
    subtitle: 'Try it with the sample bill',
    url: 'github.com/SebAustin/second-look',
    script:
      "That's Second Look. Today it reads text PDFs of US itemized bills, and Medicare's rules are a guide, since your insurer may follow different ones. Grab the sample bill and try it. Thanks for watching.",
  },

  scenes: [
    {
      id: 's1-home',
      prepare: async (page) => {
        await page.goto(`${BASE}/`, {waitUntil: 'domcontentloaded'});
        await page.waitForSelector('aside[aria-label="Findings"]');
        await center('table')(page);
      },
      settleMs: 1500,
      target: 'table',
      action: 'none',
      zoom: 1.12,
      script:
        "Here's the home page, with a sample bill already checked. The red rows are errors. The blue one is a price worth arguing about.",
    },
    {
      id: 's2-upload',
      media: 'clip',
      prepare: async (page) => {
        await page.goto(`${BASE}/check`, {waitUntil: 'domcontentloaded'});
        await page.waitForSelector('#bill');
      },
      settleMs: 1000,
      record: async (page, rec) => {
        await rec.moveTo('#bill');
        await page.setInputFiles('#bill', SAMPLE_PDF);
        await rec.pause(900);
        await rec.click('#upload-heading ~ form button[type=submit], form button[type=submit]');
        await rec.pause(6000); // show the live stages for a few seconds
        await rec.skipWhile(async () => {
          await page.waitForSelector('#review-heading', {timeout: 120_000});
        });
        await rec.pause(800);
      },
      script:
        "Let's check a real file. I'll pick a PDF and upload it. It never opens on my server. Sandcovery starts a throwaway sandbox, reads the PDF in there with the network cut off, and then destroys the whole machine.",
    },
    {
      id: 's3-receipt',
      prepare: center('[aria-label="Sandbox Receipt"]'),
      settleMs: 800,
      target: '[aria-label="Sandbox Receipt"]',
      action: 'none',
      zoom: 1.5,
      script:
        "And here's the receipt for that sandbox. When it was created, when it was destroyed, and how it was isolated.",
    },
    {
      id: 's4-review',
      media: 'clip',
      prepare: center('#review-heading'),
      settleMs: 800,
      record: async (page, rec) => {
        await rec.moveTo('#review-heading ~ * input >> nth=0');
        await rec.pause(5000);
        await rec.click('section[aria-labelledby="review-heading"] > button');
        await rec.skipWhile(async () => {
          await page.waitForSelector('#result-heading', {timeout: 60_000});
        });
        await page.locator('aside[aria-label="Findings"]').evaluate((el) => el.scrollIntoView({block: 'center'}));
        await rec.pause(1500);
      },
      script:
        "Claude turned the text into lines, and I get to compare them with the paper before anything else happens. They look right, so I'll run the checks. That part is plain rule code, and the model has no say in what counts as a problem.",
    },
    {
      id: 's5-findings',
      media: 'clip',
      settleMs: 600,
      record: async (page, rec) => {
        const item = (n) => `aside[aria-label="Findings"] li >> nth=${n}`;
        await rec.moveTo(item(0));
        await rec.pause(2600);
        await rec.moveTo(item(1));
        await rec.pause(3600);
        await rec.moveTo(item(2));
        await rec.pause(3200);
      },
      script:
        'Four findings. A blood test billed twice. A sugar test charged next to the panel that already includes it. And twelve units of an injection where Medicare allows eight.',
    },
    {
      id: 's6-price',
      prepare: async (page) => {
        const last = page.locator('aside[aria-label="Findings"] li').last();
        await last.evaluate((el) => el.scrollIntoView({block: 'center'}));
        await last.hover();
        // the cross-check arrives from an outside server a moment after the audit
        await page.waitForFunction(
          () => /\$33\.07[\s\S]*\$33\.07/.test(document.querySelector('aside[aria-label="Findings"] li:last-child')?.textContent ?? ''),
          null,
          {timeout: 20_000},
        ).catch(() => {});
      },
      settleMs: 800,
      target: 'aside[aria-label="Findings"] li:last-child',
      action: 'none',
      zoom: 1.55,
      script:
        'This one is my favorite. The chest X-ray costs twelve times the Medicare rate. That is legal, so it is marked "Negotiable". And the app went to the Wellknown index, found a live Medicare fee server, and got the same thirty-three dollars and seven cents.',
    },
    {
      id: 's7-choose',
      media: 'clip',
      prepare: center('aside[aria-label="Findings"]'),
      settleMs: 600,
      record: async (page, rec) => {
        const box = (n) => `aside[aria-label="Findings"] input[type=checkbox] >> nth=${n}`;
        await rec.click(box(0));
        await rec.pause(500);
        await rec.click(box(2));
        await rec.pause(500);
        await rec.click(box(3));
        await rec.pause(700);
        await rec.click('section[aria-labelledby="letter-heading"] > button');
        await rec.skipWhile(async () => {
          await page.waitForSelector('#letter-text', {timeout: 60_000});
        });
        await page.locator('#letter-text').evaluate((el) => el.scrollIntoView({block: 'center'}));
        await rec.moveTo('#letter-heading');
        await rec.pause(1500);
      },
      script:
        "Now I choose what to fight. Nothing is ticked for me. I'll take these three and ask for the letter.",
    },
    {
      id: 's8-letter',
      prepare: center('#letter-text'),
      settleMs: 800,
      target: '#letter-text',
      action: 'none',
      zoom: 1.2,
      script:
        "Claude words it, then code checks the draft. Every dollar has to come from a finding, and it can't accuse anyone of anything. I can copy it or print it. There's no send button, and that's deliberate.",
    },
    {
      id: 's9-stack',
      prepare: async (page) => {
        await page.goto(`${BASE}/`, {waitUntil: 'domcontentloaded'});
        await page.waitForSelector('footer');
        await center('footer')(page);
      },
      settleMs: 1200,
      target: 'footer',
      action: 'none',
      zoom: 1.15,
      script:
        'The whole site runs in one BoxLite box. The same audit is also an MCP server, so other agents can call it.',
    },
  ],
};
