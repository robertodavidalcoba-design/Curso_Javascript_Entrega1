# Sistema de Reservas de Vuelos

**Entrega Final** — Simulador de reservas de vuelo que funciona 100 % en el navegador.

## Descripción del problema

Una aerolínea necesita un sistema simple para que un operador registre reservas de vuelo de forma interactiva. El operador elige la ruta y la cantidad de pasajeros, selecciona los asientos disponibles, carga los datos de cada pasajero, arma un carrito, y confirma la reserva financiándola en cuotas.

Toda la interacción se hace **mediante la interfaz (DOM)**: formularios, botones, tarjetas de asientos, notificaciones y modales. No se usa ningún `prompt`, `alert` ni `confirm` nativo. El estado se guarda en **Web Storage**, por lo que no se pierde al recargar la página.

## Estructura del proyecto

```
EntregaFinal/
├── index.html
├── README.md
├── assets/
│   └── (recursos multimedia: logo / imágenes)
├── css/
│   └── style.css
├── data/
│   ├── salta-cordoba.json
│   └── salta-buenos-aires.json
└── js/
    ├── datos.js
    └── main.js
```

| Archivo | Responsabilidad |
|---|---|
| `index.html` | Estructura de la página. Carga Toastify y SweetAlert2 por CDN y luego `datos.js` y `main.js` (ambos con `defer`, en ese orden). |
| `css/style.css` | Estilos propios: layout de tres columnas, tarjetas de asientos, formularios, feedback y diseño responsive. |
| `data/*.json` | "Base de datos" simulada: un array de asientos por ruta. |
| `js/datos.js` | Capa de datos: claves de storage, funciones de Web Storage, `fetch` de los JSON y simulación del pago. |
| `js/main.js` | Lógica de la aplicación: estado, validaciones, renderizado del DOM y eventos. |
| `assets/` | Recursos multimedia usados en la interfaz. |

> **Importante:** como se usa `fetch()` para leer los `.json`, el proyecto debe abrirse con un servidor local (por ejemplo la extensión *Live Server* de VS Code) y no con doble clic sobre `index.html` (`file://`), porque el navegador bloquea esas peticiones.

## Funcionamiento

La pantalla tiene un buscador arriba y tres columnas.

### Buscador de vuelos
- **Origen** (Salta) y **destino** (Córdoba o Buenos Aires) definen la ruta.
- El contador de **cantidad de pasajeros** con botones `+` y `-`:
  - **Tope por capacidad:** `+` no permite superar los asientos disponibles de la ruta elegida (libres más los ya cargados en el carrito). Al llegar al máximo se muestra una notificación.
  - `-` no permite bajar de la cantidad de pasajeros ya cargados en el carrito.
- El botón **Buscar** valida y muestra los asientos de la ruta.

### Columna 1 — Asientos disponibles
- El título muestra un contador en vivo de asientos libres.
- Cada tarjeta tiene un botón **Seleccionar**. El asiento elegido se resalta.
- Los asientos ocupados (en el carrito o ya reservados) quedan con el botón deshabilitado.

### Columna 2 — Datos del pasajero
Se completan nombre y apellido, DNI / pasaporte, correo y peso del equipaje. El campo **Exceso de equipaje** se calcula solo al escribir el peso:

- Equipaje hasta **23 kg**: sin recargo.
- Equipaje de más de 23 kg: recargo de **$50**.

Al presionar **Sumar al carro** se valida, en este orden:

1. Que no se hayan cargado ya todos los pasajeros indicados.
2. Que haya un asiento seleccionado.
3. Que nombre y DNI no estén vacíos.
4. Que el correo contenga `@`.
5. Que el peso del equipaje sea mayor a 0.
6. Que el DNI no esté repetido en el carrito.

Si todo es correcto, el pasaje se agrega al carrito, el asiento pasa a ocupado, el formulario se limpia y aparece una notificación. Si hay un error, se muestra un mensaje en pantalla.

