const recargoExceso = 50.0;
const limiteEquipaje = 23.0;

let asientos = [];
let asientosPorRuta = {};
let carrito = cargarDesdeStorage(storeKeyCarrito, []);
let rutaActual = carrito[0]?.ruta || null;
let cantidadPasajeros = carrito.length;
let asientoSeleccionado = null;
let pagoEnCurso = false;
const timerFeedback = {};

const contenedorAsientos = document.getElementById("pasajeros-container");
const formPasajero = document.getElementById("form-pasajero");
const inputPrecio = document.getElementById("precio");
const labelAsiento = document.getElementById("label-asiento-seleccionado");
const listaCarrito = document.getElementById("carrito-lista");
const spanTotal = document.getElementById("carrito-total");
const botonAgregar = document.getElementById("AgregarCarro");
const inputNombre = document.getElementById("nombre-pasajero");
const inputDni = document.getElementById("dni-pasajero");
const inputEmail = document.getElementById("email-pasajero");
const inputPesoEquipaje = document.getElementById("peso-equipaje");
const inputExcesoEquipaje = document.getElementById("exceso-equipaje");
const botonConfirmar = document.getElementById("confirmar-reserva");
const selectCuotas = document.getElementById("cuotas");
const mensajeForm = document.getElementById("edicion-pasajeros");
const botonReiniciar = document.getElementById("reiniciar-sistema");
const avisoInfo = document.getElementById("aviso-info");
const estadoCarga = document.getElementById("estado-carga");
const estadoPago = document.getElementById("estado-pago");
const contadorLibres = document.getElementById("contador-libres");
const selectOrigen = document.getElementById("origen-vuelo");
const selectDestino = document.getElementById("destino-vuelo");
const botonSumar = document.getElementById("plus-button");
const botonRestar = document.getElementById("minus-button");
const spanContador = document.getElementById("counter");
const textoValorCuota = document.getElementById("valor-cuota");
const listaReservas = document.getElementById("reservas-lista");



function notificar(texto, tipo = "exito") {
  Toastify({
    text: texto,
    duration: 3500,
    gravity: "top",
    position: "right",
    className: `toast-${tipo}`,
  }).showToast();
}

function mostrarEstado(contenedor, texto, tipo = "exito") {
  contenedor.innerHTML = `<p class="feedback-${tipo}">${texto}</p>`;
}

function limpiarEstado(contenedor) {
  contenedor.innerHTML = "";
}

function mostrarFeedback(contenedor, texto, tipo = "error") {
  mostrarEstado(contenedor, texto, tipo);
  clearTimeout(timerFeedback[contenedor.id]);
  timerFeedback[contenedor.id] = setTimeout(() => limpiarEstado(contenedor), 4000);
}

function escaparHtml(texto) {
  const nodo = document.createElement("div");
  nodo.textContent = texto;
  return nodo.innerHTML;
}

function buscarPrimerError(validaciones) {
  const encontrada = validaciones.find(({ falla }) => falla);
  return encontrada ? encontrada.mensaje : "";
}

function restaurarDestino() {
  if (!rutaActual) return;
  const [origen, destino] = rutaActual.split("-");
  selectOrigen.value = origen;
  selectDestino.value = destino;
}

avisoInfo.innerHTML = `<p class="feedback-exito">🔔 Equipaje hasta ${limiteEquipaje} kg sin recargo. Si lo superás, se suma un recargo de $${recargoExceso}.</p>`;

function sincronizarEstado() {
  if (carrito.length > 0) {
    guardarEnStorage(storeKeyCarrito, carrito);
  } else {
    borrarDelStorage(storeKeyCarrito);
  }

  if (rutaActual) {
    asientosPorRuta[rutaActual] = asientos;
    guardarEnStorage(obtenerClaveStorageAsientos(rutaActual), asientos);
  }
}

function recuperarOcupados(ruta, listaAsientos){ 
  const asientosGuardados = cargarDesdeStorage(obtenerClaveStorageAsientos(ruta), []);

  asientosGuardados.forEach((asientoGuardado) => {
    const asiento = listaAsientos.find(({ id }) => id === asientoGuardado.id);
    if (asiento) {
      asiento.ocupado = asientoGuardado.ocupado;
    }
  });

  return listaAsientos;
}


function cambiarEstadoAsiento(asientoId, ocupado) {
  const asiento = asientos.find(({ id }) => id === asientoId);
  if (asiento) {
    asiento.ocupado = ocupado;
  }
}

