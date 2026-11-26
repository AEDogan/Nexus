"""NSIS kurulum sözleşme metnini üretir (NEX-015).

Kaynak: legal/terms_of_use_en.md + legal/privacy_policy_en.md (yasal metinlerin tek kaynağı).
Çıktı: build/license_en.txt (UTF-8 BOM'lu düz metin; kurulumda İngilizce okutulup onaylatılır).
Çalıştırma: proje kökünde `python scripts/build_license.py` (scripts/pack.cjs paketlemeden önce çağırır).
"""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCES = [ROOT / 'legal' / 'terms_of_use_en.md', ROOT / 'legal' / 'privacy_policy_en.md']
OUT = ROOT / 'build' / 'license_en.txt'


def md_to_text(md: str) -> str:
    lines = []
    for raw in md.splitlines():
        line = raw.rstrip()
        m = re.match(r'^(#{1,6})\s+(.*)$', line)
        if m:
            title = m.group(2).strip()
            lines.append('')
            lines.append(title.upper() if len(m.group(1)) == 1 else title)
            if len(m.group(1)) == 1:
                lines.append('=' * len(title))
            continue
        line = re.sub(r'\*\*(.+?)\*\*', r'\1', line)
        line = re.sub(r'(?<!\*)\*(?!\s)(.+?)\*', r'\1', line)
        line = re.sub(r'\[([^\]]+)\]\(([^)]+)\)', lambda mm: mm.group(1) if mm.group(1) == mm.group(2) else f'{mm.group(1)} ({mm.group(2)})', line)
        line = re.sub(r'`([^`]+)`', r'\1', line)
        line = re.sub(r'^(\s*)[-*]\s+', lambda mm: mm.group(1) + '  - ', line)
        lines.append(line)
    text = '\n'.join(lines)
    return re.sub(r'\n{3,}', '\n\n', text).strip() + '\n'


def main() -> None:
    header = (
        'NEXUS: Your Desktop Hub\n'
        'Please read the Terms of Use and the Privacy Policy below. '
        'By choosing "I Agree" you accept the Terms of Use and confirm that you have read the Privacy Policy.\n'
        'Online: https://aedogan.github.io/nexus-site/terms-of-use/ and https://aedogan.github.io/nexus-site/privacy-policy/\n'
    )
    parts = [header] + [md_to_text(p.read_text(encoding='utf-8')) for p in SOURCES]
    body = ('\n' + '-' * 60 + '\n\n').join(parts)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(body.replace('\n', '\r\n'), encoding='utf-8-sig')
    print(f'{OUT.relative_to(ROOT)}: {len(body)} karakter')


if __name__ == '__main__':
    main()
