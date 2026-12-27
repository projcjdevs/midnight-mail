"""The four sounds of the time capsule, synthesised like the rest, so there is nothing to license. On their own, so making them again never changes the others.
python3 tools/make_capsule_sounds.py"""
import os
here = os.path.dirname(os.path.abspath(__file__)); __file__ = os.path.join(here, 'make_sounds.py')
exec(open(__file__, encoding='utf-8').read().split('city = ir(')[0])  # only its helpers
R = np.random.default_rng(2027); room = ir(1.1, 5000, 0.004); yard = ir(1.8, 2600, 0.01)
def add(y, x, at): i = int(at * SR); m = min(len(x), len(y) - i); y[i:i + m] += x[:m]
def ring(freqs, dec, d=.5): t = T(d); return sum(np.sin(2 * np.pi * f * t + R.random() * 6) * np.exp(-t / (dec * R.uniform(.5, 1.3))) * R.uniform(.4, 1) for f in freqs)
def clink(): f = R.uniform(1700, 3300); x = ring([f, f * 1.51, f * 2.27, f * 3.1], .022, .16); x[:60] += R.standard_normal(60) * 1.5; return x
# links running over wood, then pulled tight
y = np.zeros(int(1.0 * SR))
for i in range(44): u = (i + R.random()) / 44; add(y, clink() * R.uniform(.25, .8) * (.5 + .7 * np.sin(np.pi * u)), u * .66)
for a in (.70, .715, .735): add(y, clink() * 1.5, a)
save('chain', wet(y, room, .22)[:, :int(1.25 * SR)], .62, '80k', mono=True, fade=.2)
# the bar goes in, the tumblers catch
y = np.zeros(int(.5 * SR)); t = T(.3)
def snap(f, g): x = ring([f, f * 1.47, f * 2.61, f * 3.93], .02, .3) * .6 + filt(noise(.3), 'band', [900, 6500]) * np.exp(-t / .004) * 1.6 + np.sin(2 * np.pi * 170 * t) * np.exp(-t / .03) * 1.1; return x * g
add(y, snap(1150, .45), 0); add(y, snap(820, 1), .062); save('lock', wet(y, room, .25)[:, :int(.8 * SR)], .7, '80k', mono=True, fade=.2)
# a sheet-metal door, thrown shut
d = 1.5; t = T(d); body = filt(noise(d), 'low', 480) * np.exp(-t / .07) * 2.4 + np.sin(2 * np.pi * np.cumsum(62 + 90 * np.exp(-t / .03)) / SR) * np.exp(-t / .14) * 1.3
tin = ring([213, 341, 476, 618, 797, 1043, 1391, 1872], .20, d) * .42; crack = filt(noise(d), 'band', [700, 5200]) * np.exp(-t / .014) * 1.9; rattle = np.zeros(len(t))
for a, g in ((.085, .5), (.15, .3), (.205, .18)): add(rattle, (ring([612, 940, 1480, 2210], .035, .2) + filt(noise(.2), 'band', [800, 4000]) * np.exp(-T(.2) / .006)) * g, a)
save('slam', wet(np.tanh((body + tin + crack + rattle) * .9), yard, .5)[:, :int(2.4 * SR)], .92, fade=.6)
# air rushing in, harder and higher, and one gulp at the end (1.67 s, when the chest goes through the door)
d = 2.3; g = 1.67; t = T(d); u = np.clip(t / g, 0, 1); n = noise(d); lay = [filt(n, 'band', [a, b]) for a, b in ((160, 420), (380, 900), (850, 1900), (1700, 4200))]; w = [np.exp(-((u * 3.3 - k) / .85) ** 2) * (1 + k * .5) for k in range(4)]
flutter = 1 + .35 * np.sin(2 * np.pi * np.cumsum(5 + 17 * u) / SR); howl = np.sin(2 * np.pi * np.cumsum(170 + 620 * u ** 2 + 14 * np.sin(2 * np.pi * 6 * t)) / SR) * .10 * u
air = (sum(l / l.std() * k for l, k in zip(lay, w)) * .3 * flutter + howl) * (.08 + u ** 1.8) * np.where(t < g, 1, np.exp(-(t - g) / .02)); gulp = np.zeros(len(t)); q = T(.4); add(gulp, np.sin(2 * np.pi * np.cumsum(95 + 330 * np.exp(-q / .05)) / SR) * np.exp(-q / .085) * 1.5 * np.minimum(q / .004, 1), g - .02)
save('suck', wet(air + gulp, room, .3)[:, :int(2.6 * SR)], .8, '96k', fade=.4)
