/* Yen buying power: official index levels only. Do not estimate or fill gaps.
 * CPI values were read from the 2020-base national annual-average item file
 * (columns named below). Each value's comment gives the table, URL and period.
 * Base year for every index on this page: 2020 annual average = 100.
 * Comparison period: calendar-year annual average 2015 vs calendar-year annual average 2025
 * (the latest full year in that CPI file, published 2026-01-23). Not a monthly index.
 */
var YBP_DATA = {
  updated: "2026-12-12",
  baseLabel: "2020 annual average = 100（2020年基準、2020年平均＝100）",
  periodFrom: "2015",
  periodTo: "2025",
  periodKind: "annual average（年平均）",
  defaultYen: 10000,
  cpi: {
    publisher: "総務省統計局",
    table: "2020年基準消費者物価指数 長期時系列データ 品目別価格指数 全国 年平均 表1 品目別価格指数（1970年～最新年）",
    url: "https://www.e-stat.go.jp/stat-search/files?stat_infid=000032103938",
    csv: "https://www.e-stat.go.jp/stat-search/file-download?statInfId=000032103938&fileKind=1",
    resultsPage: "https://www.stat.go.jp/data/cpi/sokuhou/nen/index-z.html",
    home: "https://www.stat.go.jp/data/cpi/",
    published: "2026-01-23",
    surveyYear: "2025"
  },
  wages: {
    publisher: "厚生労働省",
    survey: "毎月勤労統計調査",
    table: "毎月勤労統計調査 年平均結果の推移（2025（令和7）年分結果確報）",
    url: "https://www.mhlw.go.jp/toukei/itiran/roudou/monthly/r07/25cr/dl/sankou25cr.pdf",
    resultsPage: "https://www.mhlw.go.jp/toukei/itiran/roudou/monthly/r07/25cr/25cr.html",
    home: "https://www.mhlw.go.jp/toukei/list/30-1.html",
    published: "2026-02-25",
    scope: "調査産業計、事業所規模5人以上、就業形態計、現金給与総額。指数は各年1〜12月の単純平均。2020年平均＝100。",
    /* 現金給与総額指数, 就業形態計. 2015 annual average 99.1, 2025 annual average 111.7.
       Table: 年平均結果の推移（2025年分結果確報）「現金給与総額指数（調査産業計、事業所規模５人以上）」.
       URL: https://www.mhlw.go.jp/toukei/itiran/roudou/monthly/r07/25cr/dl/sankou25cr.pdf
       Period: calendar-year annual averages 2015 and 2025. Published 2026-02-25. */
    nominal: { ja: "名目賃金指数（現金給与総額）", en: "Nominal wage index (total cash earnings)", index2015: 99.1, indexLatest: 111.7 },
    /* 実質賃金指数 deflated by CPI excluding imputed rent (the survey's 実質賃金).
       2015 annual average 101.3, 2025 annual average 98.0.
       Table: 年平均結果の推移（2025年分結果確報）「実質賃金指数（現金給与総額）」
       「持家の帰属家賃を除く総合」による実質化, 調査産業計、事業所規模５人以上.
       URL: https://www.mhlw.go.jp/toukei/itiran/roudou/monthly/r07/25cr/dl/sankou25cr.pdf
       Period: calendar-year annual averages 2015 and 2025. Published 2026-02-25. */
    real: { ja: "実質賃金指数（持家の帰属家賃を除く総合で実質化）", en: "Real wage index (deflated by CPI less imputed rent)", index2015: 101.3, indexLatest: 98.0 },
    /* Same table, column 「総合」による実質化. 2015 annual average 100.9, 2025 annual average 99.8.
       URL: https://www.mhlw.go.jp/toukei/itiran/roudou/monthly/r07/25cr/dl/sankou25cr.pdf
       Period: calendar-year annual averages 2015 and 2025. Published 2026-02-25. */
    realAllItems: { ja: "実質賃金指数（総合で実質化）", en: "Real wage index (deflated by all-items CPI)", index2015: 100.9, indexLatest: 99.8 }
  },
  /* Aggregates from the same CPI table. Not sorted with the everyday items. */
  overall: {
    /* 総合, group code 0001. 2015 annual average 98.2, 2025 annual average 111.9.
       Table: 品目別価格指数（1970年～最新年）, 全国 年平均, 2020年基準.
       URL: https://www.e-stat.go.jp/stat-search/files?stat_infid=000032103938
       Period: calendar-year annual averages 2015 and 2025. Published 2026-01-23.
       Matches the 2025 annual release: 総合 111.9 (https://www.stat.go.jp/data/cpi/sokuhou/nen/index-z.html). */
    allItems: { id: "cpi-all", ja: "総合", en: "All items", code: "0001", index2015: 98.2, indexLatest: 111.9 },
    /* 生鮮食品を除く総合, code 0161. 2015 annual average 98.5, 2025 annual average 111.2.
       Table: 品目別価格指数（1970年～最新年）, 全国 年平均, 2020年基準.
       URL: https://www.e-stat.go.jp/stat-search/files?stat_infid=000032103938
       Period: calendar-year annual averages 2015 and 2025. Published 2026-01-23.
       Matches the 2025 annual release: 生鮮食品を除く総合 111.2. */
    lessFresh: { id: "cpi-core", ja: "生鮮食品を除く総合", en: "All items, less fresh food", code: "0161", index2015: 98.5, indexLatest: 111.2 },
    /* 持家の帰属家賃を除く総合, code 0163. 2015 annual average 97.8, 2025 annual average 114.0.
       Table: 品目別価格指数（1970年～最新年）, 全国 年平均, 2020年基準.
       URL: https://www.e-stat.go.jp/stat-search/files?stat_infid=000032103938
       Period: calendar-year annual averages 2015 and 2025. Published 2026-01-23.
       This is the deflator the Monthly Labour Survey uses for its main real-wage index. */
    lessImputedRent: { id: "cpi-ex-rent", ja: "持家の帰属家賃を除く総合", en: "All items, less imputed rent", code: "0163", index2015: 97.8, indexLatest: 114.0 }
  },
  /* Everyday items. There is no single CPI column named only うるち米; the basket
   * publishes うるち米Ａ and うるち米Ｂ, so both are included and neither is averaged.
   * 牛乳 uses item code 1303, not the 牛乳 group (code 0018), whose 2015 index differs.
   * 電気代 and 民営家賃 item rows match their group rows in this file; the item code is stored.
   * 鉄道運賃（ＪＲ） group (code 0179) is not used; the item under it, 普通運賃（ＪＲ） code 7527, is.
   */
  items: [
    /* うるち米Ａ, item code 1001. 2015 annual average 89.8, 2025 annual average 203.3.
       Table: 品目別価格指数（1970年～最新年）, 全国 年平均, 2020年基準. Official English: Non-glutinous rice-A.
       URL: https://www.e-stat.go.jp/stat-search/files?stat_infid=000032103938
       Period: calendar-year annual averages 2015 and 2025. Published 2026-01-23. */
    { id: "rice-a", ja: "うるち米Ａ", en: "Non-glutinous rice A", code: "1001", index2015: 89.8, indexLatest: 203.3 },
    /* うるち米Ｂ, item code 1002. 2015 annual average 85.1, 2025 annual average 206.9.
       Table: 品目別価格指数（1970年～最新年）, 全国 年平均, 2020年基準. Official English: Non-glutinous rice-B.
       URL: https://www.e-stat.go.jp/stat-search/files?stat_infid=000032103938
       Period: calendar-year annual averages 2015 and 2025. Published 2026-01-23. */
    { id: "rice-b", ja: "うるち米Ｂ", en: "Non-glutinous rice B", code: "1002", index2015: 85.1, indexLatest: 206.9 },
    /* 鶏卵, item code 1341. 2015 annual average 99.4, 2025 annual average 139.7.
       Table: 品目別価格指数（1970年～最新年）, 全国 年平均, 2020年基準. Official English: Hen eggs.
       URL: https://www.e-stat.go.jp/stat-search/files?stat_infid=000032103938
       Period: calendar-year annual averages 2015 and 2025. Published 2026-01-23. */
    { id: "eggs", ja: "鶏卵", en: "Hen eggs", code: "1341", index2015: 99.4, indexLatest: 139.7 },
    /* 食パン, item code 1021. 2015 annual average 98.8, 2025 annual average 126.8.
       Table: 品目別価格指数（1970年～最新年）, 全国 年平均, 2020年基準. Official English: White bread.
       URL: https://www.e-stat.go.jp/stat-search/files?stat_infid=000032103938
       Period: calendar-year annual averages 2015 and 2025. Published 2026-01-23. */
    { id: "bread", ja: "食パン", en: "White bread", code: "1021", index2015: 98.8, indexLatest: 126.8 },
    /* 牛乳, item code 1303 (not group 0018). 2015 annual average 96.6, 2025 annual average 122.4.
       Table: 品目別価格指数（1970年～最新年）, 全国 年平均, 2020年基準. Official English: Fresh milk.
       URL: https://www.e-stat.go.jp/stat-search/files?stat_infid=000032103938
       Period: calendar-year annual averages 2015 and 2025. Published 2026-01-23. */
    { id: "milk", ja: "牛乳", en: "Fresh milk", code: "1303", index2015: 96.6, indexLatest: 122.4 },
    /* キャベツ, item code 1401. 2015 annual average 108.2, 2025 annual average 137.5.
       Table: 品目別価格指数（1970年～最新年）, 全国 年平均, 2020年基準. Official English: Cabbage.
       URL: https://www.e-stat.go.jp/stat-search/files?stat_infid=000032103938
       Period: calendar-year annual averages 2015 and 2025. Published 2026-01-23. */
    { id: "cabbage", ja: "キャベツ", en: "Cabbage", code: "1401", index2015: 108.2, indexLatest: 137.5 },
    /* 電気代, item code 3500. 2015 annual average 101.4, 2025 annual average 118.1.
       Table: 品目別価格指数（1970年～最新年）, 全国 年平均, 2020年基準. Official English: Electricity.
       URL: https://www.e-stat.go.jp/stat-search/files?stat_infid=000032103938
       Period: calendar-year annual averages 2015 and 2025. Published 2026-01-23. */
    { id: "electricity", ja: "電気代", en: "Electricity", code: "3500", index2015: 101.4, indexLatest: 118.1 },
    /* 都市ガス代, item code 3600. 2015 annual average 111.2, 2025 annual average 119.6.
       Table: 品目別価格指数（1970年～最新年）, 全国 年平均, 2020年基準. Official English: Gas, manufactured & piped.
       URL: https://www.e-stat.go.jp/stat-search/files?stat_infid=000032103938
       Period: calendar-year annual averages 2015 and 2025. Published 2026-01-23. */
    { id: "city-gas", ja: "都市ガス代", en: "City gas (manufactured and piped)", code: "3600", index2015: 111.2, indexLatest: 119.6 },
    /* プロパンガス, item code 3612. 2015 annual average 97.7, 2025 annual average 116.1.
       Table: 品目別価格指数（1970年～最新年）, 全国 年平均, 2020年基準. Official English: Liquefied propane.
       URL: https://www.e-stat.go.jp/stat-search/files?stat_infid=000032103938
       Period: calendar-year annual averages 2015 and 2025. Published 2026-01-23. */
    { id: "lp-gas", ja: "プロパンガス", en: "Liquefied propane", code: "3612", index2015: 97.7, indexLatest: 116.1 },
    /* 普通運賃（ＪＲ）, item code 7527, the item under 鉄道運賃（ＪＲ）. 2015 annual average 97.7, 2025 annual average 102.3.
       Table: 品目別価格指数（1970年～最新年）, 全国 年平均, 2020年基準. Official English on the item cell: (ordinary fares), parent Railway fares (JR).
       URL: https://www.e-stat.go.jp/stat-search/files?stat_infid=000032103938
       Period: calendar-year annual averages 2015 and 2025. Published 2026-01-23. */
    { id: "jr", ja: "普通運賃（ＪＲ）", en: "JR ordinary fare", code: "7527", index2015: 97.7, indexLatest: 102.3 },
    /* 一般路線バス代, item code 7050. 2015 annual average 97.1, 2025 annual average 114.1.
       Table: 品目別価格指数（1970年～最新年）, 全国 年平均, 2020年基準. Official English: Fixed route bus fares.
       URL: https://www.e-stat.go.jp/stat-search/files?stat_infid=000032103938
       Period: calendar-year annual averages 2015 and 2025. Published 2026-01-23. */
    { id: "bus", ja: "一般路線バス代", en: "Fixed-route bus fare", code: "7050", index2015: 97.1, indexLatest: 114.1 },
    /* 民営家賃, item code 3000. 2015 annual average 100.9, 2025 annual average 100.7.
       Table: 品目別価格指数（1970年～最新年）, 全国 年平均, 2020年基準. Official English: House rent, private.
       URL: https://www.e-stat.go.jp/stat-search/files?stat_infid=000032103938
       Period: calendar-year annual averages 2015 and 2025. Published 2026-01-23. */
    { id: "rent", ja: "民営家賃", en: "Private rent", code: "3000", index2015: 100.9, indexLatest: 100.7 }
  ]
};
if (typeof module !== "undefined") module.exports = YBP_DATA;