### Columna 3 — Carrito de compras
- Lista cada pasaje con asiento, pasajero, total y recargo (si corresponde).
- **Quitar** elimina el pasaje, libera el asiento y avisa con una notificación.
- Muestra el **total acumulado**, que también completa el campo de precio a financiar.
- Se elige la cantidad de cuotas (6 o 12) y se muestra el valor de cada cuota.
- **Confirmar reserva** procesa el pago de forma asincrónica (2 segundos):
  - **Aprobado:** los pasajes pasan a "Reservas confirmadas", el carrito se vacía y se muestra un modal con el resumen.
  - **Rechazado** (50 % de probabilidad simulada): se muestra un modal de error y el carrito queda intacto para reintentar.
- **Reiniciar sistema** pide confirmación con un modal y luego vacía el storage y libera todos los asientos.

## Flujo de trabajo

```
Carga de la página
   └─ fetch de los JSON de cada ruta ──► se restauran los asientos ocupados desde localStorage
         │
         ▼
Elegir ruta y cantidad de pasajeros (con tope por capacidad)
         │
         ▼
Buscar ──► se validan cantidad, ruta y carrito ──► se muestran los asientos
         │
         ▼
Seleccionar asiento ──► completar datos del pasajero ──► Sumar al carro
         │                                                   │
         │                              (se repite hasta cargar todos los pasajeros)
         ▼
Elegir cuotas ──► Confirmar reserva ──► procesarPago() (2 s)
                                          ├─ aprobado:  se guarda la reserva, se vacía el carrito
                                          └─ rechazado: error, el carrito queda intacto
```

**Reglas de negocio importantes**
- No se puede buscar con 0 pasajeros ni con más pasajeros que asientos disponibles.
- No se puede cambiar de ruta mientras haya pasajes en el carrito de otra ruta.
- Cada ruta guarda sus asientos y reservas por separado.

## Datos (JSON)

Todos los arrays de objetos de asientos viven en archivos `.json` y se consumen con `fetch`:

```json
{ "id": 1, "nombre": "asiento 1", "precio": 150, "ocupado": false }
```

| Ruta | Archivo | Precio por asiento |
|---|---|---|
| Salta → Córdoba | `data/salta-cordoba.json` | $150 |
| Salta → Buenos Aires | `data/salta-buenos-aires.json` | $200 |

La relación entre cada ruta y su archivo está en el objeto `rutasAsientos` de `datos.js`.

### Consumo con `fetch` y `async/await`

```javascript
async function obtenerAsientos(urlAsientos) {
  const respuesta = await fetch(urlAsientos);

  if (!respuesta.ok) {
    throw new Error(`No se pudo leer ${urlAsientos} (error ${respuesta.status})`);
  }

  return await respuesta.json();
}
```

Se verifica `respuesta.ok` porque `fetch` solo rechaza la promesa ante fallos de red, no ante errores HTTP como un 404. La carga inicial usa `try / catch / finally`: si falla, se muestra un modal de error y la aplicación no se rompe.

## Web Storage

Los datos se serializan con `JSON.stringify()` y se leen con `JSON.parse()`.

| Storage | Clave | Contenido | Duración |
|---|---|---|---|
| `localStorage` | `flyCarrito` | pasajes del carrito | permanente |
| `localStorage` | `flyAsientos_<ruta>` | estado de los asientos de cada ruta | permanente |
| `localStorage` | `flyReservas_<ruta>` | reservas confirmadas de cada ruta | permanente |
| `sessionStorage` | `flyUltimaReserva` | comprobante de la última reserva | mientras la pestaña esté abierta |

Operaciones implementadas (en `datos.js`):

| Operación | Función | Cuándo se usa |
|---|---|---|
| Guardar / modificar | `guardarEnStorage` | al agregar o quitar pasajes, y al confirmar una reserva |
| Leer | `cargarDesdeStorage` | al iniciar, para recuperar carrito, asientos y reservas |
| Borrar una clave | `borrarDelStorage` | cuando el carrito queda vacío |
| Vaciar todo | `vaciarStorage` | al reiniciar el sistema |

