# Sistema Interactivo de Reserva de Vuelos

**Tema:** APIs, Peticiones (`fetch`) y Librerías Externas — Entrega N° 10  
*(continuación de la Entrega N° 9: Asincronismo y Promesas)*

## Descripción del problema

Una aerolínea necesita un sistema simple, que funcione desde el navegador,
para que un operador registre reservas de vuelo de manera interactiva.
El sistema muestra los asientos disponibles, calcula el costo de cada pasaje
según el peso del equipaje, arma un carrito con los pasajes cargados y calcula
el valor de las cuotas al confirmar la reserva.

Toda la interacción se hace **mediante el DOM**: los datos se ingresan en un
formulario, la información se dibuja en pantalla y cada acción del operador recibe
retroalimentación visual. El estado de la aplicación **se guarda en el navegador
(Web Storage)**, por lo que no se pierde al recargar la página.

**Novedades de la Entrega N° 10:**
1. **Peticiones asincrónicas con `fetch()`:** los datos iniciales de los asientos ya no están hardcodeados en el archivo JavaScript, sino que se obtienen desde un archivo externo (`data/data.json`) simulando la consulta a una API/servidor mediante `async/await` y verificación con `response.ok`.
2. **Librerías externas para mejorar la experiencia de usuario (UX):** se reemplazan las alertas nativas (`confirm()`, `alert()`) y gran parte de los mensajes estáticos del DOM por modales interactivos con **SweetAlert2** y notificaciones no intrusivas con **Toastify**.

## Estructura del proyecto

```
/
├── index.html
├── css/
│   └── style.css
├── data/
│   └── data.json
└── js/
    └── main.js
```

> **Nota importante sobre ejecución:** Debido a que se utiliza `fetch()` para leer `data/data.json`, el proyecto **debe abrirse mediante un servidor local** (como la extensión *Live Server* de VS Code) y no directamente haciendo doble clic en `index.html` (`file://`), ya que los navegadores bloquean peticiones `fetch` a archivos locales por políticas de seguridad (CORS).

## Funcionamiento

La pantalla se divide en tres columnas:

### Columna 1 - Asientos disponibles
- El título muestra un **contador en vivo** de asientos libres.
- Al ingresar, si no hay datos previos en `localStorage`, se realiza una petición `fetch("data/data.json")` mientras se muestra el estado de carga. Luego se renderizan las 8 tarjetas.
- Cada tarjeta tiene un botón **Seleccionar**. El asiento elegido se resalta.
- Los asientos agregados al carrito o ya reservados se marcan como **Ocupado** y su botón queda deshabilitado.

### Columna 2 - Datos del pasajero
1. Se elige un asiento (se muestra como "Asiento seleccionado").
2. Se completan nombre y apellido, DNI / pasaporte, correo electrónico y peso del equipaje.
3. El campo **Exceso de equipaje** se calcula solo al escribir el peso:
   - **Precio base:** $150 (precio del asiento).
   - **Recargo:** +$50 si el equipaje supera los 23 kg.
4. Al presionar **Sumar al carro** se validan los datos:
   - Debe haber un asiento seleccionado.
   - Nombre y DNI no pueden quedar vacíos.
   - El correo debe contener `@`.
   - El peso del equipaje debe ser mayor a 0.
   - No puede repetirse el DNI dentro del carrito.
5. Si todo es correcto, el pasaje se agrega al carrito, el asiento pasa a ocupado, el formulario se limpia y aparece una notificación **Toast** confirmando la acción. Si hay un error de validación, se alerta al operador sin recargar la página.

### Columna 3 - Carrito de compras
- Lista cada pasaje con asiento, pasajero, total y, si corresponde, el recargo incluido.
- Cada ítem tiene un botón **Quitar**: lo elimina del carrito, libera el asiento y muestra un aviso no intrusivo (**Toastify**).
- Muestra el **total acumulado**, que también completa el campo de precio a financiar.
- Se elige la cantidad de cuotas (6 o 12) y se presiona **Confirmar reserva**.
  El pago se procesa de forma asincrónica (2 s); **si es aprobado**, se muestra un modal de éxito con **SweetAlert2** detallando los asientos, el total y el valor de cada cuota; los pasajes pasan a `reservas` y el carrito se vacía. **Si es rechazado**, se muestra una alerta de error y el carrito queda intacto para reintentar.
