const precioBase = 150.0;
const recargoExceso = 50.0;
const limiteEquipaje = 23.0;
const urlAsientos = "./data/data.json";
const storeKeyCarrito = "flyCarrito";
const storeKeyAsientos = "flyAsientos";
const sessionKeyUltimaReserva = "flyUltimaReserva";
const storeKeyReservas = "flyReservas";

function cargarDesdeStorage(clave, valorPorDefecto) {
  try {
    return JSON.parse(localStorage.getItem(clave)) || valorPorDefecto;
  } catch {
    return valorPorDefecto;
  }
}

function guardarEnStorage(clave, datos) {
  localStorage.setItem(clave, JSON.stringify(datos));
}

function sincronizarEstado() {
  guardarEnStorage(storeKeyCarrito, carrito);
  guardarEnStorage(storeKeyAsientos, asientos);
  guardarEnStorage(storeKeyReservas, reservas);
}

let reservas = cargarDesdeStorage(storeKeyReservas, []);
let asientos = [];
let carrito = cargarDesdeStorage(storeKeyCarrito, []);
let asientoSeleccionado = null;
let timerFeedback = {};

const contenedorAsientos = document.getElementById("pasajeros-container");
const formPasajero = document.getElementById("form-pasajero");
const inputPrecio = document.getElementById("precio");
const labelAsiento = document.getElementById("label-asiento-seleccionado");
const listaCarrito = document.getElementById("carrito-lista");
const spanTotal = document.getElementById("carrito-total");
const botonAgregar = document.getElementById("AgregarCarro");
const inputPesoEquipaje = document.getElementById("peso-equipaje");
const inputExcesoEquipaje = document.getElementById("exceso-equipaje");
const botonConfirmar = document.getElementById("confirmar-reserva");
const selectCuotas = document.getElementById("cuotas");
const mensajeForm = document.getElementById("edicion-pasajeros");
const feedbackCarrito = document.getElementById("feedback-carrito");
const botonReiniciar = document.getElementById("reiniciar-sistema");
const avisoInfo = document.getElementById("aviso-info");
const estadoCarga = document.getElementById("estado-carga");
const estadoPago = document.getElementById("estado-pago");
const contadorLibres = document.getElementById("contador-libres");

function notificar(texto, tipo = "exito") {
  Toastify({
    text: texto,
    duration: 3500,
    gravity: "top",
    position: "right",
    className: `toast-${tipo}`,
  }).showToast();
}

function mostrarEstado(estadoCarga,texto, tipo = "exito") {
  estadoCarga.innerHTML = `<p class="feedback-${tipo}">${texto}</p>`;
}

function limpiarEstado(contenedor) {
  contenedor.innerHTML = "";
}

function mostrarFeedback(contenedor, texto, tipo = "error") {
  mostrarEstado(contenedor, texto, tipo);
  clearTimeout(timerFeedback[contenedor.id]);
  timerFeedback[contenedor.id] = setTimeout(() => {
    limpiarEstado(contenedor);
  }, 4000);
}

avisoInfo.innerHTML = `<p class="feedback-exito">🔔 Equipaje hasta ${limiteEquipaje} kg sin recargo. Si lo superás, se suma un recargo de $${recargoExceso}.</p>`;

// Pide los asientos al archivo data.json con fetch
async function obtenerAsientos() {
  const respuesta = await fetch(urlAsientos);
  if (!respuesta.ok) {
    throw new Error(`No se pudo leer ${urlAsientos} (error ${respuesta.status})`);
  }
  return await respuesta.json();
}

// Simula el procesamiento del pago, con una falla del 50% de las veces
function procesarPago(total) {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (Math.random() < 0.5) {
        reject(new Error("Pago rechazado por el banco"));
      } else {
        resolve({ aprobado: true, monto: total });
      }
    }, 2000);
  });
}

async function iniciarSimulador() {
  mostrarEstado(estadoCarga, "⏳ Cargando asientos...", "exito");

  try {
    asientos = await obtenerAsientos();  

    const asientosGuardados = cargarDesdeStorage(storeKeyAsientos, []);
    asientosGuardados.forEach((asientoGuardado) => {
      cambiarEstadoAsiento(asientoGuardado.id, asientoGuardado.ocupado);
    });
    notificar(`✔️ ${asientos.length} asientos cargados con éxito`, "exito");
  } catch (error) {
    asientos = [];
    notificar(`❌ No se pudieron cargar los asientos: ${error.message}`, "error");
  } finally {
    limpiarEstado(estadoCarga);
    renderizarAsientos(asientos);
    renderizarCarrito();
  }
}

// ------------------------------------------------------------
// Asientos
// ------------------------------------------------------------