async function iniciarSimulador() {
  mostrarEstado(estadoCarga, "⏳ Cargando asientos...");

  try {
    for (const ruta in rutasAsientos) {
      const url = rutasAsientos[ruta];
      const listaAsientos = await obtenerAsientos(url);
      asientosPorRuta[ruta] = recuperarOcupados(ruta, listaAsientos);
    }

    // Si quedó un carrito guardado, se retoma su ruta
    if (rutaActual) {
      asientos = asientosPorRuta[rutaActual];
      restaurarDestino();
    }

    notificar("✔️ Vuelos cargados con éxito");
  } catch (error) {
    asientos = [];
    Swal.fire({
      icon: "error",
      title: "No se pudieron cargar los asientos",
      text: error.message,
    });
  } finally {
    limpiarEstado(estadoCarga);
    renderizarAsientos(asientos);
    renderizarCarrito();
    renderizarReservas(); 
  }
}

function actualizarContador() {
  spanContador.textContent = cantidadPasajeros;
}

function actualizarValorCuota() {
  const total = calcularTotalCarrito();
  const cantidadCuotas = Number(selectCuotas.value);
  textoValorCuota.textContent =
    total > 0 ? `${cantidadCuotas} cuotas de $${(total / cantidadCuotas).toFixed(2)}` : "";
}

const obtenerCapacidadRuta = (ruta) => {
  const listaAsientos = asientosPorRuta[ruta];
  let capacidad = 0;

  if (listaAsientos) {
    const libres = listaAsientos.filter(({ ocupado }) => !ocupado).length;
    const enCarrito = ruta === rutaActual ? carrito.length : 0;
    capacidad = libres + enCarrito;
  }

  return capacidad;
};

const sumarPasajero = () => {
  const capacidad = obtenerCapacidadRuta(obtenerRuta());

  if (cantidadPasajeros < capacidad) {
    cantidadPasajeros++;
    actualizarContador();
  } else {
    notificar(`No hay más asientos disponibles en este ruta (máximo ${capacidad})`, "error");
  }
};

botonSumar.addEventListener("click", sumarPasajero);

botonRestar.addEventListener("click", () => {
  if (cantidadPasajeros > carrito.length) {
    cantidadPasajeros--;
    actualizarContador();
  } else {
    notificar("Bajar la cantidad no es posible, debe ser positiva ", "error");
  }
});

const obtenerRuta = () => `${selectOrigen.value}-${selectDestino.value}`;
const hayCarritoDeOtraRuta = (ruta) => carrito.length > 0 && rutaActual && ruta !== rutaActual;

function obtenerErrorBusqueda(ruta) {
  return buscarPrimerError([
    {
      falla: cantidadPasajeros <= 0,
      mensaje: "Debes seleccionar la cantidad de pasajes que quieres comprar",
    },
    {
      falla: !asientosPorRuta[ruta],
      mensaje: "Los asientos de esa ruta no están disponibles",
    },
    {
      falla: cantidadPasajeros > obtenerCapacidadRuta(ruta),
      mensaje: `Solo hay ${obtenerCapacidadRuta(ruta)} asientos disponibles en esta ruta. Reducí la cantidad de pasajeros.`,

    },
    {
      falla: hayCarritoDeOtraRuta(ruta),
      mensaje: "Tenés pasajes en el carrito para otra ruta. Confirmá la reserva o quitalos primero.",
    },
  ]);
}

function buscarVuelos() {
  const ruta = obtenerRuta();
  const error = obtenerErrorBusqueda(ruta);

  if (hayCarritoDeOtraRuta(ruta)) {
    restaurarDestino();
  }

  if (error === "") {
    rutaActual = ruta;
    asientos = asientosPorRuta[ruta];
    limpiarFormulario();
    renderizarAsientos(asientos);
    renderizarReservas();
  } else {
    notificar(error, "error");
  }
}

