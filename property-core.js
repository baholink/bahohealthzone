/* ============================================================
   BAHO PROPERTY — core module
   Follows Baho's architecture rules:
   • Members are identified by localStorage.userEmail, validated against `quiz-profile`
   • NO Firebase Auth in member pages (Auth is used only by property-admin.html)
   • quiz-profile stays the single source of truth for people; this module only writes
     its own namespaced fields (prop*) with updateDoc
   • Notifications go to the shared `notifications` collection using recipientEmail
   ============================================================ */
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import {
    getFirestore, collection, doc, getDoc, getDocs, setDoc, addDoc, updateDoc, deleteDoc,
    onSnapshot, query, where, orderBy, limit, writeBatch, runTransaction, serverTimestamp, Timestamp
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { I18N } from "./property-i18n.js";

export const firebaseConfig = {
    apiKey: "AIzaSyCwr5RzFCCModyytJ1I_5C31NX_qoqp4Vk",
    authDomain: "bahohealthzone-6b910.firebaseapp.com",
    projectId: "bahohealthzone-6b910",
    storageBucket: "bahohealthzone-6b910.appspot.com",
    messagingSenderId: "932152774042",
    appId: "1:932152774042:web:8b4bb34584d9b28dffbe23"
};
export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export {
    collection, doc, getDoc, getDocs, setDoc, addDoc, updateDoc, deleteDoc,
    onSnapshot, query, where, orderBy, limit, writeBatch, runTransaction, serverTimestamp, Timestamp
};

export const OWNER_EMAIL = "rupaaime@gmail.com";
export const COL = {
    profiles: "quiz-profile", notif: "notifications",
    props: "prop_properties", units: "prop_units", tenancies: "prop_tenancies",
    contracts: "prop_contracts", invoices: "prop_invoices", payments: "prop_payments",
    receipts: "prop_receipts", verify: "prop_verify", verified: "prop_verified",
    listings: "prop_listings", maint: "prop_maintenance", disputes: "prop_disputes", audit: "prop_audit"
};

/* ---------------- tiny helpers ---------------- */
export const $ = (id) => document.getElementById(id);
export const norm = (e) => String(e || "").trim().toLowerCase();
export const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const digits = (s) => String(s || "").replace(/\D/g, "");
export const money = (n) => Number(n || 0).toLocaleString("en-US") + " RWF";
const store = {
    get(k, d) { try { return localStorage.getItem(k) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* ignore */ } }
};
export const sessionEmail = () => norm(store.get("userEmail", ""));

export function toast(msg) {
    let el = $("ppToast");
    if (!el) { el = document.createElement("div"); el.id = "ppToast"; el.className = "pp-toast"; document.body.appendChild(el); }
    el.textContent = msg; el.classList.add("show");
    clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove("show"), 2400);
}

