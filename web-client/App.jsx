const useEffect = React.useEffect;
const useRef = React.useRef;
const useState = React.useState;
function euro(n) {
    return n.toLocaleString("it-IT") + " €";
}
const prices = [5, 10, 25];
const fields = {
    firstName: "Nome",
    lastName: "Cognome",
    phone: "Cellulare (+39)",
    address: "Via e numero civico",
    city: "Città",
    zip: "CAP"
};
const glyphs = {
    arrow: "M4 12h16m-7-7 7 7-7 7", back:"M20 12H4m7-7-7 7 7 7",
    timer: "M10 2h4M12 5a8 8 0 1 1 0 16 8 8 0 0 1 0-16M12 9v4l3 2M18 7l2-2",
    people:"M9 12a4 4 0 1 0 0-8 4 4 0 1 0 0 8M2 20a7 6 0 0 1 14 0M16 5a4 4 0 0 1 0 7m2 3a5 5 0 0 1 4 5",
    bolt:"M14 2 4 14h7l-1 8 10-13h-7z",
};
function Icon(props) {
    const name = props.name;

    return <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
        strokeLinecap="round" strokeLinejoin="round">
        <path d={glyphs[name]}/>
    </svg>;
}

function Timer(props) {
    const lot = props.lot;
    const seconds = props.seconds;
    const now = props.now;

    let remaining = seconds;
    if (lot.end !== null) {
        remaining = Math.max(0, Math.ceil((lot.end - now) / 1000));
    }
    const minutes = String(Math.floor(remaining / 60)).padStart(2, "0");
    const secondsLeft = String(remaining % 60).padStart(2, "0");
    let time = minutes + ":" + secondsLeft;
    let style = "timer";
    if (remaining <= 15) {
        style = "timer urgent";
    }
    if (lot.closed) {
        time = "Conclusa";
    }
    return <span className={style}><Icon name="timer"/>{time}</span>;
}

function Artwork(props) {
    const lot = props.lot;

    return <div className={"art "+lot.image}><img src={"/images/"+lot.image+".png"} alt={lot.title}/></div>;
}

function Status(props) {
    const lot = props.lot;

    let label = "Pronta";
    let style = "tag";
    if (lot.closed) {
        label = "Conclusa";
        style = "tag done";
    } else if (lot.end) {
        label = "In diretta";
        style = "tag live";
    }
    return <span className={style}><i/>{label}</span>;
}

function Catalog(props) {
    const lots = props.lots;
    const open = props.open;
    const clock = props.clock;

    const available = [];
    for (const lot of lots) {
        if (!lot.closed) {
            available.push(lot);
        }
    }
    const hero = available[0];
    const cards = available.slice(1);
    if (!hero) {
        return <p>Nessuna asta disponibile.</p>;
    }
    let headline = "In evidenza";
    if (hero.end) {
        headline = "In diretta";
    }
    let priceLabel = "Base d’asta";
    if (hero.total) {
        priceLabel = "Offerta attuale";
    }
    let timeLabel = "Durata";
    if (hero.end) {
        timeLabel = "Tempo residuo";
    }

    const productCards = [];
    for (const lot of cards) {
        productCards.push(
            <button className="glass card" key={lot.id} onClick={function () { open(lot.id); }}>
                <Artwork lot={lot}/>
                <div className="cardbody">
                    <div className="row"><small>{lot.category}</small><span className="people"><Icon name="people"/>{lot.count}</span></div>
                    <h3>{lot.title}</h3>
                    <div className="row"><b>{euro(lot.price)}</b><Timer lot={lot} seconds={clock.seconds} now={clock.now}/></div>
                    {lot.leading && <p>Sei in testa</p>}
                </div>
            </button>
        );
    }

    return <>
        <section className="hero glass">
            <Artwork lot={hero}/>
            <div className="copy">
                <div className="eyebrow">{hero.category} · {headline}</div>
                <h1>{hero.title}</h1>
                <p>{hero.description}</p>
                <div className="stats">
                    <div><small>{priceLabel}</small><b>{euro(hero.price)}</b></div>
                    <div><small>{timeLabel}</small><Timer lot={hero} seconds={clock.seconds} now={clock.now}/></div>
                </div>
                <div className="actions">
                    <button className="primary" onClick={function () { open(hero.id); }}>Vai all’asta <Icon name="arrow"/></button>
                    <span className="people"><Icon name="people"/>{hero.count} online</span>
                </div>
            </div>
        </section>
        {cards.length > 0 && <h2 className="sectionTitle">Altre aste</h2>}
        <div className="cards">{productCards}</div>
    </>;
}

