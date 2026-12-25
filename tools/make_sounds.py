"""Every sound in Midnight Mail, synthesised from scratch, so there is nothing to license.
The tune is Auld Lang Syne (traditional, public domain) in our own arrangement.  python3 tools/make_sounds.py"""
import numpy as np, subprocess, os
from scipy.signal import fftconvolve, butter, sosfilt
SR = 44100; R = np.random.default_rng(2026); OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'sfx')
T = lambda s: np.arange(int(s * SR)) / SR
def filt(x, kind, f, n=2): return sosfilt(butter(n, f, kind, fs=SR, output='sos'), x, axis=-1)
noise = lambda s: R.standard_normal(int(s * SR))
def ir(sec, dark=2500, pre=0.012):
    """Stereo reverb tail whose highs die first, like open air between buildings."""
    t = T(sec); out = []
    for _ in range(2):
        a = filt(noise(sec), 'low', dark) * np.exp(-t * 6.9 / sec); b = filt(noise(sec), 'low', 400) * np.exp(-t * 4.2 / sec) * 1.6; h = a + b; h[:int(pre * SR)] = 0; out.append(h / np.sqrt((h ** 2).sum()))
    return np.stack(out)
def wet(x, h, amt):
    x = np.atleast_2d(x); x = np.repeat(x, 2, 0) if x.shape[0] == 1 else x; n = x.shape[1] + h.shape[1] - 1; y = np.zeros((2, n)); y[:, :x.shape[1]] += x
    for c in range(2): y[c] += amt * fftconvolve(x[c], h[c])
    return y
