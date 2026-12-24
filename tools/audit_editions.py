"""Compare every shipped expansion entry to the local flattened source export.

Run from the repository root, passing the directory used by build-dnd5r-guide.cjs
and the 2014 PHB spell export. Only factual fields are included in the report.
"""
import argparse
from collections import Counter
import json
from pathlib import Path
import re
import shutil
import subprocess
import tempfile

import openpyxl

APP = Path('frontend/src/dnd5r')
REPORT = Path('docs/edition-index.md')
ALIASES = {
    '造水/枯水术': '造水术/枯水术', '捕获打击': '诱捕打击', '变巨术/缩小术': '变巨/缩小术',
    '野兽知觉': '野兽感官', '守卫刻纹': '守卫刻文', '汲血之触': '吸血鬼之触',
    '高级幻影': '高等幻影', '唤起亡灵': '唤起死灵', '预置幻象': '预置幻影',
}
SCHOOLS = dict(zip('ACDEINTV', '防护 咒法 预言 惑控 幻术 死灵 变化 塑能'.split()))
UNITS = dict(zip('action bonus reaction minute hour day round feet miles unlimited touch sight self instant permanent special year'.split(),
                 '动作 附赠动作 反应 分钟 小时 日 轮 尺 里 无限 触及 视线 自身 立即 解除 特殊 年'.split()))


def read(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))


def require(condition, *detail):
    if not condition:
        raise ValueError(' '.join(map(str, detail)))


def measure(data):
    unit = data.get('type', data.get('unit'))
    return str(data.get('number', data.get('amount', ''))) + UNITS[unit]


def check_classic(row, raw):
    _, job, name, level, school, time, distance, components, duration, body, ritual, focus, _ = row
    check = lambda result, field: require(result, job, name, field)
    check(level == raw['level'] and school == SCHOOLS[raw['school']], '环阶或学派')
    check((ritual == '是') == bool(raw.get('meta', {}).get('ritual')), '仪式')
    check((focus == '是') == any(x.get('concentration') for x in raw['duration']), '专注')
    time = re.sub('[ 个次]', '', time).split('，')[0]
    check(time == '或'.join(map(measure, raw['time'])), '施法时间 ' + time)
    actual = re.sub(r'[\s，]|专注|至多|最多|最长|(?:直至|直到)被?|或被?触发', '', duration)
    actual = actual.replace('天', '日').replace('一', '1').replace('驱散', '解除')
    expected = '或'.join(measure(x.get('duration', x)) for x in raw['duration'])
    check(actual == expected, f'持续时间 {actual} / {expected}')
    distance = distance.replace(' ', '').replace('触碰', '触及').replace('英里', '里')
    distance = re.sub('视野内?', '视线', distance)
    if raw['range']['type'] not in ('point', 'special'):
        check('自身' in distance, '范围起点')
        distance = re.sub(r'[^\d尺里]', '', distance)
    check(distance == measure(raw['range'].get('distance', raw['range'])), '距离 ' + distance)
    flags = components.split('（')[0].split('(')[0].replace('言语', 'V').replace('姿势', 'S').replace('材料', 'M')
    check(re.sub('[^VSM]', '', flags) == ''.join(i.upper() for i in 'vsm' if raw['components'].get(i)), '成分')
    check(body and not re.search(r'undefined|\{@|NaN', body), '正文')


def regenerate(raw):
    # Regenerate into an isolated directory, never into the developer's working tree.
    with tempfile.TemporaryDirectory() as tmp:
        dst = Path(tmp)
        (dst / APP).mkdir(parents=True)
        (dst / 'tools').mkdir()
        for name in ['catalog.json', 'progression.json']:
            shutil.copy(APP / name, dst / APP)
        for name in ['build-dnd5r-books', 'build-dnd5r-guide', 'proofread-dnd5r', 'dnd5r-descriptions']:
            shutil.copy(Path('tools') / (name + '.cjs'), dst / 'tools')
        for name in ['books', 'guide']:
            subprocess.run(['node', 'tools/build-dnd5r-' + name + '.cjs', str(raw.resolve())],
                           cwd=dst, check=True, stdout=subprocess.PIPE)
        for name in ['books', 'guideData', 'spellDescriptions', 'ruleDescriptions']:
            file = APP / (name + '.json')
            require(read(file) == read(dst / file), '与指定来源重新生成的结果不同', file)


