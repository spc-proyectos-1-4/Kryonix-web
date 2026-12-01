/* =========================================================================
   KRYONIX · Interactividad de la web
   Cada bloque es una función independiente. Si una falla, las demás
   siguen funcionando, y es más fácil encontrar dónde está un error.
   ========================================================================= */

// 'use strict' activa un modo más estricto de JS: avisa de errores
// que de otra forma pasarían desapercibidos (por ejemplo, variables sin declarar).
'use strict';

/* -------------------------------------------------------------------------
   1. MENÚ EN MÓVIL
   El botón abre/cierra el menú añadiendo la clase "abierto".
   aria-expanded le dice al lector de pantalla si está abierto o cerrado.
   ------------------------------------------------------------------------- */
function iniciarMenu() {
  const boton = document.querySelector('.nav__boton');
  const menu = document.getElementById('menu');
  if (!boton || !menu) return;  // si no existen en la página, no hacemos nada

  function cerrar() {
    menu.classList.remove('abierto');
    boton.setAttribute('aria-expanded', 'false');
  }

  boton.addEventListener('click', () => {
    const abierto = menu.classList.toggle('abierto');  // toggle devuelve true si la ha añadido
    boton.setAttribute('aria-expanded', String(abierto));
  });

  // Al pulsar un enlace del menú, lo cerramos (si no, tapa la sección a la que vamos)
  menu.querySelectorAll('a').forEach((enlace) => enlace.addEventListener('click', cerrar));

  // La tecla Escape también cierra el menú
  document.addEventListener('keydown', (evento) => {
    if (evento.key === 'Escape') cerrar();
  });
}

/* -------------------------------------------------------------------------
   2. PESTAÑAS DE PRODUCTOS
   Todos los paneles están en el HTML; aquí solo mostramos uno y ocultamos el resto
   con el atributo "hidden". También se pueden manejar con las flechas del teclado.

   Animación (si la persona no ha pedido "reducir movimiento"):
   - Un fondo oscuro (.pestanas__indicador) se desliza hasta la pestaña elegida.
   - El panel actual gira y sale como la cara de un cubo (clase .sale) y,
     cuando termina, el nuevo entra girando desde el otro lado (clase .entra).
   El movimiento lo hace el CSS; el JS solo pone y quita clases.
   ------------------------------------------------------------------------- */
function iniciarPestanas() {
  const lista = document.querySelector('[role="tablist"]');
  const pestanas = Array.from(document.querySelectorAll('[role="tab"]'));
  if (!lista || pestanas.length === 0) return;

  // El panel que controla cada pestaña (lo dice su atributo aria-controls)
  const panelDe = (pestana) => document.getElementById(pestana.getAttribute('aria-controls'));
  const paneles = pestanas.map(panelDe);
  const indicador = lista.querySelector('.pestanas__indicador');
  const animar = !reducirMovimiento();

  let actual = pestanas.find((p) => p.getAttribute('aria-selected') === 'true') || pestanas[0];
  // "turno" cuenta los clics. Si alguien pulsa otra pestaña mientras una animación
  // aún no ha terminado, la animación vieja ve que ya no es su turno y no hace nada.
  let turno = 0;

  if (indicador) {
    lista.classList.add('pestanas--animadas');
    moverIndicador(actual, false);
    // Si cambia el ancho (girar el móvil, redimensionar), las pestañas se recolocan:
    // ResizeObserver nos avisa y movemos el indicador con ellas
    new ResizeObserver(() => moverIndicador(actual, false)).observe(lista);
  }

  // Coloca el indicador justo debajo de la pestaña. offsetLeft/offsetTop son la
  // posición dentro de la lista (porque la lista tiene position: relative)
  function moverIndicador(pestana, conTransicion = true) {
    if (!conTransicion) indicador.style.transition = 'none';
    indicador.style.width = `${pestana.offsetWidth}px`;
    indicador.style.height = `${pestana.offsetHeight}px`;
    indicador.style.transform = `translate(${pestana.offsetLeft}px, ${pestana.offsetTop}px)`;
    if (!conTransicion) {
      void indicador.offsetWidth;          // obliga al navegador a aplicar ya la posición...
      indicador.style.transition = '';     // ...y después devolvemos la transición del CSS
    }
  }

  function activar(nueva) {
    if (nueva === actual) return;
    // 1 si vamos hacia la derecha, -1 si vamos hacia la izquierda (el CSS gira según esto)
    const dir = pestanas.indexOf(nueva) > pestanas.indexOf(actual) ? 1 : -1;
    const panelNuevo = panelDe(nueva);

    pestanas.forEach((p) => {
      const seleccionada = p === nueva;
      p.setAttribute('aria-selected', String(seleccionada));
      // tabindex -1: solo la pestaña activa se alcanza con Tab; entre pestañas se usan las flechas
      p.tabIndex = seleccionada ? 0 : -1;
    });
    if (indicador) moverIndicador(nueva);
    actual = nueva;

    const miTurno = ++turno;
    // El panel que se ve ahora mismo (puede no ser el de "actual" si hubo clics rápidos)
    const visible = paneles.find((panel) => !panel.hidden);
    paneles.forEach((panel) => panel.classList.remove('sale', 'entra'));

    // Sin animación: cambiamos y listo
    if (!animar || !visible || visible === panelNuevo) {
      paneles.forEach((panel) => { panel.hidden = panel !== panelNuevo; });
      return;
    }

    paneles.forEach((panel) => { panel.hidden = panel !== visible; });
    visible.style.setProperty('--dir', dir);
    visible.classList.add('sale');

    alTerminarAnimacion(visible, () => {
      if (miTurno !== turno) return;       // ya se pulsó otra pestaña: esta animación ya no manda
      visible.classList.remove('sale');
      visible.hidden = true;
      panelNuevo.style.setProperty('--dir', dir);
      panelNuevo.hidden = false;
      panelNuevo.classList.add('entra');   // se queda puesta: la quitamos en el siguiente cambio
    });
  }

  pestanas.forEach((pestana, i) => {
    pestana.addEventListener('click', () => activar(pestana));

    pestana.addEventListener('keydown', (evento) => {
      let siguiente = null;
      if (evento.key === 'ArrowRight') siguiente = pestanas[(i + 1) % pestanas.length];
      if (evento.key === 'ArrowLeft') siguiente = pestanas[(i - 1 + pestanas.length) % pestanas.length];
      if (siguiente) {
        evento.preventDefault();
        activar(siguiente);
        siguiente.focus();
      }
    });
  });
}

