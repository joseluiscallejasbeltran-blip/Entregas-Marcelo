// app.js
import { jsPDF } from "jspdf";
import SignaturePad from "signature_pad";

const items = [
  "SAL SACO 25 KGS BAHIA",
  "MANTECA SANTA LUCIA 24KGS",
  "ACEITE PRIMECHEF N01 CANOLA/ SOYA BIDON 20 LITROS",
  "MANTECA DE SOYA ALTEÑA PERLA DE 25 KG",
  "HARINA REGULAR WINGOLD 50 LBS",
  "HARINA REGULAR BOUNCER 50 LBS",
  "ACEITE SOYA AVO OILS 35 LBS",
  "MANTECA DE PUERCO VIVA LARD 48 LBS 745634",
  "MANTECA FLAVOR KING 50 LBS",
  "MANTECA DE PUERCO FRY KING 50 LBS 745634 VERDE",
  "CREMA BAVARIA F. FILLING CUB/40 LBS 748352",
  "MANTECA LIQUIDA CREMOSA PARA FREIR 33.5 LBS",
  "MANTECA DE PALMA ALL PURPOSE OLERA 39-43 DE 50 LB"
];

const entregaSelect = document.getElementById("entregaSelect");
const itemsSection = document.getElementById("itemsSection");
const itemsList = document.getElementById("itemsList");
const controls = document.getElementById("controls");
const finalizarBtn = document.getElementById("finalizar");
const downloadLink = document.getElementById("downloadLink");
const addAllZero = document.getElementById("addAllZero");
const clienteInput = document.getElementById("cliente");
const fechaInput = document.getElementById("fecha");
const horaInput = document.getElementById("hora");
const signatureCanvas = document.getElementById("signaturePad");
const clearSig = document.getElementById("clearSig");
const signatureCanvas2 = document.getElementById("signaturePad2");
const clearSig2 = document.getElementById("clearSig2");

let sigPad; // receiver
let sigPad2; // entregador
let lastBlob = null;
let lastPdfName = "control_entrega_marcelo_t.pdf";

function resizeCanvasToDisplaySize(canvas) {
  const ratio = Math.max(window.devicePixelRatio || 1, 1);
  const w = Math.floor(canvas.offsetWidth * ratio);
  const h = Math.floor(canvas.offsetHeight * ratio);
  if (canvas.width !== w || canvas.height !== h) {
    const ctx = canvas.getContext("2d");
    const data = canvas.toDataURL();
    canvas.width = w;
    canvas.height = h;
    const img = new Image();
    img.onload = () => ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    img.src = data;
  }
}
function setupSignature() {
  resizeCanvasToDisplaySize(signatureCanvas);
  sigPad = new SignaturePad(signatureCanvas, { backgroundColor: 'rgba(255,255,255,0)', penColor: 'black' });
  if (signatureCanvas2) {
    resizeCanvasToDisplaySize(signatureCanvas2);
    sigPad2 = new SignaturePad(signatureCanvas2, { backgroundColor: 'rgba(255,255,255,0)', penColor: 'black' });
  }
  window.addEventListener("resize", () => {
    resizeCanvasToDisplaySize(signatureCanvas);
    if (signatureCanvas2) resizeCanvasToDisplaySize(signatureCanvas2);
  });
}
function buildItems() {
  itemsList.innerHTML = "";
  items.forEach((label, idx) => {
    const id = `itm-${idx}`;
    const row = document.createElement("div");
    row.className = "item";
    row.innerHTML = `
      <input type="checkbox" id="${id}-chk" />
      <div class="label"><label for="${id}-chk">${label}</label></div>
      <div class="qty">
        <input aria-label="cantidad-${idx}" id="${id}-qty" type="number" min="0" value="0" />
      </div>
      <div class="inv">
        <input aria-label="factura-${idx}" id="${id}-inv" type="text" placeholder="No. factura" />
        <input aria-label="facturado-${idx}" id="${id}-fact" type="number" min="0" value="0" />
      </div>
      <div class="diff" id="${id}-diff" aria-live="polite" style="min-width:56px;text-align:right;color:#444">0</div>
    `;
    itemsList.appendChild(row);

    const chk = row.querySelector(`#${id}-chk`);
    const qty = row.querySelector(`#${id}-qty`);
    const invNo = row.querySelector(`#${id}-inv`);
    const factQty = row.querySelector(`#${id}-fact`);
    const diffEl = row.querySelector(`#${id}-diff`);

    function updateDiff() {
      const fact = Number(factQty.value) || 0;
      const del = Number(qty.value) || 0;
      const diff = fact - del;
      diffEl.textContent = String(diff);
      // auto-check if delivering something
      if (del > 0) chk.checked = true;
    }

    // If checkbox unchecked and qty>0, check it automatically
    qty.addEventListener("input", () => {
      if (Number(qty.value) > 0) chk.checked = true;
      if (Number(qty.value) <= 0) qty.value = 0;
      updateDiff();
    });
    // If checkbox unchecked, clear qty
    chk.addEventListener("change", () => {
      if (!chk.checked) qty.value = 0;
      if (chk.checked && Number(qty.value) === 0) qty.value = 1;
      updateDiff();
    });

    factQty.addEventListener("input", () => {
      if (Number(factQty.value) < 0) factQty.value = 0;
      updateDiff();
    });

    invNo.addEventListener("input", () => {
      // nothing immediate, but keep value for collectSelected
    });

    // initialize diff
    updateDiff();
  });
}

