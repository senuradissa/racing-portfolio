# Where the cars' numbers come from

The engine model in `js/drivetrain.js` works in real units. `PACE` (2.8) then makes everything happen 2.8 times quicker for every car, so the gaps between them stay close to real life. Gear changes are the exception: they take their real-life time, so you can feel them.

| Car | Power | Weight without driver | Published 0-100 km/h | Model 0-100 | Published top speed | Model top speed | Shift time |
| --- | --- | --- | --- | --- | --- | --- | --- |
| AE86, race engine | 240 PS, 11,000 rpm | about 940 kg | none | 5.8 s | none | 248 km/h | 0.24 s |
| RX-7 FD Type R | 255 PS, 294 Nm | 1,260 kg | 5.3 to 6.0 s | 5.9 s | 250 km/h (limited) | 250 km/h | 0.34 s |
| RX-7 FC Infini III | 215 PS, 275 Nm | about 1,256 kg | about 6.7 s (200 PS version) | 6.8 s | 230 km/h (200 PS version) | 240 km/h | 0.40 s |
| Sil-Eighty (180SX) | 205 PS, 275 Nm | about 1,200 kg | 6.6 s | 6.6 s | 230 km/h | 233 km/h | 0.45 s |
| GT-R R32 | 280 PS, 353 Nm | 1,430 kg | 5.6 to 5.7 s | 5.9 s | 251 km/h | 252 km/h | 0.45 s |
| Devil Z (S30) | 600 PS, 650 Nm | about 1,150 kg (guess) | none | 4.7 s | none, "over 300" in the story | 320 km/h | 0.38 s |
| GT86, turbo | 258 PS, 303 Nm | 1,240 kg | none (standard car: 7.6 s) | 6.0 s | over 230 km/h | 257 km/h | 0.30 s |
| GT86, early version | 200 PS, 205 Nm | about 1,230 kg (guess) | 7.6 s | 7.6 s | 226 km/h | 228 km/h | 0.30 s |
| Pajero Mk4, 3.5 V6 automatic | 200 PS, 309 Nm | about 2,100 kg (guess) | about 13 s | 12.4 s | about 182 km/h | 191 km/h | 0.55 s |
| Altima 2.5 S, automatic (2004) | 175 hp, 244 Nm | 1,378 kg | 0-60 mph in 7.5 to 8.4 s | 9.6 s | 205 km/h | 210 km/h | 0.50 s |
| Pajero Sport, 3.0 V6 automatic (2000) | 177 PS, 255 Nm | 1,940 kg | 11.6 to 14.4 s | 13.8 s | 175 km/h | 185 km/h | 0.55 s |
| Kei truck | 50 PS | about 720 kg | none | 23 s | 105 to 115 km/h | 120 km/h | 0.85 s |
| F1, 2025 | about 1,000 PS | 800 kg with driver | about 2.6 s | 2.6 s | 340 km/h and up | 342 km/h | 0.11 s |

