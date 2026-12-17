const storeKeyCarrito = "flyCarrito";
const storeKeyAsientos = "flyAsientos";
const storeKeyReservas = "flyReservas";
const sessionKeyUltimaReserva = "flyUltimaReserva";

const obtenerClaveStorageAsientos = (ruta) => `${storeKeyAsientos}_${ruta}`;
const obtenerClaveStorageReservas = (ruta) => `${storeKeyReservas}_${ruta}`;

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


function borrarDelStorage(clave) {
  localStorage.removeItem(clave);
}


function vaciarStorage() {
  localStorage.clear();
  sessionStorage.clear();
}


function guardarReservasPorRuta(reservasNuevas) {
  reservasNuevas.forEach((reserva) => {
    const clave = obtenerClaveStorageReservas(reserva.ruta);
    const reservasGuardadas = cargarDesdeStorage(clave, []);
    reservasGuardadas.push(reserva);
    guardarEnStorage(clave, reservasGuardadas);
  });
}

const rutasAsientos = {
  "Salta-Cordoba": "./data/salta-cordoba.json",
  "Salta-Buenos Aires": "./data/salta-buenos-aires.json",
};

const probabilidadRechazoPago = 0.5;
const demoraPagoMs = 2000;


async function obtenerAsientos(urlAsientos) {
  const respuesta = await fetch(urlAsientos);

  
  if (!respuesta.ok) {
    throw new Error(`No se pudo leer ${urlAsientos} (error ${respuesta.status})`);
  }

  const listaAsientos = await respuesta.json();
  
  return listaAsientos;
}


function procesarPago(total) {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (Math.random() < probabilidadRechazoPago) {
        reject(new Error("Pago rechazado por el banco"));
      } else {
        resolve({ aprobado: true, monto: total });
      }
    }, demoraPagoMs);
  });
}
