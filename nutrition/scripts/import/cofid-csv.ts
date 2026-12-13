// McCance and Widdowson's The Composition of Foods Integrated Dataset (CoFID, UK) as the CSV that
// `npm run import:csv` reads. The workbook keeps each group of nutrients on its own sheet; this
// joins them by food code into one row a food, values per 100 g, nutrient codes as headers.
//
//   npx tsx scripts/import/cofid-csv.ts <McCance_Widdowsons_..._2021.xlsx> > seed/cofid-2021.csv
//
// Download: https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid
// Public Health England (2021), Open Government Licence v3.0. "N" (not measured) stays empty, "Tr"
// (a trace) is passed on as "tr".
import readXlsxFile from 'read-excel-file/node'

// sheet, column code (the workbook's second header row) -> nutrient code
const COLUMNS: [string, string, string][] = [
  ['Proximates', 'KCALS', 'energy'], ['Proximates', 'KJ', 'energy_kj'],
  ['Proximates', 'PROT', 'protein'], ['Proximates', 'FAT', 'fat'], ['Proximates', 'CHO', 'carbohydrate'],
  ['Proximates', 'TOTSUG', 'sugars'], ['Proximates', 'STAR', 'starch'], ['Proximates', 'AOACFIB', 'fibre'],
  ['Proximates', 'SATFOD', 'saturated_fat'], ['Proximates', 'MONOFOD', 'monounsaturated_fat'],
  ['Proximates', 'POLYFOD', 'polyunsaturated_fat'], ['Proximates', 'FODTRANS', 'trans_fat'],
  ['Proximates', 'CHOL', 'cholesterol'], ['Proximates', 'WATER', 'water'], ['Proximates', 'ALCO', 'alcohol'],
  ['Inorganics', 'NA', 'sodium'], ['Inorganics', 'K', 'potassium'], ['Inorganics', 'CA', 'calcium'],
  ['Inorganics', 'MG', 'magnesium'], ['Inorganics', 'P', 'phosphorus'], ['Inorganics', 'FE', 'iron'],
  ['Inorganics', 'CU', 'copper'], ['Inorganics', 'ZN', 'zinc'], ['Inorganics', 'MN', 'manganese'],
  ['Inorganics', 'SE', 'selenium'], ['Inorganics', 'I', 'iodine'],
  ['Vitamins', 'RETEQU', 'vitamin_a'], ['Vitamins', 'VITD', 'vitamin_d'], ['Vitamins', 'VITE', 'vitamin_e'],
  ['Vitamins', 'VITK1', 'vitamin_k'], ['Vitamins', 'THIA', 'vitamin_b1'], ['Vitamins', 'RIBO', 'vitamin_b2'],
  ['Vitamins', 'NIAC', 'vitamin_b3'], ['Vitamins', 'VITB6', 'vitamin_b6'], ['Vitamins', 'VITB12', 'vitamin_b12'],
  ['Vitamins', 'FOLT', 'vitamin_b9'], ['Vitamins', 'PANTO', 'vitamin_b5'], ['Vitamins', 'BIOT', 'vitamin_b7'],
  ['Vitamins', 'VITC', 'vitamin_c'],
]
// the main food groups, by the first letter of the group code
const GROUPS: Record<string, string> = {
  A: 'Cereals and cereal products', B: 'Milk and milk products', C: 'Eggs and egg dishes', D: 'Vegetables',
  F: 'Fruit', G: 'Nuts and seeds', H: 'Herbs and spices', J: 'Fish and fish products', M: 'Meat and meat products',
  O: 'Fats and oils', P: 'Beverages', Q: 'Alcoholic beverages', S: 'Sugars, preserves and snacks',
  W: 'Soups, sauces and miscellaneous foods',
}

const file = process.argv[2]
if (!file) { console.error('usage: tsx scripts/import/cofid-csv.ts <CoFID workbook.xlsx>'); process.exit(1) }
const sheets = await readXlsxFile(file)
type Food = { name: string; group: string; v: Record<string, string> }
const foods = new Map<string, Food>()
const cell = (x: unknown) => (x === null || x === undefined ? '' : String(x).trim())
for (const { sheet, data } of sheets) {
  const want = COLUMNS.filter(([s]) => sheet.includes(s))
  if (!want.length) continue
  // row 0: titles, row 1: codes, row 2: long names, then one row a food
  const codes = data[1].map(cell)
  const idx = want.map(([, code, out]) => [codes.indexOf(code), out] as const).filter(([i]) => i >= 0)
  for (const row of data.slice(3)) {
    const id = cell(row[0])
    if (!/^\d{2}-\d+/.test(id)) continue
    const f = foods.get(id) ?? { name: cell(row[1]), group: cell(row[3]), v: {} }
    for (const [i, out] of idx) {
      const raw = cell(row[i])
      if (raw === '' || raw === 'N') continue
      f.v[out] = /^tr$/i.test(raw) ? 'tr' : raw.replace(/[^\d.]/g, '')
    }
    foods.set(id, f)
  }
}
const heads = ['id', 'name', 'category', ...new Set(COLUMNS.map(([, , out]) => out))]
const q = (s: string) => (/[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s)
const lines = [heads.join(',')]
for (const [id, f] of foods) {
  if (!f.name || (f.v.energy === undefined && f.v.energy_kj === undefined)) continue
  lines.push([id, f.name, GROUPS[f.group[0]] ?? '', ...heads.slice(3).map((h) => f.v[h] ?? '')].map(q).join(','))
}
process.stdout.write(lines.join('\n') + '\n')
console.error(`${lines.length - 1} foods`)
