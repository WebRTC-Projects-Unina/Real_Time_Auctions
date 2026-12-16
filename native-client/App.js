import React, { useEffect, useRef, useState } from "react";
import { View, Text, TextInput, ScrollView, Pressable, Image, StyleSheet,
    KeyboardAvoidingView, Platform, StatusBar, Keyboard } from "react-native";
import { io } from "socket.io-client";
import Constants from "expo-constants";
import config from "./app.json";

// Expo Go usa il PC che distribuisce il codice tramite Metro.
let initialIP = "";
if (Constants.expoConfig && Constants.expoConfig.hostUri) {
    const metroIP = Constants.expoConfig.hostUri.split(":")[0];
    if (/^(\d{1,3}\.){3}\d{1,3}$/.test(metroIP) && metroIP !== "127.0.0.1") {
        initialIP = metroIP;
    }
}
let initialHost = "";
if (initialIP && !process.env.EXPO_PUBLIC_SERVER_URL) {
    initialHost = "http://" + initialIP + ":3100";
}

const fields = {
    firstName: "Nome",
    lastName: "Cognome",
    phone: "Cellulare (+39)",
    address: "Via e numero civico",
    city: "Città",
    zip: "CAP"
};

function Button(props) {
    const title = props.title;
    const onPress = props.onPress;
    const muted = props.muted;
    const disabled = props.disabled;

    function buttonStyle(button) {
        const styles = [s.button];
        if (muted) {
            styles.push(s.muted);
        }
        if (disabled || button.pressed) {
            styles.push({ opacity: 0.45 });
        }
        return styles;
    }

    let color = "white";
    if (muted) {
        color = "#0066cc";
    }
    return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={buttonStyle}>
        <Text style={{ fontWeight: "700", color: color }}>{title}</Text>
    </Pressable>;
}

function Field(props) {
    const label = props.label;
    const value = props.value;
    const onChangeText = props.onChangeText;
    let keyboard = "default";
    if (props.numeric) {
        keyboard = "number-pad";
    }
    let max = 100;
    if (props.max !== undefined) {
        max = props.max;
    }

    return <TextInput style={s.input} accessibilityLabel={label} placeholder={label}
        placeholderTextColor="#6e6e73" value={value || ""} onChangeText={onChangeText}
        autoCorrect={false} keyboardType={keyboard} maxLength={max}/>;
}

function time(lot, now, seconds) {
    if (lot.closed) {
        return "Conclusa";
    }
    if (!lot.end) {
        return "Durata " + seconds + " s";
    }
    const remaining = Math.max(0, Math.ceil((lot.end - now) / 1000));
    const minutes = String(Math.floor(remaining / 60)).padStart(2, "0");
    const secondsLeft = String(remaining % 60).padStart(2, "0");
    return minutes + ":" + secondsLeft;
}

function LotCard(props) {
    const lot = props.lot;
    const host = props.host;
    const now = props.now;
    const seconds = props.seconds;
    const open = props.open;

    return <View style={s.glass}>
        <View style={s.art}>
            <Image style={{width:"100%",height:190}} resizeMode="contain" source={{uri:host+"/images/"+lot.image+".png"}}/>
        </View>
        <View style={s.pad}>
            <View style={s.row}><Text style={s.hint}>{lot.category}</Text>
                <Text style={s.hint}>{lot.count} online</Text></View>
            <Text style={s.title}>{lot.title}</Text>
            <View style={s.row}><Text style={s.price}>{lot.price} €</Text>
                <Text style={s.time}>{time(lot, now, seconds)}</Text></View>
            {open && <Button title="Vai all’asta" onPress={open}/>}
            {!open && <Text style={s.text}>{lot.description}</Text>}
        </View>
    </View>;
}