// La scheda mostra una sola azione alla volta.
function Controls(props) {
    const lot = props.lot;
    const send = props.send;
    const disabled = props.disabled;
    const clock = props.clock;

    if (lot.closed) {
        return <Result lot={lot} send={send} disabled={disabled}/>;
    }
    if (!lot.me) {
        return <JoinForm lot={lot} seconds={clock.seconds} send={send} disabled={disabled}/>;
    }
    return <BidForm lot={lot} send={send} disabled={disabled}/>;
}

function JoinForm(props) {
    const lot = props.lot;
    const seconds = props.seconds;
    const send = props.send;
    const disabled = props.disabled;

    const nameState = useState("");
    const name = nameState[0];
    const setName = nameState[1];

    function join(event) {
        event.preventDefault();
        send("join", { name: name });
    }

    let instructions = "Il primo ingresso avvia il conto alla rovescia di " + seconds + " secondi.";
    if (lot.end) {
        instructions = "Scegli un nome valido solo per questa asta.";
    }

    return <form onSubmit={join}>
        <h2>Partecipa all'asta</h2>
        <p>{instructions}</p>
        <label>Nome per questa asta
            <input placeholder="Es. Matteo" autoComplete="off" required={true} minLength="2" maxLength="18"
                value={name} onChange={function (event) { setName(event.target.value); }}/>
        </label>
        <button className="primary" disabled={disabled || name.trim().length < 2}>
            Entra nell'asta <Icon name="arrow"/>
        </button>
    </form>;
}

function BidForm(props) {
    const lot = props.lot;
    const send = props.send;
    const disabled = props.disabled;

    const valueState = useState("");
    const value = valueState[0];
    const setValue = valueState[1];

    const amount = Number(value);
    const valid = Number.isSafeInteger(amount) && amount > lot.price && amount <= 1000000;

    function bid(event) {
        event.preventDefault();
        if (valid) {
            send("bid", { amount: amount }, function () {
                setValue("");
            });
        }
    }

    let title = "Fai un'offerta";
    if (lot.leading) {
        title = "Sei in testa!";
    }
    let leaderText = "Nessuna offerta ricevuta.";
    if (lot.leader) {
        leaderText = "In testa: " + lot.leader + ".";
    }

    const quickButtons = [];
    for (const increment of prices) {
        quickButtons.push(
            <button key={increment} type="button" onClick={function () { setValue(String(lot.price + increment)); }}>
                +{increment} €
            </button>
        );
    }

    return <form onSubmit={bid}>
        <h2>{title}</h2>
        <p>Partecipi come <b>{lot.me}</b>. {leaderText}</p>
        <label>Importo in euro
            <input type="number" placeholder={"Minimo " + euro(lot.price + 1)}
                step="1" min={lot.price + 1} max="1000000" required={true}
                value={value} onChange={function (event) { setValue(event.target.value); }}/>
        </label>
        <div className="quick">
            {quickButtons}
        </div>
        {!valid && value && <p className="error">Inserisci euro interi sopra {euro(lot.price)}, fino a 1.000.000 €.</p>}
        <button className="primary" disabled={disabled || !valid}>
            <Icon name="bolt"/>Rilancia {valid && euro(amount)}
        </button>
    </form>;
}

