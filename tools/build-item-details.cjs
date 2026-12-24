// Build 2014 starting item details from the same local export used for 5R.
// Never use the XPHB version as a fallback for a PHB pack or tool.
const fs = require('node:fs')
const path = require('node:path')
const read = (name) => JSON.parse(fs.readFileSync(path.join(process.argv[2], name + '.json'), 'utf8'))
function lines(value) {
  if (typeof value === 'string')
    return value.replace(/\{@(\w+) ([^{}]*)\}/g, (_, tag, data) => {
      const [name, , display] = data.split('|')
      return tag === 'dc' ? 'DC ' + name : tag === 'item' ? '[' + name + ']' : display || name
    })
  if (Array.isArray(value)) return value.map(lines).filter(Boolean).join('\n')
  if (value?.items) return value.items.map(lines).filter(Boolean).join('、')
  if (value?.entries || value?.entry)
    return (value.name ? '【' + lines(value.name) + '】' : '') + lines(value.entries || value.entry)
  return ''
}
const data = {}
for (const x of [...read('items-base').baseitem, ...read('items').item]) {
  if (x.source !== 'PHB' || x.weapon || x.armor) continue
  const code = x.type?.split('|')[0]
  const info = [
    x.value != null && '价格 ' + x.value + ' 铜币',
    x.weight != null && '重量 ' + x.weight + ' 磅',
    x.page && '玩家手册第 ' + x.page + ' 页',
  ]
    .filter(Boolean)
    .join(' · ')
  const text = [
    lines(x.entries),
    code === 'INS' && '乐器。与演奏有关的属性检定可按相应乐器熟练加入熟练加值。',
    code === 'AT' && '工匠工具。能运用该工具熟练时，在相关属性检定中加入熟练加值。',
  ]
    .filter(Boolean)
    .join('\n')
  if (info || text) data[x.name] = [info, text]
}
if (JSON.stringify(data).includes('{@')) throw Error('Unresolved references')
fs.writeFileSync('frontend/src/utils/classicItems.json', JSON.stringify(data, null, 2) + '\n')
console.log(Object.keys(data).length, '2014 items')