/* -------------------------------------------------------------------------
   3. MÓDULOS SEGÚN EL TIPO DE NEGOCIO
   Cada módulo tiene data-sectores="taller clinica ...". Al elegir un sector,
   marcamos como "recomendado" los que lo incluyen y atenuamos el resto.
   ------------------------------------------------------------------------- */
function iniciarFiltroSectores() {
  const botones = document.querySelectorAll('[data-sector]');
  const modulos = document.querySelectorAll('.modulo');
  if (botones.length === 0) return;

  botones.forEach((boton) => {
    boton.addEventListener('click', () => {
      const sector = boton.dataset.sector;  // dataset.sector lee el atributo data-sector

      botones.forEach((b) => b.setAttribute('aria-pressed', String(b === boton)));

      modulos.forEach((modulo, i) => {
        const sectores = modulo.dataset.sectores.split(' ');
        // Cada módulo cambia 25 ms después del anterior: se ve como una ola
        modulo.style.setProperty('--retraso-mod', `${i * 25}ms`);
        const recomendado = sector !== 'todos' && sectores.includes(sector);
        modulo.classList.toggle('recomendado', recomendado);
        modulo.classList.toggle('atenuado', sector !== 'todos' && !recomendado);
      });
    });
  });
}

/* -------------------------------------------------------------------------
   4. DEMO DE PANELES DE DATOS
   Los datos están separados de la lógica: si queréis cambiar un número o
   añadir un panel, solo tocáis este objeto, no el código que dibuja.
   s = semana, m = mes. up: true sube (verde), false baja (naranja), null neutro.
   tipo: qué gráfica se dibuja (barras, area, donut, apiladas o medidor).
   ------------------------------------------------------------------------- */
const PANELES = {
  ventas: {
    nombre: 'Ventas',
    tipo: 'barras',
    pregunta: '¿Cuánto estoy facturando y qué es lo que más vendo?',
    euros: true,
    grafica: 'Facturado por',
    listaTitulo: 'Lo que más se vende',
    kpis: [
      { l: 'Facturado', s: '4.260 €', m: '17.900 €', ds: '▲ 12 % vs semana pasada', dm: '▲ 8 % vs mes pasado', up: true },
      { l: 'Ventas y servicios', s: '58', m: '241', ds: '▲ 6 vs semana pasada', dm: '▲ 19 vs mes pasado', up: true },
      { l: 'Ticket medio', s: '73 €', m: '74 €', ds: '▼ 3 % vs semana pasada', dm: '▼ 1 % vs mes pasado', up: false },
      { l: 'Pendiente de cobro', s: '640 €', m: '1.420 €', ds: '3 clientes', dm: '7 clientes', up: null }
    ],
    barrasSemana: [620, 840, 510, 930, 1060, 300],
    barrasMes: [3900, 4650, 4300, 5050],
    listaSemana: [['Servicio A', 21], ['Servicio B', 14], ['Producto C', 12], ['Producto D', 7]],
    listaMes: [['Servicio A', 88], ['Servicio B', 61], ['Producto C', 49], ['Producto D', 31]],
    aviso: 'Aviso: 3 clientes tienen pagos pendientes de más de 30 días.'
  },
  reservas: {
    nombre: 'Reservas',
    tipo: 'area',
    pregunta: '¿Qué días y horas se llenan, y cuáles se quedan vacías?',
    euros: false,
    grafica: 'Citas por',
    listaTitulo: 'Ocupación por franja horaria',
    kpis: [
      { l: 'Citas', s: '86', m: '352', ds: '▲ 9 % vs semana pasada', dm: '▲ 6 % vs mes pasado', up: true },
      { l: 'Ocupación', s: '78 %', m: '74 %', ds: '▲ 4 puntos', dm: '▲ 2 puntos', up: true },
      { l: 'No presentados', s: '5', m: '19', ds: '▲ 2 vs semana pasada', dm: '▼ 3 vs mes pasado', up: false },
      { l: 'Clientes nuevos', s: '11', m: '41', ds: '▲ 3 vs semana pasada', dm: '▲ 8 vs mes pasado', up: true }
    ],
    barrasSemana: [12, 9, 14, 16, 21, 14],
    barrasMes: [82, 88, 84, 98],
    listaSemana: [['Mañanas (9–13 h)', '91 %'], ['Mediodía (13–16 h)', '52 %'], ['Tardes (16–20 h)', '84 %'], ['Sábados', '97 %']],
    listaMes: [['Mañanas (9–13 h)', '88 %'], ['Mediodía (13–16 h)', '49 %'], ['Tardes (16–20 h)', '81 %'], ['Sábados', '95 %']],
    aviso: 'Idea: el mediodía está a la mitad. Buen momento para una oferta o para citas rápidas.'
  },
  stock: {
    nombre: 'Stock',
    tipo: 'donut',
    graficaFija: 'Valor del stock por categoría',   // el donut no cambia con el periodo: el stock es "hoy"
    donut: [['Categoría A', 4740], ['Categoría B', 3370], ['Categoría C', 2620], ['Categoría D', 1750]],
    pregunta: '¿Qué se gasta más y qué tengo que pedir ya?',
    euros: false,
    grafica: 'Unidades gastadas por',
    listaTitulo: 'Lo que más se gasta',
    kpis: [
      { l: 'Valor del stock', s: '12.480 €', m: '12.480 €', ds: 'Hoy', dm: 'Hoy', up: null },
      { l: 'Bajo mínimo', s: '4', m: '4', ds: 'productos a pedir', dm: 'productos a pedir', up: false },
      { l: 'Pedidos pendientes', s: '2', m: '6', ds: 'por recibir', dm: 'en el mes', up: null },
      { l: 'Sin movimiento', s: '17', m: '17', ds: 'productos en 90 días', dm: 'productos en 90 días', up: false }
    ],
    barrasSemana: [34, 41, 28, 46, 52, 19],
    barrasMes: [198, 224, 211, 236],
    listaSemana: [['Producto A', 48], ['Producto B', 36], ['Producto C', 22], ['Producto D', 15]],
    listaMes: [['Producto A', 196], ['Producto B', 151], ['Producto C', 93], ['Producto D', 64]],
    aviso: 'Aviso: 4 productos por debajo del mínimo. Mira a qué proveedor se los sueles pedir.'
  },
  clientes: {
    nombre: 'Clientes',
    tipo: 'apiladas',
    pregunta: '¿Mis clientes repiten? ¿Quién lleva tiempo sin venir?',
    euros: false,
    grafica: 'Clientes atendidos por',
    listaTitulo: 'Cómo nos conocieron',
    kpis: [
      { l: 'Clientes atendidos', s: '64', m: '248', ds: '▲ 7 % vs semana pasada', dm: '▲ 5 % vs mes pasado', up: true },
      { l: 'Repiten', s: '71 %', m: '68 %', ds: '▲ 3 puntos', dm: '▲ 1 punto', up: true },
      { l: 'Clientes nuevos', s: '11', m: '41', ds: '▲ 3 vs semana pasada', dm: '▲ 8 vs mes pasado', up: true },
      { l: 'Sin volver', s: '18', m: '18', ds: 'más de 6 meses', dm: 'más de 6 meses', up: false }
    ],
    barrasSemana: [9, 11, 8, 12, 16, 8],
    barrasMes: [57, 63, 60, 68],
    // De cada barra, cuántos clientes repiten (el resto son nuevos: 11 a la semana, 41 al mes)
    repitenSemana: [8, 9, 7, 10, 12, 7],
    repitenMes: [48, 52, 50, 57],
    listaSemana: [['Recomendación', 5], ['Google', 3], ['Redes sociales', 2], ['Pasaba por delante', 1]],
    listaMes: [['Recomendación', 17], ['Google', 12], ['Redes sociales', 8], ['Pasaba por delante', 4]],
    aviso: 'Idea: 18 clientes llevan más de 6 meses sin venir. Mándales un recordatorio.'
  },
  equipo: {
    nombre: 'Equipo',
    tipo: 'medidor',
    graficaFija: 'Aprovechamiento del equipo',
    // [horas facturadas, horas trabajadas]
    medidorSemana: [94, 118],
    medidorMes: [371, 486],
    pregunta: '¿Cuántas horas trabajamos y cuántas se facturan?',
    euros: false,
    grafica: 'Horas facturadas por',
    listaTitulo: 'Horas facturadas por persona',
    kpis: [
      { l: 'Horas trabajadas', s: '118 h', m: '486 h', ds: '3 personas', dm: '3 personas', up: null },
      { l: 'Horas facturadas', s: '94 h', m: '371 h', ds: '▲ 6 % vs semana pasada', dm: '▲ 2 % vs mes pasado', up: true },
      { l: 'Aprovechamiento', s: '80 %', m: '76 %', ds: '▲ 3 puntos', dm: '▼ 1 punto', up: true },
      { l: 'Trabajos por persona', s: '8', m: '31', ds: 'de media', dm: 'de media', up: null }
    ],
    barrasSemana: [17, 18, 15, 19, 20, 5],
    barrasMes: [88, 95, 90, 98],
    listaSemana: [['Ana', '36 h'], ['Luis', '31 h'], ['Marta', '27 h']],
    listaMes: [['Ana', '141 h'], ['Luis', '124 h'], ['Marta', '106 h']],
    aviso: 'Aviso: el miércoles hubo 6 h sin trabajo asignado.'
  }
};