function Result(props) {
    const lot = props.lot;
    const send = props.send;
    const disabled = props.disabled;

    if (!lot.leader) {
        return <>
            <h2>Asta senza offerte</h2>
            <p>Nessun partecipante ha rilanciato.</p>
        </>;
    }

    let title = "Non hai vinto questa volta";
    if (lot.leading) {
        title = "Congratulazioni, hai vinto!";
    }

    return <>
        <h2>{title}</h2>
        <p>Vince {lot.leader} con {euro(lot.price)}.</p>
        {lot.sent && <p className="success">Indirizzo registrato.</p>}
        {lot.leading && !lot.sent && <ShippingForm send={send} disabled={disabled}/>}
    </>;
}

function ShippingForm(props) {
    const send = props.send;
    const disabled = props.disabled;

    function submit(event) {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const shipping = {};
        for (const key of Object.keys(fields)) {
            shipping[key] = form.get(key);
        }
        send("shipping", shipping);
    }

    const inputs = [];
    for (const key of Object.keys(fields)) {
        let maxLength = 100;
        if (key === "zip") {
            maxLength = 5;
        }
        let inputMode = "text";
        if (key === "phone" || key === "zip") {
            inputMode = "numeric";
        }
        let placeholder = "";
        if (key === "phone") {
            placeholder = "Es. 3331234567";
        }
        inputs.push(
            <label key={key}>{fields[key]}
                <input name={key} required={true} autoComplete="off" maxLength={maxLength}
                    inputMode={inputMode}
                    placeholder={placeholder}/>
            </label>
        );
    }

    return <form onSubmit={submit}>
        <h3>Dati di spedizione</h3>
        {inputs}
        <button className="primary" disabled={disabled}>Conferma indirizzo</button>
    </form>;
}

function Detail(props) {
    const lot = props.lot;
    const clock = props.clock;
    const send = props.send;
    const disabled = props.disabled;
    const error = props.error;
    const back = props.back;

    const waitingForResult = !lot.closed && lot.end !== null && clock.now >= lot.end;
    let priceLabel = "Base d’asta";
    if (lot.closed) {
        priceLabel = "Prezzo finale";
    } else if (lot.total > 0) {
        priceLabel = "Offerta attuale";
    }
    const historyRows = [];
    for (const bid of lot.bids) {
        historyRows.push(
            <div className="row" key={bid.amount}>
                <span>{bid.name}</span>
                <small>{new Date(bid.time).toLocaleTimeString("it-IT")}</small>
                <b>{euro(bid.amount)}</b>
            </div>
        );
    }

    return <>
        <button className="back" onClick={back}><Icon name="back"/>Indietro</button>
        <div className="detail">
            <section className="glass product">
                <Artwork lot={lot}/><div className="corner"><Status lot={lot}/></div>
                <div className="panel"><small>{lot.category}</small><h2>{lot.title}</h2><p>{lot.description}</p></div>
            </section>
            <div>
                <section className="glass panel">
                    <div className="row">
                        <span className="people"><Icon name="people"/>{lot.count} online</span>
                        <Timer lot={lot} seconds={clock.seconds} now={clock.now}/>
                    </div>
                    <div className="price">
                        <small>{priceLabel}</small>
                        <b>{euro(lot.price)}</b>
                    </div>
                    <Controls lot={lot} clock={clock} send={send} disabled={disabled || waitingForResult}/>
                    {error && <p role="alert" className="error">{error}</p>}
                </section>
                <section className="glass panel history">
                    <h3>Rilanci · {lot.total}</h3>
                    {!lot.total && <p>Qui appariranno le ultime 20 offerte.</p>}
                    {historyRows}
                </section>
            </div>
        </div>
    </>;
}

