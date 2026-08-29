import React, { useState, useEffect } from "react";
import { Bike, Car, Plus, ChevronRight, ArrowLeft, Check, X, Info, Droplet, Wrench, Shield, Receipt, Eye, EyeOff, AlertTriangle } from "lucide-react";
import { auth, db } from "./firebase";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  onAuthStateChanged,
  signOut,
} from "firebase/auth";
import {
  doc,
  getDoc,
  setDoc,
  collection,
  addDoc,
  getDocs,
  updateDoc,
  deleteDoc,
} from "firebase/firestore";

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const formatCOP = (n) => {
  if (n === "" || n === null || n === undefined) return "";
  const num = Number(String(n).replace(/\D/g, ""));
  if (isNaN(num)) return "";
  return num.toLocaleString("es-CO");
};
const todayISO = () => new Date().toISOString().slice(0, 10);
const isVencido = (fecha) => !!fecha && fecha < todayISO();
function latestVencimiento(arr) {
  if (!arr || !arr.length) return null;
  const sorted = [...arr].sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
  return sorted[0]?.vencimiento || null;
}
function vehicleHasAlert(v) {
  return isVencido(latestVencimiento(v.soat)) || isVencido(latestVencimiento(v.tecno));
}
function lastProximoKm(v) {
  const arr = v?.oil || [];
  if (!arr.length) return null;
  const sorted = [...arr].sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
  return sorted[0]?.proximoKm || null;
}

// ---------- small UI atoms ----------
function PillButton({ children, onClick, icon: Icon, subtitle, danger, alert }) {
  return (
    <button
      onClick={onClick}
      style={{
        width: "100%",
        display: "flex",
        alignItems: "center",
        gap: 12,
        padding: "16px 18px",
        borderRadius: 999,
        border: "1px solid #33312e",
        background: "#1f1e1c",
        color: "#f2ede6",
        fontSize: 16,
        fontWeight: 500,
        textAlign: "left",
        cursor: "pointer",
      }}
    >
      {Icon && (
        <span
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: 34,
            height: 34,
            borderRadius: "50%",
            background: danger ? "#3a2320" : "#2a2320",
            color: danger ? "#e07856" : "#d97757",
            flexShrink: 0,
          }}
        >
          <Icon size={18} />
        </span>
      )}
      <span style={{ flex: 1, minWidth: 0 }}>
        <div style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{children}</div>
        {subtitle && (
          <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 12.5, color: "#8a8580", marginTop: 2 }}>
            {subtitle}
            {alert && <AlertTriangle size={13} color="#e0725e" />}
          </div>
        )}
      </span>
      <ChevronRight size={18} color="#6e6a65" style={{ flexShrink: 0 }} />
    </button>
  );
}

function Field({ label, ...props }) {
  return (
    <label style={{ display: "block", marginBottom: 14 }}>
      <div style={{ fontSize: 12.5, color: "#a39d95", marginBottom: 6, fontWeight: 500, letterSpacing: 0.2 }}>
        {label}
      </div>
      <input
        {...props}
        style={{
          width: "100%",
          boxSizing: "border-box",
          padding: "13px 14px",
          borderRadius: 12,
          border: "1px solid #35322e",
          background: "#1a1917",
          color: "#f2ede6",
          fontSize: 15.5,
          outline: "none",
        }}
      />
    </label>
  );
}

function PrimaryButton({ children, onClick, disabled, style }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        width: "100%",
        padding: "14px 18px",
        borderRadius: 999,
        border: "none",
        background: disabled ? "#4a3a30" : "#d97757",
        color: "#1a1512",
        fontSize: 16,
        fontWeight: 600,
        cursor: disabled ? "default" : "pointer",
        opacity: disabled ? 0.6 : 1,
        ...style,
      }}
    >
      {children}
    </button>
  );
}

function TopBar({ title, onBack }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 22, minHeight: 30 }}>
      {onBack && (
        <button
          onClick={onBack}
          style={{
            background: "none",
            border: "none",
            color: "#c9c4bd",
            cursor: "pointer",
            padding: 4,
            display: "flex",
          }}
        >
          <ArrowLeft size={22} />
        </button>
      )}
      {title && <div style={{ fontSize: 15, fontWeight: 600, color: "#c9c4bd" }}>{title}</div>}
    </div>
  );
}

function SuccessOverlay({ message }) {
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: "rgba(15,14,13,0.88)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 14,
        zIndex: 50,
        animation: "fadeIn 0.18s ease-out",
      }}
    >
      <div
        style={{
          width: 64,
          height: 64,
          borderRadius: "50%",
          background: "#d97757",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          animation: "popIn 0.35s cubic-bezier(.34,1.56,.64,1)",
        }}
      >
        <Check size={32} color="#1a1512" strokeWidth={3} />
      </div>
      <div style={{ color: "#f2ede6", fontSize: 15, fontWeight: 500 }}>{message}</div>
      <style>{`
        @keyframes popIn { 0% { transform: scale(0.4); opacity: 0; } 100% { transform: scale(1); opacity: 1; } }
        @keyframes fadeIn { 0% { opacity: 0; } 100% { opacity: 1; } }
      `}</style>
    </div>
  );
}

const TIPOS = [
  { value: "moto", label: "Moto", icon: Bike },
  { value: "carro", label: "Carro", icon: Car },
];