const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const SEMANAS = ['Sem 1', 'Sem 2', 'Sem 3', 'Sem 4'];

function iniciarDemo() {
  const contenedorPaneles = document.getElementById('demo-paneles');
  if (!contenedorPaneles) return;

  // "Estado" de la demo: qué panel y qué periodo están elegidos.
  // Cada vez que cambia, llamamos a dibujar() y la pantalla se actualiza.
  const estado = { panel: 'ventas', periodo: 'semana' };

  // Referencias a los huecos del HTML que vamos a rellenar
  const el = {
    pregunta: document.getElementById('demo-pregunta'),
    kpis: document.getElementById('demo-kpis'),
    graficaTitulo: document.getElementById('demo-grafica-titulo'),
    graficaPista: document.getElementById('demo-grafica-pista'),
    grafica: document.getElementById('demo-grafica'),
    listaTitulo: document.getElementById('demo-lista-titulo'),
    lista: document.getElementById('demo-lista'),
    aviso: document.getElementById('demo-aviso')
  };

  // Creamos un botón por cada panel a partir de los datos (Object.entries da pares [clave, valor])
  Object.entries(PANELES).forEach(([clave, panel]) => {
    const boton = crear('button', 'pildora', panel.nombre);
    boton.type = 'button';
    boton.dataset.panel = clave;
    boton.addEventListener('click', () => {
      if (estado.panel === clave) return;
      estado.panel = clave;
      dibujar('panel');   // con la animación 3D de cambio de panel
    });
    contenedorPaneles.appendChild(boton);
  });

  document.querySelectorAll('[data-periodo]').forEach((boton) => {
    boton.addEventListener('click', () => {
      if (estado.periodo === boton.dataset.periodo) return;
      estado.periodo = boton.dataset.periodo;
      dibujar('periodo');   // con el volteo "tipo marcador" de las cifras
    });
  });

  const demo = document.querySelector('.demo');

  // cambio: 'panel', 'periodo' o nada (primer dibujo, sin animación)
  function dibujar(cambio) {
    const p = PANELES[estado.panel];

    // Animación de cambio: quitamos las clases, forzamos al navegador a "darse cuenta"
    // (leer offsetWidth lo obliga a recalcular) y ponemos la que toca. Sin ese paso
    // intermedio, la animación CSS no se repetiría.
    if (cambio && !reducirMovimiento()) {
      demo.classList.remove('demo--cambia', 'demo--periodo');
      void demo.offsetWidth;
      demo.classList.add(cambio === 'panel' ? 'demo--cambia' : 'demo--periodo');
    }
    const semana = estado.periodo === 'semana';

    // Botones: marcamos el activo
    contenedorPaneles.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.panel === estado.panel)));
    document.querySelectorAll('[data-periodo]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.periodo === estado.periodo)));

    // textContent (y no innerHTML) para meter texto: es más seguro porque
    // nunca interpreta el texto como HTML
    el.pregunta.textContent = p.pregunta;
    el.graficaTitulo.textContent = p.graficaFija || `${p.grafica} ${semana ? 'día' : 'semana'}`;
    el.listaTitulo.textContent = p.listaTitulo;
    el.aviso.textContent = p.aviso;

    // KPIs: replaceChildren() vacía el contenedor y mete los nuevos elementos
    el.kpis.replaceChildren(...p.kpis.map((k, i) => {
      const tarjeta = crear('div', 'kpi');
      tarjeta.style.setProperty('--i', i);   // posición: cada KPI se voltea un poco después
      const clase = k.up === true ? 'kpi__cambio kpi__cambio--sube' : k.up === false ? 'kpi__cambio kpi__cambio--baja' : 'kpi__cambio';
      tarjeta.append(
        crear('div', 'kpi__etiqueta', k.l),
        crear('div', 'kpi__valor', semana ? k.s : k.m),
        crear('div', clase, semana ? k.ds : k.dm)
      );
      return tarjeta;
    }));

    // Gráfica: cada panel dice qué tipo usa (p.tipo) y llamamos a la función que la dibuja.
    // Así añadir un tipo nuevo es escribir una función y apuntarla en GRAFICAS.
    const tipo = p.tipo || 'barras';
    el.grafica.className = `grafica grafica--${tipo}`;
    el.graficaPista.textContent = PISTAS[tipo];
    GRAFICAS[tipo](el.grafica, p, semana);

    // Lista con barras horizontales. Algunos valores son texto ("91 %"),
    // así que con parseFloat sacamos el número para calcular el ancho.
    const filas = semana ? p.listaSemana : p.listaMes;
    const maxLista = Math.max(...filas.map((f) => parseFloat(f[1])));
    el.lista.replaceChildren(...filas.map(([nombre, valor]) => {
      const li = document.createElement('li');
      const cabecera = crear('div', 'ranking__fila');
      cabecera.append(crear('span', '', nombre), crear('span', '', String(valor)));
      const pista = crear('div', 'ranking__pista');
      const barra = crear('div', 'ranking__barra');
      barra.style.width = `${Math.round((parseFloat(valor) / maxLista) * 100)}%`;
      pista.appendChild(barra);
      li.append(cabecera, pista);
      return li;
    }));
  }

  dibujar();  // primer dibujo al cargar la página
}