- El precio a financiar se puede editar a mano; si queda vacío se usa el total del carrito.
- El botón **Reiniciar sistema** dispara un modal de confirmación con **SweetAlert2** (reemplazando al `confirm()` nativo) para evitar borrados accidentales antes de limpiar el storage y liberar los asientos.

## APIs, Peticiones (`fetch`) y Librerías (Entrega N° 10)

### 1. Consumo de datos con `fetch()` y `async/await`

Para simular la obtención de datos desde un servidor real, los asientos iniciales se alojan en `data/data.json`. Mediante `fetch()`, el navegador solicita el recurso de forma asíncrona sin bloquear el hilo principal:

1. Se realiza la petición con `await fetch("data/data.json")`, obteniendo el objeto `Response`.
2. Se verifica `response.ok` (que comprueba que el código HTTP esté entre 200 y 299). Si la ruta falla o hay un error 404, se lanza un error manual (`throw new Error(...)`) ya que `fetch` solo rechaza la promesa automáticamente ante fallos de red.
3. Se extraen los datos reales utilizando `await response.json()`, convirtiendo el cuerpo de la respuesta en un array manipulable en JavaScript.

```javascript
async function cargarAsientosDesdeJSON() {
  const response = await fetch("data/data.json")
  if (!response.ok) {
    throw new Error(`Error HTTP: ${response.status}`)
  }
  return await response.json()
}
```

### 2. Integración de Librerías Externas vía CDN

Las librerías se incorporan en `index.html` mediante **CDN (Content Delivery Network)** con el atributo `defer` para asegurar que se carguen sin bloquear el renderizado del HTML y estén disponibles antes de ejecutar `js/main.js`:

- **Toastify JS** (`toastify.min.css` + `toastify.min.js`): utilizada para **notificaciones no intrusivas** (pequeños carteles temporales en una esquina de la pantalla) que no requieren acción del usuario, como:
  - Aviso informativo a los 3 segundos sobre el límite de equipaje (23 kg).
  - Confirmación al agregar un pasaje al carrito.
  - Notificación al quitar un pasaje del carrito.
- **SweetAlert2** (`sweetalert2@11`): utilizada para **modales interactivos y decisiones críticas** que reemplazan las ventanas nativas del navegador (`alert` y `confirm`), manejando la respuesta del usuario mediante **Promesas** (`result.isConfirmed`):
  - Confirmación antes de **Reiniciar el sistema**.
  - Resumen detallado al **Aprobar el pago** de la reserva.
  - Alertas de error crítico (pago rechazado por el banco o fallo al cargar los asientos).

> **Criterio de uso:** Se emplea **Toastify** para feedback informativo rápido que no interrumpe el flujo de trabajo, y **SweetAlert2** para confirmaciones críticas o mensajes importantes que requieren la atención del operador.

## Asincronismo y Promesas

Además de `fetch()`, el sistema mantiene la simulación asincrónica del pago y los temporizadores:

| Función / Mecanismo | Qué hace | Demora / Comportamiento |
|---|---|---|
| `fetch("data/data.json")` | Solicita la lista inicial de asientos si no existen en `localStorage` | Asíncrono; verifica `response.ok` y parsea con `.json()` |
| `procesarPago(total)` | Simula la autorización bancaria mediante una `Promise` y `setTimeout` | 2 s — **50 %** `resolve` (aprobado), **50 %** `reject` (rechazado) |
| `setTimeout()` | Dispara una notificación Toast informativa sobre el equipaje | 3 s después de iniciar la aplicación |

### Flujo con `try / catch / finally`

