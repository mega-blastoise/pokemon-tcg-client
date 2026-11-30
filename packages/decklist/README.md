# @johto-ai/decklist

Parse, resolve and validate Pokémon TCG decklists.

- **Formats:** Pokémon TCG Live text exports (`4 Ultra Ball MEG 131`) and RK9 decklist PDFs (`pdftotext -layout` output; Pokémon as `Name SET-123 : H`, Trainers/Energy by name). RK9's left column (player name, Player ID, birthdate) is cut away before parsing.
- **Resolution:** against any catalog shaped like `@johto-ai/tcg-client` (structural `Catalog` interface; the client is not a runtime dependency). Handles accent-free names, promo aliases (`SVP` → `PR-SV`), set codes shared by several sets (`30C`), and basic Energy by type.
- **Validation:** Standard construction (60 cards, 4-copy rule, ACE SPEC, Radiant, regulation marks H/I/J with same-name reprint rule).
- **Galleries:** `DecklistResolver.gallery(lines)` lists every printing a camera could see for a deck.

```ts
import { PokemonTCGClient } from "@johto-ai/tcg-client";
import { DecklistResolver, parseDecklist, validateDeck } from "@johto-ai/decklist";

const tcg = await PokemonTCGClient.createClientAsync();
const { lines } = parseDecklist(text);
const resolved = await new DecklistResolver(tcg).resolve(lines);
const { valid, errors, warnings } = validateDeck(resolved);
```