/* -------------------------------------------------------------------------
   4b. GRÁFICAS DE LA DEMO
   Cada función recibe el contenedor, los datos del panel y si es semana o mes.
   Todas siguen el mismo patrón:
     1) crear los elementos con altura/longitud 0,
     2) meterlos en la página,
     3) en el siguiente fotograma (requestAnimationFrame) ponerles su tamaño real:
        así la transición del CSS anima el cambio.
   ------------------------------------------------------------------------- */
const PISTAS = {
  barras: 'Pasa el ratón por las barras',
  apiladas: 'Pasa el ratón por las barras',
  area: 'Pasa el ratón por los puntos',
  donut: 'Cuánto vale cada categoría',
  medidor: 'Horas facturadas de las trabajadas'
};

const GRAFICAS = {
  barras: graficaBarras,
  apiladas: graficaBarras,   // la misma función: si hay datos de "repiten", parte cada barra en dos
  area: graficaArea,
  donut: graficaDonut,
  medidor: graficaMedidor
};

// Barras en 3D. En las "apiladas", cada barra lleva dos trozos: repiten (azul) y nuevos (ámbar)
function graficaBarras(contenedor, p, semana) {
  const valores = semana ? p.barrasSemana : p.barrasMes;
  const etiquetas = semana ? DIAS : SEMANAS;
  const repiten = p.tipo === 'apiladas' ? (semana ? p.repitenSemana : p.repitenMes) : null;
  const maximo = Math.max(...valores);
  const prismas = [];

  contenedor.replaceChildren(...valores.map((valor, i) => {
    const barra = crear('div', 'barra');
    const prisma = crear('div', 'prisma');
    prisma.dataset.altura = `${Math.round((valor / maximo) * 78)}%`;

    if (repiten) {
      const nuevos = valor - repiten[i];
      barra.title = `${etiquetas[i]}: ${repiten[i]} repiten y ${nuevos} nuevos`;
      // El primer trozo es el de arriba (el flex va de arriba abajo)
      prisma.append(trozo('ambar', nuevos / valor), trozo('azul', repiten[i] / valor));
    } else {
      barra.title = `${etiquetas[i]}: ${formatear(valor, p.euros)}`;
      prisma.append(trozo('azul', 1));
    }
    prismas.push(prisma);
    barra.append(crear('span', 'barra__valor', abreviar(valor, p.euros)), prisma, crear('span', 'barra__etiqueta', etiquetas[i]));
    return barra;
  }));

  if (repiten) contenedor.append(leyenda([['Repiten', '#1F5FE0'], ['Nuevos', '#F08A24']]));
  contenedor.setAttribute('aria-label', etiquetas.map((e, i) => `${e}: ${formatear(valores[i], p.euros)}`).join(', '));
  requestAnimationFrame(() => prismas.forEach((prisma) => { prisma.style.height = prisma.dataset.altura; }));

  // Un trozo de barra: "flex-grow" con la fracción hace que ocupe su parte de la altura
  function trozo(color, fraccion) {
    const elemento = crear('div', `prisma__trozo prisma__trozo--${color}`);
    elemento.style.flex = `${fraccion} 1 0`;
    return elemento;
  }
}

