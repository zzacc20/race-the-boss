# Officina Napoli

Videogioco nel browser, in italiano. Di giorno si gestisce un'officina con negozio, di notte si corrono gare clandestine. Coop fino a 4 giocatori in split screen.

Le regole di gioco sono in [CLAUDE.md](CLAUDE.md).

## Gioca

**https://zzacc20.github.io/officina-napoli/**

Si apre nel browser su Windows e Mac, senza installare nulla. Serve una tastiera.

Partita di prova, dal giorno 14 con il boss in arrivo: https://zzacc20.github.io/officina-napoli/?prova=boss
Ha un salvataggio separato e il tasto K per saltare alla notte.

## Avvio in locale (solo per lo sviluppo)

Il gioco è fatto solo di file statici. Serve un server locale, perché i moduli JavaScript non si aprono con un doppio clic.

```
python -m http.server 8080
```

Poi apri http://localhost:8080 nel browser. Three.js viene caricato da internet (unpkg), quindi serve la connessione.

## Comandi

- Giocatore 1: mouse guarda · WASD muovi · E interagisci · F clacson · Spazio trucco
- Menu: clic sulla voce, oppure su/giù e interagisci · Esc chiude il menu o libera il mouse
- Giocatore 2: frecce muovi e gira · Invio interagisci · punto (.) trucco · virgola (,) clacson
- Pad (Xbox, PlayStation e compatibili): premi un tasto per attivarlo. I giocatori 3 e 4 giocano solo con il pad e lo ricevono per primi, poi il giocatore 2 e infine l'1. In 3 serve almeno un pad, in 4 almeno due
  - In officina: levetta sinistra muovi · levetta destra guarda · A/✕ interagisci · B/○ chiudi
  - In gara: RT/R2 gas · LT/L2 freno · levetta sinistra sterza · X/□ trucco · Y/△ clacson
- Solo in locale, per le prove: K salta alla notte

## Struttura

- `index.html`: pagina, CSS e HUD
- `js/`: codice del gioco (vedi la sezione "Prototipo v1" in CLAUDE.md)
- `CLAUDE.md`: regole di gioco e tabella di bilancio