def review(raw, phb):
    data = read(APP / 'books.json')
    text = read(APP / 'ruleDescriptions.json')
    spells = read(APP / 'spellDescriptions.json')
    details = read(APP / 'guideData.json')['details']
    registry = read(raw / 'spells-index.json')
    originals = read(phb)['spell']
    for source in {'XPHB'} | {s['source'] for s in data['spells']}:
        originals += read(raw / registry[source])['spell']
    index = {(s['source'].upper(), s['name']): s for s in originals}
    require(len(index) == len(originals), '来源书中存在同名冲突')
    rows = list(openpyxl.load_workbook('data/法术.xlsx', read_only=True)['spells'].values)[1:]
    classic = {}
    for row in rows:
        name = row[2]
        source = 'PHB' if row[-1] in [None, 'TCE-optional'] else row[-1].upper()
        spell = index[source, ALIASES.get(name, name)]
        check_classic(row, spell)
        require(classic.setdefault(name, spell) == spell, '职业法表来源冲突', name)
    revised = {}
    for entry in read(APP / 'progression.json')['spells'] + data['spells']:
        name = entry['name']
        spell = index[entry.get('source', 'XPHB').upper(), name]
        require(name not in revised and spells.get(name) and details[name][2], '缺失或重名', name)
        if name in classic:
            require(classic[name]['ENG_name'] == spell['ENG_name'], '同名异义', name)
        revised[name] = spell
    report = ['# 收录条目逐项核对索引', '',
              '由工具按本地书目导出核对。每行表示校验过的结构和来源，不代表全文逐句勘误。'
              '旧法表的 TCE 可选标识只改变职业使用权。法术按书号和名称查找，旧译名显式映射。', '',
              '## 法术', '',
              '核对 5E 的环阶、学派、施法时间、距离、成分、持续时间、专注、仪式和正文完整性。'
              '5R 按来源重建法术和说明后比对。两版来源不同须独立使用各版正文，即使表格字段一样也可能有不同效果。', '',
              '| 名称 | 5E 来源 | 5R 来源 | 5E 环阶、持续时间 | 5R 环阶、持续时间 |',
              '|---|---|---|---|---|']
    for name in sorted(classic.keys() | revised.keys()):
        a, b = classic.get(name, {}), revised.get(name, {})
        old = next((r for r in rows if r[2] == name), None)
        before = f'{old[3]} · {old[8]}' if old else '—'
        after = f'{b["level"]} · {details[name][2]}' if b else '—'
        report.append(f"| {name} | {a.get('source', '—')} | {b.get('source', '—')} | {before} | {after} |")
    report += ['', '## 5R 扩展条目', '', '按来源重建书目、前置条件、授法、特性及正文。'
               '子职列出项目适配后的职业等级。', '', '| 类别 | 书号 | 名称 | 核对项 |', '|---|---|---|---|']
    for group, kind in [('paths', '子职'), ('feats', '专长'), ('races', '物种'), ('backgrounds', '背景'), ('plans', '新增方案')]:
        for x in sorted(data[group], key=lambda x: (x['source'], x['name'])):
            name = x['name']
            if group != 'races':
                require(text[kind].get(name), kind, name)
            if group == 'paths':
                fields = []
                for level, items in x['levels'].items():
                    for item in items:
                        key = name + '/' + item
                        require(any(line.startswith(name + ' · ') and level + ' 级' in line for line in text['特性'][key].splitlines()), key, level)
                    fields.append(level + ' 级 ' + '、'.join(items))
                info = x['job'] + ' · ' + ' / '.join(fields)
                for grants in x['grants'].values():
                    for names in grants.values():
                        require(set(names) <= revised.keys(), name, names)
            elif group == 'feats':
                info = '、'.join(x['benefits']) or '效果与前置条件'
            elif group == 'races':
                for trait in x['traits']:
                    require(text['物种特性'].get(name + '/' + trait), name, trait)
                info = '、'.join(x['traits'])
            elif group == 'backgrounds':
                info = '、'.join([x['feat'], *x['skills'], x['tool']])
            else:
                info = '奇械师 ' + str(x['level']) + ' 级'
            report.append(f"| {kind} | {x['source']} | {name} | {info.replace('|', ' / ')} |")
    print(len(rows), '5E class rows,', len(classic), 'names,', len(revised), '5R spells,',
          len(classic.keys() & revised.keys()), 'shared names')
    print(Counter(x['source'] for x in classic.values()))
    return '\n'.join(report) + '\n'


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('phb', type=Path)
    parser.add_argument('--write', action='store_true')
    args = parser.parse_args()
    result = review(args.source, args.phb)
    regenerate(args.source)
    if args.write:
        REPORT.write_text(result, encoding='utf-8')
    else:
        require(REPORT.read_text(encoding='utf-8') == result, '请检查索引差异')