// Área en 3D: una línea con relleno degradado y una "cinta" debajo que le da grosor
function graficaArea(contenedor, p, semana) {
  const valores = semana ? p.barrasSemana : p.barrasMes;
  const etiquetas = semana ? DIAS : SEMANAS;
  const ancho = 600, alto = 250, margen = 34, base = alto - 34, grosor = 9;
  const maximo = Math.max(...valores) * 1.15;    // 15 % de aire por arriba

  // Pasamos cada valor a coordenadas (x, y) dentro del dibujo. En SVG la y crece hacia abajo
  const puntos = valores.map((v, i) => [
    margen + i * (ancho - 2 * margen) / (valores.length - 1),
    base - (v / maximo) * (base - 20)
  ]);
  const linea = puntos.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const ultimo = puntos[puntos.length - 1];
  const area = `${linea} L${ultimo[0]} ${base} L${puntos[0][0]} ${base} Z`;
  // La cinta: la línea de ida y, de vuelta, la misma línea unos píxeles más abajo
  const cinta = linea + ' ' + puntos.slice().reverse().map(([x, y]) => `L${x.toFixed(1)} ${(y + grosor).toFixed(1)}`).join(' ') + ' Z';

  const lienzo = svg('svg', { viewBox: `0 0 ${ancho} ${alto + grosor}`, 'aria-hidden': 'true' });
  const defs = svg('defs');
  const degradado = svg('linearGradient', { id: 'area-degradado', x1: 0, y1: 0, x2: 0, y2: 1 });
  degradado.append(svg('stop', { offset: '0%', 'stop-color': '#1F5FE0', 'stop-opacity': .55 }),
                   svg('stop', { offset: '100%', 'stop-color': '#1F5FE0', 'stop-opacity': 0 }));
  defs.append(degradado);
  lienzo.append(defs);

  for (let k = 0; k < 4; k++) {                  // 4 líneas de guía horizontales
    const y = base - k * (base - 20) / 3;
    lienzo.append(svg('line', { x1: margen, x2: ancho - margen, y1: y, y2: y, class: 'area3d__guia' }));
  }
  lienzo.append(
    svg('path', { d: area, fill: 'url(#area-degradado)', class: 'area3d__relleno' }),
    svg('path', { d: cinta, class: 'area3d__cinta' }),
    svg('path', { d: linea, class: 'area3d__linea', pathLength: 1 })
  );
  puntos.forEach(([x, y], i) => {
    const punto = svg('circle', { cx: x, cy: y, r: 6, class: 'area3d__punto' });
    punto.style.transitionDelay = `${0.4 + i * 0.12}s`;    // aparecen detrás de la línea
    const titulo = svg('title');                          // <title> en SVG = tooltip
    titulo.textContent = `${etiquetas[i]}: ${formatear(valores[i], p.euros)}`;
    punto.append(titulo);
    const cifra = svg('text', { x, y: y - 14, class: 'area3d__texto' });
    cifra.textContent = abreviar(valores[i], p.euros);
    const etiqueta = svg('text', { x, y: alto + grosor - 4, class: 'area3d__texto' });
    etiqueta.textContent = etiquetas[i];
    lienzo.append(punto, cifra, etiqueta);
  });

  const escena = crear('div', 'area3d');
  escena.append(lienzo);
  contenedor.replaceChildren(escena);
  contenedor.setAttribute('aria-label', etiquetas.map((e, i) => `${e}: ${formatear(valores[i], p.euros)}`).join(', '));
  // Doble fotograma: el primero pinta todo "apagado" y en el segundo encendemos la animación
  requestAnimationFrame(() => requestAnimationFrame(() => escena.classList.add('dibujada')));
}

// Donut en 3D: capas iguales apiladas con translateZ; las de abajo, más oscuras, forman el canto
function graficaDonut(contenedor, p) {
  const colores = ['#1F5FE0', '#F08A24', '#7FA8F5', '#F7C38C'];
  const total = p.donut.reduce((suma, [, valor]) => suma + valor, 0);

  // conic-gradient: cada categoría ocupa su porción de los 360 grados
  let acumulado = 0;
  const tramos = p.donut.map(([, valor], i) => {
    const desde = (acumulado / total) * 360;
    acumulado += valor;
    const hasta = (acumulado / total) * 360;
    return `${colores[i]} ${desde.toFixed(1)}deg ${hasta.toFixed(1)}deg`;
  });
  const fondo = `conic-gradient(${tramos.join(', ')})`;

  const disco = crear('div', 'donut3d__disco');
  const CAPAS = 14;
  for (let k = CAPAS - 1; k >= 0; k--) {
    const capa = crear('div', 'donut3d__capa' + (k > 0 ? ' donut3d__capa--canto' : ''));
    capa.style.background = fondo;
    capa.style.transform = `translateZ(${-k * 1.5}px)`;   // cada capa, 1,5 px más abajo
    disco.append(capa);
  }
  const escenario = crear('div', 'donut3d__escenario');
  escenario.append(disco);

  const lista = crear('ul', 'donut3d__leyenda');
  const totalTexto = crear('li', 'donut3d__total', formatear(total, true));
  totalTexto.append(crear('small', '', 'Valor total del stock'));
  lista.append(totalTexto);
  p.donut.forEach(([nombre, valor], i) => {
    const fila = document.createElement('li');
    const muestra = crear('span', 'muestra');
    muestra.style.setProperty('--color', colores[i]);
    fila.append(muestra, crear('span', '', nombre), crear('span', '', `${formatear(valor, true)} · ${Math.round(valor / total * 100)} %`));
    lista.append(fila);
  });

  const envoltorio = crear('div', 'donut3d');
  envoltorio.append(escenario, lista);
  contenedor.replaceChildren(envoltorio);
  contenedor.setAttribute('aria-label', p.donut.map(([n, v]) => `${n}: ${formatear(v, true)}`).join(', '));
}

