// Menú móvil: abre y cierra la navegación según el ancho de la ventana.
const botonMenu = document.querySelector('.menu-toggle');
const navegacion = document.getElementById('navegacion');

function cerrarMenu() {
  navegacion.classList.remove('abierto');
  botonMenu.setAttribute('aria-expanded', 'false');
  botonMenu.setAttribute('aria-label', 'Abrir menú');
}

botonMenu.addEventListener('click', () => {
  const abierto = navegacion.classList.toggle('abierto');
  botonMenu.setAttribute('aria-expanded', String(abierto));
  botonMenu.setAttribute('aria-label', abierto ? 'Cerrar menú' : 'Abrir menú');
});

navegacion.addEventListener('click', (evento) => {
  if (evento.target.tagName === 'A') cerrarMenu();
});

document.addEventListener('keydown', (evento) => {
  if (evento.key === 'Escape') cerrarMenu();
});

window.addEventListener('resize', () => {
  if (window.innerWidth > 900) cerrarMenu();
});

// Botón de volver arriba: aparece al bajar y regresa al inicio.
const botonArriba = document.querySelector('.btn-arriba');

function actualizarBotonArriba() {
  botonArriba.classList.toggle('visible', window.scrollY > 420);
}

window.addEventListener('scroll', actualizarBotonArriba, { passive: true });
actualizarBotonArriba();