entregaSelect.addEventListener("change", (e) => {
  const v = e.target.value;
  if (v === "si") {
    itemsSection.classList.remove("hidden");
    controls.classList.remove("hidden");
    if (!sigPad) setupSignature();
    if (!fechaInput.value) fechaInput.value = new Date().toISOString().slice(0,10);
    // set hora automatically to current time (HH:MM)
    const now = new Date();
    const hh = String(now.getHours()).padStart(2,'0');
    const mm = String(now.getMinutes()).padStart(2,'0');
    horaInput.value = `${hh}:${mm}`;
  } else {
    itemsSection.classList.add("hidden");
    controls.classList.add("hidden");
  }
});

addAllZero.addEventListener("click", () => {
  itemsList.querySelectorAll("input[type=number]").forEach(n => n.value = 0);
  itemsList.querySelectorAll("input[type=checkbox]").forEach(c => c.checked = false);
});

clearSig.addEventListener("click", () => { if (sigPad) sigPad.clear(); });
clearSig2.addEventListener("click", () => { if (sigPad2) sigPad2.clear(); });

function collectSelected() {
  const rows = itemsList.querySelectorAll(".item");
  const selected = [];
  rows.forEach((r, i) => {
    const chk = r.querySelector(`input[type=checkbox]`);
    const qty = r.querySelector(`input[type=number]`);
    const invNo = r.querySelector(`#itm-${i}-inv`);
    const factQty = r.querySelector(`#itm-${i}-fact`);
    const diffEl = r.querySelector(`#itm-${i}-diff`);
    if (chk.checked && Number(qty.value) > 0) {
      const fact = Number(factQty.value) || 0;
      const del = Number(qty.value) || 0;
      selected.push({
        code: items[i],
        factura: invNo ? invNo.value || "" : "",
        facturado: fact,
        qty: del,
        diferencia: fact - del
      });
    }
  });
  return selected;
}