// Medidor en 3D: medio círculo que se llena con el % de horas facturadas
function graficaMedidor(contenedor, p, semana) {
  const [facturadas, trabajadas] = semana ? p.medidorSemana : p.medidorMes;
  const porcentaje = Math.round((facturadas / trabajadas) * 100);
  const arco = 'M 40 160 A 120 120 0 0 1 280 160';   // medio círculo de radio 120

  const lienzo = svg('svg', { viewBox: '0 0 320 200', 'aria-hidden': 'true' });
  const defs = svg('defs');
  const degradado = svg('linearGradient', { id: 'medidor-degradado', x1: 0, y1: 0, x2: 1, y2: 0 });
  degradado.append(svg('stop', { offset: '0%', 'stop-color': '#F08A24' }), svg('stop', { offset: '100%', 'stop-color': '#F7B56E' }));
  defs.append(degradado);

  const canto = svg('path', { d: arco, class: 'medidor3d__canto', pathLength: 100, transform: 'translate(0 9)' });
  const valor = svg('path', { d: arco, class: 'medidor3d__valor', pathLength: 100, stroke: 'url(#medidor-degradado)' });
  const cifra = svg('text', { x: 160, y: 150, class: 'medidor3d__cifra' });
  cifra.textContent = `${porcentaje} %`;
  const cero = svg('text', { x: 40, y: 196, class: 'medidor3d__escala' });
  cero.textContent = '0 %';
  const cien = svg('text', { x: 280, y: 196, class: 'medidor3d__escala' });
  cien.textContent = '100 %';
  lienzo.append(defs, svg('path', { d: arco, class: 'medidor3d__pista', transform: 'translate(0 9)' }),
                svg('path', { d: arco, class: 'medidor3d__pista' }), canto, valor, cifra, cero, cien);

  const texto = document.createElement('p');
  texto.append(crear('strong', '', `${facturadas} h`), ` facturadas de ${trabajadas} h trabajadas`);
  const envoltorio = crear('div', 'medidor3d');
  envoltorio.append(lienzo, texto);
  contenedor.replaceChildren(envoltorio);
  contenedor.setAttribute('aria-label', `Aprovechamiento ${porcentaje} %: ${facturadas} horas facturadas de ${trabajadas} trabajadas`);

  // dashoffset 100 = vacío; 100 - porcentaje = lleno hasta ese punto
  requestAnimationFrame(() => requestAnimationFrame(() => {
    canto.style.strokeDashoffset = valor.style.strokeDashoffset = String(100 - porcentaje);
  }));
}

// Leyenda pequeña: [['Repiten', color], ...]
function leyenda(elementos) {
  const lista = crear('ul', 'grafica__leyenda');
  elementos.forEach(([texto, color]) => {
    const fila = document.createElement('li');
    const muestra = crear('span', 'muestra');
    muestra.style.setProperty('--color', color);
    fila.append(muestra, texto);
    lista.append(fila);
  });
  return lista;
}

// Crea un elemento SVG. Ojo: los SVG necesitan createElementNS con su "espacio de nombres";
// con createElement normal el navegador no los dibuja
function svg(etiqueta, atributos = {}) {
  const elemento = document.createElementNS('http://www.w3.org/2000/svg', etiqueta);
  Object.entries(atributos).forEach(([nombre, valor]) => elemento.setAttribute(nombre, valor));
  return elemento;
}

/* -------------------------------------------------------------------------
   5. PRECIOS: MENSUAL / ANUAL
   Cada precio guarda sus dos versiones en data-mensual y data-anual.
   ------------------------------------------------------------------------- */
function iniciarPrecios() {
  const botones = document.querySelectorAll('[data-ciclo]');
  const textos = document.querySelectorAll('[data-mensual]');

  botones.forEach((boton) => {
    boton.addEventListener('click', () => {
      const ciclo = boton.dataset.ciclo;  // "mensual" o "anual"
      botones.forEach((b) => b.setAttribute('aria-pressed', String(b === boton)));
      textos.forEach((t) => { t.textContent = t.dataset[ciclo]; });
    });
  });
}

/* -------------------------------------------------------------------------
   6. FORMULARIO DE CONTACTO
   Lo enviamos con fetch() para no salir de la página y mostrar un mensaje.
   Si el JS no funciona, el formulario se envía igualmente de forma normal.
   ------------------------------------------------------------------------- */
function iniciarFormulario() {
  const formulario = document.getElementById('formulario');
  const estadoEnvio = document.getElementById('formulario-estado');
  if (!formulario) return;

  formulario.addEventListener('submit', async (evento) => {
    evento.preventDefault();  // evitamos que el navegador cambie de página

    // Aviso mientras no esté configurado Formspree
    if (formulario.action.includes('TU_ID_DE_FORMSPREE')) {
      mostrar('Falta configurar el envío del formulario (ver README).', 'error');
      return;
    }

    const boton = formulario.querySelector('button[type="submit"]');
    boton.disabled = true;
    mostrar('Enviando…', '');

    // try/catch: si falla la conexión, capturamos el error en vez de que la web se rompa
    try {
      const respuesta = await fetch(formulario.action, {
        method: 'POST',
        body: new FormData(formulario),          // recoge todos los campos con "name"
        headers: { Accept: 'application/json' }
      });
      if (!respuesta.ok) throw new Error('Respuesta ' + respuesta.status);
      formulario.reset();
      mostrar('¡Gracias! Hemos recibido tu mensaje y te escribimos pronto.', 'ok');
    } catch (error) {
      console.error(error);
      mostrar('No se ha podido enviar. Escríbenos directamente al email de la izquierda.', 'error');
    } finally {
      boton.disabled = false;  // "finally" se ejecuta siempre, haya ido bien o mal
    }
  });

  function mostrar(texto, tipo) {
    estadoEnvio.textContent = texto;
    estadoEnvio.className = 'formulario__estado ' + tipo;
  }
}