function sumarMontos(...montos) {
  return montos.reduce((acumulado, monto) => acumulado + monto, 0);
}

function cambiarEstadoAsiento(asientoId, ocupado) {
  const asiento = asientos.find((asientoActual) => asientoActual.id === asientoId);
  if (asiento) {
    asiento.ocupado = ocupado;
  }
}

function renderizarAsientos(listaAsientos) {
  let libres = 0;
  let html = "";

  listaAsientos.forEach((asiento) => {
    if (!asiento.ocupado) {
      libres += 1;
    }

    const esSeleccionado = asientoSeleccionado && asientoSeleccionado.id === asiento.id;
    const claseEstado = asiento.ocupado ? "asiento-comprado" : esSeleccionado ? "asiento-seleccionado" : "";
    html += `
      <div class="tarjeta-asiento ${claseEstado}">
        <h3>${asiento.nombre}</h3>
        <p>Precio: $${asiento.precio}</p>
        <button type="button" class="btn-seleccionar" ${asiento.ocupado ? "disabled" : ""}>
          ${asiento.ocupado ? "Ocupado" : "Seleccionar"}
        </button>
      </div>`;
  });

  contadorLibres.textContent = libres;
  contenedorAsientos.innerHTML = html || `<p class="feedback-error">No hay asientos para mostrar.</p>`;

  const botones = contenedorAsientos.querySelectorAll(".btn-seleccionar");
  botones.forEach((boton, indice) => {
    const asiento = listaAsientos[indice];
    if (!asiento.ocupado) {
      boton.addEventListener("click", () => seleccionarAsiento(asiento));
    }
  });
}

function seleccionarAsiento(asiento) {
  asientoSeleccionado = asiento;
  const { id, nombre, precio } = asiento;

  labelAsiento.innerHTML = `Asiento seleccionado: <span class="asiento-activo">N° ${id} (${nombre}) - $${precio}</span>`;
  inputPrecio.value = precio;
  renderizarAsientos(asientos);
}

// ------------------------------------------------------------
// Carrito
// ------------------------------------------------------------

const excedePeso = (peso, limite) => peso > limite;

const calcularRecargo = (pesoMaleta) =>
  excedePeso(pesoMaleta, limiteEquipaje) ? recargoExceso : 0;

const calcularTotalCarrito = () =>
  carrito.reduce((acumulado, item) => acumulado + item.total, 0);

function actualizarExcesoEquipaje() {
  const peso = Number(inputPesoEquipaje.value) || 0;
  inputExcesoEquipaje.value = calcularRecargo(peso);
}

inputPesoEquipaje.addEventListener("input", actualizarExcesoEquipaje);

function obtenerErrorFormulario(nombre, dni, email, peso) {
  const reglas = [
    { falla: !asientoSeleccionado, mensaje: "Primero seleccioná un asiento" },
    { falla: nombre === "" || dni === "", mensaje: "Completá nombre y DNI" },
    { falla: !email.includes("@"), mensaje: "Ingresá un correo electrónico válido" },
    { falla: isNaN(peso) || peso <= 0, mensaje: "El peso del equipaje debe ser mayor a 0" },
    {
      falla: carrito.some((item) => item.dni === dni),
      mensaje: "Ya existe un pasaje cargado con ese DNI",
    },
  ];
  const reglaIncumplida = reglas.find((regla) => regla.falla);
  return reglaIncumplida ? reglaIncumplida.mensaje : "";
}

function datosFormularioValidos(nombre, dni, email, peso) {
  const mensajeError = obtenerErrorFormulario(nombre, dni, email, peso);
  const esValido = mensajeError === "";

  if (!esValido) {
    mostrarFeedback(mensajeForm, mensajeError, "error");
  }

  return esValido;
}

function agregarAlCarrito() {
  const nombre = document.getElementById("nombre-pasajero").value.trim().toUpperCase();
  const dni = document.getElementById("dni-pasajero").value.trim();
  const email = document.getElementById("email-pasajero").value.trim();
  const peso = Number(document.getElementById("peso-equipaje").value);

  if (datosFormularioValidos(nombre, dni, email, peso)) {
    const {
      id: asientoId,
      nombre: asientoNombre,
      precio: precioAsiento,
    } = asientoSeleccionado;

    const recargo = calcularRecargo(peso);
    const totalPasaje = sumarMontos(precioAsiento, recargo);
    const item = {
      asientoId,
      asiento: asientoNombre,
      pasajero: nombre,
      dni,
      email,
      pesoEquipaje: peso,
      recargo,
      total: sumarMontos(precioAsiento, recargo),
    };

    carrito.push(item);
    cambiarEstadoAsiento(asientoId, true);

    sincronizarEstado();
    notificar(`Pasaje para ${item.pasajero} agregado al carrito.`, "exito");

    limpiarFormulario();
    renderizarAsientos(asientos);
    renderizarCarrito();
  }
}