**Estimated, because no good source was found:** shift times, drag, launch grip, the shape of each torque curve, the AE86's short 5.125 final drive, the FC's gear ratios (taken from its sister car), the truck's gears, and the F1 car's gears and power.
The Devil Z is from a story too (Wangan Midnight). Fans agree on a 3.1 litre twin-turbo L28 with about 600 horsepower ([Car Throttle](https://www.carthrottle.com/post/hL0KGt/), [Giant Bomb](https://giantbomb.com/wiki/Objects/Devil_Z)). Its weight, gears, torque curve and drag are my guesses.
The AE86's race engine is from a story. Sources agree on about 240 PS, and the 11,000 rpm limit is the one fans quote.

A real F1 gearbox changes gear almost instantly. The game's is slower on purpose, because it felt right.

## Sources

- GT86, early version: how the car was in its first race in the story, before the turbo. The [fan wiki](https://mfghost.fandom.com/wiki/Kanata_Rivington%27s_Toyota_86) lists its parts, and [Best Car](https://bestcarweb.jp/mf-ghost/365034) says the turbo came after the second race. Standard figures from [Australian Car Reviews](https://australiancar.reviews/_pdfs/Toyota_86_ZN6_Specifications_201206.pdf) and [CarExpert](https://www.carexpert.com.au/toyota/86/2012-gt-2l-coupe-rwd-petrol-manual-jo85wkgs20121012). The dip in the torque curve is well known, but its exact shape is my estimate.
- Pajero Sport: my dad's old one. [Auto-Data](https://www.auto-data.net/en/mitsubishi-pajero-sport-i-k90-3.0-i-v6-24v-177hp-automatic-24529) for the 3.0 V6 automatic, which is a guess at which engine it had. The gear ratios and drag are my estimates.
- Altima: my dad's too. [Auto123](https://www.auto123.com/en/new-cars/technical-specs/nissan/altima/2004/base/25-s/) and [MyCarSpecs](https://www.mycarspecs.com/car/2004-nissan-altima-base-25-s) for the 2.5 S, the same 2.5 litre four-cylinder engine as his. The automatic's gear ratios come from a single listing.
- Pajero: my dad's car. I made its body myself by turning a picture into a 3D model with [TRELLIS](https://huggingface.co/microsoft/TRELLIS-image-large) (MIT licence), then the wheels were cut out and replaced and the colours evened out. Power, torque and road-test figures are from a [3.5 V6 Brazilian Pajero](https://www.fichacompleta.com.br/en/carros/mitsubishi/pajero-hpe-3-5-v6-2016), which may differ a little from this one. The gear ratios are from Mitsubishi's manual for the [V5A51 automatic](https://gearboxlist.com/mitsubishi/v5a51/). Its weight, its drag and its final drive (4.3) aren't confirmed.
- GT86: [Best Car's test of the real one built for the anime](https://bestcarweb.jp/mf-ghost/1403953) (258.4 PS, 30.9 kgf m, 1,240 kg, 255/35R18 tyres, six-speed manual). The same article also calls it "about 300 PS", so its own table is used. [BLITZ](http://www.blitz.co.jp/products/turbokit/turbosystem_zn6.html) give nearly the same power and torque for their kit, and the shape of the torque curve. [Australian Car Reviews](https://australiancar.reviews/_pdfs/Toyota_86_ZN6_Specifications_201206.pdf) (gears). The number plate is from [ABEMA](https://times.abema.tv/articles/-/10104847). That car has standard bodywork: the wing, splitter and wider arches are my take on its later body kit. Drag is a guess.
- AE86: [Drifted](https://www.drifted.com/initial-d-ae86/) (race engine), [AEU86](https://www.aeu86.org/?p=142) (gears), [auto motor und sport](https://www.auto-motor-und-sport.de/oldtimer/toyota-ae86-drift-ikone-anime-star-jdm-legende-der-80er/) (weight)
- RX-7 FD: [1992 Japanese specifications](https://www.rx7.net.nz/jpnspc.htm) (gears), [Auto-Data](https://www.auto-data.net/en/mazda-rx-7-iii-fd-wankel-twin-turbo-239hp-11127) and [auto motor und sport](https://www.auto-motor-und-sport.de/test/mazda-rx-7-1992/technische-daten/) (acceleration), [evo](https://www.evo.co.uk/mazda/19844/mazda-rx-7-fd-1992-2002-a-90s-japanese-icon) (top speed)
- RX-7 FC: [Fastest Laps](https://fastestlaps.com/models/mazda-savanna-rx-7-infini) (power and weight), [Encycarpedia](https://www.encycarpedia.com/nl/mazda/89-rx-7-coupe) (200 PS car's performance)
- Sil-Eighty: [Goo-net](https://www.goo-net-exchange.com/catalog/NISSAN__180SX/1505570) (gears), [Encycarpedia](https://www.encycarpedia.com/us/nissan/91-180sx-fastback) (performance)
- GT-R: [Nissan](https://www.nissan-global.com/EN/HERITAGE/skyline_gt-r_1989.html) (weight), [Motor Matchup](https://www.motormatchup.com/catalog/Nissan/Skyline-GT_R/1993/R32) (gears), [evo](https://www.evo.co.uk/nissan/gtr/21164/nissan-skyline-gt-r-r32-review-history-prices-and-specs) and [Encycarpedia](https://www.encycarpedia.com/se/nissan/89-skyline-gtr-r32) (performance)
- Kei truck: [Japan's transport ministry](https://www.mlit.go.jp/common/000033680.pdf) (weight), [Oiwa Garage](https://oiwagarage.co/pages/kei-truck-guide-tips-maintenance-specs) (top speed)
- F1: [Formula 1](https://www.formula1.com/en/latest/article/from-smaller-cars-to-a-bigger-budget-cap-12-rule-changes-you-need-to-know-about-in.56uUTFhB0z5j3iZfhC0rGP) (weight), [Autosport](https://www.autosport.com/f1/news/how-fast-is-an-f1-car-top-speeds-of-f1-indycar-motogp-and-more-4980734/4980734) (speed)

## Why the GT-R handles the way it does

The real R32 is rear-wheel drive until the back tyres slip, then a clutch sends up to half the power forward ([ATTESA](https://en.wikipedia.org/wiki/ATTESA), [DSPORT](https://dsportmag.com/the-tech/education/attesa-explained-understanding-nissans-electronic-torque-split-technology/2/)). In Initial D, Nakazato's car is quick but heavy in front, and it loses when it's rushed and runs wide ([Best Car](https://bestcarweb.jp/initiald/533205/2), [Initial D wiki](https://initiald.fandom.com/wiki/First_Stage_-_Act_9)).

So in the game it runs wide if you go in too fast or use too much power mid-corner, and tucks in when you lift. Throttle alone won't make it slide. Lifting off, braking into the corner or the handbrake will, and then all four wheels pull it out in a shallow drift.


## Why the F1 car bounces

In 2022, F1 cars bounced on the straights, called porpoising: air pulls the floor down until it is too close to the road, the pull stops, the car springs back up, and it starts again. In the game it is a small bounce six times a second, from about 260 km/h. The size and speed of it are my own guesses for what looks right. It is only for show and does not change the handling or lap times.
