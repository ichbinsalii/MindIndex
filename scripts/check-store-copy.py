"""Checks store copy against App Store / Play limits. Run: python3 scripts/check-store-copy.py"""
COPY = {
    'subtitle.en': ('Track your own baseline', 30, 'chars'),
    'subtitle.tr': ('Kendi referansına göre takip', 30, 'chars'),
    'promo.en': ('Short daily tasks for reaction, attention, working memory and processing speed, compared only with your own earlier results. Private, on-device, no account.', 170, 'chars'),
    'promo.tr': ('Tepki, dikkat, çalışma belleği ve işlem hızı için kısa günlük görevler. Yalnızca kendi önceki sonuçlarınla karşılaştırılır. Cihazında kalır, hesap gerekmez.', 170, 'chars'),
    'keywords.en': ('reaction time,attention,working memory,focus,cognitive,self tracking,n-back,routine,journal', 100, 'bytes'),
    'keywords.tr': ('tepki süresi,dikkat,çalışma belleği,odak,bilişsel,takip,günlük,rutin', 100, 'bytes'),
    'play.short.en': ('Short daily tasks, beside your own earlier results only. Private, on-device.', 80, 'chars'),
    'play.short.tr': ('Kısa günlük görevler, yalnızca kendi sonuçlarının yanında. Cihazında kalır.', 80, 'chars'),
}
bad = 0
for k, (text, limit, unit) in COPY.items():
    n = len(text.encode('utf-8')) if unit == 'bytes' else len(text)
    ok = n <= limit
    bad += not ok
    print(f"{'ok ' if ok else 'OVER'} {k:14} {n:3}/{limit} {unit}")
raise SystemExit(1 if bad else 0)
