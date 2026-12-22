"""python3 src/audio.py ep1 -> Stimmen (ElevenLabs), Wort-Timing, Geraeusche, Musik, Mischung -> build/ep1/{timeline.json,mix.wav}"""
import sys, json, re, os, subprocess, hashlib, base64, wave, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
SR = 44100; ep = sys.argv[1]; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); B = f'{ROOT}/build/{ep}'; os.makedirs(B, exist_ok=True); os.makedirs(f'{ROOT}/voices', exist_ok=True)
E = json.loads(subprocess.check_output(['node', f'{ROOT}/src/export.mjs', ep]))
VO = {None: ('zZZPNceEF6a9KoRZnAWw', 1.16), 'gerda': ('nztoarMvjgs3c0c5DINJ', 1.1), 'ronny': ('5Axpbpycg8qWQ7LexavI', 1.1), 'finn': ('K5ZVtkkBnuPY6YqXs70E', 1.0), 'cop': ('ruSJRhA64v8HAqiqKXVw', 1.12), 'santa': ('5KvpaGteYkNayiswuX2h', 1.1)}
V = E.get('voice') or {}
for k, sp in (V.get('speed') or {}).items(): VO[None if k == 'N' else k] = (VO[None if k == 'N' else k][0], sp)
if V.get('id'): VO[None] = (V['id'], VO[None][1])
NT = V.get('tag', '[energetic]')
def parse(say):
    out, shot = [], 0
    for tok in say.split():
        if tok == '|': shot += 1; continue
        hot = '*' in tok; tok = tok.replace('*', ''); m = re.match(r'^([^=]+)=(.*?)([.,!?:]*)$', tok)
        spoken, cap = (m[1] + m[3], m[2] + m[3]) if m else (tok, tok)
        out.append(dict(sp=spoken, cap=re.sub(r'[.,!:]+$', '', cap).upper(), hot=hot, shot=shot, end=bool(re.search(r'[.!?:,]$', tok))))
    return out
