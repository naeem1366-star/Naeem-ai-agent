// Only copy is translated; IDs in the game protocol are locale-independent.
const dictionaries = {
  fa: {
    title: {
      orders: 'سفارش‌های شهر',
      hub: 'زندگی در ایما',
      daily: 'کارهای امروز',
      bank: 'بانک سپیدار',
      home: 'خانهٔ من',
      shop: 'بازارچهٔ کندو',
      jobs: 'دفتر مشاغل',
      team: 'باغ همگانی',
      guide: 'بلدِ شهر',
      site: 'ایستگاه شهری',
      progress: 'مسیر رشد من',
      places: 'گردش در محله‌ها',
      deed: 'سند ملک',
      estate: 'بازار املاک',
      confirm: 'تأیید درخواست',
      visitShop: 'بازدید از همسایه',
      report: 'گزارش فعالیت',
      statement: 'ریز تراکنش',
    },
  },
};
export const strings = (lang) => dictionaries[lang] || dictionaries.fa;