def save(name, x, peak=0.9, rate='112k', fade=0.05, mono=False):
    x = np.atleast_2d(x); x = x / np.abs(x).max() * peak; f = int(fade * SR); x[:, -f:] *= np.linspace(1, 0, f); pcm = (x.T * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', str(x.shape[0]), '-i', '-', *(['-ac', '1'] if mono else []), '-b:a', rate, os.path.join(OUT, name + '.mp3')], input=pcm, check=True)
city = ir(2.6, 1500); room = ir(1.1, 5000, 0.004); hall = ir(2.8, 4200, 0.02)
def boom(size, bright):
    d = 1.6; t = T(d); crack = filt(noise(d), 'high', 900) * np.exp(-t / 0.011) * bright; body = filt(noise(d), 'low', 520) * np.exp(-t / (0.10 * size)) * 1.9; chest = filt(noise(d), 'band', [190, 950]) * (np.exp(-t / (0.075 * size)) * 2.6 + np.exp(-t / .38) * .34)  # what a phone speaker can actually play
    f = 34 + 62 * np.exp(-t / 0.06); sub = np.sin(2 * np.pi * np.cumsum(f / size) / SR) * np.exp(-t / (0.22 * size)) * 0.85; roll = filt(noise(d), 'low', 150) * np.exp(-t / 0.55) * 0.75 * (0.6 + 0.4 * np.sin(2 * np.pi * (3.1 * t + R.random())))
    x = np.tanh((crack + body + chest + sub + roll) * 1.3); y = np.zeros(int(3.4 * SR)); y[:len(x)] += x
    for dl, g, lp in ((0.17, 0.30, 1100), (0.33, 0.22, 700), (0.58, 0.16, 450), (0.96, 0.10, 300)): # slapback off the towers
        k = int(dl * size * SR); e = filt(x, 'low', lp); m = min(len(e), len(y) - k); y[k:k + m] += g * e[:m]
    return wet(y, city, 0.75)[:, :int(4.4 * SR)]
for i, (s, b) in enumerate(((1.0, 1.5), (1.3, 0.9), (0.8, 2.1))): save(f'boom{i + 1}', boom(s, b), fade=0.6)
def pops(sec, n, lo, hi, shape):
    y = np.zeros((2, int(sec * SR)))
    for _ in range(n):
        at = int(shape(R.random()) * (sec - 0.05) * SR); m = int(R.uniform(0.0015, 0.006) * SR); p = filt(R.standard_normal(m * 4), 'band', [R.uniform(lo, lo * 2), R.uniform(hi * .6, hi)]) * np.exp(-np.arange(m * 4) / m); pan = R.random(); a = R.uniform(0.15, 1) ** 2; e = min(at + m * 4, y.shape[1]); y[0, at:e] += p[:e - at] * a * (1 - pan); y[1, at:e] += p[:e - at] * a * pan
    return y
ck = pops(2.6, 380, 1500, 11000, lambda u: u ** 1.35); ck *= np.minimum(T(2.6) / .15, 1) * (1 - T(2.6) / 2.6) ** .8
save('crackle', wet(ck, city, 0.35)[:, :int(3.4 * SR)], fade=0.7)
t = T(1.25); f = 900 + 1500 * (t / 1.25) ** 0.7; hiss = filt(noise(1.25), 'band', [1200, 7000]) * (0.35 + 0.65 * R.random(len(t))); fizz = pops(1.25, 260, 2000, 9000, lambda u: u); wh = np.sin(2 * np.pi * np.cumsum(f + 25 * np.sin(2 * np.pi * 19 * t)) / SR) * 0.10
env = np.minimum(t / 0.03, 1) * np.exp(-t * 1.7) * np.minimum((1.25 - t) / .35, 1); save('launch', wet((hiss * 0.5 + wh) * env + fizz * 0.7 * env, city, 0.35)[:, :int(2.2 * SR)], fade=0.5)
# Paper, wax and small things
def rustle(sec, n, lo, hi, env):
    t = T(sec); g = np.zeros(len(t))
    for _ in range(n): c = R.random() * sec; g += R.uniform(.2, 1) * np.exp(-((t - c) / R.uniform(.004, .03)) ** 2)
    return filt(noise(sec), 'band', [lo, hi]) * (g + 0.12) * env(t / sec)
save('page', wet(rustle(0.75, 26, 700, 7500, lambda u: np.sin(np.pi * u ** 0.7) ** 1.4) , room, 0.25), 0.6, '80k', mono=True)
save('paper', wet(rustle(0.42, 14, 1200, 9000, lambda u: np.exp(-3.4 * u)), room, 0.2), 0.5, '80k', mono=True)
x = rustle(0.3, 9, 1800, 10000, lambda u: np.exp(-7 * u)); x[:int(.05 * SR)] += (filt(noise(.05), 'band', [500, 3200]) * np.exp(-T(.05) / .006)) * 2.4; save('wax', wet(x, room, 0.25), 0.6, '80k', mono=True)
def thud(f0, dec): t = T(.32); return np.sin(2 * np.pi * np.cumsum(f0 * (1 + .8 * np.exp(-t / .012))) / SR) * np.exp(-t / dec) + filt(noise(.32), 'band', [300, 2600]) * np.exp(-t / .013) * .55
save('land', wet(thud(105, .045) + rustle(.32, 6, 1500, 8000, lambda u: np.exp(-6 * u)) * .35, room, 0.3), 0.6, '80k', mono=True)
save('tick', wet(thud(560, .016) * .8, hall, 0.35)[:, :int(.9 * SR)], 0.5, '80k', mono=True, fade=.3)
# A rooftop at night: far-off pops, a little wind, the city underneath. Loops.
S = 24; n = S * SR; base = filt(R.standard_normal((2, n + SR)), 'low', 240) * .5 + filt(R.standard_normal((2, n + SR)), 'band', [500, 1400]) * .035; amb = base
for _ in range(34):
    at = int(R.random() * (n - 4 * SR)); b = filt(boom(R.uniform(.7, 1.2), 0.2), 'low', R.uniform(260, 620)); g = R.uniform(.5, 2.4); pan = R.uniform(.25, .75); m = b.shape[1]; amb[0, at:at + m] += b[0] * g * (1 - pan) * 2; amb[1, at:at + m] += b[1] * g * pan * 2
k = SR; amb[:, :k] = amb[:, :k] * np.linspace(0, 1, k) + amb[:, n:n + k] * np.linspace(1, 0, k); save('night', amb[:, :n], 0.6, '80k', fade=.001)
# Auld Lang Syne: a small music box over soft felted keys
beat = 60 / 70; NOTE = {c: i for c, i in zip(['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'], range(12))}; hz = lambda s: 440 * 2 ** ((NOTE[s[:-1]] + 12 * (int(s[-1]) + 1) - 69) / 12)
mel = [('C4', 1)]; B = lambda a, b, c, d: [(a, 1.5), (b, .5), (c, 1), (d, 1)]
mel += B('F4', 'E4', 'F4', 'A4') + B('G4', 'F4', 'G4', 'A4') + B('F4', 'F4', 'A4', 'C5') + [('D5', 3), ('D5', 1)] + B('C5', 'A4', 'A4', 'F4') + B('G4', 'F4', 'G4', 'A4') + B('F4', 'D4', 'D4', 'C4') + [('F4', 3), ('D5', 1)]
mel += B('C5', 'A4', 'A4', 'F4') + B('G4', 'F4', 'G4', 'D5') + B('C5', 'A4', 'A4', 'C5') + [('D5', 3), ('D5', 1)] + B('C5', 'A4', 'A4', 'F4') + B('G4', 'F4', 'G4', 'A4') + B('F4', 'D4', 'D4', 'C4') + [('F4', 4)]
ch = {'F': ['F2', 'C3', 'A3', 'C4'], 'C7': ['C2', 'G2', 'E3', 'Bb3'], 'Bb': ['Bb2', 'F3', 'D4', 'F4'], 'Dm': ['D2', 'A2', 'F3', 'A3']}; prog = ['F', 'C7', 'F', 'Bb', 'F', 'C7', ('Dm', 'C7'), 'F'] * 2
def tine(f, v, d=2.8): t = T(d); return v * sum(a * np.sin(2 * np.pi * f * m * t + p) * np.exp(-t / dc) for m, a, dc, p in ((1, 1, .85, 0), (2.003, .22, .5, .4), (3.01, .10, .25, 1), (5.42, .11, .07, 0), (8.9, .05, .025, 0)))
def felt(f, v, d=3.4): t = T(d); return filt(v * np.minimum(t / .006, 1) * sum(np.sin(2 * np.pi * f * h * np.sqrt(1 + 4e-4 * h * h) * t) / h ** 1.7 * np.exp(-t * (0.8 + .45 * h)) for h in range(1, 9)), 'low', 1500)
total = 65 * beat + 3; L = int(total * SR); mx = np.zeros((2, L))
def put(x, at, pan): i = int(max(0, at) * SR); m = min(len(x), L - i); mx[0, i:i + m] += x[:m] * np.cos(pan * np.pi / 2); mx[1, i:i + m] += x[:m] * np.sin(pan * np.pi / 2)
at = 0
for k, (nn, d) in enumerate(mel): put(tine(hz(nn) * 2, .5 + .1 * R.random()), at * beat + R.normal(0, .008), .56); (k % 5 == 1) and put(tine(hz(nn) * 4, .10), at * beat + .02, .7); at += d
for i, c in enumerate(prog):
    b0 = 1 + i * 4; seq = ch[c] if isinstance(c, str) else ch[c[0]][:2] + ch[c[1]][1:3]
    for j, q in enumerate((0, 1, 2, 3)): put(felt(hz(seq[q]), .62 if j == 0 else .36), (b0 + j) * beat + R.normal(0, .012), .36 + .06 * j)
y = wet(mx, hall, .55)[:, :L]; loop = int(65 * beat * SR); tail = y[:, loop:]; y = y[:, :loop].copy(); y[:, :tail.shape[1]] += tail; save('auld-lang-syne', y, .8, '112k', fade=.001)