function App() {
    const socketRef = useRef(null);
    const dataState = useState(null);
    const data = dataState[0];
    const setData = dataState[1];

    const idState = useState(null);
    const id = idState[0];  // null indica la home
    const setId = idState[1];

    const tickState = useState(Date.now);
    const tick = tickState[0];
    const setTick = tickState[1];

    const onlineState = useState(false);
    const online = onlineState[0];
    const setOnline = onlineState[1];

    const busyState = useState(false);
    const busy = busyState[0];
    const setBusy = busyState[1];

    const errorState = useState("");
    const error = errorState[0];
    const setError = errorState[1];

    // Connessione e recupero della sessione dopo una disconnessione.
    useEffect(function connectSocket() {
        const session = sessionStorage.getItem("unibid");
        const socket = io({ auth: { session: session } });
        socketRef.current = socket;

        socket.on("session", function saveSession(token) {
            sessionStorage.setItem("unibid", token);
            socket.auth.session = token;
        });

        socket.on("state", function receiveState(state) {
            const now = Date.now();
            const offset = state.now - now;
            setData({ lots: state.lots, seconds: state.seconds, offset: offset });
            setTick(now);
            setOnline(true);

            // Se il lotto non esiste più, torna al catalogo.
            setId(function keepSelection(previous) {
                for (const item of state.lots) {
                    if (item.id === previous) {
                        return previous;
                    }
                }
                return null;
            });
        });

        function markOffline() {
            setOnline(false);
        }

        socket.on("disconnect", markOffline);
        socket.on("connect_error", markOffline);

        // Aggiorniamo solo il display. Il server decide quando chiudere.
        function updateClock() {
            setTick(Date.now());
        }
        const timer = setInterval(updateClock, 500);

        return function disconnect() {
            clearInterval(timer);
            socket.removeAllListeners();
            socket.disconnect();
        };
    }, []);

    function open(nextId) {
        setError("");
        setId(nextId);
        window.scrollTo(0, 0);
    }

    // Una sola richiesta alla volta. Il server conferma o restituisce un errore.
    function send(event, payload, onSuccess) {
        const socket = socketRef.current;
        if (!socket || !socket.connected || busy) return;
        setBusy(true);
        setError("");

        const message = {};
        for (const key of Object.keys(payload)) {
            message[key] = payload[key];
        }
        message.id = id;
        socket.timeout(5000).emit(event, message, function receiveReply(timeout, response) {
            setBusy(false);
            if (timeout) {
                setError("Conferma non ricevuta. Controlla lo stato dell'asta.");
            } else if (response.error) {
                setError(response.error);
            } else if (onSuccess) {
                onSuccess();
            }
        });
    }

    let lots = [];
    let seconds = 0;
    let now = tick;
    if (data) {
        lots = data.lots;
        seconds = data.seconds;
        now = tick + data.offset;
    }

    // Trova l'asta aperta a schermo e la prima spedizione da completare.
    let lot = null;
    let pending = null;
    for (const item of lots) {
        if (item.id === id) {
            lot = item;
        } else if (!pending && item.closed && item.leading && !item.sent) {
            pending = item;
        }
    }

    const clock = { seconds: seconds, now: now };
    let status = "Riconnessione…";
    let statusClass = "connection offline";
    if (online) {
        status = "Connesso";
        statusClass = "connection";
    }

    return <div className="shell">
        <header>
            <button className="brand" onClick={function () { open(null); }} aria-label="UniBid.it, pagina principale">
                <svg aria-hidden="true" width="32" height="32" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2.4"
                    strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 27h14M6 23h10M9 10l7-7 9 9-7 7zM21.5 15.5 29 23M7 12l9 9M18 1l9 9"/>
                </svg>UniBid.it
            </button>
            <span className={statusClass} role="status"><i/>{status}</span>
        </header>
        <main>
            {!online && <p className="notice" role="alert">In attesa del server. I rilanci sono sospesi.</p>}
            {pending && <button className="winnerLink glass" onClick={function () { open(pending.id); }}>
                Hai vinto {pending.title}! Apri il modulo di spedizione <Icon name="arrow"/>
            </button>}
            {data && !lot && <Catalog lots={lots} open={open} clock={clock}/>}
            {lot && <Detail key={lot.id} lot={lot} clock={clock} send={send}
                disabled={!online || busy} error={error} back={function () { open(null); }}/>}
        </main>
        <footer className="version">v. 1.0.5</footer>
    </div>;
}

ReactDOM.createRoot(document.getElementById("root")).render(<App />);