function renderizarAsientos(listaAsientos) {
  const asientosLibres = listaAsientos.filter(({ ocupado }) => !ocupado).length;
  const html = listaAsientos
    .map(({ id, nombre, precio, ocupado }) => {
      const esSeleccionado = asientoSeleccionado && asientoSeleccionado.id === id;
      let claseEstado = "";
      if (ocupado) claseEstado = "asiento-comprado";
      if (esSeleccionado) claseEstado = "asiento-seleccionado";

      return `
      <div class="tarjeta-asiento ${claseEstado}">
        <h3>${nombre}</h3>
        <p>Precio: $${precio}</p>
        <button type="button" class="btn-seleccionar" data-id="${id}" ${ocupado ? "disabled" : ""}>
          ${ocupado ? "Ocupado" : "Seleccionar"}
        </button>
      </div>`;
    })
    .join("");
  contadorLibres.textContent = asientosLibres;
  contenedorAsientos.innerHTML =
    html || `<p>Elegí la cantidad de pasajeros y presioná Buscar para ver los asientos.</p>`;
}

function obtenerErrorSeleccion() {
  return buscarPrimerError([
    {
      falla: cantidadPasajeros === 0,
      mensaje: "Primero indicá la cantidad de pasajeros",
    },
    {
      falla: carrito.length >= cantidadPasajeros,
      mensaje: `Ya cargaste los ${cantidadPasajeros} pasajeros. Aumentá la cantidad si querés agregar otro.`,
    },
  ]);
}

function seleccionarAsiento(asiento) {
  const error = obtenerErrorSeleccion();

  if (error === "") {
    const { id, nombre, precio } = asiento;
    asientoSeleccionado = asiento;
    labelAsiento.innerHTML = `Asiento seleccionado: <span class="asiento-activo">N° ${id} (${nombre}) - $${precio}</span>`;
    renderizarAsientos(asientos);
  } else {
    notificar(error, "error");
  }
}  

contenedorAsientos.addEventListener("click", (evento) => {
  const boton = evento.target.closest(".btn-seleccionar");
  const asiento = boton ? asientos.find(({ id }) => id === Number(boton.dataset.id)) : null;

  if (asiento && !asiento.ocupado) {
    seleccionarAsiento(asiento);
  }
});

const sumarMontos = (...montos) => montos.reduce((acumulado, monto) => acumulado + monto, 0);

const calcularTotalCarrito = () => carrito.reduce((acumulado, { total }) => acumulado + total, 0);

const calcularRecargo = (pesoEquipaje) => (pesoEquipaje > limiteEquipaje ? recargoExceso : 0);

inputPesoEquipaje.addEventListener("input", () => {
  inputExcesoEquipaje.value = calcularRecargo(Number(inputPesoEquipaje.value) || 0);
});


function obtenerErrorFormulario({ nombre, dni, email, peso }) {
  return buscarPrimerError([
    {
      falla: carrito.length >= cantidadPasajeros,
      mensaje: "Ya cargaste todos los pasajeros indicados",
    },
    { falla: !asientoSeleccionado, mensaje: "Primero seleccioná un asiento" },
    { falla: nombre === "" || dni === "", mensaje: "Completá nombre y DNI" },
    { falla: !email.includes("@"), mensaje: "Ingresá un correo electrónico válido" },
    { falla: isNaN(peso) || peso <= 0, mensaje: "El peso del equipaje debe ser mayor a 0" },
    {
      falla: carrito.some((pasaje) => pasaje.dni === dni),
      mensaje: "Ya existe un pasaje cargado con ese DNI",
    },
  ]);
}

function registrarPasaje({ nombre, dni, email, peso }) {
  const { id: asientoId, nombre: asientoNombre, precio: precioAsiento } = asientoSeleccionado;
  const recargo = calcularRecargo(peso);

  const pasaje = {
    ruta: rutaActual,
    asientoId,
    asiento: asientoNombre,
    pasajero: nombre,
    dni,
    email,
    pesoEquipaje: peso,
    recargo,
    total: sumarMontos(precioAsiento, recargo),
  };

  carrito.push(pasaje);
  cambiarEstadoAsiento(asientoId, true);

  sincronizarEstado();
  notificar(`Pasaje para ${pasaje.pasajero} agregado al carrito.`);

  limpiarFormulario();
  renderizarAsientos(asientos);
  renderizarCarrito();
}


function agregarAlCarrito() {
  const datosPasajero = {
    nombre: inputNombre.value.trim().toUpperCase(),
    dni: inputDni.value.trim(),
    email: inputEmail.value.trim(),
    peso: Number(inputPesoEquipaje.value),
  };

  const error = obtenerErrorFormulario(datosPasajero);
  if (error === "") {
    registrarPasaje(datosPasajero);
  } else {
    mostrarFeedback(mensajeForm, error);
  }
}
  