botonArriba.addEventListener('click', () => {
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

// Resalta en el menú la sección que se está leyendo.
const enlaces = Array.from(navegacion.querySelectorAll('a'));
const secciones = enlaces
  .map((enlace) => document.querySelector(enlace.getAttribute('href')))
  .filter(Boolean);

if ('IntersectionObserver' in window) {
  const observadorActivo = new IntersectionObserver((entradas) => {
    entradas.forEach((entrada) => {
      if (!entrada.isIntersecting) return;
      enlaces.forEach((enlace) => {
        const activo = enlace.getAttribute('href') === '#' + entrada.target.id;
        enlace.classList.toggle('activo', activo);
        if (activo) enlace.setAttribute('aria-current', 'location');
        else enlace.removeAttribute('aria-current');
      });
    });
  }, { rootMargin: '-45% 0px -50% 0px' });

  secciones.forEach((seccion) => observadorActivo.observe(seccion));
}

// Asistente: usa los servicios que ya están en la página y, si el sistema
// GOVET está encendido en esta máquina, manda la cita a su agenda.
const chatAbrir = document.getElementById('chatAbrir');
const chatCerrar = document.getElementById('chatCerrar');
const chatPanel = document.getElementById('chatPanel');
const chatMensajes = document.getElementById('chatMensajes');
const chatRespuestas = document.getElementById('chatRespuestas');
const chatForm = document.getElementById('chatForm');
const chatEntrada = document.getElementById('chatEntrada');

const servicios = Array.from(document.querySelectorAll('.tarjeta-servicio')).map((tarjeta) => ({
  codigo: tarjeta.querySelector('.codigo').textContent.trim(),
  nombre: tarjeta.querySelector('h3').textContent.trim(),
  precio: tarjeta.querySelector('.precio').textContent.trim(),
  duracion: tarjeta.querySelector('.duracion').textContent.trim()
}));

let paso = 'inicio';
let borrador = {};
let puentePublico = '';

// Si la página se recarga, lo ya escrito no se pierde: queda en la sesión.
const CLAVE_PROGRESO = 'govet_progreso_cita';

function guardarProgreso() {
  try { sessionStorage.setItem(CLAVE_PROGRESO, JSON.stringify({ paso, borrador })); }
  catch (e) { /* algunos navegadores bloquean el almacenamiento */ }
}
function leerProgreso() {
  try {
    const guardado = sessionStorage.getItem(CLAVE_PROGRESO);
    return guardado ? JSON.parse(guardado) : null;
  } catch (e) { return null; }
}
function borrarProgreso() {
  try { sessionStorage.removeItem(CLAVE_PROGRESO); } catch (e) { /* igual */ }
}

// La URL del túnel cambia en cada arranque: se lee de un archivo público y
// mientras tanto se usa el puente local de la propia máquina.
fetch('bridge-config.json?v=' + Date.now(), { cache: 'no-store' })
  .then((respuesta) => respuesta.ok ? respuesta.json() : null)
  .then((config) => {
    if (config && config.url) puentePublico = config.url.replace(/\/$/, '');
    verificarAgenda();
  })
  .catch(() => { puentePublico = ''; verificarAgenda(); });

function decir(texto, quien) {
  const burbuja = document.createElement('p');
  burbuja.className = quien === 'yo' ? 'yo' : 'bot';
  burbuja.textContent = texto;
  chatMensajes.appendChild(burbuja);
  chatMensajes.scrollTop = chatMensajes.scrollHeight;
}

function ofrecer(opciones) {
  chatRespuestas.replaceChildren();
  opciones.forEach((opcion) => {
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.textContent = opcion.etiqueta;
    boton.addEventListener('click', () => {
      decir(opcion.etiqueta, 'yo');
      elegir(opcion.valor);
    });
    chatRespuestas.appendChild(boton);
  });
}

function pedirTexto(etiqueta, tipo) {
  chatRespuestas.replaceChildren();
  chatForm.hidden = false;
  chatEntrada.type = tipo || 'text';
  chatEntrada.value = '';
  if (tipo === 'date') {
    chatEntrada.min = new Date().toISOString().slice(0, 10);
  }
  paso = etiqueta;
  guardarProgreso();
  decir(tipo === 'date'
    ? '¿Para qué fecha? Usa el selector que aparece abajo.'
    : etiqueta === 'tutor'
      ? '¿Cómo está registrado el tutor en la clínica?'
      : '¿Cómo se llama la mascota?');
  chatEntrada.focus();
}

function horasDisponibles() {
  const horas = [];
  for (let h = 8; h <= 19; h++) {
    horas.push(String(h).padStart(2, '0') + ':00');
    horas.push(String(h).padStart(2, '0') + ':30');
  }
  return horas;
}

function elegir(valor) {
  if (valor === 'inicio') { paso = 'inicio'; saludar(); return; }
  if (valor === 'continuar') { continuar(); return; }
  if (valor === 'servicios') {
    servicios.forEach((s) => decir(s.codigo + ' · ' + s.nombre + ' · ' + s.precio + ' · ' + s.duracion));
    decir('Los precios y duraciones son los mismos de la sección Servicios.');
    ofrecer([{ etiqueta: 'Agendar una cita', valor: 'agendar' }, { etiqueta: 'Volver al inicio', valor: 'inicio' }]);
    return;
  }
  if (valor === 'telefono') {
    decir('Llámanos al 755 123 4567. Ahí registramos la cita y te damos la hora.');
    ofrecer([{ etiqueta: 'Volver al inicio', valor: 'inicio' }]);
    return;
  }
  if (valor === 'agendar') {
    ofrecer(servicios.map((s) => ({
      etiqueta: s.nombre + ' · ' + s.precio,
      valor: s.codigo
    })));
    paso = 'servicio';
    return;
  }
  if (paso === 'servicio') {
    borrador.servicio = valor;
    guardarProgreso();
    const elegido = servicios.find((s) => s.codigo === valor);
    decir('Anotado: ' + elegido.nombre + ' (' + elegido.precio + ').');
    pedirTexto('fecha', 'date');
    return;
  }
  if (valor === 'confirmar') { enviarCita(); return; }
  if (valor === 'rehacer') {
    borrador = {};
    borrarProgreso();
    decir('Vamos de nuevo.');
    paso = 'inicio';
    saludar();
    return;
  }
}

function continuar() {
  if (paso === 'fecha') { pedirTexto('fecha', 'date'); return; }
  if (paso === 'hora') {
    decir('¿A qué hora?');
    ofrecer(horasDisponibles().map((h) => ({ etiqueta: h, valor: h })));
    return;
  }
  if (paso === 'tutor' || paso === 'mascota') {
    pedirTexto(paso, 'text');
    return;
  }
  if (paso === 'confirmar') {
    const s = servicios.find((item) => item.codigo === borrador.servicio);
    decir('Confirmo: ' + borrador.mascota + ', ' + borrador.tutor + ', ' + s.nombre
      + ', el ' + borrador.fecha + ' a las ' + borrador.hora + '. Total ' + s.precio + '.');
    ofrecer([
      { etiqueta: 'Confirmar cita', valor: 'confirmar' },
      { etiqueta: 'Empezar de nuevo', valor: 'rehacer' }
    ]);
    return;
  }
  paso = 'inicio';
  saludar();
}

function saludar() {
  chatForm.hidden = true;
  decir('Qué gusto verte. Puedo mostrarte los servicios o ayudarte a apartar una cita.');
  ofrecer([
    { etiqueta: 'Agendar una cita', valor: 'agendar' },
    { etiqueta: 'Ver servicios y precios', valor: 'servicios' },
    { etiqueta: 'Hablar por teléfono', valor: 'telefono' }
  ]);
}

chatForm.addEventListener('submit', (evento) => {
  evento.preventDefault();
  const texto = chatEntrada.value.trim();
  if (!texto) return;
  decir(texto, 'yo');
  chatForm.hidden = true;

  if (paso === 'fecha') {
    borrador.fecha = texto;
    paso = 'hora';
    guardarProgreso();
    decir('¿A qué hora?');
    ofrecer(horasDisponibles().map((h) => ({ etiqueta: h, valor: h })));
  } else if (paso === 'tutor') {
    borrador.tutor = texto;
    guardarProgreso();
    pedirTexto('mascota', 'text');
  } else if (paso === 'mascota') {
    borrador.mascota = texto;
    guardarProgreso();
    const s = servicios.find((item) => item.codigo === borrador.servicio);
    paso = 'confirmar';
    decir('Confirmo: ' + borrador.mascota + ', ' + borrador.tutor + ', ' + s.nombre
      + ', el ' + borrador.fecha + ' a las ' + borrador.hora + '. Total ' + s.precio + '.');
    ofrecer([
      { etiqueta: 'Confirmar cita', valor: 'confirmar' },
      { etiqueta: 'Empezar de nuevo', valor: 'rehacer' }
    ]);
  }
});

// La hora se elige con botones; el resto se escribe.
const elegirOriginal = elegir;
elegir = function (valor) {
  if (paso === 'hora' && /^\d{2}:(00|30)$/.test(valor)) {
    borrador.hora = valor;
    guardarProgreso();
    pedirTexto('tutor', 'text');
    return;
  }
  elegirOriginal(valor);
};

function destinoPuente() {
  if (puentePublico) return puentePublico;
  const local = location.protocol === 'file:'
    || location.protocol === 'oc-preview:'
    || location.hostname === 'localhost'
    || location.hostname === '127.0.0.1';
  return local ? 'http://127.0.0.1:8085' : '';
}

async function enviarCita() {
  const destino = destinoPuente();
  if (!destino) {
    decir('Ahora mismo no encontramos la agenda en línea. Llámanos al 755 123 4567 y la registramos nosotros.');
    ofrecer([{ etiqueta: 'Ver servicios', valor: 'servicios' }]);
    return;
  }
  decir('Mandando la cita a la agenda...');
  // La misma clave acompaña a los reintentos: si la red se cae a mitad de
  // camino, el puente no registra dos veces la misma cita.
  if (!borrador.clave) {
    borrador.clave = 'govet-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
  }
  guardarProgreso();
  const cuerpo = new URLSearchParams({
    tutor: borrador.tutor,
    mascota: borrador.mascota,
    servicio: borrador.servicio,
    fecha: borrador.fecha,
    hora: borrador.hora,
    clave: borrador.clave
  });
  chatRespuestas.replaceChildren();

  for (let intento = 0; intento < 3; intento++) {
    const control = new AbortController();
    const temporizador = setTimeout(() => control.abort(), 9000);
    try {
      const respuesta = await fetch(destino + '/api/citas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: cuerpo.toString(),
        cache: 'no-store',
        signal: control.signal
      });
      clearTimeout(temporizador);
      const resultado = await respuesta.json();
      decir(resultado.mensaje);
      if (resultado.ok) {
        decir('El folio ya quedó registrado en el sistema de la clínica.');
        borrarProgreso();
        ofrecer([{ etiqueta: 'Agendar otra cita', valor: 'rehacer' }, { etiqueta: 'Volver al inicio', valor: 'inicio' }]);
      } else {
        ofrecer([{ etiqueta: 'Reintentar', valor: 'confirmar' }, { etiqueta: 'Empezar de nuevo', valor: 'rehacer' }]);
      }
      return;
    } catch (error) {
      clearTimeout(temporizador);
      if (intento === 2) {
        decir('No encontré el sistema GOVET encendido. Enciéndelo y vuelve a intentarlo, o llama al 755 123 4567.');
        ofrecer([{ etiqueta: 'Reintentar', valor: 'confirmar' }]);
        return;
      }
      decir('No respondió; lo intento otra vez.');
      await new Promise((resolver) => setTimeout(resolver, 500 * (intento + 1)));
    }
  }
}

function abrirChat() {
  chatPanel.hidden = false;
  chatAbrir.setAttribute('aria-expanded', 'true');
  chatAbrir.setAttribute('aria-label', 'Cerrar asistente GOVET');
  if (chatMensajes.childElementCount) return;
  const guardado = leerProgreso();
  if (!guardado || !guardado.borrador || !guardado.borrador.servicio) {
    saludar();
    return;
  }
  paso = guardado.paso || 'confirmar';
  borrador = guardado.borrador;
  const elegido = servicios.find((s) => s.codigo === borrador.servicio);
  decir('Retomamos lo que dejaste: ' + borrador.mascota + ', ' + borrador.tutor
    + ', ' + (elegido ? elegido.nombre : borrador.servicio)
    + (borrador.fecha ? ', el ' + borrador.fecha : '')
    + (borrador.hora ? ' a las ' + borrador.hora : '') + '.');
  ofrecer([
    { etiqueta: 'Seguir donde iba', valor: 'continuar' },
    { etiqueta: 'Empezar de nuevo', valor: 'rehacer' }
  ]);
}
function cerrarChat() {
  chatPanel.hidden = true;
  chatAbrir.setAttribute('aria-expanded', 'false');
  chatAbrir.setAttribute('aria-label', 'Abrir asistente GOVET');
  chatAbrir.focus();
}

chatAbrir.addEventListener('click', () => chatPanel.hidden ? abrirChat() : cerrarChat());
chatCerrar.addEventListener('click', cerrarChat);
document.addEventListener('keydown', (evento) => {
  if (evento.key === 'Escape' && !chatPanel.hidden) cerrarChat();
});

// Tarjetas de servicios: el botón o un clic en la tarjeta las volta.
// El frente y el dorso se turnan también para quien lee la página con lector.
document.querySelectorAll('.tarjeta-servicio').forEach((tarjeta) => {
  const boton = tarjeta.querySelector('.girar');
  const frente = tarjeta.querySelector('.cara.frente');
  const dorso = tarjeta.querySelector('.cara.dorso');
  const nombre = tarjeta.querySelector('h3').textContent.trim();
  dorso.inert = true;

  function voltear() {
    const vuelta = tarjeta.classList.toggle('volteada');
    boton.setAttribute('aria-pressed', String(vuelta));
    boton.setAttribute('aria-label', (vuelta ? 'Ver frente de ' : 'Ver detalle de ') + nombre);
    frente.setAttribute('aria-hidden', String(vuelta));
    dorso.setAttribute('aria-hidden', String(!vuelta));
    frente.inert = vuelta;
    dorso.inert = !vuelta;
  }

  boton.addEventListener('click', (evento) => {
    evento.stopPropagation();
    voltear();
  });
  tarjeta.addEventListener('click', (evento) => {
    if (evento.target.closest('a')) return;
    voltear();
  });
});

// Carruseles: flechas, puntos, teclado y deslizamiento. Se detienen al pasar
// el ratón o al enfocar un control, y no avanzan si se pide menos movimiento.
document.querySelectorAll('[data-carrusel]').forEach((carrusel) => {
  const pista = carrusel.querySelector('.carrusel-pista');
  const diapositivas = Array.from(carrusel.querySelectorAll('.carrusel-diapositiva'));
  const puntosContenedor = carrusel.querySelector('.carrusel-puntos');
  const estado = carrusel.querySelector('[data-estado-carrusel]');
  if (!pista || diapositivas.length < 2) return;

  let actual = 0;
  const puntos = diapositivas.map((_, indice) => {
    const punto = document.createElement('button');
    punto.type = 'button';
    punto.setAttribute('aria-label', 'Ir a la diapositiva ' + (indice + 1));
    punto.addEventListener('click', () => ir(indice));
    puntosContenedor.appendChild(punto);
    return punto;
  });

  function ir(n) {
    actual = (n + diapositivas.length) % diapositivas.length;
    pista.style.transform = 'translateX(-' + (actual * 100) + '%)';
    diapositivas.forEach((diapositiva, i) => {
      diapositiva.setAttribute('aria-hidden', String(i !== actual));
      diapositiva.inert = i !== actual;
    });
    puntos.forEach((punto, i) => punto.setAttribute('aria-current', String(i === actual)));
    estado.textContent = 'Diapositiva ' + (actual + 1) + ' de ' + diapositivas.length;
  }

  carrusel.querySelector('[data-anterior]').addEventListener('click', () => ir(actual - 1));
  carrusel.querySelector('[data-siguiente]').addEventListener('click', () => ir(actual + 1));

  let temporizador = null;
  function detener() {
    if (temporizador) { clearInterval(temporizador); temporizador = null; }
  }
  function arrancar() {
    detener();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    temporizador = setInterval(() => { if (!document.hidden) ir(actual + 1); }, 7000);
  }
  carrusel.addEventListener('mouseenter', detener);
  carrusel.addEventListener('mouseleave', arrancar);
  carrusel.addEventListener('focusin', detener);
  carrusel.addEventListener('focusout', arrancar);
  carrusel.addEventListener('keydown', (evento) => {
    if (evento.key === 'ArrowLeft') { evento.preventDefault(); ir(actual - 1); }
    if (evento.key === 'ArrowRight') { evento.preventDefault(); ir(actual + 1); }
  });
  let inicioX = null;
  carrusel.addEventListener('pointerdown', (evento) => { inicioX = evento.clientX; });
  carrusel.addEventListener('pointerup', (evento) => {
    if (inicioX === null) return;
    const diferencia = evento.clientX - inicioX;
    if (Math.abs(diferencia) > 45) ir(actual + (diferencia < 0 ? 1 : -1));
    inicioX = null;
  });

  ir(0);
  arrancar();
});

// El vídeo explicativo es mudo por diseño: la voz vive en un archivo aparte y
// va pegada al reproductor para que se vea y se escuche como una sola pieza.
const videoExplicativo = document.querySelector('#como-trabajamos video');
const narizacion = document.getElementById('narizacion');
const btnNarizacion = document.getElementById('btnNarizacion');

if (videoExplicativo && narizacion && btnNarizacion) {
  let narizacionActiva = true;
  // La voz salió apresurada: bajamos vídeo y voz al mismo ritmo para entenderse.
  videoExplicativo.playbackRate = 0.75;
  narizacion.playbackRate = 0.75;

  function puedeSincronizar() {
    return narizacion.readyState >= 1 && Number.isFinite(narizacion.duration);
  }
  function arrancarVoz() {
    if (!narizacionActiva) return;
    if (puedeSincronizar()) {
      narizacion.currentTime = Math.min(videoExplicativo.currentTime, narizacion.duration);
    } else {
      narizacion.addEventListener('loadedmetadata', () => {
        if (!videoExplicativo.paused && narizacionActiva) {
          narizacion.currentTime = Math.min(videoExplicativo.currentTime, narizacion.duration);
        }
      }, { once: true });
    }
    const reproduccion = narizacion.play();
    if (reproduccion && reproduccion.catch) reproduccion.catch(() => {});
  }

  videoExplicativo.addEventListener('play', () => {
    if (!videoExplicativo.paused) arrancarVoz();
  });
  videoExplicativo.addEventListener('pause', () => narizacion.pause());
  videoExplicativo.addEventListener('seeked', () => {
    if (narizacionActiva && puedeSincronizar()) {
      narizacion.currentTime = Math.min(videoExplicativo.currentTime, narizacion.duration);
    }
  });
  videoExplicativo.addEventListener('timeupdate', () => {
    if (!narizacionActiva || !puedeSincronizar()) return;
    if (Math.abs(narizacion.currentTime - videoExplicativo.currentTime) > 0.7) {
      narizacion.currentTime = Math.min(videoExplicativo.currentTime, narizacion.duration);
    }
  });
  narizacion.addEventListener('ended', () => {
    if (!videoExplicativo.paused) videoExplicativo.pause();
  });

  btnNarizacion.addEventListener('click', () => {
    narizacionActiva = !narizacionActiva;
    btnNarizacion.setAttribute('aria-pressed', String(narizacionActiva));
    btnNarizacion.textContent = narizacionActiva ? 'Narización: activa' : 'Narización: apagada';
    if (narizacionActiva) {
      if (videoExplicativo.paused) {
        const reproduccion = videoExplicativo.play();
        if (reproduccion && reproduccion.catch) reproduccion.catch(() => {});
      }
      arrancarVoz();
    } else {
      narizacion.pause();
    }
  });

  // Los capítulos mueven vídeo y voz al mismo segundo; el botón de ampliar
  // deja el reproductor a lo ancho sin cambiar ningún control.
  const capitulos = Array.from(document.querySelectorAll('[data-capitulo]'));
  const marco = document.querySelector('.video-marco');
  const ampliar = document.getElementById('btnAmpliar');

  capitulos.forEach((boton) => {
    boton.addEventListener('click', () => {
      const segundo = Number(boton.dataset.capitulo);
      videoExplicativo.currentTime = segundo;
      if (puedeSincronizar()) narizacion.currentTime = Math.min(segundo, narizacion.duration);
      capitulos.forEach((otro) => otro.setAttribute('aria-current', String(otro === boton)));
      if (videoExplicativo.paused) {
        const reproduccion = videoExplicativo.play();
        if (reproduccion && reproduccion.catch) reproduccion.catch(() => {});
      } else {
        arrancarVoz();
      }
    });
  });

  if (ampliar && marco) {
    ampliar.addEventListener('click', () => {
      const grande = marco.classList.toggle('amplio');
      ampliar.setAttribute('aria-pressed', String(grande));
      ampliar.textContent = grande ? 'Volver al tamaño normal' : 'Ampliar';
    });
  }
}

// Buscar por nombre o clave para no recorrer las seis tarjetas a ojo.
const filtroServicio = document.getElementById('filtroServicio');
const estadoFiltroServicios = document.getElementById('estadoFiltroServicios');
const tarjetasCatalogo = Array.from(document.querySelectorAll('.tarjeta-servicio'));

if (filtroServicio && estadoFiltroServicios) {
  filtroServicio.addEventListener('input', () => {
    const texto = filtroServicio.value.trim().toLowerCase();
    let visibles = 0;
    tarjetasCatalogo.forEach((tarjeta) => {
      const nombre = tarjeta.querySelector('h3').textContent.toLowerCase();
      const clave = tarjeta.querySelector('.codigo').textContent.toLowerCase();
      const mostrar = !texto || nombre.includes(texto) || clave.includes(texto);
      tarjeta.hidden = !mostrar;
      if (mostrar) visibles++;
    });
    estadoFiltroServicios.textContent = !texto ? ''
      : visibles === 1 ? 'Un servicio coincide con esa búsqueda.'
      : visibles ? visibles + ' servicios coinciden con esa búsqueda.'
      : 'Ningún servicio coincide con esa búsqueda.';
  });
}

// Buscador de página: usa el texto que ya está en pantalla, sin servicios externos.
const btnBuscar = document.getElementById('btnBuscar');
const buscador = document.getElementById('buscador');
const buscarEntrada = document.getElementById('buscarEntrada');
const buscarResultados = document.getElementById('buscarResultados');

// La página abre siempre con el buscador cerrado, aunque el navegador haya
// restaurado el foco o el estado del formulario. Solo se abre con Ctrl+K,
// "/" o el botón Buscar.
function asegurarBuscadorCerrado() {
  if (!buscador || !buscarEntrada) return;
  buscador.hidden = true;
  buscarEntrada.value = '';
  buscarEntrada.setAttribute('aria-expanded', 'false');
  if (buscarResultados) buscarResultados.replaceChildren();
}
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', asegurarBuscadorCerrado, { once: true });
} else {
  asegurarBuscadorCerrado();
}