/* -------------------------------------------------------------------------
   7. MAQUETA EN 3D DE LA PORTADA
   - Con ratón: la ventana gira un poco siguiendo al cursor y, si lo dejas
     encima un momento, se "despieza" en 3D (clase .desplegada).
   - Botón «Ver en 3D»: despliega y la deja así hasta volver a pulsarlo.
     Es la forma de verlo en el móvil, donde no hay "ratón encima".
   ------------------------------------------------------------------------- */
function iniciarVentana3D() {
  const figura = document.querySelector('.ventana--3d');
  if (!figura) return;
  const marco = figura.querySelector('.ventana__marco');
  const boton = figura.querySelector('.ventana__boton');
  const textoBoton = figura.querySelector('.ventana__boton-texto');

  let fijada = false;   // true si se ha pulsado el botón: no se pliega al quitar el ratón
  let espera = null;    // temporizador para no desplegar si el ratón solo "pasa de largo"

  const desplegar = (si) => figura.classList.toggle('desplegada', si);

  boton.addEventListener('click', () => {
    fijada = !fijada;
    desplegar(fijada);
    boton.setAttribute('aria-pressed', String(fijada));
    textoBoton.textContent = fijada ? 'Montar' : 'Ver en 3D';
  });

  const conRaton = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (!conRaton || reducirMovimiento()) return;

  figura.addEventListener('pointerenter', () => {
    espera = setTimeout(() => desplegar(true), 250);   // 250 ms encima = quiere verlo
  });

  figura.addEventListener('pointermove', (evento) => {
    const caja = figura.getBoundingClientRect();
    // Posición del ratón de -0,5 (izquierda/arriba) a 0,5 (derecha/abajo)
    const x = (evento.clientX - caja.left) / caja.width - 0.5;
    const y = (evento.clientY - caja.top) / caja.height - 0.5;
    // Giro normal (ventana montada)
    marco.style.setProperty('--giro-y', `${x * 14}deg`);
    marco.style.setProperty('--giro-x', `${-y * 10}deg`);
    // Giro en el despiece: más amplio, para "rodear" las capas con el ratón
    marco.style.setProperty('--giro-y-d', `${x * 30}deg`);
    marco.style.setProperty('--giro-x-d', `${-y * 12}deg`);
  });

  figura.addEventListener('pointerleave', () => {
    clearTimeout(espera);
    if (!fijada) desplegar(false);
    ['--giro-y', '--giro-x', '--giro-y-d', '--giro-x-d'].forEach((v) => marco.style.removeProperty(v));
  });
}

/* -------------------------------------------------------------------------
   7b. TARJETAS QUE SE INCLINAN EN 3D (planes, KPI, pasos, equipo...)
   En vez de poner un "escuchador" en cada tarjeta, ponemos UNO en todo el
   documento y miramos sobre qué tarjeta está el ratón con closest().
   Esto se llama "delegación de eventos" y tiene una ventaja: funciona también
   con tarjetas que se crean después (los KPI de la demo se crean de nuevo
   cada vez que cambias de panel).
   ------------------------------------------------------------------------- */
// [selector, grados máximos de giro]. Las tarjetas grandes giran menos
const INCLINABLES = [
  ['.plan', 16], ['.kpi', 18], ['.persona', 18], ['.pasos li', 14],
  ['.producto .tarjetas li', 14], ['.web-precio__caja', 10],
  ['.caja', 6], ['.flujo', 6], ['.calculadora', 6]
];
const SELECTOR_INCLINABLES = INCLINABLES.map(([selector]) => selector).join(',');

function iniciarInclinables() {
  const conRaton = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (!conRaton || reducirMovimiento()) return;

  let actual = null;   // la tarjeta que se está inclinando ahora

  function soltar(elemento) {
    if (!elemento) return;
    ['--rx', '--ry', '--mx', '--my'].forEach((v) => elemento.style.removeProperty(v));
  }

  document.addEventListener('pointermove', (evento) => {
    const elemento = evento.target.closest(SELECTOR_INCLINABLES);
    if (elemento !== actual) { soltar(actual); actual = elemento; }
    if (!elemento) return;

    const [, grados] = INCLINABLES.find(([selector]) => elemento.matches(selector));
    const caja = elemento.getBoundingClientRect();
    const x = (evento.clientX - caja.left) / caja.width;    // 0 (izquierda) a 1 (derecha)
    const y = (evento.clientY - caja.top) / caja.height;    // 0 (arriba) a 1 (abajo)
    elemento.style.setProperty('--ry', `${(x - 0.5) * grados}deg`);
    elemento.style.setProperty('--rx', `${(0.5 - y) * grados * 0.75}deg`);
    elemento.style.setProperty('--mx', `${x * 100}%`);
    elemento.style.setProperty('--my', `${y * 100}%`);
  });

  // Si el ratón sale de la ventana del navegador, soltamos la tarjeta
  document.documentElement.addEventListener('pointerleave', () => { soltar(actual); actual = null; });
}

/* -------------------------------------------------------------------------
   8. APARECER AL HACER SCROLL
   IntersectionObserver avisa cuando un elemento entra en pantalla. Es mucho
   más eficiente que escuchar el scroll y calcular posiciones a mano.
   ------------------------------------------------------------------------- */
function iniciarRevelado() {
  if (reducirMovimiento() || !('IntersectionObserver' in window)) return;

  const selector = [
    '.seccion__cabecera', '.modulos', '.demo', '.flujo', '.auto__lado', '.pasos li',
    '.nosotros__texto', '.equipo', '.plan', '.web-precio', '.faq', '.contacto__texto', '.formulario'
  ].join(',');

  const observador = new IntersectionObserver((entradas) => {
    entradas.forEach((entrada) => {
      if (!entrada.isIntersecting) return;
      const elemento = entrada.target;
      elemento.classList.add('visible');
      observador.unobserve(elemento);      // ya ha aparecido: dejamos de vigilarlo
      // Al terminar, quitamos las clases para que vuelvan sus transiciones normales (hover...)
      alTerminarTransicion(elemento, () => {
        elemento.classList.remove('revelar', 'visible');
        elemento.style.removeProperty('--retraso');
      });
    });
  }, { rootMargin: '0px 0px -8% 0px' });   // aparece un poco después de asomar por abajo

  document.querySelectorAll(selector).forEach((elemento) => {
    // Los hermanos del mismo grupo (los 4 planes, los 4 pasos) salen uno detrás de otro
    const hermanos = Array.from(elemento.parentElement.children).filter((h) => h.matches(selector));
    elemento.style.setProperty('--retraso', `${Math.min(hermanos.indexOf(elemento), 5) * 90}ms`);
    elemento.classList.add('revelar');
    observador.observe(elemento);
  });
}

