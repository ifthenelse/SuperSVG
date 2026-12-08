# Registro dei rischi: servizio di vettorializzazione SuperSVG

Data: 2026-12-08 · Metodo: `/derisk-measurement-advisor` (4 rischi interni DUFV + 6 esterni PESTEL) · Modalità: best guess su `intent.md`

**Stato:** concept con prototipo di inferenza. Nessun cliente né ricavo.
**Limite:** valutazione basata sulla lettura di `intent.md`, `README.md`, `inference.py` e del model card Hugging Face. Non ho eseguito il modello, aperto il Space di terzi né verificato prezzi e concorrenti. `intent.md` si dichiara "ricostruito" (allegato originale non recuperabile): tutti i dati sui concorrenti sono **non verificati**.

## Verdetto: procedere a condizioni precise

Non impegnare ora team e budget di sviluppo. Impegnare una fase di validazione di 2–3 settimane (tempo di una persona più poche decine di euro di GPU). Sbloccare il team solo se tutte e quattro le condizioni sono vere:

1. **Licenza (R1):** autorizzazione commerciale scritta per codice, pesi e dataset.
2. **Qualità (R2):** SuperSVG vince in modo chiaro su almeno un asse nel confronto cieco su loghi e icone.
3. **Domanda (R3):** almeno 3 su 10 intervistati con budget dichiarato e clic su checkout sopra soglia (2–3%, soglia proposta).
4. **Costi (R4):** costo misurato per lavoro compatibile con il margine lordo del 70% (indicativamente ≤ EUR 0,10–0,15 per lavoro, soglia proposta, da ricalcolare).

Se R1 fallisce, o R2 e R3 falliscono insieme: rimandare o fermare. Se tutto passa: pilota concierge (R5), non MVP completo.

## Triage sulle 10 dimensioni

| Dimensione | Esito | Triage |
|---|---|---|
| Desiderabilità | Pubblico definito sulla carta, nessun segnale da utenti | **AGIRE** |
| Usabilità | Percorso utente descritto, niente da testare ancora | Osservare |
| Fattibilità | Modello gira; latenza, VRAM, costo e qualità su loghi non misurati; GPU di default | **AGIRE** |
| Sostenibilità economica | Prezzi ipotetici contro piani illimitati a ~$10/mese; costo per lavoro ignoto | **AGIRE** |
| Politico | Nulla di specifico | Osservare (annuale) |
| Economico | Prezzi GPU, cambio, commissioni su pacchetti da EUR 4,99 | Osservare (trimestrale) |
| Sociale | Sentimento verso contenuti "AI", fiducia sulla privacy delle immagini | Osservare (trimestrale) |
| Tecnologico | Alternative tradizionali, commerciali e generative | **AGIRE** |
| Ambientale | Minimo | Osservare (annuale) |
| Legale | Licenza di codice, pesi, dataset, DiffVG non confermata; GDPR, IVA | **AGIRE** |

## Cinque rischi principali

### R1. Diritti commerciali su codice, pesi e dataset (legale)
- **Evidenza:** nessun `LICENSE` per il codice SuperSVG né nel fork né nel repo originale (`sjtuplayer/SuperSVG`, ultimo commit 2026-04-12; letto in sola lettura, il README non cita licenze). Il model card HF non riporta una licenza. Senza licenza esplicita, di norma i diritti restano riservati agli autori (valutazione generale, non parere legale). Solo `diffvg/` incluso nell'originale ha una licenza (Apache 2.0). `intent.md` ammette che può invalidare la scelta del motore.
- **Probabilità:** media-alta (situazione ambigua) · **Impatto:** bloccante
- **Verifica più economica:** leggere la licenza upstream e quelle dei dataset, scrivere agli autori per un'autorizzazione commerciale scritta. Poche ore più attesa.
- **Esito che cambia la decisione:** uso commerciale negato o nessuna risposta utilizzabile → fermarsi o cambiare motore. Autorizzazione scritta → rischio chiuso.
- **Informazioni mancanti:** conferma degli autori sui termini del codice, termini dei pesi, licenza dei dataset di addestramento, licenza di DiffVG.