// El buscador usa solo lo que ya está en la página: secciones, servicios y
// títulos. Así "vacunas" lleva al servicio y "equipo" a la sección.
const seccionesBusqueda = [
  { id: 'nosotros', titulo: 'Quiénes somos' },
  { id: 'servicios', titulo: 'Servicios y precios' },
  { id: 'equipo', titulo: 'Equipo' },
  { id: 'como-agendar', titulo: 'Cómo agendar' },
  { id: 'preguntas', titulo: 'Preguntas frecuentes' },
  { id: 'contacto', titulo: 'Contacto' }
];

const indiceBusqueda = [];

seccionesBusqueda.forEach(({ id, titulo }) => {
  const seccion = document.getElementById(id);
  if (seccion) {
    indiceBusqueda.push({ elemento: seccion, texto: titulo, seccion: titulo, tipo: 'sección' });
  }
});

document.querySelectorAll('.tarjeta-servicio').forEach((tarjeta) => {
  const nombre = tarjeta.querySelector('h3');
  if (!nombre) return;
  const clave = tarjeta.querySelector('.codigo');
  const precio = tarjeta.querySelector('.precio');
  indiceBusqueda.push({
    elemento: tarjeta,
    texto: (clave ? clave.textContent.trim() + ' · ' : '') + nombre.textContent.trim()
      + (precio ? ' · ' + precio.textContent.trim() : ''),
    seccion: 'Servicios y precios',
    tipo: 'servicio',
    palabras: tarjeta.textContent.replace(/\s+/g, ' ')
  });
});