- **Carga inicial (`iniciarSimulador`):** intenta recuperar el estado desde `localStorage` o hacer `fetch` a `data/data.json`. Si el archivo JSON no se encuentra o los datos están corruptos, el bloque `catch` captura el error, notifica mediante **SweetAlert2** y evita que la aplicación se rompa.
- **Confirmación de reserva (`confirmarReserva`):** deshabilita el botón de pago antes del `try` para evitar envíos duplicados, espera la resolución de `procesarPago()` con `await`, actualiza `reservas` y `sessionStorage` si tiene éxito, captura rechazos bancarios en el `catch` sin vaciar el carrito, y rehabilita el botón siempre en el bloque `finally`.

## Estructura de datos

El estado de la aplicación vive en tres arrays de objetos:

**Asientos** (`asientos`): provienen inicialmente de `data/data.json` y se persisten en `localStorage`.

```json
{ "id": 1, "nombre": "asiento 1", "precio": 150, "ocupado": false }
```

**Carrito** (`carrito`): comienza vacío (`[]`). Cada pasaje agregado es un objeto:

```javascript
{
  asientoId: 1,
  asiento: "asiento 1",
  pasajero: "ANA GÓMEZ",
  dni: "23841290",
  email: "ana@gmail.com",
  pesoEquipaje: 25,
  recargo: 50,
  total: 200
}
```

**Reservas** (`reservas`): registro histórico de los pasajes vendidos. Al aprobarse el pago, los objetos del carrito se copian aquí antes de vaciarlo.

| Acción | `carrito` | `reservas` | `asientos` |
|---|---|---|---|
| Agregar al carrito | + pasaje | sin cambios | `ocupado: true` |
| Quitar del carrito | − pasaje | sin cambios | `ocupado: false` |
| Confirmar reserva (pago aprobado) | se vacía | + pasajes del carrito | siguen `ocupado: true` |
| Confirmar reserva (pago rechazado) | sin cambios | sin cambios | sin cambios |
| Reiniciar sistema | se vacía | se vacía | todos `ocupado: false` |

## Web Storage

La aplicación utiliza Web Storage serializando los datos con `JSON.stringify()` y deserializándolos con `JSON.parse()`:

| Storage | Clave | Contenido | Duración |
|---|---|---|---|
| `localStorage` | `flyAsientos` | array `asientos` | permanente |
| `localStorage` | `flyCarrito` | array `carrito` | permanente |
| `localStorage` | `flyReservas` | array `reservas` | permanente |
| `sessionStorage` | `flyUltimaReserva` | comprobante de la última reserva (asientos, total, cuotas, valor de cuota) | solo mientras la pestaña esté abierta |

## Operadores, Sintaxis Moderna y Métodos de Arrays

El código aplica buenas prácticas de ES6+:
- **Operador ternario (`? :`)** y **operadores lógicos (`||`, `&&`)** para valores por defecto y renderizado condicional.
- **Spread operator (`...`)** para inmutabilidad al agregar elementos al carrito (`[...carrito, item]`), actualizar propiedades de asientos (`{ ...a, ocupado: true }`) y pasar argumentos.
- **Rest parameters (`...numeros`)** en `sumarMontos()` junto con `.reduce()`.
- **Desestructuración de objetos y parámetros** (incluyendo alias como `id: asientoId`).
- **Métodos de arrays:** `forEach()` para renderizado, `map()` para transformaciones inmutables, `filter()` para eliminar ítems y contar libres, `reduce()` para totales y `some()` para validar DNI duplicados.
- **Delegación de eventos:** un único listener `click` sobre `#carrito-lista` gestiona los botones dinámicos "Quitar" mediante `closest()`.

## Ejecución

1. Abrir la carpeta del proyecto en **Visual Studio Code**.
2. Iniciar un servidor local utilizando la extensión **Live Server** (clic derecho en `index.html` → *Open with Live Server*).
3. Operar desde el navegador. (Se requiere conexión a internet para cargar los estilos y scripts de **SweetAlert2** y **Toastify** desde sus CDNs).
4. Para inspeccionar la persistencia de datos o las peticiones de red: **F12 → pestañas Network (ver petición a `data.json`) y Application → Local Storage / Session Storage**.