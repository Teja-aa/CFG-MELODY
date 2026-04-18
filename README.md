# CFG Melody

**[CFG Melody](https://cfg-melody.vercel.app/) is a context-free grammar based music generator — runs entirely in the browser.**

Write production rules, assign piano notes to terminal symbols, and listen as your grammar generates melodies in real time.

---

## How It Works

CFG Melody turns formal language theory into music through a 5-step pipeline:

1. **Write production rules** in standard CFG notation (e.g. `S->AB|c`). `S` is always the start symbol. Capital letters are non-terminals, lowercase letters are terminals. Use `e` for epsilon (ε).

2. **Grammar is simplified** — useless symbols, unit productions, and epsilon productions are removed automatically.

3. **Converted to Chomsky Normal Form (CNF)** — every rule is transformed into either `A->BC` or `A->a`. Fresh non-terminals needed during normalization are assigned unused capital letters (H, I, J… then AA, AB…).

4. **Map terminals to piano notes** — after parsing, a dropdown appears for each terminal character. Assign any of the 88 piano notes (A0–C8) to each one.

5. **Play** — starting from `S`, the grammar generates strings using weighted random derivation. Notes play one by one in real time. When a string finishes before the duration is up, a new one is generated seamlessly. The full sequence of generated strings is displayed on screen with each new string separated by a dot (` . `).

---

## Features

- **Full CFG simplification pipeline** — useless symbol removal → unit production removal →  ε-removal → CNF conversion
- **Weighted random derivation** — productions that lead to terminals sooner are preferred, preventing infinite loops while still producing variety
- **Empty string protection** — if derivation produces an empty result, it retries up to 15 times before stopping
- **Salamander Grand Piano samples** — high-quality real piano audio loaded via Tone.js from the public Salamander CDN, with pitch-shifting to fill all 88 keys
- **Real-time note highlighting** — the currently playing character lights up in the generated string display
- **Connectivity check** — if piano samples don't load within 15 seconds, a dialog alerts the user to check their internet connection
- **"How it works" button** — accessible from the main composer at any time

---

## Usage

### Running the App

Visit the link https://cfg-melody.vercel.app OR dowload the project and open index.html in live server or directly in the Browser

> **Requires an internet connection** to load piano samples from the Salamander CDN.

### Writing Grammars

| Syntax | Meaning |
|---|---|
| `S->AB\|c` | S produces AB or c |
| `A->aB\|a` | A produces aB or just a |
| `->` | Arrow (type minus then greater-than) |
| `e` | Epsilon (ε) — reserved, cannot be used as a terminal |
| Capital letters | Non-terminals |
| Lowercase letters | Terminals (each gets a note assigned) |

Rules can be written one per line or separated by semicolons.

### Playback Settings

| Setting | Range | Default | Description |
|---|---|---|---|
| Tune Duration | 10–300 s | 15 s | Total playback time |
| Note Duration | 50–5000 ms | 250 ms | How long each note sounds |
| Max String Length | ≥ 1 | 20 | Max terminals per generated string |

### Tips

- **More unique terminals = richer melodies.** A grammar with 6–7 terminals (a, b, c, d, e, f, g) gives you many more notes to work with.
- **Not happy with the tune?** Change some note assignments in the dropdowns, hit Stop, then Play again. The derivation is random — each run sounds different.
- **Use headphones** and turn up the volume for the best experience.
- **Pentatonic scales sound great** by default (C, E, G, A across octaves) since they are harmonious in any order.

---

## Example Grammars

**Simple:**
```
S->AB|c
A->aB|a
B->bS|b
```

**Balanced phrases:**
```
S->AB|BA|a|b
A->aS|a
B->Sb|b
```

**Rich 7-terminal melody (built-in example):**
```
S->AB|CD|EF|a
A->aB|bC|a
B->cA|dE|c
C->eD|fS|e
D->gC|aD|g
E->bF|cS|b
F->dA|eF|d
```
Default note mapping for this example: `a=C4  b=E4  c=G4  d=A4  e=C5  f=E5  g=G5` (C major pentatonic).

---

## Tech Stack

| Component | Technology |
|---|---|
| Language | Vanilla HTML + CSS + JavaScript  |
| Audio engine | [Tone.js 14.8.49](https://tonejs.github.io/) |
| Piano samples | Salamander Grand Piano via Tone.Sampler |
| Fonts | Playfair Display + JetBrains Mono (Google Fonts) |
| Deployment | [Vercel](https://cfg-melody.vercel.app/) |

No frameworks. No build tools. No npm.


## Formal Background

CFG Melody uses the standard Chomsky Normal Form conversion algorithm:

1. **Add new start symbol** (if needed)
2. **Eliminate ε-productions** — find all nullable symbols, add productions for every subset combination that omits them
3. **Eliminate unit productions** — compute unit closure for each non-terminal via BFS, copy all non-unit productions
4. **Eliminate useless symbols** — find generating symbols (fixed-point), then find reachable symbols from S (BFS), keep only the intersection
5. **Convert to CNF** — wrap terminals in mixed productions with fresh NT wrappers, then binarize productions of length > 2 by introducing fresh NTs

String generation uses **weighted leftmost derivation**: at each step, productions with more terminals are assigned higher probability weights, biasing toward finite strings while still allowing structural variety.

---

## License

MIT — do whatever you want with it.