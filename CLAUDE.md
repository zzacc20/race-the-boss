# Cat'ch the Boss — regole di gioco

Gioco online: https://zzacc20.github.io/catch-the-boss/ (GitHub Pages: si aggiorna da solo a ogni push su `main`).
Il gioco si chiamava "Officina Napoli" e poi "Race the Boss". "Officina Napoli" resta solo nelle chiavi di `localStorage`, per non perdere i salvataggi, e nella cartella sul PC. I vecchi indirizzi `/officina-napoli/` e `/race-the-boss/` non funzionano più.
Idee, decisioni e stato dei lavori: `IDEAS.md`. A ogni nuova idea o decisione si aggiorna e si pubblica subito, da solo; il codice si pubblica solo con il via libera di Andrea.
Licenza: tutti i diritti riservati (`LICENSE`), non è open source.
Il repository è pubblico: niente dati personali, link privati o password nei file e nei commit.

Fonte: pagina Notion privata "Videogioco officina a Napoli". Le scelte in quella pagina sono confermate. Questo file ne è la copia di lavoro: se cambia qualcosa, aggiornare entrambi.

## Le basi
- Ambientazione: Napoli.
- Giocatori: coop fino a 4, anche in split screen. Il prototipo ha lo split screen da 1 a 4: due metà in 2, griglia due per due in 3 e 4 (in 3 l'ultimo riquadro mostra l'officina dall'alto).
- Stile: cyberpunk per tutto, auto, HUD e menu compresi (deciso il 2 gennaio 2027, al posto del cartone animato). Negozio e ispezioni restano simili a Roadside Research. Modelli 3D originali, nessun asset di marchi.
- Nuova grafica: prima un'immagine d'esempio, da far approvare ad Andrea una alla volta; modello 3D o menu solo dopo il suo ok.
- Riferimento per l'officina: Car Mechanic Simulator.
- Centro del gioco: una sola auto, che tutti i giocatori migliorano insieme.
- Tecnologia prototipo: browser, Three.js. Passaggio successivo previsto: Unreal Engine 5.

## Ciclo di gioco
Si cresce a tappe (`UPGRADES` in `js/catalog.js`, `WORKS` in `js/world.js`):
1. Negozio: si vendono solo prodotti. Niente gare, soldi sporchi o sospetto.
2. Garage: la propria auto, sempre coperta dal telo, da completare. Cominciano serate in città, gare, cugino, riciclaggio e sospetto.
3. Officina: il primo ponte, gli scaffali dei ricambi e le riparazioni. Poi altri ponti e la sala grande.

Orari (`js/clock.js`, un'ora di gioco = 80 secondi):
- 8:30: ci si sveglia accanto al letto. L'orologio aspetta che si accenda l'insegna ad arco.
- 8:30-12:30 aperto. Alle 12:30 non entra più nessuno, escono gli ultimi clienti e l'insegna si spegne da sola.
- 12:30-14:30 pausa: l'orologio scorre, le auto restano sui ponti senza spazientirsi, si tolgono le macchie lasciate dai clienti (tenendo premuto). Ogni macchia rimasta toglie il 7% di gente, al massimo 10 macchie.
- 14:30-19:30 aperto, quando si riaccende l'insegna. Poi chiude da solo.
- Sera fino alle 2, libera: lavorare al locale, uscire in auto, accettare una gara o andare a dormire. La notte finisce quando sono tutti a letto; alle 2 si crolla, e il giorno dopo si cammina il 10% più piano.
- Ogni 2 settimane di gioco: il boss passa a riscuotere il pizzo.
- Il tempo di apertura è di 12 minuti al giorno, più la pausa e la sera (circa 3 ore e mezza tra una visita del boss e l'altra).

## Officina e negozio
- L'officina è aperta al pubblico e vende prodotti.
- Le auto si riparano e si modificano in ogni parte.
- Ogni pezzo e ogni prodotto da scaffale ha 3 qualità: pezzotto, originale, da corsa.
- L'auto principale è un solo modello molto dettagliato. Le auto dei clienti hanno pezzi in comune tra loro.
- Uno schermetto in officina conta le auto riparate.
- Un solo calendario, in negozio, con il boss in posa comica (mutandoni di pizzo, canottiera a fiori, bigodini: vestito, niente di sexy): segna i giorni passati, oggi e la visita del boss, e cambia pagina ogni due settimane.
- Il lavoro si fa dal tablet, non da un PC (il computer c'è solo in casa, per gli arredi): ogni giocatore ha il suo tablet (`js/tablet.js`) e lo apre ovunque con un tasto: Q, trattino accanto al punto, oppure Y sul pad. Ricorda l'ultima pagina. Pagine: Lavori (auto da servire, ordini, livello, reputazione, pappa), Ricambi, Bottega (compra o prezzi), Cugino, Locale (dipendenti, abbellimenti, ampliamenti), Giornale. Tutte le pagine sono chiare, o tutte scure: si sceglie in fondo alla pagina Lavori. Le pagine per comprare sono una vetrina, con figurine 3D dei prodotti (`js/thumbs.js`) e l'occasione del giorno a -30%. In Ricambi e Bottega si sceglie quanti ordinarne per volta: 1, 3 o 6. I due mercati:
  - mercato normale: prodotti per le auto dei clienti;
  - mercato nero: pezzi custom per l'auto da corsa.

### Progressione (`js/catalog.js`, `js/progress.js`)
- Tre cose fanno crescere l'officina: livelli, gare vinte e soldi puliti.
- Livelli: 8. Ogni auto consegnata vale 5 punti, ogni vendita 1. Soglie: 0, 30, 90, 180, 320, 520, 800, 1150. Ogni livello sblocca pezzi e prodotti.
- Gare vinte: sbloccano la qualità da corsa (tante vittorie quanto il livello del pezzo) e gli ampliamenti grandi. I premi crescono del 6% a vittoria e il rivale diventa più veloce, fino a 10 vittorie.
- Pezzi da montare: 17, cioè il motore, i 15 dell'elenco di Andrea e gli pneumatici invernali. Sull'auto da corsa ognuno ha un effetto, tranne la turbina, che è solo per i clienti (il turbo lo vende il cugino). Per correre bastano motore, freni, ammortizzatori e scarico.
- Prodotti da scaffale: 22, cioè i 20 dell'elenco di Andrea più deodorante e portachiavi.
- Ampliamenti, con soldi puliti, dal tablet (pagina Locale, con la piantina) o dal cartello del lotto (livello, vittorie, prezzo): garage (2, 0, 1000 €), due scaffali (2, 0, 500 €), officina (4, 0, 3000 €, serve il garage), terzo ripiano da 9 posti (4, 0, 2500 €), secondo ponte (5, 2, 8000 €), sala grande con due scaffali (5, 3, 10000 €), terzo ponte (6, 4, 16000 €), altri due scaffali (7, 5, 14000 €), totem luminoso con il 25% di clienti in più (8, 7, 25000 €).
- Più ponti portano più auto, più scaffali più gente. Il flusso dipende anche da quanti giocano (×0,85, 1,15, 1,45, 1,7 da 1 a 4) e dal livello (da ×0,8 a ×1,3): `flow` in `js/customers.js`. Chi compra arriva ogni 11-17 secondi, prima dei moltiplicatori.
- Auto da corsa propria: ogni pezzo si sblocca vincendo (`wins` in `js/catalog.js`, `raceWins`). Pezzotto da 0 a 8 vittorie, originale una in più, da corsa due in più. Anche i pezzi del cugino hanno le loro vittorie. La prossima vittoria è annunciata nel menu dell'auto. I pezzi rubati si montano subito, senza vittorie (`S.stolen`).

### Clienti (`CLIENTS` in `js/catalog.js`)
- Le auto normali chiedono soprattutto riparazioni (`fix`: freni, pneumatici, scarico… il motore quasi mai), in qualità pezzotto o originale.
- Dal cliente si capisce cosa vuole: studente e commerciante tirchio pezzotto, pensionata e tassista originale. Scende dall'auto e aspetta accanto.
- Circa il 18% sono piloti della domenica, con un'auto riconoscibile (alettone, strisce, numero): chiedono solo pezzi da corsa (`prep`), se ce n'è almeno uno sbloccato.
- Sul ponte si controlla l'auto: un anello sottile che pulsa indica il pezzo e il menu confronta le tre qualità (quanto paga, quanto dura, com'è). Qualità giusta: paga intera e reputazione +2. Migliore: stessa paga, +1. Peggiore: paga il 60% di quella qualità, reputazione -4.
- Montaggio (`js/mount.js`), per i clienti e per la propria auto: si prende il pezzo in mano, si va nel punto dell'auto dove sta davvero (cofano, ruota, sotto, dietro: cerchio a terra), l'inquadratura si avvicina e si preme una sequenza di 4, 5 o 6 tasti secondo il livello del pezzo. Un errore fa tornare indietro di un passo. Senza errori il cliente lascia il 10% di mancia.
- Durante il montaggio si vede l'attrezzo (`TOOL` in `js/mount.js`), per esempio la pistola per le gomme: solo grafica.
- Si può parlare con il cliente, oppure, se il pezzo c'è già, andare dritti al suo punto dell'auto e montarlo (`atCars` in `js/customers.js`).
- Stagioni (`season` in `js/clock.js`): una settimana di gioco l'una, dalla primavera. Cambiano alberi e prato; in autunno e inverno chiedono pneumatici invernali, in primavera ed estate estivi.
- Battute in nuvoletta (`js/social.js`): bordo verde se tornerà, rosso se è scocciato. L'umore (`S.loyal`, da -10 a 10) sposta il flusso fino al 30% e ogni notte si attenua.
- Sberle e spinte a chi si ha davanti, con ripercussioni piccole: alla terza sberla il cliente se ne va. Il boss aggiunge 100 € al conto e vi respinge, un carabiniere dà +3% di sospetto.
- Mani lunghe: si può smontare di nascosto un pezzo, dal ponte o dalle auto parcheggiate di chi sta comprando. Il rischio cresce con il valore (10% + valore/420, massimo 80%), si dimezza se un compagno sta vicino al padrone e raddoppia se il padrone è accanto all'auto parcheggiata. Scoperti: reputazione -5, sospetto +6%, cliente perso.

### Mercato e prezzi (`js/market.js`)
- I prezzi d'acquisto cambiano ogni giorno: piccole oscillazioni più eventi di più giorni, su 10 gruppi di merci (`GROUPS`).
- Giornale sul tablet: due notizie al giorno su rincari e ribassi in arrivo (20-45%), tre su quattro si avverano. I clienti a volte ne parlano.
- Soffiate del boss: due a ogni visita, da comprare al banco prima di pagare il pizzo (250 € + 100 € per livello). Sono sempre vere, più forti (fino al doppio o a metà prezzo), più lunghe e mai sul giornale.
- Prezzo di vendita: cinque fasce per prodotto (sconto, buono, giusto, caro, esoso), dal tablet o dallo scaffale, con il prezzo d'acquisto di base e di oggi accanto. Il prezzo segue il mercato e non va mai sotto il costo base. I clienti comprano, rinunciano o si lamentano; con merce rara accettano di più.
- Chi ha l'auto sul ponte paga anche il rincaro del pezzo.

### Reputazione, da 0 a 100
- Fino a 60 lavorando, fino a 40 con gli abbellimenti. Ogni punto vale +0,8% di incasso e +0,25% di clienti. Cliente perso -2, cliente stufo della fila -1.
- Abbellimenti dal tablet (`JOBS` e `DECOR`): imbiancare officina, negozio e magazzino (si compra la vernice e si tiene premuto davanti al muro), asfalto nuovo, oggetti da piazzare a mano (pianta, fioriera, panchina, lampione, fontana, statua di Fanta). Cartelloni (+10% di gente, massimo 2), cartello degli sconti (+15%, solo se un prodotto è in sconto) e pupazzi gonfiabili (+12%, massimo 2) non danno reputazione ma attirano clienti. Gli oggetti si possono spostare; non si piazzano su corsie, porte e punti di lavoro (`KEEP_CLEAR` in `js/world.js`).

### Consegne e cassa
- Il furgone lascia dei pacchi nella zona di scarico (fino a 8 pezzi l'uno). Con il pacco in mano: accanto a uno scaffale del negozio si apre e lo riempie, accanto a un'auto dà subito il pezzo che serve lì, accanto a uno scaffale delle scorte si ripone chiuso (`js/carry.js`).
- Scorte (`RACKS` in `js/world.js`): merce in magazzino, ricambi in officina quando c'è. Su tutti gli scaffali si vedono i modelli veri (`makeItem` in `js/models.js`). Dal magazzino si può anche preparare una cassa (fino a 6 prodotti). Il magazziniere lo fa da solo.
- Aprendo o riponendo un pacco resta il cartone vuoto: si raccoglie e si butta nel cassone della zona di scarico, per 10 €.
- Chi compra fa la fila in cassa: lo scontrino si batte da dietro il banco, o dal menu del banco. Dopo 75 secondi il cliente lascia la merce e se ne va.

### Dipendenti (`js/staff.js`)
- Dal livello 2, pagati ogni mattina in soldi puliti: cassiera (50 €, batte gli scontrini) e magazziniere (70 €, sistema i pacchi, riempie gli scaffali e, se si vuole, riordina la merce venduta). Se mancano i soldi se ne vanno. Lavorano solo a insegna accesa.

### Casa (`js/home.js`, `HOMES` e `FURNITURE` in `js/catalog.js`)
- Dove si dorme: branda nel retrobottega (gratis), catapecchia (1500 €), bilocale (7000 €), appartamento grande (25000 €). Si comprano in ordine dalla pagina Locale e stanno dietro il garage.
- Dormendo in casa, il giorno dopo si cammina il 4, 8 o 12% più svelti.
- Il computer di casa vende 10 arredi, ognuno con il suo posto fisso: solo colore.

### Il cugino losco
- Gestisce il mercato nero.
- Non sta in officina: si chiama dal tablet, arriva in magazzino accanto alla botola e aspetta 90 secondi. Vende solo di persona.
- Con il sospetto sopra il 70% non viene, e se c'è già se ne va. Prima del garage non si fa vivo.
- Maglietta verde con un simbolo ispirato a un uomo in posa di Alberto da Giussano, con le sembianze di un Power Ranger in tuta attillatissima.
- Quattro pezzi in tre versioni, solo con soldi sporchi; le più forti si sbloccano vincendo gare (`BLACK_ITEMS` in `js/state.js`):
  - turbo (400, 900, 1600 €): +10%, +20%, +30% di velocità;
  - fumogeno (150, 320, 600 €): rallenta la polizia fino a 30, 40 o 50 metri, sempre di più;
  - olio (120, 260, 500 €): la polizia che ci passa sopra sbanda per 2, 3 o 5 secondi;
  - clacson (80, 220, 450 €): il rivale davanti va a metà velocità per 2, 3 o 4 secondi, entro 20, 30 o 40 metri.
- ATTENZIONE: nel prototipo il simbolo NON si riproduce. Alberto da Giussano è nel simbolo della Lega e Power Ranger è un marchio. Usare un'alternativa originale.

## Gare clandestine
- Nessuno è obbligato a correre, e guida chi vuole. Di sera dal garage si esce in città (`js/city.js`): un anello, cinque strade a raggiera, tre traverse e una piazza. Il cerchio giallo riporta in garage. Con un motore si gira, per correre servono tutti e quattro i pezzi base.
- Dopo la chiusura il cugino telefona e propone tre gare su percorsi diversi (`tracks` in `js/city.js`, sei in tutto): tranquilla (polizia 6-14%, rivale più lento), tesa (20-32%) e da matti (42-58%, rivale più svelto). Il premio cresce con il rischio: 500 € × (0,5 + 3 × rischio) × rivale², +6% a vittoria; il secondo prende il 60%. Si accettano dal tablet, pagina Cugino, una a notte, se il sospetto non supera il 70%. La gara parte dallo striscione a scacchi; le curve hanno i cartelli.
- Chi guida non vede i messaggi in basso a sinistra, né in giro libero né in gara: restano sottotitoli di Fanta, tachimetro e minimappa. Il risultato della gara compare in alto a sinistra.
- Tachimetro digitale e cambio automatico a cinque marce: a ogni cambiata si perde un attimo, meno con un cambio migliore (`shift` in `js/state.js`).
- I palazzi sono solidi: di striscio si scivola, di muso ci si ferma (`hitCity`).
- I premi sono soldi sporchi, da riciclare tramite il negozio.
- Trucchi sull'auto: olio, fumo, clacson enorme. Olio e fumo servono contro la polizia, il clacson contro il rivale.
- Clacson: ha il suo tasto e vale 2 colpi a gara. Un colpo a vuoto non si conta. In alto appare un avviso quando il rivale è a tiro.
- Rivale (`RIVAL` in `js/race.js`), prima del tipo di gara e del percorso (`pace`): da 18 a 21 m/s, più 1,4 m/s a vittoria, fino a 32-35. Perdendo non accelera: chi resta indietro migliora l'auto e riprova. Nella gara per il boss va all'85%, perché perderla può costare la partita.
- Taratura simulata: un pilota medio con l'auto al passo delle vittorie vince circa una gara su due nelle fasi difficili, circa 9 su 10 con il clacson. Da confermare giocando.
- Se si scappa dalla polizia non si perde nulla.

### Se si viene presi
- L'auto viene sequestrata, con un costo di svincolo irrisorio (35 €).
- Si perde 1 pezzo modificato.
- Il sospetto sul negozio sale del 5%.
- Arriva una lettera di rilascio: "Verbale di dissequestro" con il resoconto di quanto perso.

## Fanta, il gatto copilota
- Gatto arancione parlante, seduto accanto a chi guida. È il gatto di Andrea.
- Dice solo "miao" e dà le indicazioni con i sottotitoli.
- La minimappa resta.
- Miao diversi per girare, frenare e avvisare della polizia.
- Ogni tanto sbaglia, di più se ha fame: chi resta in officina gli dà la pappa. Nel prototipo scambia destra e sinistra nel 10% delle curve, nel 45% con la fame sopra il 50% (`WRONG` in `js/race.js`).
- Ispirazione: Wacky Races.
- Nota: Fanta è anche un marchio. Se il gioco verrà venduto, il nome va verificato. Nome di riserva scelto da Andrea: Tanfa.

## Carabinieri e riciclaggio
- Le ispezioni seguono il modello di Roadside Research: quando il sospetto sale troppo, arrivano i controlli.
- Minigiochi per riciclare i soldi e per sfuggire ai controlli.
- Prove nascoste a mano: telo sull'auto, botola per i pezzi, cassaforte per i contanti.
- I carabinieri chiedono della giornata vera (es. quante auto consegnate): lo schermetto in officina aiuta a rispondere.
- Più clienti veri si servono, più soldi si possono riciclare senza dare nell'occhio.

### Come funziona nel prototipo (`js/inspection.js`)
- Il sospetto comincia con il garage. Cambia solo con `suspect(n, perché)` in `js/state.js`: le ultime cause sono nella pagina Lavori.
- Sale con: riciclaggio (0,5% ogni 100 € coperti, 8% oltre), roba illegale in vista (+5%, una volta al giorno: auto truccata senza telo o più di 200 € sporchi in cassa), cattura in gara (+5%), furto scoperto (+6%) o riuscito (+1%). Le vendite non lo abbassano.
- Scende del 5% a notte dopo una giornata tranquilla (meno del 4% preso).
- Dal 30% passa un carabiniere in borghese, una volta al giorno: se non vede niente -3%, altrimenti +5%. Dal 60% controllo, all'85% perquisizione: cercano anche in botola (un pezzo su due) e cassaforte (metà dei soldi).
- Il controllo scatta di giorno, al massimo una volta. La notte aspetta che finisca.
- Avviso di 45 secondi, poi due carabinieri guardano auto, ricambi e cassa. Ciò che è in vista viene sequestrato: un pezzo montato se l'auto è scoperta, tutti i pezzi custom in magazzino, tutti i soldi sporchi in mano.
- Nascondigli: telo (dal ponte dell'auto da corsa; coperta non si monta nulla e di notte si toglie da solo), botola (6 pezzi), cassaforte (1000 €). Ciò che è nascosto non si può usare finché non lo si riprende.
- Poi due domande sulla giornata (una sola prima dell'officina), 35 secondi l'una, si risponde al banco. Lo schermetto mostra le auto consegnate oggi.
- Caffè al banco (minigioco, una volta a controllo): se riesce interrompe il giro per 15 secondi, se no +2% di sospetto.
- Esito: sospetto -25%, +10% per ogni cosa che non va; multa di 60 € per ogni cosa che non va; verbale finale.
- Durante il controllo il cugino se ne va e non risponde, e non si può riciclare. I carabinieri scendono solo quando la loro auto è parcheggiata.

## Il boss e il pizzo
- Il boss non accetta soldi sporchi: vanno prima riciclati.
- Se non si paga, scala di 15 passi: ne scatta uno per ogni giorno di ritardo. Pagare l'arretrato fa scendere di 5 passi.
- Passi: 1 telefonata per nome alla famiglia; 2 pesce sul bancone; 3 due "clienti" che fissano; 4 gomme a terra; 5 vetrina rotta; 6 scaffali ribaltati; 7 luce tagliata per un giorno; 8 consegna di ricambi sparita; 9 gamba rotta (stampelle 3 giorni, niente gare); 10 cassa svuotata; 11 pezzo migliore portato via; 12 seconda gamba rotta, a un altro giocatore; 13 incendio in officina (minigioco estintori); 14 auto in ostaggio, si riottiene vincendo una gara per il boss; 15 officina confiscata: partita persa.

### Come funziona nel prototipo (`js/boss.js`)
- Visite nei giorni 15, 29, 43… Il pizzo è due giornate di guadagno medio degli ultimi 14 giorni (`S.gains`: incassi meno costo della merce, più soldi riciclati), tra 2000 e 30000 €. Il boss aspetta 120 secondi al banco; non pagare o far scadere il tempo crea il debito.
- Dal giorno dopo scatta un passo ogni mattina. L'arretrato si paga al banco, tutto insieme e solo con soldi puliti: la scala scende di 5 e si ferma finché non si salta un'altra visita.
- Una visita con debito aperto chiede debito più nuovo pizzo. Si può saldare solo l'arretrato: la scala scende di 5 e il pizzo nuovo diventa il debito.
- Restano finché non si sistemano: pesce (si dà a Fanta, la puzza dura altri 2 minuti), gomme a terra (minigioco della pompa), vetrina (150 €), scaffali da rialzare. Durano un giorno: «clienti» che fissano, luce tagliata.
- Passo 8: spariscono i ricambi normali in magazzino e i pacchi non sistemati, o 150 € se non ce ne sono. Passo 9 e 12: 3 giorni di stampelle, si cammina piano e non si guida.
- Passo 13: incendio, 90 secondi, tenere premuto accanto ai fuochi. Se non si spegne bruciano ricambi, merce e 300 €; la botola si salva.
- Passo 14: l'auto sparisce; di sera telefona il boss e si corre per lui (si accetta dal tablet), senza premio e senza polizia, e arrivando primi la si riavrà. Passo 15: partita persa, il salvataggio si cancella.
- Il passo si applica prima del salvataggio, così ricaricare la pagina non lo evita.

## Prove e finale (fase successiva)
- 15 prove: 4 durante le visite del boss, 4 in officina e negozio, 4 di notte, 3 dal mercato nero.
- Finale: raccogliere ~15 prove; denunciare il boss con sospetto sul negozio sotto il 30%; sconfiggerlo in una gara dove guidano tutti, un giro a testa.
- Se si perde, il boss porta via 3 prove e si può riprovare. Dopo il finale: modalità libera, senza pizzo.

## Edificio e layout
- Pianta simmetrica rispetto all'asse x = 0: arco, porta del negozio, magazzino e scarico in linea; garage a sinistra, officina a destra, un'altra ala uguale per lato. Il lotto a sinistra del garage è per una futura carrozzeria.
- Una porta interna collega il negozio a garage e officina. Ogni ponte ha il suo portone sul cortile.
- Magazzino (`STORES` in `js/world.js`): retrobottega di 32 m², poi 90 m² con l'officina, poi 162 m² in un edificio suo dietro la sala grande. Botola e cugino lo seguono.
- Lotti liberi (`LOTS`): un cartello dice cosa si costruisce, quanto costa e cosa manca; da lì si compra.
- Tetti di tegole (`roof`), nascosti nella vista dall'alto. Vetrine trasparenti ai lati della porta. Torre con l'ora del giorno nell'angolo del parcheggio.
- Arco al neon da strada americana: è l'ingresso principale. Il nome del negozio si sceglie nella schermata iniziale e si salva.
- Interruttore accanto all'arco: accende e apre; si può chiudere prima, ma non con boss, carabinieri o incendio in corso. Chiudendo la sera, le auto non riparate se ne vanno.
- Parcheggio (`STALLS`): sei posti per lato lungo il muretto. Uno a sinistra è riservato a boss e carabinieri; con l'officina, quattro a destra sono per chi aspetta un ponte.
- Le auto entrano ed escono dall'arco. Corsie in `LANE`; a sinistra e all'incrocio si muove un'auto per volta, a destra una sola retromarcia per volta (`ZONES` in `js/traffic.js`). Se si cambiano pianta o corsie, rifare la simulazione di una giornata piena e contare i contatti: l'ultima ne dava 4 su 362 auto, con tutti gli ampliamenti.
- Due aiuole davanti alle vetrine e i lati del cortile sono il posto per gli oggetti da piazzare; `ROADWAY` è dove passano le auto.
- Se i ponti sono pieni il cliente aspetta nei posti a destra (170 secondi) e poi va da solo sul ponte libero (altri 170).
- Gli acquisti al mercato normale arrivano con un furgone dopo circa 20 secondi, in pacchi. Quelli del cugino sono immediati.
- I giocatori camminano in edifici, cortile, prato dietro e zona scarico, mai in strada.
- `LAYOUT` è il locale di partenza, cioè il solo negozio con tre scaffali. Gli ampliamenti aggiungono ponti e scaffali da `EXTRA` e muri da `WORKS`.
- Tra due punti d'interazione vicini vince quello che si guarda (`nearestSpot` in `js/main.js`).

## Prima persona e Fanta
- In officina ogni giocatore vede con gli occhi del suo personaggio.
- Giocatore 1: mouse per guardare, WASD per muoversi (A/D passi laterali). Giocatore 2: frecce, con sinistra/destra che girano la visuale, perché il mouse è uno solo.
- Pad per tutti i giocatori (`js/pad.js`), in aggiunta a tastiera e mouse. I giocatori 3 e 4 hanno solo il pad: lo ricevono per primi, poi il 2 e infine l'1. Chi è senza comandi non viene scelto per guidare.
- Con un pad attivo i testi mostrano i tasti Xbox (A, B, X, Y, LB/RB, RT, LT), qualunque sia la marca. Tornano quelli della tastiera solo premendo un suo tasto, non muovendo il mouse.
- Notifiche in alto a sinistra (`notesHtml` in `js/main.js`): auto in coda con il pezzo che serve, fila in cassa, pacchi da ritirare, fame di Fanta, macchie, gare proposte.
- Menu e lettera si usano con mouse, tastiera e pad: ogni nuovo menu o minigioco deve funzionare con tutti e tre (`js/menu.js`, `js/mouse.js`, `js/pad.js`).
- Regole dei menu: una scelta sola per comprare (griglia con una colonna per qualità), spiegazione della voce scelta in fondo, tasti sempre visibili, ciò che si legge soltanto non si può scegliere. In alto restano solo giorno, soldi, sospetto e pizzo; il resto è nella pagina Lavori.
- Il tablet non funziona con la luce tagliata (niente Wi-Fi). Durante un controllo il cugino non risponde. Parlando con il cugino si apre la sua pagina.
- Si cammina a 4,6 m/s. Si corre (+45%) premendo la levetta sinistra, R o M, finché non ci si ferma.
- In auto la telecamera è dietro l'auto.
- Giocatori, clienti a piedi e Fanta hanno collisioni vere: non si attraversano tra loro né con mobili e muri.
- Fanta gira da solo per tutto il locale, cortile compreso. Con la fame sopra il 60% miagola e segue il giocatore più vicino, finché uno arriva alla ciotola e la trova vuota. In gara sta nell'auto.

## Bilancio di partenza (tabella di controllo)
- Soldi iniziali: 500 €.
- Auto da corsa, minimo per essere pronta: motore 60 + ammortizzatori 40 + scarico 20, tutti pezzotto = 120 €, oppure rubati. I freni pezzotto ci sono già.
- Incasso per auto del cliente (base): pezzotto 120 €, originale 200 €, da corsa 380 €, +10% per ogni livello del pezzo sopra il primo. Cresce con la reputazione, fino a +80%.
- Margine tipico (motore): pezzotto 60 € di pezzo → 120 € incasso. Originale 140 € di pezzo → 200 € incasso.
- Copertura del giorno: 60 € per auto consegnata + 10 € per vendita. Riciclare dentro la copertura costa 0,5% di sospetto ogni 100 €, oltre costa 8%.
- Minigioco degli scontrini: 3 colpi riusciti dimezzano quel sospetto, 2 lo lasciano uguale, 1 lo porta a 1,5 volte, 0 lo raddoppia.
- Prodotti del negozio: a prezzo giusto si vendono a costo di oggi × 1,5 + 7 €. Le altre fasce valgono ×0,8, 0,9, 1,2 e 1,45. I costi sono in `js/catalog.js`, per esempio olio 5, 12 o 25 € secondo la qualità.
- Ritmo simulato, con giocatori che lavorano senza pause: garage al giorno 4 da soli e 3 in due, officina 11 e 7, terzo ponte 29 e 15, totem 37 e 21. Primo giorno: circa 300 € da soli, 430 € in due. In due, dopo il giorno 20 i soldi si accumulano. Da confermare giocando.
- Sussidio di emergenza: +100 € una volta al giorno, solo se hai meno di 30 €. Evita il blocco.
- Gare: premio in base al rischio (vedi Gare clandestine), riciclato al 70%.

## Salvataggio
- Si salva solo all'inizio di ogni nuovo giorno (`endNight` in `js/race.js`), mai durante la giornata o la gara.
- Un solo salvataggio, in `localStorage`: vale per quel browser su quel PC.
- Ogni nuovo dato di `S` che deve durare tra i giorni va aggiunto in `js/save.js`. Se cambia il formato, alzare `VERSION`: i salvataggi di prima non si riprendono più, e la schermata iniziale lo dice. Ora è 2.

- Partite di prova (dati in `TESTS`, `js/save.js`), con salvataggi separati e K attivo: `?prova=boss` parte dal giorno 14 alle 17:00; `?prova=crescita` parte al livello 7 con garage e officina, 7 vittorie, 60000 € e un'auto adatta a quel rivale, per provare ampliamenti e gare. Se si aggiungono dati al salvataggio, controllare che partano ancora.

## Struttura del prototipo (v1)
- `icon.svg`, `icon.png`: icona (boss grasso in poltrona che accarezza il gatto sulle gambe, ispirato al calendario). Il PNG è l'SVG a 512 px: se cambia uno, rifare l'altro.
- `README.md`, `docs/`: documentazione in inglese. Se cambiano regole, cifre o file, aggiornarla.
- `index.html`: pagina, CSS, HUD, menu di avvio. Three.js 0.160 da CDN (unpkg), nessuna installazione.
- `js/main.js`: avvio, input, prima persona, split screen, HUD, telecamere, ciclo principale.
- `js/catalog.js`: pezzi, prodotti, qualità, livelli e ampliamenti (solo dati).
- `js/progress.js`: punti, livelli, gare vinte, acquisto e costruzione degli ampliamenti.
- `js/state.js`: stato (`S`), riferimenti 3D (`G`), costanti di bilancio, fisica auto, collisioni a piedi.
- `js/world.js`: pianta (`LAYOUT`, `STORES`, `STALLS`, `LOTS`), ingombri e punti d'interazione, costruzione a tappe, cortile.
- `js/city.js`: città, strade, palazzi e urti, tracciato della gara.
- `js/menu.js`: componente dei menu (voci, griglie, pagine). `js/tablet.js`: tablet e mercati.
- `js/economy.js`: menu dei punti del locale (banco, scaffali, ponti, botola, cassaforte, insegna), soldi, montaggio.
- `js/customers.js`: richieste dei clienti, chi compra, fila in cassa, apertura e chiusura con l'insegna.
- `js/market.js`: prezzi, giornale, soffiate. `js/mount.js`: montaggio. `js/social.js`: battute, sberle, spinte. `js/thumbs.js`: figurine del tablet.
- `js/staff.js`: dipendenti. `js/cousin.js`: il cugino a chiamata. `js/decor.js`: facciate, asfalto e oggetti. `js/carry.js`: pacchi e oggetti portati a mano.
- `js/traffic.js`: movimento di persone e auto, giri nel cortile. `js/nav.js`: strade a piedi (A*). `js/delivery.js`: furgone e pacchi.
- `js/clock.js`: orari, pausa, macchie. `js/home.js`: casa, letto, arredi.
- `js/inspection.js`: controlli dei carabinieri. `js/minigame.js`: minigioco di tempismo (scontrini, caffè) e barra del montaggio.
- `js/pad.js`, `js/mouse.js`, `js/save.js`: gamepad, mouse, salvataggio.
- `js/boss.js`: visite, debito, 15 passi, incendio.
- `js/fanta.js`: IA di Fanta. `js/race.js`: sera in città, gara, polizia, lettera di dissequestro.
- `js/look-a.js`: grafica cyberpunk, quella normale: materiali, spigoli di luce, neon, cielo (nuvole, uccelli, aerei, Vesuvio), luci, alone. HUD e menu: stili `.cyber` in `index.html`. Con `?versione=cartone` resta la grafica semplice.
- `js/mesh.js`: mattoni comuni dei modelli (contorno, unione, materiali lucidi). `js/cars.js`: auto, livree, furgone, telo e `rollCar` (ruote, sterzo, molleggio). `js/people.js`: persone e gatto con scheletro, `animate`. Le forme sono quelle di prima: i modelli nuovi sono da fare.
- `STYLES` in `js/catalog.js`: estetica delle auto (idea 25), pronta nei dati e nei modelli ma senza carrozzeria né menu.
- `js/models.js`: gli altri modelli 3D procedurali. `js/audio.js`: suoni sintetizzati. Arrivo di un'auto, pezzo che serve, montaggio, pezzo montato e acquisto hanno ognuno il suo.
- Per provare: `python -m http.server 8080` nella cartella, poi http://localhost:8080. Solo in locale: tasto K salta alla notte e `window.__officina` dà accesso allo stato dalla console. Online non ci sono, tranne K nella partita di prova.

## Regole di sviluppo
- Interfaccia e testi in italiano.
- Nessun asset di terze parti con marchi o personaggi protetti: modelli 3D procedurali originali.
- Nessun backend: tutto gira nel browser, salvataggi in localStorage se necessario.
- Le cifre di costo nella pagina Notion sono stime da verificare prima di ogni acquisto.