// Le stesse tre fasi del client web.
function Actions(props) {
    const lot = props.lot;
    const send = props.send;
    const disabled = props.disabled;
    const seconds = props.seconds;

    if (lot.closed) {
        return <Result lot={lot} send={send} disabled={disabled}/>;
    }
    if (!lot.me) {
        return <JoinForm lot={lot} seconds={seconds} send={send} disabled={disabled}/>;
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

    let instructions = "Il primo ingresso avvia il timer di " + seconds + " secondi.";
    if (lot.end) {
        instructions = "Scegli un nome per questa asta.";
    }

    return <>
        <Text style={s.title}>Entra nell'asta</Text>
        <Text style={s.text}>{instructions}</Text>
        <Field label="Nome per questa asta" value={name} onChangeText={setName} max={18}/>
        <Button title="Partecipa" disabled={disabled || name.trim().length < 2}
            onPress={function () { send("join", { name: name }); }}/>
    </>;
}

function BidForm(props) {
    const lot = props.lot;
    const send = props.send;
    const disabled = props.disabled;

    const valueState = useState("");
    const value = valueState[0];
    const setValue = valueState[1];

    const amount = Number(value);
    const valid = /^\d+$/.test(value) && amount > lot.price && amount <= 1000000;

    function bid() {
        send("bid", { amount: amount }, function () { setValue(""); });
    }

    let title = "Rilancia";
    if (lot.leading) {
        title = "Sei in testa!";
    }
    let leaderText = "Nessuna offerta";
    if (lot.leader) {
        leaderText = "In testa: " + lot.leader;
    }

    const quickButtons = [];
    for (const increment of [5, 10, 25]) {
        quickButtons.push(
            <Button key={increment} muted={true} title={"+" + increment + " €"}
                onPress={function () { setValue(String(lot.price + increment)); }}/>
        );
    }
    let buttonTitle = "Inserisci un importo più alto";
    if (valid) {
        buttonTitle = "Rilancia " + amount + " €";
    }

    return <>
        <Text style={s.title}>{title}</Text>
        <Text style={s.text}>Partecipi come {lot.me} · {leaderText}</Text>
        <Field label={"Minimo " + (lot.price + 1) + " €"} value={value} numeric={true} max={7} onChangeText={setValue}/>
        <View style={s.row}>
            {quickButtons}
        </View>
        <Button title={buttonTitle}
            disabled={disabled || !valid} onPress={bid}/>
    </>;
}

function Result(props) {
    const lot = props.lot;
    const send = props.send;
    const disabled = props.disabled;

    if (!lot.leader) {
        return <Text style={s.title}>Asta senza offerte</Text>;
    }

    let title = "Non hai vinto questa volta";
    if (lot.leading) {
        title = "Congratulazioni, hai vinto!";
    }

    return <>
        <Text style={s.title}>{title}</Text>
        <Text style={s.text}>Vince {lot.leader} con {lot.price} €</Text>
        {lot.sent && <Text style={s.online}>Indirizzo registrato.</Text>}
        {lot.leading && !lot.sent && <ShippingForm send={send} disabled={disabled}/>}
    </>;
}

function ShippingForm(props) {
    const send = props.send;
    const disabled = props.disabled;

    const formState = useState({});
    const form = formState[0];
    const setForm = formState[1];

    function updateField(key, value) {
        setForm(function (previous) {
            const updated = Object.assign({}, previous);
            updated[key] = value;
            return updated;
        });
    }

    const inputs = [];
    for (const key of Object.keys(fields)) {
        let maxLength = 100;
        if (key === "zip") {
            maxLength = 5;
        }
        let label = fields[key];
        if (key === "phone") {
            label = "Es. 3331234567";
        }
        inputs.push(
            <View key={key}>
                <Text style={s.hint}>{fields[key]}</Text>
                <Field label={label}
                    value={form[key]} numeric={key === "zip" || key === "phone"}
                    max={maxLength} onChangeText={function (value) { updateField(key, value); }}/>
            </View>
        );
    }

    return <>
        <Text style={s.text}>Dati di spedizione</Text>
        {inputs}
        <Button title="Conferma indirizzo" disabled={disabled} onPress={function () { send("shipping", form); }}/>
    </>;
}

export default function App() {
    const addressState = useState(process.env.EXPO_PUBLIC_SERVER_URL || initialIP);
    const address = addressState[0];
    const setAddress = addressState[1];

    const hostState = useState(initialHost);
    const host = hostState[0];
    const setHost = hostState[1];

    const sessions = useRef({});
    const scroll = useRef(null);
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
        if (!host) return;
        const session = sessions.current[host];
        const socket = io(host, { auth: { session: session }, timeout: 4500 });
        socketRef.current = socket;

        socket.on("session", function saveSession(token) {
            sessions.current[host] = token;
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
    }, [host]);

    function open(nextId) {
        setError("");
        setId(nextId);
        if (scroll.current) {
            scroll.current.scrollTo({ y: 0, animated: false });
        }
    }

    function connect() {
        const ip = address.trim().replace(/^http:\/\//i, "").replace(/\/$/, "").replace(/:3100$/, "");
        const parts = ip.split(".");
        let validIP = parts.length === 4;
        for (const part of parts) {
            if (!/^\d{1,3}$/.test(part) || Number(part) > 255) {
                validIP = false;
            }
        }
        if (!validIP) {
            setError("Inserisci l'IPv4 del PC, ad esempio 192.168.1.12");
            return;
        }
        Keyboard.dismiss();
        setError("");
        setHost("http://" + ip + ":3100");
    }

    function changeAddress() {
        setHost("");
        setData(null);
        open(null);
    }

    // Una sola richiesta alla volta. Il server conferma o restituisce un errore.
    function send(event, payload, onSuccess) {
        const socket = socketRef.current;
        if (!socket || !socket.connected || busy) return;
        Keyboard.dismiss();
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
    const list = [];
    for (const item of lots) {
        if (!item.closed) {
            list.push(item);
        }
    }
    const waitingForResult = lot && !lot.closed && lot.end !== null && now >= lot.end;
    const disabled = busy || !online || waitingForResult;

    let status = "Aste live";
    let statusStyle = s.hint;
    if (host) {
        status = "Connessione…";
    }
    if (online) {
        status = "● Connesso";
        statusStyle = s.online;
    }
    let behavior = "height";
    if (Platform.OS === "ios") {
        behavior = "padding";
    }
    const productCards = [];
    for (const item of list) {
        productCards.push(
            <LotCard key={item.id} lot={item} open={function () { open(item.id); }} host={host} seconds={seconds} now={now}/>
        );
    }

    const historyRows = [];
    if (lot) {
        for (const bid of lot.bids) {
            historyRows.push(
                <View style={s.row} key={bid.amount}>
                    <Text style={s.text}>{bid.name}</Text>
                    <Text style={s.time}>{bid.amount} €</Text>
                </View>
            );
        }
    }

    return <KeyboardAvoidingView style={s.screen} behavior={behavior}>
        <StatusBar barStyle="dark-content"/>
        <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={s.container}>
            <View style={s.row}>
                <Text style={s.brand}>UniBid.it</Text>
                <Text style={statusStyle}>{status}</Text>
            </View>

            {!host && <View style={[s.glass, s.pad]}>
                <Text style={s.title}>Collegati al PC</Text>
                <Text style={s.text}>Usa la stessa rete Wi-Fi. Inserisci l'IPv4 del PC, senza la porta.</Text>
                <Field label="192.168.1.12" value={address} onChangeText={setAddress}/>
                {error !== "" && <Text style={s.error}>{error}</Text>}
                <Button title="Connetti" onPress={connect}/>
            </View>}

            {host !== "" && !online && <View>
                <Text style={s.error}>In attesa del server. Verifica Wi-Fi e indirizzo.</Text>
                <Button muted={true} title="Cambia indirizzo" onPress={changeAddress}/>
            </View>}

            {pending && <Button title={"Hai vinto " + pending.title + "! Apri il modulo"}
                onPress={function () { open(pending.id); }}/>}

            {data && !lot && <>
                {!list.length && <Text style={s.text}>Nessuna asta disponibile.</Text>}
                {productCards}
            </>}

            {lot && <>
                <Button muted={true} title="← Indietro" onPress={function () { open(null); }}/>
                <LotCard lot={lot} host={host} seconds={seconds} now={now}/>
                <View style={[s.glass, s.pad]}>
                    <Actions key={lot.id} lot={lot} seconds={data.seconds} send={send} disabled={disabled}/>
                    {error !== "" && <Text style={s.error}>{error}</Text>}
                </View>
                <Text style={s.title}>Rilanci · {lot.total}</Text>
                {historyRows}
            </>}
            <Text style={s.version}>v. {config.expo.version}</Text>
        </ScrollView>
    </KeyboardAvoidingView>;
}

const s = StyleSheet.create({
    screen: {flex: 1, backgroundColor: "#f5f5f7"},
    container: {paddingHorizontal: 20, paddingTop: 65, paddingBottom: 56, gap: 18},
    row: {flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6},
    brand: {fontSize: 29, letterSpacing: -1.3, fontWeight: "700", color: "#1d1d1f"},
    glass: {borderRadius: 24, backgroundColor: "white", shadowColor: "#142140", shadowOpacity: .06, shadowRadius: 15, shadowOffset: {width: 0, height: 5}},
    art: {alignItems: "center", paddingTop: 22},
    pad: {padding: 22, gap: 12},
    price: {fontSize: 24, fontWeight: "600", color: "#1d1d1f"},
    title: {fontSize: 23, fontWeight: "700", color: "#1d1d1f", letterSpacing: -.6},
    time: {color: "#54545b", fontSize: 16, fontWeight: "500", fontVariant: ["tabular-nums"]},
    online: {color: "#197141", fontWeight: "500"},
    hint: {color: "#65656b", fontSize: 14},
    version: {color: "#65656b", fontSize: 12, textAlign: "center", marginTop: 12},
    text: {color: "#4c4c51", fontSize: 16, lineHeight: 24},
    error: {color: "#b42921", fontSize: 15},
    button: {backgroundColor: "#0066cc", paddingVertical: 14, paddingHorizontal: 16, borderRadius: 26, alignItems: "center"},
    muted: {backgroundColor: "#e8f1fb"},
    input: {borderWidth: 1, borderColor: "#cdced4", padding: 15, borderRadius: 14, backgroundColor: "#fafafb", fontSize: 17, color: "#1d1d1f"}
});
