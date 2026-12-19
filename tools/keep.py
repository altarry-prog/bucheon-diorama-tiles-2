"""조각 지도 보관 도우미 (2026-12-19).

공개 가지(gh-pages)에는 방향마다 최신 한 판만 둔다(휴대폰 지도가 읽는 곳). main 은 도구·설정만. 옛 그림은 Release 에 하루 한 판(그날의 마지막 판)씩
방향별 zip 으로 남기고, 다시 그릴 때마다 기록.csv 에 한 줄(그린 시각·방향·찍은 사이트 판·보관 묶음)을 더한다.
기록.csv 의 사이트 판 번호만 있으면 bucheon-diorama-site 의 그 판을 다시 찍어 어떤 판이든 되살릴 수 있다.

사용:
  python3 tools/keep.py old  <방향...>   # 처음 한 번: main 의 지난 기록에서 날짜별 마지막 판을 꺼내 out/ 에 zip, 기록.csv 만들기
  python3 tools/keep.py day  <방향...>   # 덮어쓰기 직전: 지금 판이 오늘 이전 날짜면 그 판을 out/ 에 zip(그날 마지막 판)
  python3 tools/keep.py add  <방향...>   # 덮어쓴 뒤: 새 판을 기록.csv 에 한 줄씩
zip 이름 = Release 태그 이름: tiles-<방향>-<YYYY-MM-DD>.zip
"""
import csv, datetime as dt, os, subprocess, sys, zipfile

KST = dt.timezone(dt.timedelta(hours=9))
LOG = '기록.csv'
HEAD = ['그린시각', '방향', '사이트판', '보관묶음']
OUT = os.environ.get('KEEP_OUT', 'out')   # 보관 zip 을 둘 곳(절대 경로 가능)


def sh(*a):
    return subprocess.run(a, check=True, capture_output=True, text=True).stdout


def now():
    return dt.datetime.now(KST)


def read_log():
    if not os.path.exists(LOG):
        return []
    with open(LOG, encoding='utf-8') as f:
        return list(csv.DictReader(f))


def write_log(rows):
    with open(LOG, 'w', encoding='utf-8', newline='') as f:
        w = csv.DictWriter(f, fieldnames=HEAD)
        w.writeheader()
        w.writerows(rows)


def zip_dir(d, name):
    os.makedirs(OUT, exist_ok=True)
    p = os.path.join(OUT, name + '.zip')
    with zipfile.ZipFile(p, 'w', zipfile.ZIP_STORED) as z:   # jpg 라 다시 압축하지 않음
        for root, _, files in os.walk(d):
            for fn in sorted(files):
                full = os.path.join(root, fn)
                z.write(full, full)
    return p


def site_version(d):
    try:
        return open(os.path.join(d, 'site-version.txt'), encoding='utf-8').read().strip()
    except OSError:
        return ''


def cmd_old(azs):
    """main 의 지난 기록(전체 fetch 필요)에서 방향·날짜별 마지막 판을 zip 으로."""
    rows = []
    for az in azs:
        out = sh('git', 'log', '--format=%H %cI', 'HEAD', '--', f'{az}/meta.json').split('\n')
        last = {}   # 날짜 → (시각, sha), git log 는 최신부터라 처음 본 것이 그날 마지막
        for line in out:
            if not line.strip():
                continue
            sha, iso = line.split()
            t = dt.datetime.fromisoformat(iso).astimezone(KST)
            day = t.date().isoformat()
            if day not in last:
                last[day] = (t, sha)
        for day, (t, sha) in sorted(last.items()):
            tag = f'tiles-{az}-{day}'
            p = os.path.join(OUT, tag + '.zip')
            os.makedirs(OUT, exist_ok=True)
            subprocess.run(['git', 'archive', '--format=zip', '-0', '-o', p, sha, str(az)], check=True)
            try:
                ver = sh('git', 'show', f'{sha}:{az}/site-version.txt').strip()
            except subprocess.CalledProcessError:
                ver = ''
            rows.append({'그린시각': t.strftime('%Y-%m-%d %H:%M'), '방향': str(az), '사이트판': ver, '보관묶음': tag})
            print('옛 판', tag, ver, os.path.getsize(p) // 1048576, 'MB')
    rows.sort(key=lambda r: (r['그린시각'], r['방향']))
    old = read_log()
    seen = {(r['그린시각'], r['방향']) for r in old}
    write_log(old + [r for r in rows if (r['그린시각'], r['방향']) not in seen])


def cmd_day(azs):
    """지금 본문의 판이 오늘 이전에 그린 것이면, 그날의 마지막 판이므로 보관."""
    rows = read_log()
    today = now().date().isoformat()
    for az in azs:
        mine = [r for r in rows if r['방향'] == str(az)]
        if not mine or not os.path.isdir(str(az)):
            continue
        r = mine[-1]
        day = r['그린시각'][:10]
        if day >= today or r['보관묶음']:
            continue
        tag = f'tiles-{az}-{day}'
        zip_dir(str(az), tag)
        for o in mine:   # 같은 날 앞서 보관한 판은 이 판으로 바뀜(Release 에서 덮어씀)
            if o['보관묶음'] == tag:
                o['보관묶음'] = ''
        r['보관묶음'] = tag
        print('하루 한 판 보관', tag)
    write_log(rows)


def cmd_add(azs):
    rows = read_log()
    t = now().strftime('%Y-%m-%d %H:%M')
    for az in azs:
        rows.append({'그린시각': t, '방향': str(az), '사이트판': site_version(str(az)), '보관묶음': ''})
    write_log(rows)


if __name__ == '__main__':
    cmd, azs = sys.argv[1], sys.argv[2:]
    {'old': cmd_old, 'day': cmd_day, 'add': cmd_add}[cmd](azs)
