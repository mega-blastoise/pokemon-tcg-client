// Type-only import: the client itself stays on the server.
import type { Card, Page } from "@johto-ai/tcg-client";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";

function useSearch(name: string) {
  const [state, setState] = useState<{ cards: readonly Card[]; total: number }>(
    { cards: [], total: 0 },
  );

  useEffect(() => {
    if (name.trim().length < 2) return setState({ cards: [], total: 0 });
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/cards?name=${encodeURIComponent(name)}`, {
        signal: controller.signal,
      })
        .then((res) => res.json() as Promise<Page<Card>>)
        .then((page) => setState({ cards: page.items, total: page.total }))
        .catch((error) => {
          if (error.name !== "AbortError") console.error(error);
        });
    }, 150);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [name]);

  return state;
}

function CardDetail({ card }: { card: Card }) {
  return (
    <aside className="detail">
      <h2>{card.name}</h2>
      <p>
        {card.id} · {card.supertype}
        {card.hp ? ` · ${card.hp} HP` : ""}
        {card.regulationMark ? ` · Mark ${card.regulationMark}` : ""}
      </p>
      {card.abilities.map((a) => (
        <p key={a.name}>
          <strong>{a.name}</strong> {a.text}
        </p>
      ))}
      {card.attacks.map((a) => (
        <p key={a.name}>
          <strong>
            {a.name} {a.damage}
          </strong>{" "}
          {a.text}
        </p>
      ))}
      {card.rules.map((r) => (
        <p key={r}>{r}</p>
      ))}
    </aside>
  );
}

function Search() {
  const [name, setName] = useState(
    new URLSearchParams(location.search).get("q") ?? "",
  );
  const [selected, setSelected] = useState<Card | null>(null);
  const { cards, total } = useSearch(name);

  return (
    <main>
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Search by card name"
        aria-label="Card name"
      />
      <p className="count">
        {name.trim().length >= 2 ? `${total} cards` : "Type at least 2 letters"}
      </p>
      <div className="layout">
        <ul className="grid">
          {cards.map((card) => (
            <li key={card.id}>
              <button
                type="button"
                onClick={() => setSelected(card)}
                aria-pressed={selected?.id === card.id}
              >
                {card.images.small ? (
                  <img src={card.images.small} alt={card.name} loading="lazy" />
                ) : (
                  card.name
                )}
              </button>
            </li>
          ))}
        </ul>
        {selected && <CardDetail card={selected} />}
      </div>
    </main>
  );
}

createRoot(document.getElementById("root") as HTMLElement).render(<Search />);