/* -------------------------------------------------------------------------
   9. SOMBRA EN LA CABECERA AL BAJAR
   { passive: true } le promete al navegador que no vamos a bloquear el scroll,
   y así puede desplazar la página sin esperar a nuestro código.
   ------------------------------------------------------------------------- */
function iniciarCabecera() {
  const cabecera = document.querySelector('.cabecera');
  if (!cabecera) return;
  const actualizar = () => cabecera.classList.toggle('con-sombra', window.scrollY > 8);
  window.addEventListener('scroll', actualizar, { passive: true });
  actualizar();
}

/* -------------------------------------------------------------------------
   10. CALCULADORA DE AUTOMATIZACIONES
   Coste al mes = horas a la semana × coste por hora × 4,3
   (un mes tiene de media 4,3 semanas: 52 semanas / 12 meses).
   ------------------------------------------------------------------------- */
function iniciarCalculadora() {
  const formulario = document.getElementById('calculadora');
  if (!formulario) return;
  const horas = document.getElementById('calc-horas');
  const coste = document.getElementById('calc-coste');
  const salidaMes = document.getElementById('calc-mes');
  const salidaAnio = document.getElementById('calc-anio');

  // Convierte lo escrito en número. Si está vacío o no es un número, cuenta como 0
  const leer = (campo) => Math.max(0, parseFloat(campo.value) || 0);

  const resultado = formulario.querySelector('.calculadora__resultado');

  function calcular() {
    const alMes = leer(horas) * leer(coste) * 4.3;
    const texto = `${miles(alMes)} €`;
    if (texto === salidaMes.textContent) return;   // no ha cambiado: no animamos
    salidaMes.textContent = texto;
    salidaAnio.textContent = `${miles(alMes * 12)} €`;
    // Mismo truco que en la demo para repetir la animación
    resultado.classList.remove('cambia');
    void resultado.offsetWidth;
    resultado.classList.add('cambia');
  }

  // "input" salta con cada tecla, no solo al salir del campo: el resultado se ve al momento
  horas.addEventListener('input', calcular);
  coste.addEventListener('input', calcular);
  // Si alguien pulsa Enter dentro de la calculadora, que no recargue la página
  formulario.addEventListener('submit', (evento) => evento.preventDefault());
  calcular();
}

/* -------------------------------------------------------------------------
   11. ENLACES QUE ELIGEN EL INTERÉS DEL FORMULARIO
   Un enlace con data-interes="Automatizar una tarea" lleva al formulario
   con esa opción ya elegida en "¿Qué te interesa?". Un paso menos para el cliente.
   ------------------------------------------------------------------------- */
function iniciarEnlacesInteres() {
  const desplegable = document.getElementById('interes');
  if (!desplegable) return;
  document.querySelectorAll('[data-interes]').forEach((enlace) => {
    enlace.addEventListener('click', () => { desplegable.value = enlace.dataset.interes; });
  });
}

/* -------------------------------------------------------------------------
   AYUDANTES (funciones pequeñas que usamos varias veces)
   ------------------------------------------------------------------------- */

// ¿Ha pedido la persona en su sistema que haya menos animaciones?
function reducirMovimiento() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// Ejecuta "callback" cuando termina la animación CSS del propio elemento.
// Las animaciones de los hijos también avisan (el evento "sube" al padre),
// así que comprobamos que el aviso venga del elemento y no de una tarjeta de dentro.
function alTerminarAnimacion(elemento, callback) {
  function manejador(evento) {
    if (evento.target !== elemento) return;
    elemento.removeEventListener('animationend', manejador);
    callback();
  }
  elemento.addEventListener('animationend', manejador);
}

// Lo mismo, para transiciones. Esperamos a la de "opacity" (la última en acabar)
function alTerminarTransicion(elemento, callback) {
  function manejador(evento) {
    if (evento.target !== elemento || evento.propertyName !== 'opacity') return;
    elemento.removeEventListener('transitionend', manejador);
    callback();
  }
  elemento.addEventListener('transitionend', manejador);
}

// 3096 -> "3.096". Lo hacemos a mano porque toLocaleString('es-ES') no pone
// el punto en números de 4 cifras (es la norma de la RAE, pero en precios queda raro).
// La expresión regular busca posiciones con grupos de 3 cifras detrás y pone un punto.
function miles(numero) {
  return String(Math.round(numero)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}


// Crea un elemento con una clase y un texto en una sola línea
function crear(etiqueta, clase, texto) {
  const elemento = document.createElement(etiqueta);
  if (clase) elemento.className = clase;
  if (texto !== undefined) elemento.textContent = texto;
  return elemento;
}

// 4260 -> "4.260 €". Usamos miles() (más abajo) para que el punto salga siempre igual
function formatear(numero, euros) {
  return miles(numero) + (euros ? ' €' : '');
}

// 4260 -> "4,3k" para que quepa encima de la barra
function abreviar(numero, euros) {
  if (euros && numero >= 1000) return (numero / 1000).toFixed(1).replace('.', ',') + 'k';
  return String(numero);
}

/* -------------------------------------------------------------------------
   ARRANQUE
   Como el <script> lleva "defer", cuando llega aquí el HTML ya está cargado.
   ------------------------------------------------------------------------- */
iniciarMenu();
iniciarPestanas();
iniciarFiltroSectores();
iniciarDemo();
iniciarPrecios();
iniciarFormulario();
iniciarVentana3D();
iniciarInclinables();
iniciarRevelado();
iniciarCabecera();
iniciarCalculadora();
iniciarEnlacesInteres();
document.getElementById('anio').textContent = new Date().getFullYear();