## Asincronismo y Promesas

| Mecanismo | Qué hace |
|---|---|
| `obtenerAsientos(url)` | Pide los asientos de una ruta con `fetch`. |
| `procesarPago(total)` | Simula la autorización bancaria con una `Promise` y `setTimeout`: demora 2 s, con 50 % de aprobación y 50 % de rechazo. |
| `procesarReserva()` | Bloquea los botones, espera el pago con `await`, y rehabilita todo en el `finally`. |
| `reiniciarSistema()` | Espera la respuesta del modal de confirmación de SweetAlert2. |

## Librerías externas (CDN)

- **Toastify JS:** notificaciones no intrusivas (pasaje agregado o quitado, errores de validación, tope de pasajeros).
- **SweetAlert2:** modales para decisiones o mensajes importantes (confirmar el reinicio, reserva aprobada, pago rechazado, error de carga).

Ambas se cargan con `defer`, por lo que se necesita conexión a internet.

## Sintaxis y métodos aplicados

**Funciones de orden superior sobre arrays**

| Método | Uso en el código |
|---|---|
| `filter` | Contar asientos libres y quitar un pasaje del carrito. |
| `find` | Buscar un asiento por id y encontrar la primera validación que falla. |
| `forEach` | Dibujar asientos, carrito y reservas; restaurar asientos ocupados. |
| `map` | Obtener los totales del carrito. |
| `reduce` | Calcular el total del carrito y la suma de montos. |
| `some` | Detectar un DNI repetido en el carrito. |

**Sintaxis moderna**
- **Operador ternario:** `ocupado ? "Ocupado" : "Seleccionar"`, `pesoEquipaje > limiteEquipaje ? recargoExceso : 0`.
- **Operador OR (`||`):** `carrito[0]?.ruta || null`, `Number(input.value) || 0`.
- **Desestructuración:** parámetros como `({ id, nombre, precio, ocupado })`, alias como `{ id: asientoId }` y arrays como `const [origen, destino] = ...`.
- **Rest y spread:** `sumarMontos(...montos)` junto con `.reduce()`.
- **Funciones flecha, template literals y optional chaining (`?.`).**
- **Delegación de eventos:** un solo listener sobre el contenedor de asientos y otro sobre la lista del carrito, usando `closest()`.

## Criterios de aceptación

| Criterio | Cumplimiento |
|---|---|
| `index.html` en la raíz, resto en carpetas | `css/`, `data/`, `js/`, `assets/` |
| Carpeta `assets/` con recursos multimedia | Incluida |
| Entre 2 y 3 archivos `.js` | `datos.js` y `main.js` |
| Al menos un `.json` como base de datos | `salta-cordoba.json` y `salta-buenos-aires.json` |
| CSS propio e interfaz clara | `style.css`, diseño en tres columnas y responsive |
| Sin `prompt`, `alert` ni `confirm` | Se usan Toastify y SweetAlert2 |
| Manipulación dinámica del DOM | Renderizado de asientos, carrito, reservas y mensajes |
| Arrays de objetos en `.json` consumidos con `fetch` | Asientos de ambas rutas |
| Al menos 2 funciones de orden superior | `filter`, `find`, `forEach`, `map`, `reduce`, `some` |
| Storage: guardar, modificar, borrar y vaciar | `guardarEnStorage`, `borrarDelStorage`, `vaciarStorage` |
| Ternario, OR y destructuring | Ver sección de sintaxis |

## Ejecución

1. Abrir la carpeta del proyecto en **Visual Studio Code**.
2. Iniciar un servidor local con la extensión **Live Server** (clic derecho en `index.html` → *Open with Live Server*).
3. Operar desde el navegador. Se necesita conexión a internet para las librerías por CDN.
4. Para inspeccionar la persistencia: **F12 → Application → Local Storage / Session Storage**. Para ver las peticiones: **F12 → Network**.
