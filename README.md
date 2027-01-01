# Officina Napoli

Videogioco nel browser, in italiano. Di giorno si gestisce un'officina con negozio, di notte si corrono gare clandestine. Coop fino a 2 giocatori in split screen.

Le regole di gioco sono in [CLAUDE.md](CLAUDE.md).

## Gioca

**https://zzacc20.github.io/officina-napoli/**

Si apre nel browser su Windows e Mac, senza installare nulla. Serve una tastiera.

## Avvio in locale (solo per lo sviluppo)

Il gioco è fatto solo di file statici. Serve un server locale, perché i moduli JavaScript non si aprono con un doppio clic.

```
python -m http.server 8080
```

Poi apri http://localhost:8080 nel browser. Three.js viene caricato da internet (unpkg), quindi serve la connessione.

## Comandi

- Giocatore 1: mouse guarda · WASD muovi · E interagisci · F clacson · Spazio trucco
- Menu: clic sulla voce, oppure su/giù e interagisci · Esc chiude il menu o libera il mouse
- Giocatore 2: frecce muovi e gira · Invio interagisci · Shift destro clacson · Ctrl destro trucco
- Pad (Xbox, PlayStation e compatibili): premi un tasto per attivarlo. Il primo va al giocatore 2, il secondo al giocatore 1; da soli va al giocatore 1
  - In officina: levetta sinistra muovi · levetta destra guarda · A/✕ interagisci · B/○ chiudi
  - In gara: RT/R2 gas · LT/L2 freno · levetta sinistra sterza · X/□ trucco · Y/△ clacson
- Test: K salta alla notte

## Struttura

- `index.html`: pagina, CSS e HUD
- `js/`: codice del gioco (vedi la sezione "Prototipo v1" in CLAUDE.md)
- `CLAUDE.md`: regole di gioco e tabella di bilancio