async function generatePDF(data) {
  const doc = new jsPDF({ unit: "pt", format: "letter" });
  const left = 40;
  let y = 40;
  doc.setFontSize(14);
  doc.setTextColor(10,50,20);
  doc.text("Control de Entrega de Mercancías — Marcelo T.", left, y);
  y += 22;
  doc.setFontSize(11);
  doc.setTextColor(60,60,60);
  doc.text(`Cliente: ${data.cliente}`, left, y);
  doc.text(`Fecha: ${data.fecha} ${data.hora ? ' ' + data.hora : ''}`, 420, y);
  y += 18;
  doc.setLineWidth(0.6);
  doc.line(left, y, 560, y);
  y += 14;

  doc.setFontSize(11);
  if (data.items.length === 0) {
    doc.text("No se registraron artículos seleccionados.", left, y);
    y += 18;
  } else {
    const tableLeft = left;
    const colCode = 10;
    const colFactura = 300;
    const colFactQty = 430;
    const colEnt = 500;
    const colDiff = 540;
    doc.text("Artículo", tableLeft + colCode, y);
    doc.text("No. factura", tableLeft + colFactura, y);
    doc.text("Fact.", tableLeft + colFactQty, y);
    doc.text("Ent.", tableLeft + colEnt, y);
    doc.text("Diff", tableLeft + colDiff, y);
    y += 12;
    doc.setLineWidth(0.4);
    doc.line(tableLeft, y, 560, y);
    y += 12;
    data.items.forEach(it => {
      const lines = doc.splitTextToSize(it.code, 280);
      doc.text(lines, tableLeft + colCode, y);
      doc.text(it.factura || "-", tableLeft + colFactura, y);
      doc.text(String(it.facturado), tableLeft + colFactQty, y);
      doc.text(String(it.qty), tableLeft + colEnt, y);
      doc.text(String(it.diferencia), tableLeft + colDiff, y);
      y += lines.length * 12 + 8;
      if (y > 720) { doc.addPage(); y = 40; }
    });
  }

  y += 20;
  doc.setLineWidth(0.6);
  doc.line(left, y, 560, y);
  y += 12;
  doc.text("Firma (receptor):", left, y);

  // add receiver signature image if exists
  if (sigPad && !sigPad.isEmpty()) {
    const dataUrl = sigPad.toDataURL("image/png");
    const imgProps = doc.getImageProperties(dataUrl);
    const maxW = 200;
    const scale = Math.min(1, maxW / imgProps.width);
    const imgW = imgProps.width * scale;
    const imgH = imgProps.height * scale;
    doc.addImage(dataUrl, "PNG", left + 110, y - 12, imgW, imgH);
  } else {
    doc.setFontSize(10);
    doc.setTextColor(160,160,160);
    doc.text("(Sin firma)", left + 120, y);
  }

  // second signature block
  const sig2Y = y + 80;
  doc.text("Firma (quien entrega):", left, sig2Y);
  if (sigPad2 && !sigPad2.isEmpty()) {
    const dataUrl2 = sigPad2.toDataURL("image/png");
    const imgProps2 = doc.getImageProperties(dataUrl2);
    const maxW2 = 200;
    const scale2 = Math.min(1, maxW2 / imgProps2.width);
    const imgW2 = imgProps2.width * scale2;
    const imgH2 = imgProps2.height * scale2;
    doc.addImage(dataUrl2, "PNG", left + 150, sig2Y - 12, imgW2, imgH2);
  } else {
    doc.setFontSize(10);
    doc.setTextColor(160,160,160);
    doc.text("(Sin firma)", left + 160, sig2Y);
  }

  doc.setFontSize(9);
  doc.setTextColor(120,120,120);
  doc.text("Documento generado automáticamente. Verifique y envíe a lcallejas@distribucionessantacruz.com", left, 770);

  return doc;
}

finalizarBtn.addEventListener("click", async () => {
  finalizarBtn.disabled = true;
  finalizarBtn.textContent = "Generando PDF...";
  const payload = {
    cliente: clienteInput.value || "Marcelo T.",
    fecha: fechaInput.value || new Date().toISOString().slice(0,10),
    hora: horaInput.value || '',
    items: collectSelected()
  };

  const doc = await generatePDF(payload);
  const blob = doc.output("blob");
  const url = URL.createObjectURL(blob);

  // store blob for sharing/downloading
  lastBlob = blob;

  downloadLink.href = url;
  downloadLink.download = lastPdfName;
  downloadLink.classList.remove("hidden");

  finalizarBtn.textContent = "Finalizar entrega y generar PDF";
  finalizarBtn.disabled = false;
});

buildItems();