function quitarDelCarrito(asientoId) {
  carrito = carrito.filter((item) => item.asientoId !== asientoId);
  cambiarEstadoAsiento(asientoId, false);


  sincronizarEstado();
  notificar(`Se quitó el asiento N° ${asientoId} del carrito.`, "info");

  renderizarAsientos(asientos);
  renderizarCarrito();
}

function renderizarCarrito() {
  let html = "";

  carrito.forEach(({ asientoId, pasajero, total, recargo }) => {
    const detalleRecargo = recargo > 0 ? ` (incluye recargo $${recargo})` : "";

    html += `
      <li class="item-carrito">
        <span>
          Asiento N° ${asientoId} | ${pasajero} | $${total}${detalleRecargo}
        </span>
        <button type="button" class="btn-quitar">Quitar</button>
      </li>`;
  });

  listaCarrito.innerHTML = html;

  const botonesQuitar = listaCarrito.querySelectorAll(".btn-quitar");
  botonesQuitar.forEach((boton, indice) => {
    const item = carrito[indice];
    boton.addEventListener("click", () => quitarDelCarrito(item.asientoId));
  });

  const totalCarrito = calcularTotalCarrito();
  
  spanTotal.textContent = totalCarrito;
  inputPrecio.value = totalCarrito > 0 ? totalCarrito : "";
}

function limpiarFormulario() {
  formPasajero.reset();
  asientoSeleccionado = null;
  inputExcesoEquipaje.value = 0;
  labelAsiento.innerHTML = `Asiento seleccionado: <span class="asiento-inactivo">Ninguno</span>`;
}

async function procesarReserva() {
  const totalIngresado = Number(inputPrecio.value);
  const totalFinal = totalIngresado > 0 ? totalIngresado : calcularTotalCarrito();
  const cantidadCuotas = Number(selectCuotas.value);
  const valorCuota = (totalFinal / cantidadCuotas).toFixed(2);

  const listaNumeros = [];
  for (const item of carrito) {
    listaNumeros.push(`N° ${item.asientoId}`);
  }
  const numerosAsientosTexto = listaNumeros.join(", ");

  botonConfirmar.disabled = true;
  mostrarEstado(estadoPago, "⏳ Procesando pago...", "exito");

  try {
    await procesarPago(totalFinal);

    sessionStorage.setItem(
      sessionKeyUltimaReserva,
      JSON.stringify({
        asientos: listaNumeros,
        total: totalFinal,
        cuotas: cantidadCuotas,
        valorCuota,
      })
    );

    reservas.push(...carrito);
    carrito = [];
    sincronizarEstado();

    renderizarAsientos(asientos);
    renderizarCarrito();

    Swal.fire({
      icon: "success",
      title: "¡Reserva confirmada!",
      html: `
        <p>Asientos: ${numerosAsientosTexto}</p>
        <p>Total: $${totalFinal}</p>
        <p>${cantidadCuotas} cuotas de $${valorCuota}</p>`,
      confirmButtonText: "Aceptar",
    });
  } catch (error) {
    mostrarFeedback(estadoPago, `❌ ${error.message}`, "error");
    notificar(`❌ No se pudo procesar el pago: ${error.message}`, "error");
  } finally {
    limpiarEstado(estadoPago);
    botonConfirmar.disabled = false;
  }
}

function confirmarReserva() {
  if (carrito.length > 0) {
    procesarReserva();
  } else {
    notificar("El carrito está vacío", "error");
  }
}


async function reiniciarSistema() {
  const { isConfirmed } = await Swal.fire({
    icon: "warning",
    title: "¿Reiniciar el sistema?",
    text: "Se borrarán el carrito, las reservas y se liberarán todos los asientos.",
    showCancelButton: true,
    confirmButtonText: "Sí, reiniciar",
    cancelButtonText: "Cancelar",
  });

  if (isConfirmed) {
    localStorage.removeItem(storeKeyCarrito);
    localStorage.removeItem(storeKeyAsientos);
    localStorage.removeItem(storeKeyReservas);
    sessionStorage.removeItem(sessionKeyUltimaReserva);

    carrito = [];
    reservas = [];
    limpiarFormulario();

    // Vuelve a pedir los asientos al JSON (ya sin estado guardado)
    await iniciarSimulador();
    notificar("Sistema reiniciado.", "exito");
  }
}

botonConfirmar.addEventListener("click", confirmarReserva);
botonAgregar.addEventListener("click", agregarAlCarrito);
botonReiniciar.addEventListener("click", reiniciarSistema);

iniciarSimulador();

