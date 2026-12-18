/* Which board is open: Meta or TikTok.

   One page serves both. The tabs at the top switch between them: the plain address is the
   Meta board, and ?board=tiktok is the TikTok board. Each board has its own tickets, settings,
   matrix ticks and performance data, stored under its own key, so nothing on one can
   overwrite the other.

   Everything that differs between the two platforms lives in this file: the sheet tab it
   mirrors, the copy fields, the UTM pattern, and how an Ads Manager export is read. */

window.JawdaPlatform = (function () {
  'use strict';

  const SHARED_OPTIONS = {
    funnel: ['Upper', 'Mid', 'Lower'],
    creativeType: ['Studio', 'Lifestyle', 'Influencer / UGC', 'Brand Story', 'Detail / Fabric', 'Mix'],
    formatType: ['Video', 'Static', 'Flexible', 'GIF', 'Carousel'],
    ai: ['Non-AI', 'AI']
  };

  const PROFILES = {
    meta: {
      key: 'meta',
      tab: 'Meta',
      platform: 'Meta',
      // boardKey comes from js/config.js for Meta, so the existing board keeps its tickets.
      boardKey: null,
      localKey: 'jawda-ads-board-v1',
      sortKey: 'jawda-sort',
      boardName: 'SILIBI Meta Ads Max Vol. 3',
      sheetTab: 'SILIBI Meta Ads Max Vol. 3',
      firstId: 1142,
      exportName: 'jawda-meta-ads',
      description: "Kanban board for Jawda's Meta ad creative pipeline, from brief to published ad.",
      utm: 'meta',
      utmLabel: 'UTM link for Meta',
      utmSheet: 'UTM Link for Meta',
      utmAliases: [],
      creativeLinks: [
        { key: 'canvaLandscape', label: 'Canva 1920 x 1080', placeholder: 'Canva link for the landscape creative' },
        { key: 'canvaSquare', label: 'Canva 1080 x 1080', placeholder: 'Canva link for the square creative' }
      ],
      creativeChip: 'Canva',
      // Meta character guidance. Primary text truncates at roughly 125 characters
      // on mobile; headlines are safest under 40.
      copyNote: 'counters show the safe length before Meta truncates',
      copyFields: [
        { key: 'primaryOne', sheet: 'Primary One', label: 'Primary text one', area: true, limit: 125, limitNote: 'Hook first, credential mid, tagline close' },
        { key: 'primaryTwo', sheet: 'Primary Two', label: 'Primary text two', area: true, limit: 125 },
        { key: 'headlineOne', sheet: 'Headline One', label: 'Headline one', limit: 40 },
        { key: 'headlineTwo', sheet: 'Headline Two', label: 'Headline two', limit: 40 }
      ],
      extraFields: [],
      options: Object.assign({
        angle: ['SILIBI', 'Autumn Season', 'Summer Season', 'Natural Fibres', 'Sale', 'Try Jawda',
          'In-House Factory', 'Affordability', 'Nursing-Friendly', 'Pregnancy', 'Homepage', 'DPA'],
        product: ['Autumn Collection', 'Summer Collection', 'Homepage', 'Natural Fibres', 'Classic Sale',
          'Lantern Sleeve Top', 'Mock Neck Jumper Abaya', 'Collar Top', 'Covered Button Jacket',
          'Side Button Dress', 'Tassel Abaya', 'Ruched Slit Dress', 'Notch Collar Top',
          'Linen Cotton Wrap Top', 'Layered Two-Piece', 'Button Sleeve Abaya', 'Shirt Collar Abaya',
          'Lace Abaya', 'Lace Top and Skirt', 'Wave Open Abaya', 'Wrap Skirt', 'Linen Cotton Skirt',
          'Striped Kimono', 'Kaftan', 'Pleated Tie Dress', 'Print Abaya', 'Print Top', 'Prints', 'NA']
      }, SHARED_OPTIONS),
      // Ad performance from a Meta ad-level export. One record per ticket ID, split into
      // Core and EU: an ad name ending "– Copy" (or "– Copy 2", "– Copy 3") is the EU version.
      metrics: {
        label: 'Meta data',
        segments: [{ key: 'core', label: 'Core' }, { key: 'eu', label: 'EU' }],
        segmentOf: function (adName) { return /\s*(?:–|—|-|â€“|â€”)\s*Copy(?:\s*\d+)?\s*$/i.test(adName) ? 'eu' : 'core'; },
        rate: { key: 'ftir', label: 'FTIR', decimals: 0 },
        columns: {
          name: [/^ad name$/i],
          campaign: [/^campaign name$/i],
          spend: [/^amount spent/i],
          roas: [/^purchase roas/i],
          cpa: [/^cost per purchase/i],
          rate: [/^ftir$/i],
          revenue: [/^purchases conversion value/i],
          purchases: [/^purchases$/i],
          impressions: [/^impressions$/i],
          clicks: [],
          from: [/^reporting starts$/i],
          to: [/^reporting ends$/i],
          day: [],
          adId: [/^ad id$/i]
        },
        noSpend: 'No "Amount spent" column found.',
        noName: 'Could not find an "Ad name" column. Export the Ads table from Ads Manager as CSV.',
        how: 'In Ads Manager set the date range, open the Ads tab, then Reports, Export table data, CSV. Drop the file in as it comes. Ads are matched to tickets by the #ID at the start of the ad name; a name ending "– Copy" counts as EU. Each upload replaces the previous figures with the new period.',
        placeholder: 'Reporting starts,Reporting ends,Ad name,...',
        askWindow: false
      }
    },

    tiktok: {
      key: 'tiktok',
      tab: 'TikTok',
      platform: 'TikTok',
      boardKey: 'tiktok-vol3',
      localKey: 'jawda-ads-board-tiktok-v1',
      sortKey: 'jawda-sort-tiktok',
      boardName: 'TikTok Ads Max Vol. 3',
      sheetTab: 'TikTok Ads Max Vol. 3',
      firstId: 1001,
      exportName: 'jawda-tiktok-ads',
      description: "Kanban board for Jawda's TikTok ad creative pipeline, from brief to published ad.",
      utm: 'tiktok',
      utmLabel: 'UTM link for TikTok',
      // The TikTok tab was copied from the Meta one and still carries its header.
      utmSheet: 'UTM Link for Meta',
      utmAliases: ['UTM Link for TikTok', 'UTM Link'],
      creativeLinks: [
        { key: 'canvaLandscape', label: 'Creative file', placeholder: 'Drive or Canva link for the 9:16 video' },
        { key: 'canvaSquare', label: 'Second creative file', placeholder: 'Alternative cut or cover image, if there is one' }
      ],
      creativeChip: 'Creative',
      // TikTok's standard ad text limit is 100 characters. Spark posts can run longer,
      // but the caption is cut short in the feed.
      copyNote: 'TikTok takes one ad text per ad; the counter shows the 100 character limit',
      copyFields: [
        { key: 'textOne', sheet: 'Text One', label: 'Text one', area: true, limit: 100, limitNote: 'Hook first. Sentence case, no hype' },
        { key: 'textTwo', sheet: 'Text Two', label: 'Text two', area: true, limit: 100 },
        { key: 'textThree', sheet: 'Text Three', aliases: ['Tet Three'], label: 'Text three', area: true, limit: 100 },
        { key: 'textFour', sheet: 'Text Four', aliases: ['Tet Four'], label: 'Text four', area: true, limit: 100 },
        { key: 'textFive', sheet: 'Text Five', aliases: ['Tet Five'], label: 'Text five', area: true, limit: 100 }
      ],
      // Fields the TikTok board adds to the ticket (exported after the sheet's own columns).
      extraFields: [
        { key: 'vsaProducts', sheet: 'VSA Products', label: 'Catalogue products for the VSA ad', area: true,
          placeholder: 'Products or colourways to tag. One SKU per colourway, in a mid size' }
      ],
      options: Object.assign({
        angle: ['SILIBI', 'Autumn Season', 'Summer Season', 'Natural Fibres', 'Sale', 'Try Jawda',
          'Factory', 'Pregnancy', 'Mum'],
        product: ['Autumn Collection', "Spring Summer'26", 'Homepage', 'Natural Fibres', 'Black Friday Sale',
          'Bishop Sleeve Abaya', 'Button Sleeve Abaya', 'Collar Top', 'Covered Button Jacket',
          'Covered Button Open Abaya', 'Covered Button Top', 'Frog Button Open Abaya', 'Lantern Sleeve Top',
          'Notch Collar Top', 'Ruched Slit Dress', 'Side Button Dress', 'Tassel Abaya', 'Tie Front Abaya',
          'Tie Shirt Dress']
      }, SHARED_OPTIONS),
      // Ad performance from TikTok Ads Manager. One record per ticket ID, split by campaign:
      // the Catalogue VSA campaign and the manual (Non-Smart) prospecting campaign.
      metrics: {
        label: 'TikTok data',
        segments: [{ key: 'vsa', label: 'VSA' }, { key: 'manual', label: 'Manual' }],
        segmentOf: function (adName, campaign) {
          if (/catalog|vsa/i.test(campaign || '')) return 'vsa';
          return /^#?\s*\d{3,5}\s+VSA\b/i.test(adName) ? 'vsa' : 'manual';
        },
        rate: { key: 'ctr', label: 'CTR', decimals: 2, fromClicks: true, percentColumn: true },
        columns: {
          name: [/^ad name$/i],
          campaign: [/^campaign name$/i],
          spend: [/^(total )?cost$/i, /^amount spent/i, /^spend$/i],
          roas: [/(purchase|payment).*roas/i, /roas/i],
          cpa: [/^cost per (purchase|complete payment|payment completion)/i, /^cpa$/i],
          rate: [/^ctr \(destination\)$/i, /^ctr/i],
          revenue: [/(purchase|complete payment|payment completion)s?.*value/i],
          purchases: [/^(total )?(purchases?|complete payments?|payment completions?)( \(.*\))?$/i, /^conversions$/i],
          impressions: [/^impressions?$/i],
          clicks: [/^clicks \(destination\)$/i, /^clicks/i],
          from: [/^reporting starts$/i],
          to: [/^reporting ends$/i],
          day: [/^(date|day|by day)$/i],
          adId: [/^ad id$/i]
        },
        noSpend: 'No "Cost" column found. Add Cost to the columns in Ads Manager before exporting.',
        noName: 'Could not find an "Ad name" column. Export the Ad tab from TikTok Ads Manager as CSV.',
        how: 'In TikTok Ads Manager set the date range, open the Ad tab, and make sure the columns include Ad name, Campaign name, Cost, Impressions, Clicks, and the website purchase count and ROAS. Then Export, CSV. Ads are matched to tickets by the #ID at the start of the ad name; ads in the Catalogue VSA campaign count as VSA, everything else as Manual. Each upload replaces the previous figures with the new period.',
        placeholder: 'Ad name,Campaign name,Cost,Impressions,...',
        askWindow: true
      }
    }
  };

  let asked = '';
  try { asked = (new URLSearchParams(window.location.search).get('board') || '').toLowerCase(); } catch (e) { asked = ''; }
  const active = PROFILES[asked] || PROFILES.meta;

  // Address of a board, keeping the page where it is.
  function href(key) { return key === 'meta' ? './' : './?board=' + key; }

  return Object.assign({}, active, {
    list: Object.keys(PROFILES).map(function (k) { return { key: k, tab: PROFILES[k].tab, href: href(k) }; }),
    href: href
  });
})();