def tts(b):
    vid, sp = VO[b.get('who')]; words = parse(b['say']); txt = ' '.join(w['sp'] for w in words); full = (b.get('tag') or (NT if not b.get('who') else '')) + ' ' + txt
    key = hashlib.md5((vid + full).encode()).hexdigest()[:12]; f = f'{ROOT}/voices/{key}.json'
    if not os.path.exists(f):
        body = json.dumps(dict(text=full.strip(), model_id='eleven_v3', language_code='de', voice_settings=dict(stability=.5, similarity_boost=.8))).encode()
        for k in range(4):
            try:
                r = urllib.request.urlopen(urllib.request.Request(f'https://api.elevenlabs.io/v1/text-to-speech/{vid}/with-timestamps?output_format=mp3_44100_128', body, {'Content-Type': 'application/json'}), timeout=90).read(); open(f, 'wb').write(r); break
            except Exception as e:
                err = getattr(e, 'read', lambda: b'')()[:300]
                import time; time.sleep(2 + 2 * k)
                if k == 3: raise SystemExit(f'TTS {e} {err}')
    d = json.load(open(f)); raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', '-', '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], input=base64.b64decode(d['audio_base64']), capture_output=True).stdout
    x = np.frombuffer(raw, np.float32).copy(); al = d['alignment']; ch = ''.join(al['characters']); st, en = al['character_start_times_seconds'], al['character_end_times_seconds']
    cur = ch.rfind(']') + 1; W = []
    for w in words:
        i = ch.find(w['sp'], cur); assert i >= 0, (w, ch); cur = i + len(w['sp']); W.append([st[i], en[cur - 1]])
    # Pausen kuerzen: stille Stuecke auf max. 0.13 s, Rand komplett weg
    H = 441; n = len(x) // H; e = np.sqrt((x[:n * H].reshape(n, H) ** 2).mean(1)); th = max(e.max() * .035, 1e-4); loud = e > th; keep = np.zeros(n, bool); idx = np.flatnonzero(loud); keep[max(0, idx[0] - 2):idx[-1] + 5] = True; q = 0
    lead = x[int(max(0, W[0][0] - .05) * SR) // 1:][:0]
    for i in range(n):
        q = 0 if loud[i] else q + 1
        if q > (6 if V else 13): keep[i] = False
    keep[: max(0, int(W[0][0] * 100) - 6)] = False  # alles vor dem ersten Wort (Atmer/Tag-Reste)
    cum = np.concatenate([[0], np.cumsum(keep)]) * H / SR; x = x[:n * H].reshape(n, H)[keep].ravel()
    mp = lambda t: float(cum[min(n, int(t * 100))]) / sp
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', f'atempo={sp},highpass=f=80,acompressor=threshold=-20dB:ratio=3:attack=5:release=80', '-f', 'f32le', '-'], input=x.astype(np.float32).tobytes(), capture_output=True).stdout, np.float32).copy()
    rms = np.sqrt((x[np.abs(x) > .02] ** 2).mean()); x *= .17 / rms; x = np.tanh(x * 1.1) / 1.1
    return x, words, [[mp(a), mp(b)] for a, b in W]
with ThreadPoolExecutor(int(os.environ.get("TTS_N", 1))) as p: R = list(p.map(tts, E['beats']))
t = .0; lines, words, shots, sfx, mutes, voice = [], [], [], [], [], []; pollAt = 1e9
for bi, (b, (x, ws, tm)) in enumerate(zip(E['beats'], R)):
    L = len(x) / SR; t0 = t; ns = len(b['shots'])
    if b.get('poll'): pollAt = t0
    first = {}
    for w, (a, z) in zip(ws, tm): first.setdefault(w['shot'], a)
    assert len(first) == ns, (ep, bi, len(first), ns)
    for i, s in enumerate(b['shots']): shots.append(dict(t=round(t0 + (first[i] - .05 if i else 0), 3), b=bi, i=i, sfx=s.get('sfx'), mute=s.get('mute')))
    i = 0; cw = []
    while i < len(ws):
        w, (a, z) = dict(ws[i]), tm[i]
        if i + 1 < len(ws) and not w['end'] and len(w['cap']) <= 4 and len(w['cap']) + len(ws[i + 1]['cap']) <= 11 and ws[i + 1]['shot'] == w['shot'] and w['hot'] == ws[i + 1]['hot']: i += 1; w['cap'] += ' ' + ws[i]['cap']; z = tm[i][1]
        cw.append(dict(t=w['cap'], a=t0 + a, z=t0 + z, hot=w['hot'])); i += 1
    for j, w in enumerate(cw): w['z'] = cw[j + 1]['a'] if j + 1 < len(cw) else t0 + L + .12
    words += cw; H = SR // 30; m = len(x) // H; env = np.sqrt((x[:m * H].reshape(m, H) ** 2).mean(1)); env = np.clip(env / .24, 0, 1) ** .8
    lines.append(dict(t=t0, who=b.get('who'), env=[round(float(v), 2) for v in env])); voice.append((t0, x)); t = t0 + L + (.02 if V else .07) + (b.get('gap') or 0) + (b.get('tail') or 0)
dur = round(t, 3); N = int(dur * SR) + 1
# ---------- Geraeusche (alles selbst synthetisiert) ----------
rg = np.random.default_rng(7); T = lambda d: np.arange(int(d * SR)) / SR; sin = lambda f, tt: np.sin(2 * np.pi * f * tt); noise = lambda d: rg.standard_normal(int(d * SR))
def lp(x, fc): # FFT-Filter
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(X / (1 + (f / fc) ** 4), len(x))
hp = lambda x, fc: x - lp(x, fc)
sweep = lambda f0, f1, tt: np.sin(2 * np.pi * np.cumsum(f0 * (f1 / f0) ** (tt / tt[-1])) / SR)
def sq(notes, d, f=lambda n: 440 * 2 ** ((n - 69) / 12)):
    o = np.zeros(int((len(notes) * d + .5) * SR))
    for i, n in enumerate(notes):
        tt = T(.45); v = sum(sin(f(n) * h, tt) / h for h in (1, 2, 3, 4)) * np.exp(-tt * 6); k = int(i * d * SR); o[k:k + len(v)] += v[:len(o) - k]
    return o
def fx(n):
    tt = T(.6)
    if n == 'pop': tt = T(.12); return sweep(350, 1100, tt) * np.exp(-tt * 28) * .8
    if n == 'ding': tt = T(.9); return (sin(1568, tt) + .5 * sin(3136, tt) + .3 * sin(4230, tt)) * np.exp(-tt * 6) * .35
    if n == 'whoosh': tt = T(.38); return hp(lp(noise(.38), 2600), 350) * np.sin(np.pi * tt / .38) ** 2 * .9
    if n == 'boom': tt = T(1.3); return (sweep(110, 32, tt) * np.exp(-tt * 3) + lp(noise(1.3), 300) * np.exp(-tt * 9) * 1.2) * 1.1
    if n in ('crash', 'slam'): d = 1.1 if n == 'crash' else .5; tt = T(d); return (lp(noise(d), 3500 if n == 'crash' else 900) * np.exp(-tt * (5 if n == 'crash' else 13)) * .9 + sweep(140, 40, tt) * np.exp(-tt * 9))
    if n == 'knock': o = np.zeros(int(.9 * SR)); tt = T(.12); k = (sweep(210, 90, tt) + .5 * lp(noise(.12), 900)) * np.exp(-tt * 35); [o.__setitem__(slice(int(q * SR), int(q * SR) + len(k)), k) for q in (0, .25, .5)]; return o * 1.1
    if n == 'click': tt = T(.2); return (hp(noise(.2), 1500) * np.exp(-tt * 90) + sweep(180, 70, tt) * np.exp(-tt * 25)) * .8
    if n == 'stamp': tt = T(.25); return (lp(noise(.25), 1400) * np.exp(-tt * 30) + sweep(160, 60, tt) * np.exp(-tt * 18)) * .9
    if n == 'tick': tt = T(.08); return sin(2100, tt) * np.exp(-tt * 70) * .8
    if n == 'heart': o = np.zeros(int(.5 * SR)); tt = T(.2); k = sweep(75, 40, tt) * np.exp(-tt * 14); o[:len(k)] += k; o[int(.2 * SR):int(.2 * SR) + len(k)] += k * .7; return o * 1.2
    if n == 'ring': tt = T(.8); return (sin(1050, tt) + sin(1320, tt) + .5 * sin(2650, tt)) * (np.sin(2 * np.pi * 22 * tt) > 0) * np.minimum(1, (0.8 - tt) * 8) * .16
    if n == 'sonar': tt = T(1.1); return sin(980, tt) * np.exp(-tt * 4) * .35
    if n == 'engine': tt = T(1.2); f = 48 + 75 * (tt / 1.2) ** 1.3; ph = np.cumsum(f) / SR; return lp(np.sign(np.sin(2 * np.pi * ph)) + .7 * np.sign(np.sin(2 * np.pi * ph * 1.51)) + .3 * noise(1.2), 750) * np.sin(np.pi * np.minimum(1, tt / 1.2 * .9 + .08)) * .42
    if n == 'brake': tt = T(.55); return (sin(1250 + 90 * np.sin(tt * 70), tt) * .3 + hp(noise(.55), 2500) * .15) * np.exp(-tt * 4)
    if n == 'camera': tt = T(.3); return hp(noise(.3), 1800) * (np.exp(-tt * 60) + np.exp(-np.abs(tt - .1) * 80)) * .7
    if n == 'scratch': tt = T(.42); return hp(lp(noise(.42), 4200), 500) * np.abs(np.sin(tt * 24)) * .75 + sweep(900, 200, tt) * .15
    if n == 'sting': tt = T(.9); return sum(np.sign(sin(f, tt)) for f in (146.8, 174.6, 207.6)) * np.exp(-tt * 4.5) * .15
    if n == 'womp': tt = T(.7); return lp(np.sign(sin(1, np.cumsum(233 - 90 * tt + 6 * np.sin(tt * 40)) / SR)), 900) * np.sin(np.pi * tt / .7) * .4
    if n == 'squeak': tt = T(.22); return sin(1, np.cumsum(900 + 500 * np.sin(tt * 28)) / SR) * np.sin(np.pi * tt / .22) * .25
    if n == 'tada': return sq([67, 67, 72, 76, 79], .09) * .28
    if n == 'choir': tt = T(1.6); return sum(sin(f * (1 + .004 * np.sin(tt * 30 + f)), tt) for f in (261.6, 329.6, 392, 523.3, 784)) * np.minimum(1, tt * 7) * np.exp(-tt * 1.3) * .14
    if n == 'bells': o = np.zeros(int(1.8 * SR)); tt = T(.18); [o.__setitem__(slice(int(q * SR), int(q * SR) + len(tt)), o[int(q * SR):int(q * SR) + len(tt)] + (sin(4200, tt) + sin(5300, tt) + sin(6700, tt)) * np.exp(-tt * 22) * .14) for q in np.arange(0, 1.6, .16)]; return o
    if n == 'siren': tt = T(1.2); return lp(np.sign(sin(1, np.cumsum(np.where((tt * 2.4) % 2 < 1, 440, 587)) / SR)), 1800) * .16
    if n == 'bark': o = np.zeros(int(.5 * SR)); tt = T(.14); k = (lp(np.sign(sin(1, np.cumsum(520 - 1800 * tt) / SR)), 1500) + .4 * lp(noise(.14), 2000)) * np.sin(np.pi * tt / .14); o[:len(k)] += k; o[int(.24 * SR):int(.24 * SR) + len(k)] += k; return o * .5
    if n == 'wrench': tt = T(.4); return lp(np.sign(sin(1, np.cumsum(180 + 220 * tt) / SR)) * (np.sin(tt * 190) > 0) + .4 * noise(.4), 2600) * np.minimum(1, (.4 - tt) * 12) * .3
    if n == 'ratter': tt = T(.42); return hp(lp(noise(.42), 3000), 300) * (np.sin(tt * 260) > .2) * .6
    raise KeyError(n)
mix = np.zeros(N + SR * 3); vb = np.zeros_like(mix)
for a, x in voice: k = int(a * SR); vb[k:k + len(x)] += x
for i, s in enumerate(shots):
    e = shots[i + 1]['t'] if i + 1 < len(shots) else dur; s['end'] = e
    for n, o in s.pop('sfx') or []: o = (e - s['t'] + float(o[3:])) if isinstance(o, str) else o; k = int((s['t'] + o) * SR); y = fx(n); mix[k:k + len(y)] += y * .42
# ---------- Musik: eigene freche Polka-Schleife ----------
m = E['music']; beat = 60 / m['bpm']; mus = np.zeros_like(mix); hz = lambda n: 440 * 2 ** ((n - 69) / 12); r = m['root']; mi = m['mode'] == 'min'
prog = [(0, [0, 3, 7]), (0, [0, 3, 7]), (5, [0, 3, 7]), (7, [0, 4, 7])] if mi else [(0, [0, 4, 7]), (9, [0, 3, 7]), (5, [0, 4, 7]), (7, [0, 4, 7])]
mel = [[12, None, 15, 12, 19, None, 18, 19], [15, 14, 12, None, 7, None, 11, 12], [17, None, 20, 17, 24, 23, 24, None], [19, 18, 19, 14, 11, None, 7, None]] if mi else [[12, 16, 19, None, 21, 19, 16, None], [21, None, 19, 16, 12, None, 16, 14], [17, 21, 24, None, 21, None, 17, 16], [14, None, 19, 14, 11, 14, 19, None]]
def add(a, y, g): k = int(a * SR); y = y[:len(mus) - k]; mus[k:k + len(y)] += y * g
tb = T(.3); bass = {n: (sin(hz(n), tb) + .5 * sin(2 * hz(n), tb) + .2 * sin(3 * hz(n), tb)) * np.exp(-tb * 8) for n in range(30, 70)}; tm_ = T(.35); mar = {n: (sin(hz(n), tm_) + .35 * sin(4 * hz(n), tm_) + .1 * sin(9.2 * hz(n), tm_)) * np.exp(-tm_ * 13) for n in range(48, 100)}
tk = T(.16); kick = sweep(150, 45, tk) * np.exp(-tk * 20); th_ = T(.05); hat = hp(noise(.05), 7000) * np.exp(-th_ * 80); tc = T(.12); clap = hp(lp(noise(.12), 5000), 900) * np.exp(-tc * 32); bell = (sin(4200, tm_) + sin(5600, tm_)) * np.exp(-tm_ * 18)
for q in range(int(dur / beat) + 1):
    a = q * beat; bar = (q // 4) % 4; ro, cd = prog[bar]; b4 = q % 4
    add(a, bass[r + ro - (5 if b4 % 2 and ro else 0) + (7 if b4 % 2 and not ro else 0) - (12 if r + ro > 52 else 0)], .8)
    for c in cd: add(a + beat / 2, mar[r + 12 + ro + c - (12 if ro > 5 else 0) + 7 - 7], .28)
    if b4 % 2 == 0: add(a, kick, .9)
    else: add(a, clap, .35)
    add(a + beat / 2, hat, .3)
    if m.get('bells'): add(a, bell, .1); add(a + beat / 2, bell, .06)
    for h in (0, 1):
        n = mel[bar][b4 * 2 + h]
        if n is not None: add(a + h * beat / 2, mar[r + 12 + n], .5)
if m.get('hard'):  # Hype-Schicht: treibender Saegezahn-Bass, Kick auf jeder Viertel, Riser
    t8 = T(beat / 4 * .9); saw = {n: lp(((hz(n) * t8) % 1 * 2 - 1) + ((hz(n) * 1.007 * t8) % 1 * 2 - 1), 1100) * np.exp(-t8 * 7) for n in range(28, 64)}; tk2 = T(.2); k2 = np.tanh(sweep(190, 42, tk2) * np.exp(-tk2 * 13) * 3)
    for q in range(int(dur / beat) + 1):
        a = q * beat; ro, _ = prog[(q // 4) % 4]; n = r - 12 + ro; n = n if n < 52 else n - 12; add(a, k2, 1.0)
        for h in range(4): add(a + h * beat / 4, saw[n + (12 if h == 2 else 0)], .55); add(a + h * beat / 4, hat, .35)
        if q % 2: add(a, clap, .8)
gate = np.ones_like(mus)
for s in shots:
    if s['mute']: gate[int(s['t'] * SR):int(s['end'] * SR)] = .0
k = int(.03 * SR); gate = np.convolve(gate, np.ones(k) / k, 'same'); W_ = int(.12 * SR); act = np.convolve(np.abs(vb), np.ones(W_) / W_, 'same'); duck = 1 - .55 * np.clip(act / .06, 0, 1)
mix = (vb * 1.0 + mix + mus * gate * duck * m.get('vol', .17))[:N]; mix = np.tanh(mix * 1.15) / 1.15
raw = f'{B}/raw.wav'
with wave.open(raw, 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(mix, -1, 1) * 32000).astype(np.int16).tobytes())
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', raw, '-af', 'loudnorm=I=-14:TP=-1.2:LRA=9', '-ar', '44100', '-ac', '2', f'{B}/mix.wav'], check=True)
te = lines[1]['t'] if ep != 'x' else 0
json.dump(dict(dur=dur, titleEnd=round(min(te, 5.0), 2), pollAt=pollAt, words=words, lines=lines, shots=shots), open(f'{B}/timeline.json', 'w'))
print(ep, 'Dauer', dur, 's | Shots', len(shots), '| Schnitt alle', round(dur / len(shots), 2), 's | kuerzester', round(min(s['end'] - s['t'] for s in shots), 2))