function quitarDelCarrito(asientoId) {
  carrito = carrito.filter((pasaje) => pasaje.asientoId !== asientoId);
  cambiarEstadoAsiento(asientoId, false);

  sincronizarEstado();
  notificar(`Se quitó el asiento N° ${asientoId} del carrito.`, "info");

  renderizarAsientos(asientos);
  renderizarCarrito();
}

function renderizarCarrito() {
  const html = carrito
    .map(({ asientoId, pasajero, total, recargo }) => {
      const detalleRecargo = recargo > 0 ? ` (incluye recargo $${recargo})` : "";

      return `
      <li class="item-carrito">
        <span>Asiento N° ${asientoId} | ${escaparHtml(pasajero)} | $${total}${detalleRecargo}</span>
        <button type="button" class="btn-quitar" data-id="${asientoId}">Quitar</button>
      </li>`;
    })
    .join("");

  listaCarrito.innerHTML = html;

  const totalCarrito = calcularTotalCarrito();
  spanTotal.textContent = totalCarrito;
  inputPrecio.value = totalCarrito > 0 ? totalCarrito : "";
  actualizarValorCuota();
}

listaCarrito.addEventListener("click", (evento) => {
  const boton = evento.target.closest(".btn-quitar");
  if (boton) quitarDelCarrito(Number(boton.dataset.id));
});

function limpiarFormulario() {
  formPasajero.reset();
  asientoSeleccionado = null;
  inputExcesoEquipaje.value = 0;
  labelAsiento.innerHTML = `Asiento seleccionado: <span class="asiento-inactivo">Ninguno</span>`;
}


function renderizarReservas() {
  const reservas = rutaActual ? cargarDesdeStorage(obtenerClaveStorageReservas(rutaActual), []) : [];

  listaReservas.innerHTML = reservas
    .map(({ asientoId, pasajero, total }) => `<li>Asiento N° ${asientoId} | ${escaparHtml(pasajero)} | $${total}</li>`)
    .join("");
}

function bloquearAcciones(bloqueado) {
  pagoEnCurso = bloqueado;
  botonConfirmar.disabled = bloqueado;
  botonReiniciar.disabled = bloqueado;
  botonAgregar.disabled = bloqueado;
}

async function procesarReserva() {
  const totalFinal = calcularTotalCarrito();
  const cantidadCuotas = Number(selectCuotas.value);
  const valorCuota = (totalFinal / cantidadCuotas).toFixed(2);
  const numerosAsientos = carrito.map(({ asientoId }) => `N° ${asientoId}`);

  bloquearAcciones(true);
  mostrarEstado(estadoPago, "⏳ Procesando pago...");

  try {
    await procesarPago(totalFinal);

    sessionStorage.setItem(
      sessionKeyUltimaReserva,
      JSON.stringify({ asientos: numerosAsientos, total: totalFinal, cuotas: cantidadCuotas, valorCuota })
    );

    guardarReservasPorRuta(carrito);
    carrito = [];
    cantidadPasajeros = 0;
    actualizarContador();
    sincronizarEstado();

    renderizarAsientos(asientos);
    renderizarCarrito();
    renderizarReservas();

    Swal.fire({
      icon: "success",
      title: "¡Reserva confirmada!",
      html: `
        <p>Asientos: ${numerosAsientos.join(", ")}</p>
        <p>Total: $${totalFinal}</p>
        <p>${cantidadCuotas} cuotas de $${valorCuota}</p>`,
      confirmButtonText: "Aceptar",
    });
  } catch (error) {
    Swal.fire({
      icon: "error",
      title: "No se pudo procesar el pago",
      text: `${error.message}. Tu carrito sigue intacto, podés reintentar.`,
    });
  } finally {
    limpiarEstado(estadoPago);
    bloquearAcciones(false);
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

  if (!isConfirmed) return;

  vaciarStorage();

  // También se reinicia el estado en memoria
  carrito = [];
  asientos = [];
  asientosPorRuta = {};
  rutaActual = null;
  cantidadPasajeros = 0;
  actualizarContador();
  limpiarFormulario();

  await iniciarSimulador();
  notificar("Sistema reiniciado.");
}

document.getElementById("btn-buscar-vuelos").addEventListener("click", buscarVuelos);
botonConfirmar.addEventListener("click", confirmarReserva);
botonAgregar.addEventListener("click", agregarAlCarrito);
botonReiniciar.addEventListener("click", reiniciarSistema);
selectCuotas.addEventListener("change", actualizarValorCuota);
actualizarContador();
iniciarSimulador();