Array.from(document.querySelectorAll(
  'main h1, main h2, main h3, main h4, main summary, main .lista-datos li'
)).forEach((elemento) => {
  if (elemento.closest('.tarjeta-servicio')) return;
  const texto = elemento.textContent.trim().replace(/\s+/g, ' ');
  if (texto.length <= 3) return;
  const seccion = elemento.closest('section');
  indiceBusqueda.push({
    elemento,
    texto: texto.length > 110 ? texto.slice(0, 110) + '…' : texto,
    seccion: seccion ? (seccion.id || 'Inicio') : 'Inicio',
    tipo: 'contenido',
    palabras: texto
  });
});

let resultadosVisibles = [];
let seleccionBusqueda = 0;

function abrirResultado(indice) {
  const item = resultadosVisibles[indice];
  if (!item) return;
  const caja = item.elemento.closest('details');
  if (caja) caja.open = true;
  buscador.hidden = true;
  buscarEntrada.setAttribute('aria-expanded', 'false');
  btnBuscar.focus();
  if (item.tipo === 'servicio') {
    // Si el catálogo estaba filtrado, mostramos la tarjeta elegida.
    if (filtroServicio) filtroServicio.value = '';
    tarjetasCatalogo.forEach((tarjeta) => { tarjeta.hidden = false; });
    if (estadoFiltroServicios) estadoFiltroServicios.textContent = '';
    item.elemento.classList.add('resaltado');
    window.setTimeout(() => item.elemento.classList.remove('resaltado'), 1800);
  }
  item.elemento.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

function pintarResultados(consulta) {
  const q = consulta.trim().toLowerCase();
  resultadosVisibles = (!q
    ? indiceBusqueda.filter((item) => item.tipo === 'sección')
    : indiceBusqueda.filter((item) => {
        const texto = (item.texto + ' ' + (item.palabras || '') + ' ' + item.seccion).toLowerCase();
        return texto.includes(q);
      })).slice(0, 8);
  seleccionBusqueda = 0;
  buscarResultados.replaceChildren();
  if (!resultadosVisibles.length) {
    const aviso = document.createElement('li');
    aviso.textContent = 'No hay coincidencias. Prueba con “precio”, “cita” o “WhatsApp”.';
    aviso.style.color = 'var(--muted)';
    buscarResultados.appendChild(aviso);
    buscarEntrada.removeAttribute('aria-activedescendant');
    return;
  }
  resultadosVisibles.forEach((item, i) => {
    const li = document.createElement('li');
    li.setAttribute('role', 'presentation');
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.id = 'buscarOpcion' + i;
    boton.setAttribute('role', 'option');
    boton.setAttribute('aria-selected', String(i === 0));
    boton.textContent = item.texto;
    const origen = document.createElement('small');
    origen.textContent = item.tipo === 'sección' ? 'Ir a la sección' : item.seccion;
    boton.appendChild(origen);
    // Un clic selecciona; el doble clic y Enter abren el resultado.
    boton.addEventListener('click', () => {
      seleccionBusqueda = i;
      Array.from(buscarResultados.querySelectorAll('button')).forEach((otro, n) => {
        otro.classList.toggle('activo', n === i);
        otro.setAttribute('aria-selected', String(n === i));
      });
      buscarEntrada.setAttribute('aria-activedescendant', boton.id);
    });
    boton.addEventListener('dblclick', () => abrirResultado(i));
    if (i === 0) boton.classList.add('activo');
    li.appendChild(boton);
    buscarResultados.appendChild(li);
  });
  buscarEntrada.setAttribute('aria-activedescendant', 'buscarOpcion0');
}

function abrirBuscador() {
  buscador.hidden = false;
  buscarEntrada.value = '';
  pintarResultados('');
  buscarEntrada.setAttribute('aria-expanded', 'true');
  buscarEntrada.focus();
}
function cerrarBuscador() {
  buscador.hidden = true;
  buscarEntrada.setAttribute('aria-expanded', 'false');
  btnBuscar.focus();
}

if (btnBuscar && buscador) {
  btnBuscar.addEventListener('click', abrirBuscador);
  buscarEntrada.addEventListener('input', () => pintarResultados(buscarEntrada.value));
  buscador.addEventListener('click', (evento) => {
    if (evento.target === buscador) cerrarBuscador();
  });
  document.addEventListener('keydown', (evento) => {
    if ((evento.ctrlKey || evento.metaKey) && evento.key.toLowerCase() === 'k') {
      evento.preventDefault();
      if (buscador.hidden) abrirBuscador(); else cerrarBuscador();
      return;
    }
    // "/" abre el buscador, salvo que se esté escribiendo en un campo.
    if (evento.key === '/' && !evento.ctrlKey && !evento.metaKey && !evento.altKey) {
      const objetivo = evento.target;
      const escribiendo = objetivo && (
        objetivo.tagName === 'INPUT' || objetivo.tagName === 'TEXTAREA' || objetivo.isContentEditable
      );
      if (escribiendo) return;
      evento.preventDefault();
      if (buscador.hidden) abrirBuscador();
      return;
    }
    if (buscador.hidden) return;
    if (evento.key === 'Escape') { evento.preventDefault(); cerrarBuscador(); }
    if (evento.key === 'ArrowDown' || evento.key === 'ArrowUp') {
      evento.preventDefault();
      const botones = Array.from(buscarResultados.querySelectorAll('button'));
      if (!botones.length) return;
      seleccionBusqueda = (seleccionBusqueda + (evento.key === 'ArrowDown' ? 1 : -1) + botones.length) % botones.length;
      botones.forEach((boton, i) => {
        const activo = i === seleccionBusqueda;
        boton.classList.toggle('activo', activo);
        boton.setAttribute('aria-selected', String(activo));
      });
      botones[seleccionBusqueda].focus();
      buscarEntrada.setAttribute('aria-activedescendant', botones[seleccionBusqueda].id);
    }
    if (evento.key === 'Enter') { evento.preventDefault(); abrirResultado(seleccionBusqueda); }
  });
}

// Atajos de la web: Alt+1..Alt+6 saltan a cada sección y Alt+0 vuelve arriba.
// Los Ctrl+1..Ctrl+- del sistema de escritorio NO se activan aquí: en la web
// aparecen solo como referencia en la tarjeta de atajos.
const seccionesAtajo = {
  '1': 'nosotros',
  '2': 'servicios',
  '3': 'equipo',
  '4': 'como-agendar',
  '5': 'preguntas',
  '6': 'contacto'
};
document.addEventListener('keydown', (evento) => {
  if (!evento.altKey || evento.ctrlKey || evento.metaKey) return;
  if (evento.key === '0') {
    evento.preventDefault();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  const id = seccionesAtajo[evento.key];
  if (!id) return;
  const destino = document.getElementById(id);
  if (!destino) return;
  evento.preventDefault();
  if (buscador && !buscador.hidden) cerrarBuscador();
  destino.scrollIntoView({ behavior: 'smooth', block: 'start' });
});

// Preferencias de lectura: se quedan en la sesión, no en la máquina.
const CLAVE_LECTURA = 'govet_preferencias_lectura';
const btnTextoGrande = document.getElementById('btnTextoGrande');
const btnContraste = document.getElementById('btnContraste');

function aplicarLectura(pref) {
  document.documentElement.classList.toggle('texto-grande', !!pref.grande);
  document.documentElement.classList.toggle('alto-contraste', !!pref.contraste);
  btnTextoGrande.setAttribute('aria-pressed', String(!!pref.grande));
  btnContraste.setAttribute('aria-pressed', String(!!pref.contraste));
}
// La página abre en texto grande y alto contraste, igual que el sistema.
const LECTURA_POR_DEFECTO = { grande: true, contraste: true };
function leerLectura() {
  try { return { ...LECTURA_POR_DEFECTO, ...(JSON.parse(sessionStorage.getItem(CLAVE_LECTURA)) || {}) }; }
  catch (e) { return { ...LECTURA_POR_DEFECTO }; }
}
function guardarLectura() {
  try {
    sessionStorage.setItem(CLAVE_LECTURA, JSON.stringify({
      grande: document.documentElement.classList.contains('texto-grande'),
      contraste: document.documentElement.classList.contains('alto-contraste')
    }));
  } catch (e) { /* algunos navegadores bloquean el almacenamiento */ }
}
if (btnTextoGrande && btnContraste) {
  aplicarLectura(leerLectura());
  btnTextoGrande.addEventListener('click', () => {
    document.documentElement.classList.toggle('texto-grande');
    guardarLectura();
  });
  btnContraste.addEventListener('click', () => {
    document.documentElement.classList.toggle('alto-contraste');
    guardarLectura();
  });
  document.getElementById('btnRestablecer').addEventListener('click', () => {
    // Restablecer deja la página como abre: texto normal y sin contraste extra.
    aplicarLectura({ grande: false, contraste: false });
    guardarLectura();
  });
}

const btnImprimir = document.getElementById('btnImprimir');
if (btnImprimir) btnImprimir.addEventListener('click', () => window.print());

function verificarAgenda() {
  const etiqueta = document.getElementById('estadoAgenda');
  if (!etiqueta) return;
  if (puentePublico) {
    etiqueta.textContent = 'Puente configurado';
    etiqueta.classList.add('en-linea');
  } else {
    etiqueta.textContent = 'Agenda por teléfono';
  }
}