export default function App() {
  const [screen, setScreen] = useState("login");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(null);
  const [showPw, setShowPw] = useState(false);

  const [currentUser, setCurrentUser] = useState(null);
  const [vehicles, setVehicles] = useState([]);
  const [currentVehicle, setCurrentVehicle] = useState(null);
  const [oilRecords, setOilRecords] = useState([]);
  const [tecnoRecords, setTecnoRecords] = useState([]);
  const [soatRecords, setSoatRecords] = useState([]);
  const [impuestoRecords, setImpuestoRecords] = useState([]);

  const [editVehicle, setEditVehicle] = useState(false);
  const [editOilId, setEditOilId] = useState(null);
  const [editTecnoId, setEditTecnoId] = useState(null);
  const [editSoatId, setEditSoatId] = useState(null);
  const [editImpuestoId, setEditImpuestoId] = useState(null);

  // form states
  const [loginForm, setLoginForm] = useState({ username: "", password: "" });
  const [registerForm, setRegisterForm] = useState({ email: "", username: "", password: "", confirm: "" });
  const [recoverForm, setRecoverForm] = useState({ username: "" });
  const [vehicleForm, setVehicleForm] = useState({ tipo: "moto", placa: "", propietario: "", modelo: "", nombre: "" });
  const [oilForm, setOilForm] = useState({ fecha: new Date().toISOString().slice(0, 10), kilometraje: "", filtro: "si", costo: "", notas: "", proximoKm: "" });
  const [tecnoForm, setTecnoForm] = useState({ fecha: new Date().toISOString().slice(0, 10), vencimiento: "", costo: "" });
  const [soatForm, setSoatForm] = useState({ fecha: new Date().toISOString().slice(0, 10), vencimiento: "", costo: "" });
  const [impuestoForm, setImpuestoForm] = useState({ fecha: new Date().toISOString().slice(0, 10), vencimiento: "", costo: "" });

  // keep the session alive across reloads
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        const profileSnap = await getDoc(doc(db, "users", fbUser.uid));
        const profile = profileSnap.exists() ? profileSnap.data() : { username: fbUser.email };
        const user = { uid: fbUser.uid, email: fbUser.email, username: profile.username };
        setCurrentUser(user);
        await loadVehicles(user);
        setScreen((s) => (s === "login" || s === "register" ? "vehicles" : s));
      }
      setLoading(false);
    });
    return () => unsub();
  }, []);

  function flashSuccess(message, next) {
    setSuccess(message);
    setTimeout(() => {
      setSuccess(null);
      if (next) next();
    }, 1100);
  }

  async function loadVehicles(user) {
    const snap = await getDocs(collection(db, "users", user.uid, "vehicles"));
    const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    setVehicles(list);
  }

  // ---------- auth ----------
  async function handleLogin() {
    setError("");
    const { username, password } = loginForm;
    if (!username || !password) return setError("Ingresa usuario y contraseña.");
    try {
      const usernameLower = username.trim().toLowerCase();
      const nameSnap = await getDoc(doc(db, "usernames", usernameLower));
      if (!nameSnap.exists()) return setError("Ese usuario no existe.");
      const { email } = nameSnap.data();
      await signInWithEmailAndPassword(auth, email, password);
      // onAuthStateChanged takes it from here
    } catch (e) {
      setError("Usuario o contraseña incorrectos.");
    }
  }

  async function handleRegister() {
    setError("");
    const { email, username, password, confirm } = registerForm;
    if (!email || !username || !password) return setError("Completa todos los campos.");
    if (password !== confirm) return setError("Las contraseñas no coinciden.");
    const usernameLower = username.trim().toLowerCase();
    try {
      const nameSnap = await getDoc(doc(db, "usernames", usernameLower));
      if (nameSnap.exists()) return setError("Ese usuario ya existe, elige otro.");
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await setDoc(doc(db, "users", cred.user.uid), { username, email });
      await setDoc(doc(db, "usernames", usernameLower), { uid: cred.user.uid, email });
      const user = { uid: cred.user.uid, email, username };
      flashSuccess("Cuenta creada", async () => {
        setCurrentUser(user);
        await loadVehicles(user);
        setScreen("vehicles");
      });
    } catch (e) {
      if (e.code === "auth/email-already-in-use") setError("Ese correo ya está registrado.");
      else if (e.code === "auth/weak-password") setError("La contraseña debe tener al menos 6 caracteres.");
      else setError("No se pudo crear la cuenta.");
    }
  }

  async function handleRecover() {
    setError("");
    const { username } = recoverForm;
    if (!username) return setError("Ingresa tu usuario.");
    try {
      const usernameLower = username.trim().toLowerCase();
      const nameSnap = await getDoc(doc(db, "usernames", usernameLower));
      if (!nameSnap.exists()) return setError("Ese usuario no existe.");
      const { email } = nameSnap.data();
      await sendPasswordResetEmail(auth, email);
      flashSuccess("Enlace enviado a tu correo", () => {
        setRecoverForm({ username: "" });
        setScreen("login");
      });
    } catch (e) {
      setError("No se pudo enviar el enlace.");
    }
  }

  async function logout() {
    await signOut(auth);
    setCurrentUser(null);
    setVehicles([]);
    setCurrentVehicle(null);
    setLoginForm({ username: "", password: "" });
    setScreen("login");
  }

  // ---------- vehicles ----------
  async function handleAddVehicle() {
    setError("");
    const { tipo, placa, propietario, modelo, nombre } = vehicleForm;
    if (!placa || !propietario || !modelo || !nombre) return setError("Completa todos los campos.");
    if (editVehicle) {
      const fields = { tipo, placa: placa.toUpperCase(), propietario, modelo, nombre };
      await updateDoc(doc(db, "users", currentUser.uid, "vehicles", currentVehicle.id), fields);
      const updatedVehicle = { ...currentVehicle, ...fields };
      setCurrentVehicle(updatedVehicle);
      setVehicles(vehicles.map((v) => (v.id === updatedVehicle.id ? updatedVehicle : v)));
      flashSuccess("Vehículo actualizado", () => {
        setEditVehicle(false);
        setScreen("vehicleInfo");
      });
      return;
    }
    const v = { tipo, placa: placa.toUpperCase(), propietario, modelo, nombre, oil: [], tecno: [], soat: [], impuesto: [] };
    const ref = await addDoc(collection(db, "users", currentUser.uid, "vehicles"), v);
    setVehicles([...vehicles, { id: ref.id, ...v }]);
    flashSuccess("Vehículo agregado", () => {
      setVehicleForm({ tipo: "moto", placa: "", propietario: "", modelo: "", nombre: "" });
      setScreen("vehicles");
    });
  }

  function openEditVehicle() {
    setVehicleForm({
      tipo: currentVehicle.tipo,
      placa: currentVehicle.placa,
      propietario: currentVehicle.propietario,
      modelo: currentVehicle.modelo,
      nombre: currentVehicle.nombre,
    });
    setEditVehicle(true);
    setError("");
    setScreen("addVehicle");
  }

  async function handleDeleteVehicle() {
    if (!window.confirm(`¿Eliminar ${currentVehicle.nombre}? Esta acción no se puede deshacer.`)) return;
    await deleteDoc(doc(db, "users", currentUser.uid, "vehicles", currentVehicle.id));
    setVehicles(vehicles.filter((v) => v.id !== currentVehicle.id));
    setCurrentVehicle(null);
    setScreen("vehicles");
  }

  function openVehicle(v) {
    setCurrentVehicle(v);
    setScreen("vehicleDetail");
  }

  async function saveVehicleField(field, updatedArray) {
    await updateDoc(doc(db, "users", currentUser.uid, "vehicles", currentVehicle.id), { [field]: updatedArray });
    const updatedVehicle = { ...currentVehicle, [field]: updatedArray };
    setCurrentVehicle(updatedVehicle);
    setVehicles(vehicles.map((v) => (v.id === updatedVehicle.id ? updatedVehicle : v)));
  }

  function sortByFecha(arr) {
    return [...arr].sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
  }

  function openOilControl(v) {
    setOilRecords(sortByFecha(v.oil || []));
    setScreen("oilControl");
  }

  function openNewOil() {
    setOilForm({ fecha: new Date().toISOString().slice(0, 10), kilometraje: "", filtro: "si", costo: "", notas: "", proximoKm: "" });
    setEditOilId(null);
    setError("");
    setScreen("addOil");
  }

  function openEditOil(r) {
    setOilForm({ fecha: r.fecha, kilometraje: r.kilometraje, filtro: r.filtro, costo: r.costo, notas: r.notas || "", proximoKm: r.proximoKm || "" });
    setEditOilId(r.id);
    setError("");
    setScreen("addOil");
  }

  async function handleAddOil() {
    setError("");
    const { fecha, kilometraje, filtro, costo, notas, proximoKm } = oilForm;
    if (!fecha || !kilometraje) return setError("Ingresa fecha y kilometraje.");
    let updated;
    if (editOilId) {
      updated = (currentVehicle.oil || []).map((r) => (r.id === editOilId ? { ...r, fecha, kilometraje, filtro, costo, notas, proximoKm } : r));
    } else {
      updated = [{ id: uid(), fecha, kilometraje, filtro, costo, notas, proximoKm }, ...(currentVehicle.oil || [])];
    }
    await saveVehicleField("oil", updated);
    setOilRecords(sortByFecha(updated));
    flashSuccess("Registro guardado", () => {
      setEditOilId(null);
      setOilForm({ fecha: new Date().toISOString().slice(0, 10), kilometraje: "", filtro: "si", costo: "", notas: "", proximoKm: "" });
      setScreen("oilControl");
    });
  }

  async function handleDeleteOil() {
    if (!window.confirm("¿Eliminar este registro?")) return;
    const updated = (currentVehicle.oil || []).filter((r) => r.id !== editOilId);
    await saveVehicleField("oil", updated);
    setOilRecords(sortByFecha(updated));
    setEditOilId(null);
    setScreen("oilControl");
  }

  function openTecnoControl(v) {
    setTecnoRecords(sortByFecha(v.tecno || []));
    setScreen("tecnoControl");
  }

  function openNewTecno() {
    setTecnoForm({ fecha: new Date().toISOString().slice(0, 10), vencimiento: "", costo: "" });
    setEditTecnoId(null);
    setError("");
    setScreen("addTecno");
  }

  function openEditTecno(r) {
    setTecnoForm({ fecha: r.fecha, vencimiento: r.vencimiento || "", costo: r.costo || "" });
    setEditTecnoId(r.id);
    setError("");
    setScreen("addTecno");
  }

  async function handleAddTecno() {
    setError("");
    const { fecha, vencimiento, costo } = tecnoForm;
    if (!fecha) return setError("Ingresa la fecha.");
    let updated;
    if (editTecnoId) {
      updated = (currentVehicle.tecno || []).map((r) => (r.id === editTecnoId ? { ...r, fecha, vencimiento, costo } : r));
    } else {
      updated = [{ id: uid(), fecha, vencimiento, costo }, ...(currentVehicle.tecno || [])];
    }
    await saveVehicleField("tecno", updated);
    setTecnoRecords(sortByFecha(updated));
    flashSuccess("Registro guardado", () => {
      setEditTecnoId(null);
      setTecnoForm({ fecha: new Date().toISOString().slice(0, 10), vencimiento: "", costo: "" });
      setScreen("tecnoControl");
    });
  }

  async function handleDeleteTecno() {
    if (!window.confirm("¿Eliminar este registro?")) return;
    const updated = (currentVehicle.tecno || []).filter((r) => r.id !== editTecnoId);
    await saveVehicleField("tecno", updated);
    setTecnoRecords(sortByFecha(updated));
    setEditTecnoId(null);
    setScreen("tecnoControl");
  }

  function openSoatControl(v) {
    setSoatRecords(sortByFecha(v.soat || []));
    setScreen("soatControl");
  }

  function openNewSoat() {
    setSoatForm({ fecha: new Date().toISOString().slice(0, 10), vencimiento: "", costo: "" });
    setEditSoatId(null);
    setError("");
    setScreen("addSoat");
  }

  function openEditSoat(r) {
    setSoatForm({ fecha: r.fecha, vencimiento: r.vencimiento || "", costo: r.costo || "" });
    setEditSoatId(r.id);
    setError("");
    setScreen("addSoat");
  }

  async function handleAddSoat() {
    setError("");
    const { fecha, vencimiento, costo } = soatForm;
    if (!fecha) return setError("Ingresa la fecha.");
    let updated;
    if (editSoatId) {
      updated = (currentVehicle.soat || []).map((r) => (r.id === editSoatId ? { ...r, fecha, vencimiento, costo } : r));
    } else {
      updated = [{ id: uid(), fecha, vencimiento, costo }, ...(currentVehicle.soat || [])];
    }
    await saveVehicleField("soat", updated);
    setSoatRecords(sortByFecha(updated));
    flashSuccess("Registro guardado", () => {
      setEditSoatId(null);
      setSoatForm({ fecha: new Date().toISOString().slice(0, 10), vencimiento: "", costo: "" });
      setScreen("soatControl");
    });
  }

  async function handleDeleteSoat() {
    if (!window.confirm("¿Eliminar este registro?")) return;
    const updated = (currentVehicle.soat || []).filter((r) => r.id !== editSoatId);
    await saveVehicleField("soat", updated);
    setSoatRecords(sortByFecha(updated));
    setEditSoatId(null);
    setScreen("soatControl");
  }

  function openImpuestoControl(v) {
    setImpuestoRecords(sortByFecha(v.impuesto || []));
    setScreen("impuestoControl");
  }

  function openNewImpuesto() {
    setImpuestoForm({ fecha: new Date().toISOString().slice(0, 10), vencimiento: "", costo: "" });
    setEditImpuestoId(null);
    setError("");
    setScreen("addImpuesto");
  }

  function openEditImpuesto(r) {
    setImpuestoForm({ fecha: r.fecha, vencimiento: r.vencimiento || "", costo: r.costo || "" });
    setEditImpuestoId(r.id);
    setError("");
    setScreen("addImpuesto");
  }

  async function handleAddImpuesto() {
    setError("");
    const { fecha, vencimiento, costo } = impuestoForm;
    if (!fecha) return setError("Ingresa la fecha.");
    let updated;
    if (editImpuestoId) {
      updated = (currentVehicle.impuesto || []).map((r) => (r.id === editImpuestoId ? { ...r, fecha, vencimiento, costo } : r));
    } else {
      updated = [{ id: uid(), fecha, vencimiento, costo }, ...(currentVehicle.impuesto || [])];
    }
    await saveVehicleField("impuesto", updated);
    setImpuestoRecords(sortByFecha(updated));
    flashSuccess("Registro guardado", () => {
      setEditImpuestoId(null);
      setImpuestoForm({ fecha: new Date().toISOString().slice(0, 10), vencimiento: "", costo: "" });
      setScreen("impuestoControl");
    });
  }

  async function handleDeleteImpuesto() {
    if (!window.confirm("¿Eliminar este registro?")) return;
    const updated = (currentVehicle.impuesto || []).filter((r) => r.id !== editImpuestoId);
    await saveVehicleField("impuesto", updated);
    setImpuestoRecords(sortByFecha(updated));
    setEditImpuestoId(null);
    setScreen("impuestoControl");
  }

  const motos = vehicles.filter((v) => v.tipo === "moto");
  const carros = vehicles.filter((v) => v.tipo === "carro");

  // ---------- shared shell ----------
  const shell = {
    minHeight: "100vh",
    width: "100%",
    background: "#141311",
    color: "#f2ede6",
    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
    boxSizing: "border-box",
    padding: "28px 20px 40px",
    position: "relative",
    maxWidth: 480,
    margin: "0 auto",
  };

  if (loading) {
    return <div style={shell} />;
  }

  // ---------- LOGIN ----------
  if (screen === "login") {
    return (
      <div style={shell}>
        <div style={{ marginTop: 40, marginBottom: 40 }}>
          <div style={{ width: 52, height: 52, borderRadius: 16, background: "#d97757", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 18 }}>
            <Car size={26} color="#1a1512" />
          </div>
          <div style={{ fontSize: 26, fontWeight: 700 }}>MiGaraje</div>
          <div style={{ fontSize: 14, color: "#a39d95", marginTop: 4 }}>Inicia sesión para continuar</div>
        </div>
        <Field label="Usuario" value={loginForm.username} onChange={(e) => setLoginForm({ ...loginForm, username: e.target.value })} placeholder="tu_usuario" />
        <div style={{ position: "relative" }}>
          <Field
            label="Contraseña"
            type={showPw ? "text" : "password"}
            value={loginForm.password}
            onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
            placeholder="••••••••"
          />
          <button onClick={() => setShowPw(!showPw)} style={{ position: "absolute", right: 14, top: 32, background: "none", border: "none", color: "#8a8580", cursor: "pointer" }}>
            {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
        {error && <div style={{ color: "#e0725e", fontSize: 13.5, marginBottom: 12 }}>{error}</div>}
        <div style={{ marginTop: 8 }}>
          <PrimaryButton onClick={handleLogin}>Iniciar sesión</PrimaryButton>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 20, fontSize: 13.5 }}>
          <button onClick={() => { setError(""); setScreen("register"); }} style={{ background: "none", border: "none", color: "#d97757", cursor: "pointer", padding: 0 }}>
            Crear cuenta nueva
          </button>
          <button onClick={() => { setError(""); setScreen("recover"); }} style={{ background: "none", border: "none", color: "#a39d95", cursor: "pointer", padding: 0 }}>
            Recuperar contraseña
          </button>
        </div>
      </div>
    );
  }

  // ---------- REGISTER ----------
  if (screen === "register") {
    return (
      <div style={shell}>
        {success && <SuccessOverlay message={success} />}
        <TopBar title="Nueva cuenta" onBack={() => setScreen("login")} />
        <Field label="Usuario" value={registerForm.username} onChange={(e) => setRegisterForm({ ...registerForm, username: e.target.value })} placeholder="Elige un nombre" />
        <Field label="Correo electrónico" type="email" value={registerForm.email} onChange={(e) => setRegisterForm({ ...registerForm, email: e.target.value })} placeholder="tu@correo.com" />
        <div style={{ fontSize: 12, color: "#8a8580", marginTop: -8, marginBottom: 16 }}>Solo se usa para recuperar tu contraseña.</div>
        <Field label="Contraseña" type="password" value={registerForm.password} onChange={(e) => setRegisterForm({ ...registerForm, password: e.target.value })} placeholder="••••••••" />
        <Field label="Confirmar contraseña" type="password" value={registerForm.confirm} onChange={(e) => setRegisterForm({ ...registerForm, confirm: e.target.value })} placeholder="••••••••" />

        {error && <div style={{ color: "#e0725e", fontSize: 13.5, marginBottom: 12 }}>{error}</div>}
        <PrimaryButton onClick={handleRegister}>Crear cuenta</PrimaryButton>
      </div>
    );
  }

  // ---------- RECOVER ----------
  if (screen === "recover") {
    return (
      <div style={shell}>
        {success && <SuccessOverlay message={success} />}
        <TopBar title="Recuperar contraseña" onBack={() => setScreen("login")} />
        <Field label="Usuario" value={recoverForm.username} onChange={(e) => setRecoverForm({ username: e.target.value })} placeholder="tu_usuario" />
        {error && <div style={{ color: "#e0725e", fontSize: 13.5, marginBottom: 12 }}>{error}</div>}
        <PrimaryButton onClick={handleRecover}>Enviar enlace de recuperación</PrimaryButton>
      </div>
    );
  }

  // ---------- VEHICLE LIST ----------
  if (screen === "vehicles") {
    return (
      <div style={shell}>
        {success && <SuccessOverlay message={success} />}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 6 }}>
          <div>
            {currentUser?.username && (
              <div style={{ fontSize: 16, fontWeight: 600, color: "#d97757", marginBottom: 4 }}>{currentUser.username}</div>
            )}
            <div style={{ fontSize: 22, fontWeight: 700 }}>Selecciona tu vehículo</div>
          </div>
          <button onClick={logout} style={{ background: "none", border: "none", color: "#8a8580", fontSize: 13, cursor: "pointer", marginTop: 4 }}>
            Salir
          </button>
        </div>

        <div style={{ marginTop: 26 }}>
          {motos.length > 0 && (
            <div style={{ marginBottom: 22 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "0 0 12px" }}>
                <span style={{ fontSize: 12.5, fontWeight: 700, color: "#8a8580", letterSpacing: 1 }}>MOTO</span>
                <div style={{ flex: 1, height: 1, background: "#2a2824" }} />
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {motos.map((v) => (
                  <PillButton key={v.id} icon={Bike} onClick={() => openVehicle(v)} subtitle={v.placa} alert={vehicleHasAlert(v)}>
                    {v.nombre}
                  </PillButton>
                ))}
              </div>
            </div>
          )}

          {carros.length > 0 && (
            <div style={{ marginBottom: 22 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "0 0 12px" }}>
                <span style={{ fontSize: 12.5, fontWeight: 700, color: "#8a8580", letterSpacing: 1 }}>CARRO</span>
                <div style={{ flex: 1, height: 1, background: "#2a2824" }} />
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {carros.map((v) => (
                  <PillButton key={v.id} icon={Car} onClick={() => openVehicle(v)} subtitle={v.placa} alert={vehicleHasAlert(v)}>
                    {v.nombre}
                  </PillButton>
                ))}
              </div>
            </div>
          )}

          {vehicles.length === 0 && (
            <div style={{ color: "#8a8580", fontSize: 14, marginBottom: 20 }}>Aún no tienes vehículos registrados.</div>
          )}

          <button
            onClick={() => { setError(""); setEditVehicle(false); setVehicleForm({ tipo: "moto", placa: "", propietario: "", modelo: "", nombre: "" }); setScreen("addVehicle"); }}
            style={{
              width: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              padding: "15px 18px",
              borderRadius: 999,
              border: "1.5px dashed #4a4640",
              background: "transparent",
              color: "#d97757",
              fontSize: 15,
              fontWeight: 600,
              cursor: "pointer",
              marginTop: 6,
            }}
          >
            <Plus size={18} /> Agregar vehículo
          </button>
        </div>
      </div>
    );
  }

  // ---------- ADD / EDIT VEHICLE ----------
  if (screen === "addVehicle") {
    return (
      <div style={shell}>
        {success && <SuccessOverlay message={success} />}
        <TopBar title={editVehicle ? "Editar vehículo" : "Agregar vehículo"} onBack={() => { setEditVehicle(false); setScreen(editVehicle ? "vehicleInfo" : "vehicles"); }} />

        <div style={{ fontSize: 12.5, color: "#a39d95", marginBottom: 8, fontWeight: 500 }}>Tipo de vehículo</div>
        <div style={{ display: "flex", gap: 10, marginBottom: 18 }}>
          {TIPOS.map((t) => (
            <button
              key={t.value}
              onClick={() => setVehicleForm({ ...vehicleForm, tipo: t.value })}
              style={{
                flex: 1,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                padding: "13px 10px",
                borderRadius: 12,
                border: vehicleForm.tipo === t.value ? "1.5px solid #d97757" : "1px solid #35322e",
                background: vehicleForm.tipo === t.value ? "#2a2119" : "#1a1917",
                color: vehicleForm.tipo === t.value ? "#d97757" : "#c9c4bd",
                fontSize: 14.5,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              <t.icon size={17} /> {t.label}
            </button>
          ))}
        </div>

        <Field label="Placa" value={vehicleForm.placa} onChange={(e) => setVehicleForm({ ...vehicleForm, placa: e.target.value })} placeholder="ABC123" />
        <Field label="Propietario" value={vehicleForm.propietario} onChange={(e) => setVehicleForm({ ...vehicleForm, propietario: e.target.value })} placeholder="Nombre del propietario" />
        <Field label="Modelo (año)" value={vehicleForm.modelo} onChange={(e) => setVehicleForm({ ...vehicleForm, modelo: e.target.value })} placeholder="Ej. 2021" />
        <Field label="Nombre" value={vehicleForm.nombre} onChange={(e) => setVehicleForm({ ...vehicleForm, nombre: e.target.value })} placeholder="Ej. FZ 3.0" />

        {error && <div style={{ color: "#e0725e", fontSize: 13.5, marginBottom: 12 }}>{error}</div>}
        <PrimaryButton onClick={handleAddVehicle}>{editVehicle ? "Guardar cambios" : "Guardar vehículo"}</PrimaryButton>
      </div>
    );
  }

  // ---------- VEHICLE DETAIL ----------
  if (screen === "vehicleDetail" && currentVehicle) {
    return (
      <div style={shell}>
        <TopBar onBack={() => setScreen("vehicles")} />
        <div style={{ textAlign: "center", marginBottom: 30 }}>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: 54,
              height: 54,
              borderRadius: "50%",
              background: "#2a2320",
              color: "#d97757",
              marginBottom: 12,
            }}
          >
            {currentVehicle.tipo === "moto" ? <Bike size={26} /> : <Car size={26} />}
          </div>
          <div style={{ fontSize: 13, color: "#8a8580", marginBottom: 4 }}>{currentVehicle.nombre}</div>
          <div style={{ fontSize: 24, fontWeight: 700, letterSpacing: 1 }}>{currentVehicle.placa}</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <PillButton icon={Info} onClick={() => setScreen("vehicleInfo")}>Más información</PillButton>
          <PillButton icon={Droplet} onClick={() => openOilControl(currentVehicle)}>Control de aceite</PillButton>
          <PillButton icon={Wrench} onClick={() => openTecnoControl(currentVehicle)}>Tecnomecánica</PillButton>
          <PillButton icon={Shield} onClick={() => openSoatControl(currentVehicle)}>SOAT</PillButton>
          <PillButton icon={Receipt} onClick={() => openImpuestoControl(currentVehicle)}>Impuesto</PillButton>
        </div>
      </div>
    );
  }

  // ---------- VEHICLE INFO ----------
  if (screen === "vehicleInfo" && currentVehicle) {
    const rows = [
      ["Nombre", currentVehicle.nombre],
      ["Placa", currentVehicle.placa],
      ["Tipo", currentVehicle.tipo === "moto" ? "Moto" : "Carro"],
      ["Propietario", currentVehicle.propietario],
      ["Modelo (año)", currentVehicle.modelo],
    ];
    return (
      <div style={shell}>
        <TopBar title="Más información" onBack={() => setScreen("vehicleDetail")} />
        <div style={{ border: "1px solid #2a2824", borderRadius: 16, overflow: "hidden", marginBottom: 20 }}>
          {rows.map(([label, value], i) => (
            <div
              key={label}
              style={{
                display: "flex",
                justifyContent: "space-between",
                padding: "15px 16px",
                borderBottom: i < rows.length - 1 ? "1px solid #232019" : "none",
              }}
            >
              <span style={{ color: "#8a8580", fontSize: 14 }}>{label}</span>
              <span style={{ color: "#f2ede6", fontSize: 14.5, fontWeight: 500 }}>{value}</span>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <PillButton icon={Info} onClick={openEditVehicle}>Editar información</PillButton>
          <button
            onClick={handleDeleteVehicle}
            style={{
              width: "100%", padding: "14px 18px", borderRadius: 999, border: "1px solid #3a2320",
              background: "transparent", color: "#e07856", fontSize: 14.5, fontWeight: 600, cursor: "pointer",
            }}
          >
            Eliminar vehículo
          </button>
        </div>
      </div>
    );
  }

  // ---------- OIL CONTROL ----------
  if (screen === "oilControl" && currentVehicle) {
    return (
      <div style={shell}>
        <TopBar title={`Control de aceite · ${currentVehicle.placa}`} onBack={() => setScreen("vehicleDetail")} />

        {oilRecords.length === 0 ? (
          <div style={{ color: "#8a8580", fontSize: 14, marginBottom: 20 }}>Sin registros aún.</div>
        ) : (
          <div style={{ border: "1px solid #2a2824", borderRadius: 16, overflow: "hidden", marginBottom: 20 }}>
            <div style={{ display: "flex", padding: "10px 14px", background: "#1a1917", fontSize: 11.5, color: "#8a8580", fontWeight: 700, letterSpacing: 0.5 }}>
              <div style={{ flex: 1.1 }}>FECHA</div>
              <div style={{ flex: 0.8 }}>KM</div>
              <div style={{ flex: 0.9, textAlign: "center" }}>FILTRO</div>
              <div style={{ flex: 0.9, textAlign: "right" }}>COSTO</div>
            </div>
            {oilRecords.map((r, i) => (
              <div key={r.id} onClick={() => openEditOil(r)} style={{ borderTop: "1px solid #232019", cursor: "pointer" }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    padding: r.notas ? "12px 14px 4px" : "12px 14px",
                    fontSize: 13.5,
                    color: "#d7d2ca",
                  }}
                >
                  <div style={{ flex: 1.1 }}>{r.fecha}</div>
                  <div style={{ flex: 0.8 }}>{r.kilometraje}</div>
                  <div style={{ flex: 0.9, display: "flex", justifyContent: "center" }}>
                    {r.filtro === "si" ? <Check size={16} color="#7fbf7a" /> : <X size={16} color="#8a8580" />}
                  </div>
                  <div style={{ flex: 0.9, textAlign: "right", color: "#a39d95" }}>{r.costo ? `$${formatCOP(r.costo)}` : "—"}</div>
                </div>
                {r.notas && (
                  <div style={{ padding: "0 14px 12px", fontSize: 12.5, color: "#8a8580" }}>{r.notas}</div>
                )}
              </div>
            ))}
          </div>
        )}

        <button
          onClick={openNewOil}
          style={{
            width: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            padding: "15px 18px",
            borderRadius: 999,
            border: "1.5px dashed #4a4640",
            background: "transparent",
            color: "#d97757",
            fontSize: 15,
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          <Plus size={18} /> Nuevo registro
        </button>
      </div>
    );
  }

  // ---------- ADD OIL RECORD ----------
  if (screen === "addOil" && currentVehicle) {
    return (
      <div style={shell}>
        {success && <SuccessOverlay message={success} />}
        <TopBar title={editOilId ? "Editar registro de aceite" : "Nuevo registro de aceite"} onBack={() => setScreen("oilControl")} />

        {!editOilId && lastProximoKm(currentVehicle) && (
          <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 14px", borderRadius: 12, background: "#1a2a1f", border: "1px solid #24382a", color: "#7fbf7a", fontSize: 13, marginBottom: 16 }}>
            <Droplet size={15} /> Próximo cambio recomendado: {formatCOP(lastProximoKm(currentVehicle))} km
          </div>
        )}

        <Field label="Fecha" type="date" value={oilForm.fecha} onChange={(e) => setOilForm({ ...oilForm, fecha: e.target.value })} />
        <Field label="Kilometraje" type="number" value={oilForm.kilometraje} onChange={(e) => setOilForm({ ...oilForm, kilometraje: e.target.value })} placeholder="Ej. 15000" />

        <div style={{ fontSize: 12.5, color: "#a39d95", marginBottom: 8, fontWeight: 500 }}>¿Se cambió el filtro?</div>
        <div style={{ display: "flex", gap: 10, marginBottom: 18 }}>
          {[{ v: "si", l: "Sí" }, { v: "no", l: "No" }].map((opt) => (
            <button
              key={opt.v}
              onClick={() => setOilForm({ ...oilForm, filtro: opt.v })}
              style={{
                flex: 1,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                padding: "13px 10px",
                borderRadius: 12,
                border: oilForm.filtro === opt.v ? "1.5px solid #d97757" : "1px solid #35322e",
                background: oilForm.filtro === opt.v ? "#2a2119" : "#1a1917",
                color: oilForm.filtro === opt.v ? "#d97757" : "#c9c4bd",
                fontSize: 14.5,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              {oilForm.filtro === opt.v && <Check size={16} />} {opt.l}
            </button>
          ))}
        </div>

        <Field label="Costo total" type="number" value={oilForm.costo} onChange={(e) => setOilForm({ ...oilForm, costo: e.target.value })} placeholder="Ej. 85000" />
        <Field label="Próximo cambio recomendado (km)" type="number" value={oilForm.proximoKm} onChange={(e) => setOilForm({ ...oilForm, proximoKm: e.target.value })} placeholder="Ej. 20000" />
        <Field label="Notas (opcional)" value={oilForm.notas} onChange={(e) => setOilForm({ ...oilForm, notas: e.target.value })} placeholder="Ej. Aceite 20W50" />
        {error && <div style={{ color: "#e0725e", fontSize: 13.5, marginBottom: 12 }}>{error}</div>}
        <PrimaryButton onClick={handleAddOil}>{editOilId ? "Guardar cambios" : "Guardar registro"}</PrimaryButton>
        {editOilId && (
          <button
            onClick={handleDeleteOil}
            style={{ width: "100%", padding: "12px", marginTop: 10, background: "transparent", border: "none", color: "#e07856", fontSize: 14, cursor: "pointer" }}
          >
            Eliminar registro
          </button>
        )}
      </div>
    );
  }

  // ---------- TECNOMECÁNICA CONTROL ----------
  if (screen === "tecnoControl" && currentVehicle) {
    return (
      <div style={shell}>
        <TopBar title={`Tecnomecánica · ${currentVehicle.placa}`} onBack={() => setScreen("vehicleDetail")} />

        {tecnoRecords.length === 0 ? (
          <div style={{ color: "#8a8580", fontSize: 14, marginBottom: 20 }}>Sin registros aún.</div>
        ) : (
          <div style={{ border: "1px solid #2a2824", borderRadius: 16, overflow: "hidden", marginBottom: 20 }}>
            <div style={{ display: "flex", padding: "10px 14px", background: "#1a1917", fontSize: 11.5, color: "#8a8580", fontWeight: 700, letterSpacing: 0.5 }}>
              <div style={{ flex: 1 }}>FECHA</div>
              <div style={{ flex: 1 }}>VENCE</div>
              <div style={{ flex: 0.9, textAlign: "right" }}>COSTO</div>
            </div>
            {tecnoRecords.map((r) => (
              <div key={r.id} onClick={() => openEditTecno(r)} style={{ display: "flex", padding: "12px 14px", fontSize: 13.5, borderTop: "1px solid #232019", color: "#d7d2ca", cursor: "pointer" }}>
                <div style={{ flex: 1 }}>{r.fecha}</div>
                <div style={{ flex: 1, color: "#a39d95" }}>{r.vencimiento || "—"}</div>
                <div style={{ flex: 0.9, textAlign: "right", color: "#a39d95" }}>{r.costo ? `$${formatCOP(r.costo)}` : "—"}</div>
              </div>
            ))}
          </div>
        )}

        <button
          onClick={openNewTecno}
          style={{
            width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
            padding: "15px 18px", borderRadius: 999, border: "1.5px dashed #4a4640", background: "transparent",
            color: "#d97757", fontSize: 15, fontWeight: 600, cursor: "pointer",
          }}
        >
          <Plus size={18} /> Nuevo registro
        </button>
      </div>
    );
  }

  // ---------- ADD TECNOMECÁNICA ----------
  if (screen === "addTecno" && currentVehicle) {
    return (
      <div style={shell}>
        {success && <SuccessOverlay message={success} />}
        <TopBar title={editTecnoId ? "Editar registro de tecnomecánica" : "Nuevo registro de tecnomecánica"} onBack={() => setScreen("tecnoControl")} />
        <Field label="Fecha" type="date" value={tecnoForm.fecha} onChange={(e) => setTecnoForm({ ...tecnoForm, fecha: e.target.value })} />
        <Field label="Fecha de vencimiento" type="date" value={tecnoForm.vencimiento} onChange={(e) => setTecnoForm({ ...tecnoForm, vencimiento: e.target.value })} />
        <Field label="Costo total" type="number" value={tecnoForm.costo} onChange={(e) => setTecnoForm({ ...tecnoForm, costo: e.target.value })} placeholder="Ej. 60000" />
        {error && <div style={{ color: "#e0725e", fontSize: 13.5, marginBottom: 12 }}>{error}</div>}
        <PrimaryButton onClick={handleAddTecno}>{editTecnoId ? "Guardar cambios" : "Guardar registro"}</PrimaryButton>
        {editTecnoId && (
          <button
            onClick={handleDeleteTecno}
            style={{ width: "100%", padding: "12px", marginTop: 10, background: "transparent", border: "none", color: "#e07856", fontSize: 14, cursor: "pointer" }}
          >
            Eliminar registro
          </button>
        )}
      </div>
    );
  }

  // ---------- SOAT CONTROL ----------
  if (screen === "soatControl" && currentVehicle) {
    return (
      <div style={shell}>
        <TopBar title={`SOAT · ${currentVehicle.placa}`} onBack={() => setScreen("vehicleDetail")} />

        {soatRecords.length === 0 ? (
          <div style={{ color: "#8a8580", fontSize: 14, marginBottom: 20 }}>Sin registros aún.</div>
        ) : (
          <div style={{ border: "1px solid #2a2824", borderRadius: 16, overflow: "hidden", marginBottom: 20 }}>
            <div style={{ display: "flex", padding: "10px 14px", background: "#1a1917", fontSize: 11.5, color: "#8a8580", fontWeight: 700, letterSpacing: 0.5 }}>
              <div style={{ flex: 1 }}>FECHA</div>
              <div style={{ flex: 1 }}>VENCE</div>
              <div style={{ flex: 0.9, textAlign: "right" }}>COSTO</div>
            </div>
            {soatRecords.map((r) => (
              <div key={r.id} onClick={() => openEditSoat(r)} style={{ display: "flex", padding: "12px 14px", fontSize: 13.5, borderTop: "1px solid #232019", color: "#d7d2ca", cursor: "pointer" }}>
                <div style={{ flex: 1 }}>{r.fecha}</div>
                <div style={{ flex: 1, color: "#a39d95" }}>{r.vencimiento || "—"}</div>
                <div style={{ flex: 0.9, textAlign: "right", color: "#a39d95" }}>{r.costo ? `$${formatCOP(r.costo)}` : "—"}</div>
              </div>
            ))}
          </div>
        )}

        <button
          onClick={openNewSoat}
          style={{
            width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
            padding: "15px 18px", borderRadius: 999, border: "1.5px dashed #4a4640", background: "transparent",
            color: "#d97757", fontSize: 15, fontWeight: 600, cursor: "pointer",
          }}
        >
          <Plus size={18} /> Nuevo registro
        </button>
      </div>
    );
  }

  // ---------- ADD SOAT ----------
  if (screen === "addSoat" && currentVehicle) {
    return (
      <div style={shell}>
        {success && <SuccessOverlay message={success} />}
        <TopBar title={editSoatId ? "Editar registro de SOAT" : "Nuevo registro de SOAT"} onBack={() => setScreen("soatControl")} />
        <Field label="Fecha" type="date" value={soatForm.fecha} onChange={(e) => setSoatForm({ ...soatForm, fecha: e.target.value })} />
        <Field label="Fecha de vencimiento" type="date" value={soatForm.vencimiento} onChange={(e) => setSoatForm({ ...soatForm, vencimiento: e.target.value })} />
        <Field label="Costo total" type="number" value={soatForm.costo} onChange={(e) => setSoatForm({ ...soatForm, costo: e.target.value })} placeholder="Ej. 450000" />
        {error && <div style={{ color: "#e0725e", fontSize: 13.5, marginBottom: 12 }}>{error}</div>}
        <PrimaryButton onClick={handleAddSoat}>{editSoatId ? "Guardar cambios" : "Guardar registro"}</PrimaryButton>
        {editSoatId && (
          <button
            onClick={handleDeleteSoat}
            style={{ width: "100%", padding: "12px", marginTop: 10, background: "transparent", border: "none", color: "#e07856", fontSize: 14, cursor: "pointer" }}
          >
            Eliminar registro
          </button>
        )}
      </div>
    );
  }

  // ---------- IMPUESTO CONTROL ----------
  if (screen === "impuestoControl" && currentVehicle) {
    return (
      <div style={shell}>
        <TopBar title={`Impuesto · ${currentVehicle.placa}`} onBack={() => setScreen("vehicleDetail")} />

        {impuestoRecords.length === 0 ? (
          <div style={{ color: "#8a8580", fontSize: 14, marginBottom: 20 }}>Sin registros aún.</div>
        ) : (
          <div style={{ border: "1px solid #2a2824", borderRadius: 16, overflow: "hidden", marginBottom: 20 }}>
            <div style={{ display: "flex", padding: "10px 14px", background: "#1a1917", fontSize: 11.5, color: "#8a8580", fontWeight: 700, letterSpacing: 0.5 }}>
              <div style={{ flex: 1 }}>FECHA</div>
              <div style={{ flex: 1 }}>VENCE</div>
              <div style={{ flex: 0.9, textAlign: "right" }}>COSTO</div>
            </div>
            {impuestoRecords.map((r) => (
              <div key={r.id} onClick={() => openEditImpuesto(r)} style={{ display: "flex", padding: "12px 14px", fontSize: 13.5, borderTop: "1px solid #232019", color: "#d7d2ca", cursor: "pointer" }}>
                <div style={{ flex: 1 }}>{r.fecha}</div>
                <div style={{ flex: 1, color: "#a39d95" }}>{r.vencimiento || "—"}</div>
                <div style={{ flex: 0.9, textAlign: "right", color: "#a39d95" }}>{r.costo ? `$${formatCOP(r.costo)}` : "—"}</div>
              </div>
            ))}
          </div>
        )}

        <button
          onClick={openNewImpuesto}
          style={{
            width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
            padding: "15px 18px", borderRadius: 999, border: "1.5px dashed #4a4640", background: "transparent",
            color: "#d97757", fontSize: 15, fontWeight: 600, cursor: "pointer",
          }}
        >
          <Plus size={18} /> Nuevo registro
        </button>
      </div>
    );
  }

  // ---------- ADD IMPUESTO ----------
  if (screen === "addImpuesto" && currentVehicle) {
    return (
      <div style={shell}>
        {success && <SuccessOverlay message={success} />}
        <TopBar title={editImpuestoId ? "Editar registro de impuesto" : "Nuevo registro de impuesto"} onBack={() => setScreen("impuestoControl")} />
        <Field label="Fecha" type="date" value={impuestoForm.fecha} onChange={(e) => setImpuestoForm({ ...impuestoForm, fecha: e.target.value })} />
        <Field label="Fecha de vencimiento" type="date" value={impuestoForm.vencimiento} onChange={(e) => setImpuestoForm({ ...impuestoForm, vencimiento: e.target.value })} />
        <Field label="Costo total" type="number" value={impuestoForm.costo} onChange={(e) => setImpuestoForm({ ...impuestoForm, costo: e.target.value })} placeholder="Ej. 320000" />
        {error && <div style={{ color: "#e0725e", fontSize: 13.5, marginBottom: 12 }}>{error}</div>}
        <PrimaryButton onClick={handleAddImpuesto}>{editImpuestoId ? "Guardar cambios" : "Guardar registro"}</PrimaryButton>
        {editImpuestoId && (
          <button
            onClick={handleDeleteImpuesto}
            style={{ width: "100%", padding: "12px", marginTop: 10, background: "transparent", border: "none", color: "#e07856", fontSize: 14, cursor: "pointer" }}
          >
            Eliminar registro
          </button>
        )}
      </div>
    );
  }

  return <div style={shell} />;
}