### R2. Qualità su loghi e icone e differenziazione (tecnologico, desiderabilità)
- **Evidenza:** il documento punta su SVG puliti e modificabili per loghi e icone; SuperSVG è una ricerca su sintesi con superpixel (ipotesi non verificata: orientata a immagini generiche, con molti path). Nessun confronto con potrace, VTracer o servizi commerciali.
- **Probabilità:** alta · **Impatto:** alto
- **Verifica più economica:** confronto cieco su 30–40 loghi e icone libere da diritti contro un tracer open e un servizio commerciale con anteprima gratuita. Metriche: numero di path, dimensione del file, fedeltà, giudizio umano. Assaggio gratuito: il Space HF di terzi. 1–2 giorni.
- **Esito che cambia la decisione:** nessun asse in cui vince → fermarsi o ridefinire il segmento. Vittoria chiara su un asse → quell'asse diventa la proposta di valore.
- **Informazioni mancanti:** qualsiasi risultato su immagini del segmento.

### R3. Disponibilità a pagare di fronte a concorrenti illimitati e strumenti gratuiti (desiderabilità, sostenibilità)
- **Evidenza:** nessuna da utenti. Ancore del documento, non verificate: Vectorizer.AI circa $9,99/mese illimitato, Vector Magic circa $9,95/mese, Inkscape gratuito. EUR 4,99 per 10 conversioni ≈ EUR 0,50 a conversione.
- **Probabilità:** alta · **Impatto:** alto
- **Verifica più economica:** landing con esempi prima/dopo e prezzi più 8–10 interviste con le loro immagini; misurare clic su "acquista crediti" (fake door). Non acquistare il dominio. Pochi giorni.
- **Esito che cambia la decisione:** meno di 3 su 10 con budget, o clic sotto 2–3% del traffico qualificato (soglie proposte) → non procedere al prodotto a pagamento.
- **Informazioni mancanti:** prezzi correnti dei concorrenti, dati di domanda, commissioni di pagamento, IVA e regole di rimborso.

### R4. Economia per lavoro, latenza e capacità GPU (fattibilità, sostenibilità)
- **Evidenza:** `inference.py` usa `cuda` per default. Il README riporta solo costi di addestramento (~$0,295/h su A5000). `duration_sec: 48.2` nel contratto API è un esempio, non una misura. Il rischio principale è inattività, avvii a freddo e fine-tuning per immagine.
- **Probabilità:** media · **Impatto:** alto
- **Verifica più economica:** inferenza su 50 immagini del benchmark su una GPU a ore, registrando tempo, VRAM e costo. Circa $1–5.
- **Esito che cambia la decisione:** costo totale per lavoro sopra ≈ EUR 0,10–0,15 (commissioni incluse) o p95 inaccettabile → rivedere prezzi o motore, oppure fermarsi.
- **Informazioni mancanti:** latenza p50/p95, VRAM, tasso di errore, fattibilità su CPU o Cloudflare Containers.

### R5. Troppo prodotto prima della validazione (fattibilità, ordine di lavoro)
- **Evidenza:** le 7 milestone includono account, ledger crediti, pagamenti con webhook idempotenti, coda, R2, sanitizzazione SVG e due cloud. Stack fragile: Python 3.7, DiffVG in C++/CUDA, nessun test proprio. `torch.load` senza `weights_only` (`inference.py:127`).
- **Probabilità:** media-alta · **Impatto:** medio-alto
- **Verifica più economica:** pilota concierge (form, esecuzione batch controllata da voi, link di checkout ospitato) al posto delle milestone 4–6; build pulita con `scripts/verify` e test di fumo, cronometrata.
- **Esito che cambia la decisione:** build oltre mezza giornata o dipendenze fuori supporto → aggiungere budget di porting. Nessun pagamento nel pilota → non costruire il resto.
- **Informazioni mancanti:** stima di tempi, dimensione del team e budget previsti.

## Da osservare (con cadenza)

| Dimensione | Segnale | Cadenza |
|---|---|---|
| Usabilità | Drop-off del percorso upload→download dopo il primo prototipo | Dal pilota |
| Politico | Regole su servizi AI e piattaforme nell'UE | Annuale |
| Economico | Prezzi GPU, cambio EUR/USD, commissioni di pagamento | Trimestrale |
| Sociale | Sentimento verso contenuti AI; richieste privacy sulle immagini | Trimestrale |
| Ambientale | Richieste di consumo energetico e sostenibilità | Annuale |

## Informazioni mancanti (sintesi)
- Licenza e termini commerciali di codice SuperSVG, pesi e dataset (assenti nel repo originale).
- Qualità reale su loghi e icone e confronto con alternative.
- Prezzi correnti dei concorrenti (non ricontrollati) e prove di domanda da utenti.
- Latenza, VRAM, tasso di errore e costo per lavoro riuscito, su CPU e GPU.
- Team, budget e scadenza decisionale.
- Commissioni di pagamento, IVA, rimborsi.
- Stato di manutenzione dell'upstream e compatibilità dello stack.