/* ---------------- language (EN / RW / FR) ---------------- */
let lang = store.get("baho_lang", "en"); if (!I18N[lang]) lang = "en";
export const getLang = () => lang;
export function t(k, vars) {
    let s = (I18N[lang] && I18N[lang][k]) ?? I18N.en[k] ?? k;
    if (vars) Object.keys(vars).forEach(v => { s = s.split("{" + v + "}").join(vars[v]); });
    return s;
}
export function applyI18N() {
    document.documentElement.lang = lang;
    document.querySelectorAll("[data-i18n]").forEach(el => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll("[data-i18n-html]").forEach(el => { el.innerHTML = t(el.dataset.i18nHtml); });
    document.querySelectorAll("[data-i18n-ph]").forEach(el => { el.placeholder = t(el.dataset.i18nPh); });
    document.querySelectorAll(".pp-lang button").forEach(b => b.classList.toggle("active", b.dataset.lang === lang));
}
export function setLang(l) {
    if (!I18N[l]) l = "en";
    lang = l; store.set("baho_lang", l);
    applyI18N();
    document.dispatchEvent(new CustomEvent("langchange"));
}

/* ---------------- theme + shell ---------------- */
export function setDark(on) {
    document.body.classList.toggle("dark-mode", on);
    store.set("baho_dark", on ? "1" : "0");
    document.querySelectorAll("#ppDark i").forEach(i => { i.className = on ? "fas fa-sun" : "fas fa-moon"; });
}
export function initShell() {
    if (store.get("baho_dark", "0") === "1") setDark(true);
    document.querySelectorAll(".pp-lang button").forEach(b => b.addEventListener("click", () => setLang(b.dataset.lang)));
    const d = $("ppDark"); if (d) d.addEventListener("click", () => setDark(!document.body.classList.contains("dark-mode")));
    const y = $("ppYear"); if (y) y.textContent = new Date().getFullYear();
    // broken image → initials/icon fallback (works for every <img data-fb>)
    document.addEventListener("error", (e) => {
        const im = e.target;
        if (im && im.tagName === "IMG" && im.dataset.fb !== undefined) {
            const d2 = document.createElement("div"); d2.className = "fb"; d2.innerHTML = '<i class="fas fa-house-chimney"></i>';
            im.replaceWith(d2);
        }
    }, true);
    applyI18N();
}

/* ---------------- dates ---------------- */
const LOCALES = { en: "en-GB", rw: "en-GB", fr: "fr-FR" };
export function toDate(v) {
    if (!v) return null;
    if (v.toDate) return v.toDate();
    if (typeof v === "string") return new Date(/^\d{4}-\d{2}-\d{2}$/.test(v) ? v + "T00:00:00" : v);
    return new Date(v);
}
export function fmtDate(v) {
    const d = toDate(v); if (!d || isNaN(d)) return "—";
    return d.toLocaleDateString(LOCALES[lang] || "en-GB", { day: "2-digit", month: "short", year: "numeric" });
}
const pad = (n) => String(n).padStart(2, "0");
export const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
export const monthKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
export function nextMonth(p) { let [y, m] = p.split("-").map(Number); m++; if (m > 12) { m = 1; y++; } return `${y}-${pad(m)}`; }
export function monthLabel(p) {
    const [y, m] = p.split("-").map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString(LOCALES[lang] || "en-GB", { month: "long", year: "numeric" });
}
export function dueDateFor(period, dueDay) {
    const [y, m] = period.split("-").map(Number);
    const dim = new Date(y, m, 0).getDate();
    const d = Math.min(Math.max(1, Number(dueDay) || 5), dim);
    return `${period}-${pad(d)}`;
}
export function randCode(len = 8) {
    const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", a = new Uint32Array(len);
    (window.crypto || window.msCrypto).getRandomValues(a);
    return Array.from(a, n => A[n % A.length]).join("");
}

/* ---------------- business rules ---------------- */
export function invoiceState(inv) {
    const bal = Number(inv.balance ?? (Number(inv.amount || 0) - Number(inv.paid || 0)));
    if (bal <= 0) return "paid";
    if (inv.dueDate && inv.dueDate < todayStr()) return "overdue";
    if (Number(inv.paid || 0) > 0) return "partial";
    return "pending";
}
export function unitState(unit, tenancies) {
    const tn = tenancies.filter(x => x.unitId === unit.id);
    if (tn.some(x => x.status === "active")) return "occupied";
    if (tn.some(x => x.status === "invited")) return "reserved";
    return "vacant";
}
export const badge = (s, label) => `<span class="pp-badge s-${esc(s)}">${esc(label || t("st_" + s))}</span>`;

/* ---------------- session (Baho model: localStorage + quiz-profile) ---------------- */
export async function loadSession() {
    const email = sessionEmail();
    if (!email) return { state: "guest" };
    try {
        const snap = await getDoc(doc(db, COL.profiles, email));
        if (!snap.exists()) return { state: "noprofile", email };
        const p = snap.data();
        if (p.status === "blocked" || p.accountStatus === "blocked") return { state: "blocked", email, profile: p };
        return { state: "ok", email, profile: { ...p, email } };
    } catch (e) { console.warn("[property] session failed", e); return { state: "error", email }; }
}
export function gateHtml(state) {
    const map = {
        guest: ["fa-lock", "gate_guest_t", "gate_guest_s", true],
        noprofile: ["fa-user-plus", "gate_noprofile_t", "gate_noprofile_s", true],
        blocked: ["fa-ban", "gate_blocked_t", "gate_blocked_s", false],
        error: ["fa-triangle-exclamation", "gate_error_t", "gate_error_s", false]
    };
    const [ic, tt, ss, login] = map[state] || map.error;
    return `<div class="pp-card pp-gate"><i class="fas ${ic} big"></i><h2 class="pp-h2">${esc(t(tt))}</h2>
        <p class="pp-sub">${esc(t(ss))}</p>
        ${login ? `<a class="pp-btn teal" href="quiz-reg.html"><i class="fas fa-right-to-bracket"></i> ${esc(t("login"))}</a>` : ""}</div>`;
}
export const profileName = (p, email) => (p && (p.hubServiceName || p.name)) || String(email || "").split("@")[0];
export const profilePhone = (p) => (p && (p.propPhone || p.phone || p.whatsapp)) || "";

/* ---------------- audit + notifications ---------------- */
export async function audit(action, entityType, entityId, meta) {
    try {
        await addDoc(collection(db, COL.audit), { actor: sessionEmail(), action, entityType, entityId: entityId || "", meta: meta || {}, createdAt: serverTimestamp() });
    } catch (e) { console.warn("[audit]", e); }
}
// uses the shared `notifications` collection → shows in the main Baho bell
export async function notify(toEmail, title, message, link) {
    if (!toEmail) return;
    try {
        await addDoc(collection(db, COL.notif), {
            recipientEmail: norm(toEmail), senderEmail: sessionEmail(), title, message,
            type: "property", source: "baho-property", link: link || "", read: false, createdAt: serverTimestamp()
        });
    } catch (e) { console.warn("[notify]", e); }
}

/* ---------------- Swal helpers ---------------- */
export async function askForm({ title, fields, confirmText, width = 640, note = "" }) {
    const row = (f) => {
        const id = "f_" + f.id;
        if (f.type === "checkbox")
            return `<div class="full"><label class="chk"><input type="checkbox" id="${id}" ${f.value ? "checked" : ""}> ${esc(f.label)}</label></div>`;
        let input;
        if (f.type === "select") {
            input = `<select id="${id}">${(f.options || []).map(o => {
                const v = typeof o === "object" ? o.v : o, l = typeof o === "object" ? o.l : o;
                return `<option value="${esc(v)}" ${String(v) === String(f.value) ? "selected" : ""}>${esc(l)}</option>`;
            }).join("")}</select>`;
        } else if (f.type === "textarea") {
            input = `<textarea id="${id}" placeholder="${esc(f.placeholder || "")}">${esc(f.value || "")}</textarea>`;
        } else {
            input = `<input id="${id}" type="${f.type || "text"}" value="${esc(f.value ?? "")}" placeholder="${esc(f.placeholder || "")}"
                ${f.min != null ? `min="${f.min}"` : ""} ${f.max != null ? `max="${f.max}"` : ""} ${f.step ? `step="${f.step}"` : ""}>`;
        }
        return `<div class="${f.type === "textarea" || f.full ? "full" : ""}"><label for="${id}">${esc(f.label)}${f.required ? " *" : ""}</label>${input}</div>`;
    };
    const res = await Swal.fire({
        title: esc(title), width, showCancelButton: true, focusConfirm: false,
        confirmButtonText: confirmText || t("save"), cancelButtonText: t("cancel"), confirmButtonColor: "#0f766e",
        html: `${note ? `<div class="pp-note">${note}</div>` : ""}<div class="pp-form">${fields.map(row).join("")}</div>`,
        preConfirm: () => {
            const out = {};
            for (const f of fields) {
                const el = document.getElementById("f_" + f.id);
                if (f.type === "checkbox") { out[f.id] = el.checked; continue; }
                let v = el.value.trim();
                if (f.required && v === "") { Swal.showValidationMessage(t("req_field", { f: f.label })); return false; }
                if (f.type === "email" && v && !/^\S+@\S+\.\S+$/.test(v)) { Swal.showValidationMessage(t("bad_email")); return false; }
                if (f.type === "number") {
                    v = v === "" ? null : Number(v);
                    if (v !== null && (isNaN(v) || (f.min != null && v < f.min) || (f.max != null && v > f.max))) { Swal.showValidationMessage(t("bad_number", { f: f.label })); return false; }
                }
                out[f.id] = f.type === "email" ? norm(v) : v;
            }
            return out;
        }
    });
    return res.isConfirmed ? res.value : null;
}
export async function askConfirm({ title, text, confirm, danger }) {
    const r = await Swal.fire({
        title: esc(title), text, icon: danger ? "warning" : "question", showCancelButton: true,
        confirmButtonText: confirm || t("confirm"), cancelButtonText: t("cancel"),
        confirmButtonColor: danger ? "#ef4444" : "#0f766e"
    });
    return r.isConfirmed;
}

/* ---------------- disputes (shared) ---------------- */
export async function openDispute(email, role, ctx = {}) {
    const v = await askForm({
        title: t("dispute_title"), confirmText: t("send"),
        note: esc(t("dispute_note")),
        fields: [
            { id: "type", label: t("dispute_type"), type: "select", value: "payment", options: ["payment", "contract", "property", "deposit", "maintenance", "fraud"].map(k => ({ v: k, l: t("dt_" + k) })) },
            { id: "description", label: t("description"), type: "textarea", required: true }
        ]
    });
    if (!v) return false;
    await addDoc(collection(db, COL.disputes), {
        openedBy: email, role, type: v.type, description: v.description,
        propertyId: ctx.propertyId || "", tenancyId: ctx.tenancyId || "", status: "open", createdAt: serverTimestamp()
    });
    await audit("dispute.open", "dispute", "", { type: v.type });
    toast(t("dispute_sent"));
    return true;
}

/* ---------------- CSV ---------------- */
export function csvDownload(name, headers, rows) {
    const q = (x) => `"${String(x ?? "").replace(/"/g, '""')}"`;
    const csv = [headers, ...rows].map(r => r.map(q).join(",")).join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}

/* ---------------- verification link ---------------- */
export function verifyUrl(code) {
    return location.origin + location.pathname.replace(/[^/]*$/, "") + "property-verify.html?code=" + encodeURIComponent(code);
}

/* ---------------- CONTRACT template (EN / RW / FR) ---------------- */
const CT = {
    en: {
        title: "Rental Agreement", ref: "Reference", parties: "Parties", landlord: "Landlord / Manager", tenant: "Tenant",
        property: "Property", propName: "Property", unit: "Unit", location: "Location",
        financial: "Financial terms", rent: "Monthly rent", deposit: "Deposit", due: "Rent due", dueTxt: "Day {n} of every month",
        dates: "Dates", start: "Start date", end: "End date", openEnded: "Open-ended", notice: "Notice period", noticeTxt: "{n} days",
        resp: "Responsibilities", defaultResp: "Utilities, maintenance and other obligations are as agreed between the parties. Unless otherwise agreed in writing, the tenant keeps the unit in good condition and the landlord is responsible for structural repairs.",
        special: "Special conditions", audit: "Audit trail", created: "Created", approved: "Approved by landlord", accepted: "Accepted by tenant", pending: "Pending",
        disclaimer: "This document is a template generated by Baho Property from the tenancy details entered by the landlord. Its legal effect depends on applicable law and on the approval/acceptance evidence recorded. It should be reviewed by qualified legal counsel before commercial use."
    },
    rw: {
        title: "Amasezerano y'Ubukode", ref: "Nomero", parties: "Impande zombi", landlord: "Nyir'inzu / Umuyobozi", tenant: "Umukodesha",
        property: "Inyubako", propName: "Inyubako", unit: "Igice", location: "Aho iherereye",
        financial: "Ibijyanye n'amafaranga", rent: "Ubukode bw'ukwezi", deposit: "Ingwate", due: "Igihe cyo kwishyura", dueTxt: "Ku itariki {n} ya buri kwezi",
        dates: "Amatariki", start: "Itariki itangiriraho", end: "Itariki irangiriraho", openEnded: "Nta tariki ihari", notice: "Igihe cyo kuburira", noticeTxt: "Iminsi {n}",
        resp: "Inshingano", defaultResp: "Amazi, amashanyarazi, gusana n'izindi nshingano bikurikiza ibyo impande zombi zumvikanyeho. Keretse byumvikanyweho mu nyandiko, umukodesha agumisha inzu iri mu buryo bwiza naho nyir'inzu ashinzwe gusana imiterere y'inyubako.",
        special: "Ibindi byumvikanyweho", audit: "Amateka y'iyemezwa", created: "Byakozwe", approved: "Byemejwe na nyir'inzu", accepted: "Byemewe n'umukodesha", pending: "Biracyategerejwe",
        disclaimer: "Iki cyangombwa ni icyitegererezo cyakozwe na Baho Property hakurikijwe amakuru y'ubukode yinjijwe na nyir'inzu. Agaciro kacyo mu mategeko gashingira ku mategeko akurikizwa no ku bimenyetso by'ukwemera byanditswe. Kigomba gusuzumwa n'umunyamategeko ubifitiye ububasha mbere yo kugikoresha mu bucuruzi."
    },
    fr: {
        title: "Contrat de location", ref: "Référence", parties: "Parties", landlord: "Bailleur / Gestionnaire", tenant: "Locataire",
        property: "Bien", propName: "Bien", unit: "Unité", location: "Localisation",
        financial: "Conditions financières", rent: "Loyer mensuel", deposit: "Caution", due: "Échéance du loyer", dueTxt: "Le {n} de chaque mois",
        dates: "Dates", start: "Date de début", end: "Date de fin", openEnded: "Durée indéterminée", notice: "Préavis", noticeTxt: "{n} jours",
        resp: "Responsabilités", defaultResp: "Les charges, l'entretien et les autres obligations sont ceux convenus entre les parties. Sauf accord écrit contraire, le locataire maintient le logement en bon état et le bailleur assume les réparations structurelles.",
        special: "Conditions particulières", audit: "Piste d'audit", created: "Créé", approved: "Approuvé par le bailleur", accepted: "Accepté par le locataire", pending: "En attente",
        disclaimer: "Ce document est un modèle généré par Baho Property à partir des informations de location saisies par le bailleur. Sa valeur juridique dépend de la loi applicable et des preuves d'approbation/acceptation enregistrées. Il doit être revu par un conseiller juridique qualifié avant tout usage commercial."
    }
};
export function contractHtml(c, L) {
    const d = CT[L || c.lang || lang] || CT.en;
    const r = (k, v) => `<tr><td class="k">${esc(k)}</td><td>${esc(v)}</td></tr>`;
    return `<div class="pp-contract">
        <h3>${esc(d.title)}</h3>
        <div class="muted">${esc(d.ref)}: ${esc(c.ref || c.id || "—")} · v${esc(c.version || 1)}</div>
        <h4>1. ${esc(d.parties)}</h4><table>
            ${r(d.landlord, `${c.landlordName || ""} (${c.landlordEmail || ""})`)}
            ${r(d.tenant, `${c.tenantName || ""} (${c.tenantEmail || ""})`)}</table>
        <h4>2. ${esc(d.property)}</h4><table>
            ${r(d.propName, c.propertyName)}${r(d.unit, c.unitNumber)}${r(d.location, c.location)}</table>
        <h4>3. ${esc(d.financial)}</h4><table>
            ${r(d.rent, money(c.rent))}${r(d.deposit, money(c.deposit))}${r(d.due, d.dueTxt.replace("{n}", c.dueDay || 5))}</table>
        <h4>4. ${esc(d.dates)}</h4><table>
            ${r(d.start, fmtDate(c.startDate))}${r(d.end, c.endDate ? fmtDate(c.endDate) : d.openEnded)}${r(d.notice, d.noticeTxt.replace("{n}", c.noticeDays || 30))}</table>
        <h4>5. ${esc(d.resp)}</h4><p>${esc(c.responsibilities || d.defaultResp)}</p>
        <h4>6. ${esc(d.special)}</h4><p>${esc(c.special || "—")}</p>
        <h4>7. ${esc(d.audit)}</h4><table>
            ${r(d.created, fmtDate(c.createdAt))}${r(d.approved, c.approvedAt ? fmtDate(c.approvedAt) : d.pending)}${r(d.accepted, c.acceptedAt ? fmtDate(c.acceptedAt) + " — " + (c.acceptedBy || "") : d.pending)}</table>
        <div class="disc">${esc(d.disclaimer)}</div></div>`;
}

/* ---------------- RECEIPT (printable, with QR) ---------------- */
const RT = {
    en: { title: "Payment Receipt", no: "Receipt no.", date: "Date", amount: "Amount paid", method: "Method", ref: "Reference", period: "Rent period", property: "Property", unit: "Unit", tenant: "Tenant", landlord: "Received by", status: "Status", ok: "SUCCESSFUL", scan: "Scan to verify this receipt", print: "Print / Save as PDF", foot: "Issued digitally by Baho Property · Verification code" },
    rw: { title: "Inyemezabwishyu", no: "Nomero y'inyemezabwishyu", date: "Itariki", amount: "Amafaranga yishyuwe", method: "Uburyo", ref: "Nomero y'ubwishyu", period: "Ukwezi k'ubukode", property: "Inyubako", unit: "Igice", tenant: "Umukodesha", landlord: "Yakiriwe na", status: "Imiterere", ok: "BYAGENZE NEZA", scan: "Sikana kugira ngo ugenzure iyi nyemezabwishyu", print: "Sohora / Bika nka PDF", foot: "Yatanzwe n'ikoranabuhanga na Baho Property · Kode yo kugenzura" },
    fr: { title: "Reçu de paiement", no: "N° de reçu", date: "Date", amount: "Montant payé", method: "Moyen", ref: "Référence", period: "Période de loyer", property: "Bien", unit: "Unité", tenant: "Locataire", landlord: "Reçu par", status: "Statut", ok: "RÉUSSI", scan: "Scannez pour vérifier ce reçu", print: "Imprimer / Enregistrer en PDF", foot: "Émis numériquement par Baho Property · Code de vérification" }
};
export function printReceipt(r) {
    const d = RT[lang] || RT.en;
    const url = verifyUrl(r.verificationCode);
    const row = (k, v) => `<tr><td class="k">${esc(k)}</td><td>${esc(v)}</td></tr>`;
    const w = window.open("", "_blank");
    if (!w) { Swal.fire(t("popup_blocked")); return; }
    w.document.write(`<!DOCTYPE html><html lang="${lang}"><head><meta charset="UTF-8"><title>${esc(r.receiptNumber)}</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>body{font-family:system-ui,Segoe UI,Arial,sans-serif;margin:0;background:#f4f7fb;color:#0f172a}
.rc{max-width:560px;margin:24px auto;background:#fff;border-radius:18px;overflow:hidden;box-shadow:0 10px 40px rgba(0,0,0,.1)}
.hd{background:linear-gradient(135deg,#102a43,#0f766e);color:#fff;padding:22px 26px}.hd b{font-size:20px;font-style:italic}.hd small{display:block;opacity:.8;margin-top:3px;letter-spacing:.12em;text-transform:uppercase;font-size:10px}
.bd{padding:22px 26px}h2{margin:0 0 4px;font-size:18px}.amt{font-size:28px;font-weight:900;color:#0f766e;margin:8px 0 14px}
table{width:100%;border-collapse:collapse;font-size:13px}td{padding:8px 0;border-bottom:1px solid #e2e8f0}td.k{color:#64748b;font-weight:700;width:40%}
.ok{display:inline-block;background:#d1fae5;color:#065f46;font-weight:800;font-size:11px;border-radius:50px;padding:3px 12px}
.qr{display:flex;gap:16px;align-items:center;margin-top:18px;padding-top:16px;border-top:1px dashed #cbd5e1}.qr small{color:#64748b;font-size:11px;line-height:1.5}
.ft{background:#f1f5f9;padding:12px 26px;font-size:11px;color:#64748b}
.bt{display:block;margin:0 auto 24px;padding:12px 28px;border:none;border-radius:50px;background:#0f766e;color:#fff;font-weight:800;cursor:pointer;font-size:14px}
@media print{body{background:#fff}.rc{box-shadow:none;margin:0}.bt{display:none}}</style></head><body>
<div class="rc"><div class="hd"><b>Baho Property</b><small>Baho Health Hub</small></div>
<div class="bd"><h2>${esc(d.title)}</h2><div class="ok">${esc(d.ok)}</div><div class="amt">${esc(money(r.amount))}</div>
<table>${row(d.no, r.receiptNumber)}${row(d.date, fmtDate(r.issuedAt))}${row(d.period, r.period ? monthLabel(r.period) : "—")}${row(d.property, r.propertyName)}${row(d.unit, r.unitNumber)}${row(d.tenant, r.tenantName)}${row(d.landlord, r.landlordName)}${row(d.method, r.method)}${row(d.ref, r.reference || "—")}</table>
<div class="qr"><div id="qr"></div><small>${esc(d.scan)}<br><b>${esc(r.verificationCode)}</b></small></div></div>
<div class="ft">${esc(d.foot)}: ${esc(r.verificationCode)}</div></div>
<button class="bt" onclick="window.print()">${esc(d.print)}</button>
<script src="https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"><\/script>
<script>try{new QRCode(document.getElementById('qr'),{text:${JSON.stringify(url)},width:110,height:110});}catch(e){}<\/script>
</body></html>`);
    w.document.close();
}
